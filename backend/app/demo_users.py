"""Create one account per role with known passwords, for local demos. Safe to run repeatedly.

    python -m app.demo_users

Refuses to run unless ENABLE_TEST_TOOLS is on, so these passwords never exist on a real
deployment. Existing demo accounts are reactivated and get their demo password back.
The demo password is deliberately short and skips the usual length rule; real accounts
created through the app or create_user still need at least 8 characters.
"""

import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal
from app.models import Role, StaffUser
from app.security import hash_password
from app.seed import seed

DEMO_PASSWORD = "123"

# username, password, role (staff accounts belong to the pilot office)
DEMO_USERS = [
    ("admin", DEMO_PASSWORD, Role.ADMIN),
    ("staff", DEMO_PASSWORD, Role.STAFF),
    ("dean", DEMO_PASSWORD, Role.LEADERSHIP),
]

# Shown on the sign-in page's demo account buttons.
DEMO_DESCRIPTIONS = {
    "admin": "Everything, including users and testing tools",
    "staff": "Uploads for Retriever Essentials",
    "dean": "Leadership: view and export the dashboard",
}


def ensure_demo_users(db: Session) -> list[str]:
    office_id = seed(db).office_id
    names = []
    for username, password, role in DEMO_USERS:
        user = db.scalar(select(StaffUser).where(StaffUser.username == username))
        if user is None:
            user = StaffUser(username=username, password_hash="", role=role)
            db.add(user)
        else:
            user.session_version += 1
        user.password_hash = hash_password(password)
        user.role = role
        user.office_id = office_id if role == Role.STAFF else None
        user.is_active = True
        db.commit()
        names.append(f"{username} / {password} ({role})")
    return names


def main() -> int:
    if not get_settings().enable_test_tools:
        print("Demo accounts are only for local demos. Set ENABLE_TEST_TOOLS=true to create them.")
        return 1
    with SessionLocal() as db:
        for line in ensure_demo_users(db):
            print(f"Demo account: {line}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
