# ADR 0002: SVG rendering through React components

Status: Accepted

## Context

Charts must look identical in the editor, in exports, and in tests. They must be styled
per element, described to screen readers, and exported as vector files.

## Decision

Each artefact is a pure function from data, style, and size to an SVG element tree built with
React. Geometry is computed by plain functions in `artefacts/geometry.ts`, so there is no
hidden state. Exports serialise the same SVG that the preview displays.

Every SVG carries `<title>` and `<desc>` elements, so the text alternative survives export.
Fonts are named by family in attributes, so exports render the same wherever they are opened.

## Consequences

- Preview and export cannot drift apart.
- SVG performs poorly beyond roughly 10,000 elements. Limits in `packages/limits/limits.json`
  keep charts below that. A canvas fallback is deferred until measurement shows a need.
- Rendering is deterministic, which makes snapshot tests reliable.
