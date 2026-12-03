from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.api.routes.translations as translations_route
from app.core.auth import get_current_user
from app.db.base import Base
from app.db.session import get_session
from app.main import app
from app.models import AuditLog, Translation, User


class FakeTranslationService:
    available = True

    def translate(self, text: str, direction: str = "en2dag") -> dict[str, str | None]:
        return {"translation": f"[dag]{text}", "provider": "test", "model_id": "fake"}


def setup_api(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(
        engine, tables=[User.__table__, AuditLog.__table__, Translation.__table__]
    )
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_session():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    monkeypatch.setattr(
        translations_route, "get_translation_service", lambda: FakeTranslationService()
    )
    return factory


def teardown_api():
    app.dependency_overrides.clear()


def make_user(factory, clerk_sub: str) -> User:
    with factory() as session:
        user = User(clerk_sub=clerk_sub, email=f"{clerk_sub}@example.com", display_name=clerk_sub)
        session.add(user)
        session.commit()
        session.refresh(user)
        return user


def test_create_and_list_translations(monkeypatch):
    factory = setup_api(monkeypatch)
    try:
        user = make_user(factory, "user_a")
        app.dependency_overrides[get_current_user] = lambda: user
        client = TestClient(app)

        res = client.post("/translations", json={"text": "Hello", "direction": "en2dag"})
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["translated_text"] == "[dag]Hello"
        assert data["provider"] == "test"
        assert data["direction"] == "en2dag"

        lst = client.get("/translations")
        assert lst.status_code == 200
        body = lst.json()
        assert body["total"] == 1
        assert body["items"][0]["id"] == data["id"]
    finally:
        teardown_api()


def test_translations_require_auth():
    app.dependency_overrides.clear()
    app.dependency_overrides[get_current_user] = lambda: None
    client = TestClient(app)
    try:
        res = client.post("/translations", json={"text": "Hello", "direction": "en2dag"})
        assert res.status_code == 401
    finally:
        app.dependency_overrides.clear()
