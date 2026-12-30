# Development setup

## Requirements

- Python 3.12 or newer.
- Node.js 20 or newer.
- pnpm 9. The repository pins `pnpm@9.15.9` in `package.json`.

Enable Corepack and activate the pinned package-manager release:

```bash
corepack enable
corepack prepare pnpm@9.15.9 --activate
```

## One-command setup

From the repository root:

```bash
scripts/dev.sh
```

The script checks the runtimes, creates `apps/api/.venv` when needed, installs backend and frontend dependencies, starts the API, waits for its readiness endpoint, and then launches the frontend. Press `Ctrl+C` to stop both processes.

- Web editor: `http://127.0.0.1:5173`
- API docs: `http://127.0.0.1:8000/api/docs`
- API readiness: `http://127.0.0.1:8000/ready`

## Manual setup

Backend:

```bash
cd apps/api
python3 -m venv .venv
. .venv/bin/activate
pip install -e ".[dev]"
PYTHONPATH=. pytest tests
```

Frontend, from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm --filter @northcharts/web test
pnpm --filter @northcharts/web typecheck
pnpm --filter @northcharts/web dev
```

Run the API in a separate terminal:

```bash
cd apps/api
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Configuration

Copy `.env.example` to `.env` if you need to override defaults. The most important settings are:

- `NC_DATABASE_PATH`: SQLite database location (default `data/northcharts.db`).
- `NC_HOST` / `NC_PORT`: API bind host and port. Non-loopback binding requires `NC_ALLOW_REMOTE=true`.
- `NC_CORS_ORIGINS`: JSON array of allowed frontend origins when the default Vite origins are not suitable.
- `NC_MAX_PROJECT_BYTES`: maximum project document size.
- `NC_TRASH_RETENTION_DAYS`: number of days trashed projects are retained.

Do not bind the local API to a public interface unless you understand the security consequences. The current release is a local single-user application and does not provide authentication.
