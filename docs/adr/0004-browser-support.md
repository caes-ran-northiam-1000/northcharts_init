# ADR 0004: Browser support

Status: Accepted

## Decision

Support the current and previous major versions of Chrome, Edge, Firefox, and Safari on desktop.
The editor uses standard APIs only: `fetch`, `Blob`, `URL.createObjectURL`, canvas 2D, and
`XMLSerializer`. Features that depend on newer APIs must have a fallback.

Mobile layouts are not a target for the editor. The project list and read-only views should
remain usable on narrow screens.

## Consequences

The project avoids bundling polyfills. Testing covers Chromium and Firefox before each release.
