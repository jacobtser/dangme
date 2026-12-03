import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.auth import get_current_user
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_session
from app.main import app
from app.models import AuditLog, TranslationCorrection, User

PAYLOAD_A = {
    "direction": "en2dag",
    "source_text": "Thank you.",
    "proposed_text": "I naa mo si.",
    "submitter_note": "checked with a speaker",
}
PAYLOAD_B = {
    "direction": "dag2en",
    "source_text": "I naa mo si.",
    "proposed_text": "Thank you.",
}


@pytest.fixture
def api(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("CORRECTION_APPROVERS", raising=False)
    get_settings.cache_clear()
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(
        engine,
        tables=[
            User.__table__,
            AuditLog.__table__,
            TranslationCorrection.__table__,
        ],
    )
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_session():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    yield factory
    app.dependency_overrides.clear()
    get_settings.cache_clear()
    engine.dispose()


def make_user(factory, clerk_sub: str, email: str | None = None) -> User:
    with factory() as session:
        user = User(clerk_sub=clerk_sub, email=email, display_name=clerk_sub)
        session.add(user)
        session.commit()
        session.refresh(user)
        return user


def login(user: User | None) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def set_approvers(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv("CORRECTION_APPROVERS", value)
    get_settings.cache_clear()


def submit(client: TestClient, payload: dict, key: str):
    return client.post("/corrections", json=payload, headers={"Idempotency-Key": key})


def test_submit_creates_pending_row_audit_and_honours_idempotency(api, monkeypatch) -> None:
    user = make_user(api, "user_a", "a@example.com")
    login(user)
    client = TestClient(app)

    first = submit(client, PAYLOAD_A, "key-1")
    assert first.status_code == 201, first.text
    data = first.json()
    assert data["status"] == "pending"
    assert data["submitter_id"] == str(user.id)
    assert data["source_text"] == "Thank you."

    second = submit(client, PAYLOAD_A, "key-1")
    assert second.status_code == 201
    assert second.json()["id"] == data["id"]

    with api() as session:
        assert session.scalar(select(func.count()).select_from(TranslationCorrection)) == 1
        logs = session.scalars(select(AuditLog)).all()
        assert [log.action for log in logs] == ["correction.submit"]
        assert logs[0].detail == {"direction": "en2dag"}
        assert logs[0].actor == "user_a"


def test_approve_is_denied_by_default(api, monkeypatch) -> None:
    user = make_user(api, "user_a", "a@example.com")
    login(user)
    client = TestClient(app)
    correction_id = submit(client, PAYLOAD_A, "key-1").json()["id"]

    response = client.post(f"/corrections/{correction_id}/approve", json={})
    assert response.status_code == 403
    with api() as session:
        row = session.get(TranslationCorrection, uuid.UUID(correction_id))
        assert row is not None
        assert row.status.value == "pending"


def test_allowlisted_email_can_approve_and_override_resolves(api, monkeypatch) -> None:
    submitter = make_user(api, "user_a", "a@example.com")
    owner = make_user(api, "user_owner", "Owner@Example.com")
    set_approvers(monkeypatch, " nobody@example.com, owner@example.com ")
    login(submitter)
    client = TestClient(app)
    correction_id = submit(client, PAYLOAD_A, "key-1").json()["id"]

    login(owner)
    approved = client.post(
        f"/corrections/{correction_id}/approve", json={"note": "speaker checked"}
    )
    assert approved.status_code == 200, approved.text
    data = approved.json()
    assert data["status"] == "approved"
    assert data["reviewer_id"] == str(owner.id)
    assert data["review_note"] == "speaker checked"

    resolved = client.get(
        "/corrections/resolve",
        params={"direction": "en2dag", "source": "  Thank you.  "},
    )
    assert resolved.status_code == 200
    assert resolved.json()["proposed_text"] == "I naa mo si."

    effective = client.get("/corrections/effective", params={"direction": "en2dag"})
    assert [row["id"] for row in effective.json()] == [correction_id]

    with api() as session:
        actions = [log.action for log in session.scalars(select(AuditLog)).all()]
        assert actions == ["correction.submit", "correction.approve"]


def test_users_only_see_own_submissions_but_approver_sees_all(api, monkeypatch) -> None:
    user_a = make_user(api, "user_a", "a@example.com")
    user_b = make_user(api, "user_b", "b@example.com")
    owner = make_user(api, "user_owner", "owner@example.com")
    client = TestClient(app)

    login(user_a)
    submit(client, PAYLOAD_A, "key-a")
    login(user_b)
    submit(client, PAYLOAD_B, "key-b")

    own = client.get("/corrections")
    assert own.json()["total"] == 1
    assert own.json()["items"][0]["source_text"] == "I naa mo si."

    set_approvers(monkeypatch, "user_owner")
    login(owner)
    everything = client.get("/corrections")
    assert everything.json()["total"] == 2
    assert {row["direction"] for row in everything.json()["items"]} == {
        "en2dag",
        "dag2en",
    }


def test_rejected_correction_is_not_served(api, monkeypatch) -> None:
    submitter = make_user(api, "user_a", "a@example.com")
    owner = make_user(api, "user_owner", "owner@example.com")
    set_approvers(monkeypatch, "user_owner")
    login(submitter)
    client = TestClient(app)
    correction_id = submit(client, PAYLOAD_A, "key-1").json()["id"]

    login(owner)
    rejected = client.post(f"/corrections/{correction_id}/reject", json={"note": "not verified"})
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"

    resolved = client.get(
        "/corrections/resolve",
        params={"direction": "en2dag", "source": "Thank you."},
    )
    assert resolved.json() is None
    assert client.get("/corrections/effective").json() == []


def test_submit_requires_an_authenticated_user(api, monkeypatch) -> None:
    login(None)
    client = TestClient(app)
    response = submit(client, PAYLOAD_A, "key-1")
    assert response.status_code == 401
