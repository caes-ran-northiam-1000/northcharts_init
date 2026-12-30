# NorthCharts API

FastAPI service that stores projects, drafts, and named versions in SQLite.

```bash
cd apps/api
python3 -m venv .venv && . .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive documentation: http://127.0.0.1:8000/api/docs

Configuration is read from environment variables prefixed `NC_` (see `../../.env.example`).
The server binds to loopback by default. Binding elsewhere requires `NC_ALLOW_REMOTE=true`. Draft saves, metadata changes, trash/restore, and version snapshots are revision-checked so stale editor state cannot silently replace a newer project.

Run tests with `pytest`. Database changes go through Alembic:
`alembic revision -m "describe change"` in `apps/api`, then edit the new file under `migrations/versions/`.
