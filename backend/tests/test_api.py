from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/")
    assert r.status_code == 200 and r.json()["status"] == "running"


def test_protected_routes_need_token():
    for path in ["/auth/me", "/donations/mine", "/donations/nearby", "/volunteer/open",
                 "/admin/stats", "/notifications", "/ngo/requests"]:
        assert client.get(path).status_code == 401, path


def test_register_rejects_admin_role():
    r = client.post("/auth/register", json={"email": "a@b.com", "password": "123456",
                                             "full_name": "Eve", "role": "admin"})
    assert r.status_code == 422


def test_register_validation_short_password():
    r = client.post("/auth/register", json={"email": "a@b.com", "password": "123",
                                             "full_name": "Eve", "role": "donor"})
    assert r.status_code == 422
