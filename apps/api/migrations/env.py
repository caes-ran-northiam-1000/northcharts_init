"""Alembic environment.

The application passes an open connection through ``config.attributes`` so the
same engine settings (WAL, foreign keys) apply to migrations. Running
``alembic`` from the command line falls back to the configured database path.
"""

from __future__ import annotations

from alembic import context

from app.config import get_settings
from app.db import Base, make_engine
import app.models  # noqa: F401  (registers tables on Base.metadata)

target_metadata = Base.metadata


def _run(connection) -> None:  # type: ignore[no-untyped-def]
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,  # SQLite needs batch mode for most ALTERs
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connection = context.config.attributes.get("connection")
    if connection is not None:
        _run(connection)
        return
    engine = make_engine(get_settings().database_path)
    with engine.connect() as conn:
        _run(conn)
    engine.dispose()


run_migrations_online()
