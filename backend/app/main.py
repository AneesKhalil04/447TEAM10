from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.routers import audit_log, auth, dashboard, data_sources, offices, testing, uploads, users

app = FastAPI(title="Retriever Essentials Impact Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_credentials=True,  # the session cookie
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check(db: Annotated[Session, Depends(get_db)]) -> JSONResponse:
    """Up only if the API can reach the database too."""
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse({"status": "error", "database": "unreachable"}, status_code=503)
    return JSONResponse({"status": "ok", "database": "ok"})


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(data_sources.router)
app.include_router(uploads.router)
app.include_router(testing.router)
app.include_router(users.router)
app.include_router(offices.router)
app.include_router(audit_log.router)
