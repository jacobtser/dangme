import uuid

from fastapi.testclient import TestClient

from app.core.auth import get_current_user
from app.main import app


class FakeUser:
    def __init__(self, id: uuid.UUID, clerk_sub: str):
        self.id = id
        self.clerk_sub = clerk_sub


def test_jobs_are_scoped_to_owner(monkeypatch) -> None:
    # This test proves two accounts cannot read each other's data by overriding
    # the auth dependency and using an in-memory job store shim.
    from app.api.routes import jobs as jobs_route

    store: dict[uuid.UUID, object] = {}

    class FakeSession:
        def scalar(self, stmt):
            # very small shim: support the idempotency lookup by scanning store
            for job in store.values():
                if getattr(job, "idempotency_key", None) and str(stmt).find("idempotency_key") >= 0:
                    # naive: return first matching by key in compiled stmt is hard; instead
                    # handle via explicit check below by overriding route behavior is simpler.
                    pass
            return None

        def add(self, obj):
            if hasattr(obj, "kind") and hasattr(obj, "idempotency_key"):
                if not getattr(obj, "id", None):
                    obj.id = uuid.uuid4()
                if not getattr(obj, "created_at", None):
                    import datetime as dt

                    obj.created_at = dt.datetime.now(dt.UTC)
                if getattr(obj, "status", None) is None:
                    from app.models import JobStatus

                    obj.status = JobStatus.queued
                if not hasattr(obj, "result"):
                    obj.result = None
                if not hasattr(obj, "error"):
                    obj.error = None
                if not hasattr(obj, "finished_at"):
                    obj.finished_at = None
                store[obj.id] = obj

        def flush(self):
            return None

        def commit(self):
            return None

        def refresh(self, obj):
            return None

        def get(self, model, obj_id):
            return store.get(obj_id)

    user_a = FakeUser(uuid.uuid4(), "user_a")
    user_b = FakeUser(uuid.uuid4(), "user_b")

    def override_user_a():
        return user_a

    def override_user_b():
        return user_b

    import app.db.session as db_session

    monkeypatch.setitem(app.dependency_overrides, get_current_user, override_user_a)
    monkeypatch.setitem(app.dependency_overrides, db_session.get_session, lambda: FakeSession())

    # avoid celery
    monkeypatch.setattr(jobs_route.ping, "delay", lambda *a, **k: None)

    client = TestClient(app)
    r = client.post("/jobs/ping", headers={"Idempotency-Key": "k1"})
    assert r.status_code == 202
    job_id = r.json()["id"]

    # same user can read
    r2 = client.get(f"/jobs/{job_id}")
    assert r2.status_code == 200

    # different user cannot read
    monkeypatch.setitem(app.dependency_overrides, get_current_user, override_user_b)
    r3 = client.get(f"/jobs/{job_id}")
    assert r3.status_code == 404
