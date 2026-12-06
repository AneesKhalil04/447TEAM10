import csv
import io
import re
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.db import get_db
from app.models import Office
from app.schemas.dashboard import DashboardSummary
from app.services.dashboard_service import build_summary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(
    db: Annotated[Session, Depends(get_db)],
    _user: CurrentUser,
    office_id: Annotated[int | None, Query(description="Limit to one office")] = None,
    start: Annotated[date | None, Query(description="First week to include (YYYY-MM-DD)")] = None,
    end: Annotated[date | None, Query(description="Last week to include (YYYY-MM-DD)")] = None,
) -> DashboardSummary:
    """Totals, weekly trend, prior-period comparison, and per-office breakdown."""
    _check_filters(db, office_id, start, end)
    return build_summary(db, office_id, start, end)


def _check_filters(
    db: Session, office_id: int | None, start: date | None, end: date | None
) -> Office | None:
    if start and end and start > end:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "start must be on or before end."
        )
    office = db.get(Office, office_id) if office_id is not None else None
    if office_id is not None and office is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Office {office_id} does not exist.")
    return office


@router.get("/export", response_class=Response)
def export_csv(
    db: Annotated[Session, Depends(get_db)],
    _user: CurrentUser,
    office_id: Annotated[int | None, Query(description="Limit to one office")] = None,
    start: Annotated[date | None, Query(description="First week to include (YYYY-MM-DD)")] = None,
    end: Annotated[date | None, Query(description="Last week to include (YYYY-MM-DD)")] = None,
) -> Response:
    """The weekly totals behind the current dashboard view, as a CSV for reports."""
    office = _check_filters(db, office_id, start, end)
    summary = build_summary(db, office_id, start, end)

    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(["week_start", "visits", "students_served", "pounds_distributed"])
    for week in summary.weeks:
        writer.writerow(
            [
                week.week_start.isoformat(),
                week.visits,
                week.students_served,
                f"{week.pounds_distributed:.2f}",
            ]
        )
    totals = summary.totals
    writer.writerow(
        ["Total", totals.visits, totals.students_served, f"{totals.pounds_distributed:.2f}"]
    )

    scope = re.sub(r"[^a-z0-9]+", "-", office.name.lower()).strip("-") if office else "all-offices"
    span = "_".join(
        part
        for part in (
            summary.weeks[0].week_start.isoformat() if summary.weeks else None,
            summary.weeks[-1].week_start.isoformat() if summary.weeks else None,
        )
        if part
    )
    filename = f"retriever-essentials_{scope}{'_' + span if span else ''}.csv"
    return Response(
        content="\ufeff" + buffer.getvalue(),  # the BOM makes Excel read the file as UTF-8
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
