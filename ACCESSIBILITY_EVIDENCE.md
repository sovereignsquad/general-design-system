# Accessibility Evidence

GDS ships accessibility evidence as a release contract, not as optional prose.

Scope: the accessibility evidence each stable pattern record publishes. Per-component keyboard and screen-reader behaviour is in [docs/ACCESSIBILITY_PER_COMPONENT.md](docs/ACCESSIBILITY_PER_COMPONENT.md); the theme-level floor is in [docs/ACCESSIBILITY_FLOOR.md](docs/ACCESSIBILITY_FLOOR.md).

## What Every Stable Pattern Must Publish

Each stable pattern record must include:

- owner
- update date
- evidence source
- keyboard behavior
- visible focus behavior
- screen-reader semantics and announcements
- WCAG mappings
- assistive-technology and browser status rows
- known limitations, when present
- recovery guidance

The package-native helper surface is exported from `@sovereignsquad/gds-core`:

- `createGdsAccessibilityEvidenceIndex(...)`
- `getGdsAccessibilityEvidence(...)`
- `getGdsAccessibilityEvidenceSummary(...)`
- `validateGdsAccessibilityEvidence(...)`

The official docs site renders the current registry on:

- `/coverage`
- `/api`
- `/governance`

## WCAG Mapping Policy

The current baseline is mandatory for every stable record:

- `1.3.1` Info and Relationships
- `1.4.3` Contrast (Minimum)
- `2.1.1` Keyboard
- `2.4.7` Focus Visible
- `4.1.2` Name, Role, Value

Additional criteria may be added where a pattern needs them, but these five are non-optional.

## AT / Browser Matrix

Each entry has one screen-reader row per target environment:

- VoiceOver + Safari on iOS
- VoiceOver + Safari on macOS
- NVDA + Chrome on Windows

No screen-reader testing has been recorded yet, so every row has status `not-tested` and no `verifiedAt` date. A row moves to `verified`, `partial` or `known-limitation` only when a person runs the test, and it then carries the date of that test. The entry-level status and `updatedAt` describe the automated release checks (contrast, forced colours, keyboard-reachable regions, headings and links); `updatedAt` is the current release's date from `CHANGELOG.md`.

Known limitations must stay visible in the registry. They are not allowed to hide behind vague “supported by browser defaults” wording.

## Error Text Contrast

Error text reads `--gds-text-danger` from `@sovereignsquad/gds-theme/styles.css`, which is also Mantine's error colour (`--mantine-color-error`). It is Mantine `red.9` in light and `red.2` in dark. `packages/gds-theme/src/error-text-contrast.test.ts` holds it at 4.5:1 or better on the canvas, page, surface, card, raised and sidebar roles and the preset canvas and surface colours, in every preset and in both colour schemes, and fails if component text uses a raw red step. Card gradients and tinted fills that a consumer adds are not measured. `--gds-state-danger` stays the colour for state fills and borders. `verify:invalid-field-border-runtime` holds it at 3:1 or better as the border of an invalid field, against the field or, for a checkbox, radio or switch, against the preset canvas, in every preset and in both colour schemes.

## Verification

Run:

```bash
npm run verify:accessibility-evidence
npm run verify:release
```

The gate fails when:

- a stable pattern has no evidence record
- required fields are missing
- required WCAG mappings are absent
- AT/browser rows are missing
- a tested AT/browser row has no `verifiedAt` date, or a `not-tested` row has one
- evidence is stale but not marked expired
- a known limitation has no owner or recovery path
