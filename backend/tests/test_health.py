from collections.abc import Iterator

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.db import get_db
from app.main import app


def test_health_check_reports_the_database(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_check_fails_when_the_database_is_down(client: TestClient) -> None:
    class DownSession:
        def execute(self, *_args, **_kwargs):
            raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    def down() -> Iterator[DownSession]:
        yield DownSession()

    app.dependency_overrides[get_db] = down
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["database"] == "unreachable"
