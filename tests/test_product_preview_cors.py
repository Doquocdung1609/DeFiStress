import pytest
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app.config import Settings


@pytest.mark.parametrize(
    "origin",
    ["*", "https://example.com", "http://localhost:3101/path", "http://user@localhost:3101", "http://localhost"],
)
def test_preview_origin_requires_exact_loopback(origin: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, development_cors_origin=origin)


def test_preview_origin_is_development_only() -> None:
    settings = Settings(_env_file=None, app_env="production", development_cors_origin="http://localhost:3101")
    assert "http://localhost:3101" not in settings.allowed_cors_origins


def test_post_preflight_allows_only_configured_preview() -> None:
    settings = Settings(_env_file=None, app_env="development", development_cors_origin="http://localhost:3101")
    app = FastAPI()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    with TestClient(app) as client:
        for origin, code in [("http://localhost:3101", 200), ("http://localhost:3999", 400)]:
            response = client.options(
                "/runs",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type",
                },
            )
            assert response.status_code == code
            assert response.headers.get("access-control-allow-origin") == (origin if code == 200 else None)
