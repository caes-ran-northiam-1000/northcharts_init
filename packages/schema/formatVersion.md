# Project format versions

| formatVersion | Status | Changes |
|---|---|---|
| 1 | Current | Initial format: datasets with fields and records, artefacts with mapping and style, project name. |

## Rules

- Every saved project carries `format` ("northcharts.project") and `formatVersion`.
- A breaking change increments `formatVersion` and adds a migration from N to N+1.
- Unknown top-level project keys are preserved on load (see `ProjectDocumentSchema` and the API model). Nested dataset and artefact properties are validated against the current version contract.
- Files from a newer major version are refused with an explanation, never partly loaded.
- The cross-validator fixture lives in `packages/schema/fixtures/`. Every released format version should retain a fixture there so migrations and frontend/API validation are tested against the same document.
