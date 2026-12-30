# ADR 0001: SQLite in WAL mode for local storage

Status: Accepted

## Context

NorthCharts is a local-first, single-user application for now. It needs durable storage,
transactions, and simple backups, with no separate database server to run.

## Decision

Use SQLite through SQLAlchemy 2.x, with WAL journaling, foreign keys enforced, a busy timeout,
and `synchronous=NORMAL`. Every connection receives the same pragmas. Schema changes go through
Alembic. Each project's document is stored as one JSON text column.

## Consequences

- Reads do not block writes, and a crash leaves the database consistent.
- Backups use SQLite's online backup API (`scripts/backup.py`), verified with `quick_check`.
- Writes are serialised by SQLite. This is acceptable for one user and is the first thing to
  revisit when multi-user support arrives.
- A PostgreSQL move is a configuration and data migration. Keep SQL in SQLAlchemy, not raw dialect-specific strings.
