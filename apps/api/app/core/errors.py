"""Application error type and the single error envelope used by every route."""

from __future__ import annotations

from typing import Any


class AppError(Exception):
    status_code: int = 500
    code: str = "INTERNAL_ERROR"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        details: list[dict[str, Any]] | None = None,
        status_code: int | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or []
        if code is not None:
            self.code = code
        if status_code is not None:
            self.status_code = status_code


class NotFoundError(AppError):
    status_code = 404
    code = "NOT_FOUND"

    def __init__(self, message: str = "Resource not found") -> None:
        super().__init__(message)


class RevisionConflictError(AppError):
    status_code = 409
    code = "REVISION_CONFLICT"

    def __init__(self, current_revision: int) -> None:
        super().__init__(
            "The project changed on the server since you last loaded it.",
            details=[{"path": "baseRevision", "message": f"Server revision is {current_revision}."}],
        )
        self.current_revision = current_revision


class PayloadTooLargeError(AppError):
    status_code = 413
    code = "PAYLOAD_TOO_LARGE"


class ValidationFailedError(AppError):
    status_code = 422
    code = "VALIDATION_FAILED"
