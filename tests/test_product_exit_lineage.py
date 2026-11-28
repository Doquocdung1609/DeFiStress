import pytest
from fastapi.testclient import TestClient

from backend.app.db import Repository
from backend.app.main import app
from backend.app.terra_api import terra_repository


def test_warning_exit_lineage_and_override(tmp_path):
    repository = Repository(f"sqlite:///{tmp_path / 'lineage.db'}")
    app.dependency_overrides[terra_repository] = lambda: repository
    try:
        client = TestClient(app)
        warning = client.post(
            "/api/v1/terra/demo/warnings",
            json={"ust_price": "0.99", "luna_previous_price": "100", "luna_current_price": "90"},
        ).json()
        body = {
            "source_warning_run_id": warning["id"],
            "warning_price_usd": "0.99",
            "capacity_ust": "600",
            "price_usd": "0.8",
            "fee_percent": "1",
            "slippage_percent": "2",
        }
        response = client.post("/api/v1/terra/demo/exits", json=body)
        assert response.status_code == 201, response.text
        result = response.json()
        assert result["source_warning"]["run_id"] == warning["id"]
        assert result["source_warning"]["reference_overridden"] is False
        assert result["calculation"]["modeled_loss_usd"] == "128.4"
        assert (
            client.get(f"/api/v1/terra/demo/runs/{result['id']}").json()["source_warning"] == result["source_warning"]
        )
        changed = client.post("/api/v1/terra/demo/exits", json={**body, "warning_price_usd": "1"}).json()
        assert changed["source_warning"]["reference_overridden"] is True
        assert (
            client.post(
                "/api/v1/terra/demo/exits",
                json={**body, "source_warning_run_id": "00000000-0000-0000-0000-000000000000"},
            ).status_code
            == 422
        )
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize(
    ("capacity", "price", "filled", "net", "loss"),
    [
        ("0", "0.8", "0", "0", "0"),
        ("1500", "0.8", "1000", "776", "224"),
        ("600", "1.2", "600", "698.4", "-98.4"),
        (None, "0.8", None, None, None),
    ],
)
def test_exit_capacity_boundaries(tmp_path, capacity, price, filled, net, loss):
    repository = Repository(f"sqlite:///{tmp_path / 'boundary.db'}")
    app.dependency_overrides[terra_repository] = lambda: repository
    try:
        response = TestClient(app).post(
            "/api/v1/terra/demo/exits",
            json={
                "quantity_ust": "1000",
                "warning_price_usd": "1",
                "capacity_ust": capacity,
                "price_usd": price,
                "fee_percent": "1",
                "slippage_percent": "2",
            },
        )
        assert response.status_code == 201, response.text
        result = response.json()["calculation"]
        assert result["filled_ust"] == filled
        assert result["net_usd"] == net
        assert result["modeled_loss_usd"] == loss
    finally:
        app.dependency_overrides.clear()
