"""Liveness, readiness, and diagnostics endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import __version__
from app.main_deps import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": __version__}


@router.get("/ready")
def ready(session: Session = Depends(get_db)) -> dict[str, str]:
    session.execute(text("SELECT 1"))
    journal_mode = session.execute(text("PRAGMA journal_mode")).scalar() or "unknown"
    return {"status": "ready", "journalMode": str(journal_mode)}
