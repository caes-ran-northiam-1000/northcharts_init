# Release process

1. Update `CHANGELOG.md`. Move items from Unreleased into a dated version heading.
2. Confirm every test passes: `pytest` in `apps/api`, and `pnpm test` at the root.
3. Create a backup of your own data (`scripts/backup.py`) and run the upgrade on a copy.
4. Check that the migrations apply to a copy of real data and that a restore from the backup works.
5. Check that the production build succeeds: `pnpm build`.
6. Tag the release with a semantic version, for example `v0.2.0`.

Breaking changes to the project format require a migration and a changelog note.
