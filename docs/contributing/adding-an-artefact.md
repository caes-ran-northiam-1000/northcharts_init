# Adding an artefact

1. Add the type id to `ArtefactTypeId` in `apps/web/src/data/types.ts`, and to the Zod enum in `data/schema.ts`.
2. Write the renderer as a pure function in `apps/web/src/artefacts/charts/`. Take a `RenderInput` and a `Size`, and return an `<svg>` element with `<title>` and `<desc>`.
3. Add a definition to `ARTEFACTS` in `artefacts/registry.ts`: label, family, description, whether negative values are allowed, minimum points, render, and describe.
4. If the data needs a different shape, extend `validation.ts` with the new rules. Report cell-level issues with `recordId` and `fieldId`.
5. Add the type to the chart picker. The registry drives it, so no other editor code changes are needed.
6. Add tests: the registry test covers rendering and accessibility automatically. Add specific tests for the geometry and rules.
7. Keep frontend and API format validation aligned. Update the shared fixture under `packages/schema/fixtures/` only when the project-format contract changes, and keep the fixture passing in both test suites.
