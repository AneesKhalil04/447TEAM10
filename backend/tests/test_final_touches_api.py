"""Change password, sign-in lockout, undoing an upload, and the dashboard CSV export."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AuditAction, AuditLog, ServiceUsage, UploadBatch
from app.seed import seed
from tests.conftest import TEST_PASSWORD, make_user, sign_in

HEADER = "office,week_start,visits,students_served,pounds_distributed"


def count(db: Session, model) -> int:
    db.expire_all()
    return db.scalar(select(func.count()).select_from(model))


def upload(client: TestClient, source_id: int, csv: str, name: str = "w.csv") -> dict:
    response = client.post(
        "/uploads",
        data={"data_source_id": str(source_id)},
        files={"file": (name, csv.encode(), "text/csv")},
    )
    assert response.status_code == 201, response.text
    return response.json()


# Change password


def test_user_can_change_their_own_password(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    sign_in(client, "lead")

    response = client.post(
        "/auth/password",
        json={"current_password": TEST_PASSWORD, "new_password": "a-brand-new-one"},
    )
    assert response.status_code == 204, response.text
    # This browser stays signed in with the fresh cookie.
    assert client.get("/auth/me").status_code == 200

    client.post("/auth/logout")
    bad = client.post("/auth/login", json={"username": "lead", "password": TEST_PASSWORD})
    assert bad.status_code == 401
    sign_in(client, "lead", "a-brand-new-one")


def test_change_password_signs_out_other_sessions(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    other = TestClient(client.app)
    sign_in(other, "lead")
    sign_in(client, "lead")

    client.post(
        "/auth/password",
        json={"current_password": TEST_PASSWORD, "new_password": "a-brand-new-one"},
    )
    assert other.get("/auth/me").status_code == 401


def test_change_password_checks_the_current_one(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    sign_in(client, "lead")
    response = client.post(
        "/auth/password", json={"current_password": "wrong-guess", "new_password": "long-enough"}
    )
    assert response.status_code == 422
    assert "current password" in response.json()["detail"]


def test_change_password_enforces_the_rules(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    sign_in(client, "lead")
    short = client.post(
        "/auth/password", json={"current_password": TEST_PASSWORD, "new_password": "short"}
    )
    same = client.post(
        "/auth/password", json={"current_password": TEST_PASSWORD, "new_password": TEST_PASSWORD}
    )
    assert short.status_code == 422
    assert same.status_code == 422


def test_change_password_needs_a_session(client: TestClient) -> None:
    response = client.post(
        "/auth/password", json={"current_password": "x", "new_password": "long-enough"}
    )
    assert response.status_code == 401


# Sign-in lockout


def test_repeated_failures_lock_the_username(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    for _ in range(5):
        response = client.post("/auth/login", json={"username": "lead", "password": "nope-nope"})
        assert response.status_code == 401

    locked = client.post("/auth/login", json={"username": "lead", "password": TEST_PASSWORD})
    assert locked.status_code == 429
    assert "Try again" in locked.json()["detail"]
    assert int(locked.headers["Retry-After"]) > 0


def test_a_successful_sign_in_clears_earlier_failures(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    for _ in range(4):
        client.post("/auth/login", json={"username": "lead", "password": "nope-nope"})
    sign_in(client, "lead")
    for _ in range(4):
        response = client.post("/auth/login", json={"username": "lead", "password": "nope-nope"})
        assert response.status_code == 401


def test_lockout_is_per_username(client: TestClient, db: Session) -> None:
    make_user(db, "lead", "leadership")
    make_user(db, "other", "leadership")
    for _ in range(5):
        client.post("/auth/login", json={"username": "lead", "password": "nope-nope"})
    sign_in(client, "other")


# Undo an upload


def test_admin_can_delete_an_upload(client: TestClient, db: Session, signed_in_admin) -> None:
    source = seed(db)
    saved = upload(client, source.id, f"{HEADER}\n,2025-10-13,21,14,120.5\n,2025-10-20,25,16,98\n")

    response = client.delete(f"/uploads/{saved['upload_batch_id']}")
    assert response.status_code == 200, response.text
    assert response.json() == {
        "upload_batch_id": saved["upload_batch_id"],
        "filename": "w.csv",
        "deleted_rows": 2,
    }
    assert count(db, UploadBatch) == 0
    assert count(db, ServiceUsage) == 0

    entry = db.scalars(select(AuditLog).where(AuditLog.action == AuditAction.DELETE)).one()
    assert entry.username == "admin"
    assert entry.filename == "w.csv"
    assert entry.details["rows"] == 2
    # The original upload's entry survives, pointing at nothing.
    upload_entry = db.scalars(select(AuditLog).where(AuditLog.action == AuditAction.UPLOAD)).one()
    assert upload_entry.upload_batch_id is None

    listed = client.get("/audit-log").json()
    assert [e["action"] for e in listed] == ["delete", "upload"]


def test_deleting_a_missing_upload_is_404(client: TestClient, signed_in_admin) -> None:
    assert client.delete("/uploads/999").status_code == 404


def test_only_admins_can_delete_uploads(client: TestClient, db: Session) -> None:
    source = seed(db)
    make_user(db, "staffer", "staff", source.office_id)
    sign_in(client, "staffer")
    saved = upload(client, source.id, f"{HEADER}\n,2025-10-13,21,14,120.5\n")

    assert client.delete(f"/uploads/{saved['upload_batch_id']}").status_code == 403
    assert count(db, UploadBatch) == 1


# CSV export


def test_export_matches_the_filtered_dashboard(
    client: TestClient, db: Session, signed_in_admin
) -> None:
    source = seed(db)
    upload(
        client,
        source.id,
        f"{HEADER}\n,2025-10-13,21,14,120.5\n,2025-10-20,25,16,98\n,2025-10-27,30,20,50\n",
    )

    response = client.get("/dashboard/export", params={"start": "2025-10-20"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert (
        'filename="retriever-essentials_all-offices_2025-10-20_2025-10-27.csv"'
        in response.headers["content-disposition"]
    )
    lines = response.content.decode("utf-8-sig").splitlines()
    assert lines == [
        "week_start,visits,students_served,pounds_distributed",
        "2025-10-20,25,16,98.00",
        "2025-10-27,30,20,50.00",
        "Total,55,36,148.00",
    ]


def test_export_names_the_office(client: TestClient, db: Session, signed_in_admin) -> None:
    source = seed(db)
    upload(client, source.id, f"{HEADER}\n,2025-10-13,21,14,120.5\n")
    response = client.get("/dashboard/export", params={"office_id": source.office_id})
    assert "retriever-essentials_retriever-essentials_" in response.headers["content-disposition"]


def test_export_rejects_bad_filters(client: TestClient, signed_in_admin) -> None:
    bad_range = client.get("/dashboard/export", params={"start": "2026-02-01", "end": "2026-01-01"})
    assert bad_range.status_code == 422
    assert client.get("/dashboard/export", params={"office_id": 999}).status_code == 404


def test_export_needs_a_session(client: TestClient) -> None:
    assert client.get("/dashboard/export").status_code == 401
