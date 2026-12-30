#!/usr/bin/env bash
# Start the local API, wait until it is ready, then start the web editor.
# Stop both processes with Ctrl+C.
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
API_PID=""
WEB_PID=""

cleanup() {
  local pid
  for pid in "$WEB_PID" "$API_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  for pid in "$WEB_PID" "$API_PID"; do
    if [[ -n "$pid" ]]; then wait "$pid" 2>/dev/null || true; fi
  done
}
trap cleanup EXIT INT TERM

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3.12 or newer is required." >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1 || ! command -v pnpm >/dev/null 2>&1; then
  echo "Node.js 20+ and pnpm 9 are required. Install pnpm with: corepack enable && corepack prepare pnpm@9.15.9 --activate" >&2
  exit 1
fi

PYTHON_VERSION="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
if ! python3 -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 12) else 1)'; then
  echo "Python 3.12 or newer is required; found $PYTHON_VERSION." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if (( NODE_MAJOR < 20 )); then
  echo "Node.js 20 or newer is required." >&2
  exit 1
fi
PNPM_MAJOR="$(pnpm --version | cut -d. -f1)"
if [[ "$PNPM_MAJOR" != "9" ]]; then
  echo "This workspace expects pnpm 9; found $(pnpm --version)." >&2
  exit 1
fi

if [[ ! -d apps/api/.venv ]]; then
  echo "Creating the API virtual environment..."
  python3 -m venv apps/api/.venv
fi
if ! apps/api/.venv/bin/python -c 'import fastapi, sqlalchemy, pydantic_settings' >/dev/null 2>&1; then
  echo "Installing API dependencies..."
  apps/api/.venv/bin/pip install -e "apps/api[dev]"
fi

if [[ ! -d node_modules ]] || [[ ! -d apps/web/node_modules ]]; then
  echo "Installing frontend dependencies..."
  pnpm install --frozen-lockfile
fi

(cd apps/api && exec .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload) &
API_PID=$!
echo "Starting NorthCharts API..."

READY=0
for _ in $(seq 1 40); do
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo "The API process stopped before becoming ready." >&2
    exit 1
  fi
  if python3 -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8000/ready", timeout=1).read()' >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.5
done
if [[ "$READY" != "1" ]]; then
  echo "The API did not become ready at http://127.0.0.1:8000/ready." >&2
  exit 1
fi

pnpm --filter @northcharts/web dev &
WEB_PID=$!
echo "NorthChartsApp is ready."
echo "Web editor: http://127.0.0.1:5173"
echo "API docs:   http://127.0.0.1:8000/api/docs"
echo "API health: http://127.0.0.1:8000/ready"
wait "$WEB_PID"
