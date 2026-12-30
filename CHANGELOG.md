# Changelog

All notable changes are recorded here. The format follows Keep a Changelog, and the project uses semantic versioning.

## [Unreleased]

### Added
- Project home redesigned as a polished local-first workspace with project search, trash recovery, six editable templates, and validated project JSON import.
- Artefact library expanded to 13 renderers: lollipop, radar, funnel, waterfall, and treemap join the original chart set.
- Signed-value geometry and zero baselines for bar, line, area, lollipop, and waterfall visualisations.
- Dataset CSV export, safer malformed-CSV handling, and clearer import feedback.
- Shared project-format fixture validated by both the frontend and API.
- Frontend and API project validation for identifier uniqueness, record-field integrity, artefact mappings, and dataset references.
- PDF export (vector, via jsPDF and svg2pdf.js).
- Playwright end-to-end suite with automated accessibility checks.
- MIT licence.

### Improved
- Editor layout, project dashboard, responsive styling, empty states, conflict recovery, and save-state feedback.
- Serialized autosaves retain newer local edits until they are persisted.
- Project renames, trash/restore operations, and named-version snapshots use revision-aware atomic writes.
- Long funnel visualisations remain legible by showing a bounded number of stages with a truncation notice.
- Project, dataset, field, and version labels are trimmed and whitespace-only names are rejected.
- Documentation distinguishes implemented functionality from future milestones.
- Existing project API, SQLite persistence, undo/redo, backup and restore, and export workflows retained and hardened.
