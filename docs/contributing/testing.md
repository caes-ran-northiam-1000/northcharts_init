# Testing

| Area | Command | What it covers |
|---|---|---|
| API | `pytest` in `apps/api` | Endpoints, revision conflicts, size limits, trash, versions, migrations, shared limits |
| Web unit | `pnpm --filter @northcharts/web test` | Undo engine, geometry, validation, schema, chart output, import parsing, export helpers |
| Web components | same command | Data table, project list, editor loading and undo |
| Types | `pnpm --filter @northcharts/web typecheck` | Strict TypeScript across the app |
| End-to-end | `pnpm test:e2e` | Real API and web app in Chromium (see below) |

## End-to-end suite

`pnpm test:e2e` starts the API on port 8000 with a fresh database and the web app on port 5173,
then runs the specs in `tests/e2e/`:

- creating, reopening and switching chart types
- editing, undo and redo, saving, and surviving a reload
- invalid input marked on the cell while the last valid chart stays visible
- importing pasted spreadsheet data, and refusing data with no numbers
- named versions and restoring them
- two tabs saving the same project: the stale save is refused and nothing is overwritten
- exporting SVG, PNG, PDF and JSON, with the file contents checked
- automated accessibility scan (axe, WCAG 2.0 and 2.2 AA) on the dashboard and the editor
- every chart type renders from the starter data

Environment variables: `NC_PYTHON` selects the interpreter with the API installed;
`NC_CHROMIUM_PATH` points at a specific Chromium binary when Playwright's download is unavailable.

The suite does not replace a screen reader test. Automated checks find many but not all
accessibility problems. Manual testing with NVDA and VoiceOver is still required before a release.

Every new artefact must add a fixture and a test that renders it (see adding-an-artefact.md).
