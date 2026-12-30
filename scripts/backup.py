#!/usr/bin/env python3
"""Create a consistent, verified backup of the NorthCharts database.

Uses SQLite's online backup API, so it is safe while the server is running.
Keeps the newest N backups (default 14) and deletes older ones.

Usage:
    python scripts/backup.py [--db data/northcharts.db] [--dir backups] [--keep 14]
"""

from __future__ import annotations

import argparse
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path


def create_backup(db_path: Path, backup_dir: Path, keep: int) -> Path:
    if not db_path.exists():
        raise FileNotFoundError(f"Database not found: {db_path}")
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    target = backup_dir / f"northcharts-{stamp}.db"

    source = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        destination = sqlite3.connect(target)
        try:
            source.backup(destination)
        finally:
            destination.close()
    finally:
        source.close()

    verify(target)
    prune(backup_dir, keep)
    return target


def verify(path: Path) -> None:
    connection = sqlite3.connect(path)
    try:
        result = connection.execute("PRAGMA quick_check").fetchone()[0]
    finally:
        connection.close()
    if result != "ok":
        path.unlink(missing_ok=True)
        raise RuntimeError(f"Backup failed integrity check: {result}")


def prune(backup_dir: Path, keep: int) -> None:
    backups = sorted(backup_dir.glob("northcharts-*.db"), reverse=True)
    for old in backups[keep:]:
        old.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--db", type=Path, default=Path("data/northcharts.db"))
    parser.add_argument("--dir", type=Path, default=Path("backups"))
    parser.add_argument("--keep", type=int, default=14)
    args = parser.parse_args()
    try:
        path = create_backup(args.db, args.dir, args.keep)
    except (OSError, RuntimeError, sqlite3.Error) as exc:
        print(f"Backup failed: {exc}", file=sys.stderr)
        return 1
    print(f"Backup written and verified: {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
