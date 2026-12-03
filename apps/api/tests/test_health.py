from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health() -> None:
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_openapi_has_contract() -> None:
    ops = {op["operationId"] for path in app.openapi()["paths"].values() for op in path.values()}
    assert {"getHealth", "getDbHealth", "createPingJob", "getJob"} <= ops
