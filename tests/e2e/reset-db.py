"""Deletes the end-to-end database so every run starts empty. Run before the API starts."""

from pathlib import Path

directory = Path(".e2e")
directory.mkdir(exist_ok=True)
for name in ("northcharts-e2e.db", "northcharts-e2e.db-wal", "northcharts-e2e.db-shm"):
    (directory / name).unlink(missing_ok=True)
