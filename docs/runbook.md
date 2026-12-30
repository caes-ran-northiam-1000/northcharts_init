# Runbook

## The app will not start

1. Check the API log for the first error. Configuration errors name the setting.
2. Confirm the database directory is writable (`NC_DATABASE_PATH`, default `data/northcharts.db`).
3. Run `pytest` in `apps/api`. Failing migration tests point to a schema problem.

## A save keeps failing

1. Check the status bar message. "Offline" means the API is not reachable; the work is still in the tab.
2. Export the project as JSON (the JSON button) so the work is not lost.
3. Check disk space. SQLite cannot write when the disk is full.

## Saves report a conflict

Another tab or window saved a newer version. Use "Reload latest". Your unsaved edits in
the conflicting tab are replaced. Export them as JSON first if they matter.

## The database is damaged

1. Stop the API.
2. Run `python scripts/restore.py backups/<latest>.db`. The damaged file is kept with a `.before-restore-` suffix.
3. Start the API and confirm your projects are present.

## Creating a backup manually

```bash
python scripts/backup.py --db apps/api/data/northcharts.db --dir backups
```

Backups are verified before they are kept. Keep copies outside the project folder.

## Exports are blank or wrong

1. Check the chart issue list in the inspector. Invalid data keeps the last valid chart on screen, marked as stale.
2. Re-export after fixing the data.
