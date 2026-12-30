# ADR 0003: PDF export with jsPDF and svg2pdf.js

Status: Accepted

## Context

PDF export needs vector output, selectable text, and predictable page sizes. The candidates were
jsPDF with svg2pdf.js (rendering in the browser) and a server-side renderer.

## Decision

Use jsPDF 2.x with svg2pdf.js 2.x. The browser renders the same SVG that the editor shows, into a
one-page PDF sized to the artefact. This keeps preview, PNG, and PDF consistent and avoids a
headless browser on the server.

The server-side option is kept as a fallback if the browser option fails on real data.

## Benchmark status

Representative artefacts (pie, bars, line, area, KPI, table) are exported in the Playwright
suite. The suite checks that each PDF starts with the PDF header, has one page, and contains
text. Rendering quality is reviewed by eye before each release.

## Known limits

- Text uses the standard PDF fonts (Helvetica family). System fonts named in the chart styling
  are substituted, so PDF typography can differ slightly from the on-screen chart (see ADR 0005).
- Each PDF contains one artefact. Multi-page documents arrive with the composition canvas.
