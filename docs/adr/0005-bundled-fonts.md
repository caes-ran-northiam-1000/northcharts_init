# ADR 0005: System font stack for v1

Status: Accepted

## Context

Custom fonts need licence checks and must be embedded in exports to keep output stable.
Neither is in scope for the first release.

## Decision

v1 uses a system font stack (`system-ui`, Segoe UI, Roboto, Arial, sans-serif). Charts name
these families in their SVG attributes. Exports therefore use the viewer's system fonts, which
is acceptable for the personal release. Bundled, licensed fonts with embedding are planned for the
next release, when licence checks are in place.

## Consequences

Exported text can differ slightly across operating systems. This is documented in the user guide.
