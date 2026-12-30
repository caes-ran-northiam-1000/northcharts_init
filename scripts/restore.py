#!/usr/bin/env python3
"""Restore the NorthCharts database from a backup file.

The backup is verified first. The current database is moved aside, not
deleted, so the restore itself can be reversed. Stop the API before restoring.

Usage:
    python scripts/restore.py backups/northcharts-20261223T120000Z.db [--db data/northcharts.db]
"""

from __future__ import annotations

import argparse
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("backup", type=Path)
    parser.add_argument("--db", type=Path, default=Path("data/northcharts.db"))
    args = parser.parse_args()

    if not args.backup.exists():
        print(f"Backup not found: {args.backup}", file=sys.stderr)
        return 1

    check = sqlite3.connect(args.backup)
    try:
        result = check.execute("PRAGMA quick_check").fetchone()[0]
    finally:
        check.close()
    if result != "ok":
        print(f"Refusing to restore: backup failed integrity check ({result}).", file=sys.stderr)
        return 1

    args.db.parent.mkdir(parents=True, exist_ok=True)
    if args.db.exists():
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        moved = args.db.with_name(f"{args.db.name}.before-restore-{stamp}")
        args.db.rename(moved)
        for suffix in ("-wal", "-shm"):
            leftover = Path(f"{args.db}{suffix}")
            if leftover.exists():
                leftover.rename(Path(f"{moved}{suffix}"))
        print(f"Previous database kept at: {moved}")

    source = sqlite3.connect(args.backup)
    destination = sqlite3.connect(args.db)
    try:
        source.backup(destination)
    finally:
        destination.close()
        source.close()
    print(f"Restored {args.backup} to {args.db}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
