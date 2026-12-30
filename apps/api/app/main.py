"""Application factory.

Usage:
    uvicorn app.main:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.config import Settings, get_settings
from app.core.errors import AppError
from app.core.logging import configure_logging
from app.db import make_engine, make_session_factory, session_scope
from app.migrations import upgrade_to_head
from app.routers import health, projects
from app.services.projects import purge_expired_trash

logger = logging.getLogger("northcharts.api")


def _error_body(code: str, message: str, request_id: str, details: list | None = None) -> dict:
    return {
        "error": {
            "code": code,
            "message": message,
            "requestId": request_id,
            "details": details or [],
        }
    }


def create_app(settings: Settings | None = None, database_path: str | None = None) -> FastAPI:
    settings = settings or get_settings()
    if database_path is not None:
        settings = settings.model_copy(update={"database_path": database_path})
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = make_engine(settings.database_path)
        upgrade_to_head(engine)
        factory = make_session_factory(engine)
        app.state.engine = engine
        app.state.session_factory = factory
        app.state.settings = settings
        for session in session_scope(factory):
            purged = purge_expired_trash(session, settings.trash_retention_days)
            if purged:
                logger.info("Purged expired trashed projects", extra={"status": purged})
        yield
        engine.dispose()

    app = FastAPI(
        title="NorthChartsApp API",
        version=__version__,
        lifespan=lifespan,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "Idempotency-Key", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
        allow_credentials=False,
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):  # type: ignore[no-untyped-def]
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex
        request.state.request_id = request_id
        started = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-store"
        logger.info(
            "request",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "duration_ms": duration_ms,
            },
        )
        return response

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_body(exc.code, exc.message, request.state.request_id, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            {
                "path": ".".join(str(part) for part in err["loc"] if part != "body"),
                "message": err["msg"],
            }
            for err in exc.errors()
        ]
        body = _error_body("VALIDATION_FAILED", "The request is invalid.", request.state.request_id, details)
        return JSONResponse(status_code=422, content=body)

    app.include_router(health.router)
    app.include_router(projects.router, prefix="/api/v1")
    return app


app = create_app()
