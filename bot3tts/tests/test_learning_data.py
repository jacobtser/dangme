from audit_learning_data import audit


def test_learning_data_audit():
    """The study/picture noun dataset must stay internally consistent."""
    failures, _warnings = audit(verbose=False)
    assert not failures, "\n".join(failures)


def test_picture_categories_api(client, monkeypatch):
    """The API should expose the same categories and display labels as the data."""
    from app import app

    monkeypatch.setitem(app.config, "LOGIN_DISABLED", True)
    response = client.get("/api/picture-game/categories")
    assert response.status_code == 200
    payload = response.get_json()
    assert payload["success"] is True
    categories = payload["categories"]
    assert len(categories) == 12

    labels = {category["key"]: category["label"] for category in categories}
    assert labels["plants"] == "Plants & Fruits"
    assert labels["insects_and_arachnids"] == "Insects & Small Creatures"
    assert sum(category["count"] for category in categories) == 1554
