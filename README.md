# NorthChartsApp

**NorthChartsApp is a local-first visual artefact studio for turning structured data into clear, polished visualisations.** Create a project, build a dataset once, explore it through different artefact types, refine its appearance, and export the result.

The current release is a single-user desktop-browser workspace backed by a local FastAPI service and SQLite database. The frontend remains usable during a temporary API outage; unsaved edits stay in the active browser tab and are never silently overwritten by a conflicting save.

## What is implemented

### Project workspace

- Project dashboard with search, recent-project cards, active-project summaries, and a 30-day trash/restore flow.
- Six editable starter templates: revenue breakdown, monthly performance, regional comparison, executive snapshot, conversion funnel, and profit movement.
- Import and validate a complete NorthCharts project from a `.json` file.
- Rename projects in the editor, autosave working drafts, manually save, and create named immutable versions.
- Restore a version while preserving the previous draft as a `Before restore` version.
- Revision-checked saves prevent one browser tab from silently overwriting another.

### Data Studio

- Edit labels and numeric values directly in an accessible table.
- Add and remove records, and rename fields.
- Import CSV, TSV, or pasted spreadsheet data with delimiter detection, quoted-cell support, numeric-column recognition, a preview, and validation notes.
- Use one dataset with multiple artefacts; each artefact stores its own field mapping.
- Export a dataset to CSV and a complete project to portable JSON.

### Artefact library

Thirteen artefact types currently use the shared category-and-measure dataset model:

- **Part-to-whole:** Pie, Donut, Treemap.
- **Comparison:** Vertical Bar, Horizontal Bar, Lollipop, Radar.
- **Change over time:** Line, Area.
- **Flow and movement:** Funnel, Waterfall.
- **Metrics and reference:** KPI Cards, Table.

All render as accessible SVG. Chart switching preserves the dataset and field mapping. Radar, funnel, and other artefacts enforce their minimum data requirements. Bar, line, lollipop, and waterfall charts support signed values with a visible zero baseline.

### Styling and output

- Four built-in palettes, including an Okabe–Ito colour-blind-safe palette.
- Chart title, field mapping, legend, and value-label controls.
- Live preview, field-level validation, and a last-valid preview while an edit is incomplete.
- Undo and redo with grouped edits.
- Export the active artefact as standalone SVG, 2× PNG, or vector PDF.

### Reliability and privacy

- FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic, and SQLite in WAL mode.
- Atomic revision-checked updates, bounded payloads, and nested server-side validation of dataset records, field roles, artefact mappings, and project references.
- Local API binding to `127.0.0.1` by default; remote binding requires explicit opt-in.
- Structured API logs, health/readiness endpoints, verified database backup and restore scripts.
- Unit, component, API, and Playwright end-to-end tests, including automated accessibility checks.

## What is not yet implemented

These are deliberate future milestones rather than features hidden behind non-working controls:

- A free-placement, multi-page composition canvas for arranging many charts, text, images, shapes, and annotations.
- Multiple datasets in one chart (multi-series charts), pivoting, calculated fields, joins, and data transformations.
- Statistical artefacts such as scatter, bubble, histogram, box plot, and density charts.
- Timeline and Gantt, Sankey, flowchart, mind map, organisation chart, and network graph modules.
- Custom palette builder, custom fonts, branded themes, image library, and reusable design systems.
- Multi-page PDF, presentation exports, XLSX export, and saved export presets.
- User accounts, cloud sync, collaboration, and hosted deployment.
- Manual screen-reader testing with VoiceOver and NVDA. Automated accessibility checks are included, but do not replace manual testing.

## Requirements

- Python 3.12 or newer.
- Node.js 20 or newer.
- pnpm 9 (the workspace pins `pnpm@9.15.9`).

## Quick start

```bash
corepack enable
corepack prepare pnpm@9.15.9 --activate
scripts/dev.sh
```

Open the editor at **http://127.0.0.1:5173**. The API documentation is at **http://127.0.0.1:8000/api/docs** and readiness is checked at **http://127.0.0.1:8000/ready**.

The first launch creates `apps/api/.venv`, installs API dependencies, installs frontend dependencies from the frozen lockfile, starts the API, waits for readiness, then starts Vite. Stop both services with `Ctrl+C`.

For manual setup and environment options, see [`docs/contributing/setup.md`](docs/contributing/setup.md).

## Verification

```bash
# Frontend unit and component tests, then TypeScript typecheck
pnpm test:web

# Backend API and database tests
pnpm test:api

# Full unit/component + API suite
pnpm test

# Production frontend build
pnpm build

# Playwright end-to-end suite (requires the app and browser binaries)
pnpm test:e2e
```

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + S` | Save the current project draft |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y` | Redo |
| `Ctrl/Cmd + K` | Focus project search on the dashboard |

## Project layout

- `apps/web`: React 18, Vite, TypeScript, chart registry, editor, and export pipeline.
- `apps/api`: FastAPI service, SQLAlchemy models, migrations, and API tests.
- `packages/limits`: shared limits used by the frontend and API.
- `packages/schema`: project-format documentation and schema fixtures.
- `scripts`: local development, database backup, and restore utilities.
- `tests/e2e`: Playwright workflows.
- `docs`: user guide, contributor guide, runbook, and architecture decision records.

## Data location and backups

By default, the API stores the SQLite database at `data/northcharts.db` relative to the workspace root. Change this with `NC_DATABASE_PATH` in `.env`. The API binds to loopback by default. Back up the database regularly and keep a copy outside the project folder:

```bash
python scripts/backup.py --db data/northcharts.db --dir backups
```

Restore instructions are in [`docs/runbook.md`](docs/runbook.md). A project JSON export is also a portable backup of an individual project.

## Licence

MIT. See [LICENSE](LICENSE).
