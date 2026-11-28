from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.api import get_repository
from backend.app.config import Settings, get_settings
from backend.app.db import Repository
from backend.app.main import app


def test_bounded_history_preserves_source_and_export(tmp_path: Path) -> None:
    repository = Repository(f"sqlite:///{tmp_path / 'history.sqlite'}")
    app.dependency_overrides[get_repository] = lambda: repository
    app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None)
    try:
        with TestClient(app) as api:
            assert api.get("/api/v1/runs").json() == []
            snapshot = api.post("/api/v1/snapshots", json={"mode": "FIXTURE"}).json()
            scenario = api.post(
                "/api/v1/scenarios", json={"snapshot_id": snapshot["id"], "name": "History test"}
            ).json()
            run = api.post("/api/v1/runs", json={"scenario_id": scenario["id"], "mode": "DETERMINISTIC"}).json()
            rows = api.get("/api/v1/runs?limit=1").json()
            assert len(rows) == 1
            assert rows[0]["id"] == run["id"]
            assert rows[0]["snapshot_id"] == snapshot["id"]
            assert rows[0]["scenario"]["name"] == "History test"
            assert rows[0]["mode"] == "DETERMINISTIC"
            assert rows[0]["metrics"] == run["result"]["metrics"]
            assert "events" not in rows[0]
            assert api.get("/api/v1/runs?offset=1").json() == []
            for query in ["limit=0", "limit=201", "offset=-1"]:
                assert api.get(f"/api/v1/runs?{query}").status_code == 422
            assert api.get(f"/api/v1/runs/{run['id']}/export").status_code == 200
    finally:
        app.dependency_overrides.clear()
