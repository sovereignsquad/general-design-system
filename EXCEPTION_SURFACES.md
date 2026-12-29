# Surfaces With an External Runtime

Status: Active SSOT
Version: 7.14.0
Last updated: 2026-10-01

This document defines how GDS and an external runtime (a chart library, a map engine, a camera, a game canvas) share one surface. It grants no exception: the [Full Alignment Rule](GOVERNANCE_AND_ADOPTION.md#full-alignment-rule) applies to every file around the runtime, and `gds-compliance check` reads them all.

The runtime draws its own content. The client supplies data and configuration to it, takes every colour and size it passes from a GDS export, and renders the frame, the states and the controls with GDS parts. When the GDS part for a runtime is missing something, open a GDS issue.

## Creator canvas styled from stored data

A creator landing page or report whose CSS comes from stored data renders its canvas through `CreatorThemeBoundary` from `@sovereignsquad/gds-core`. Stored CSS is user content, so the check does not read it. The boundary wraps its children in `[data-gds-creator-theme="<scopeId>"]` and injects the CSS only when `validateCreatorCss` reports no error; on an error it renders `CreatorThemeDiagnostics` in the page instead of the styles, and it always renders the children. It does not evaluate `requiredVisibleSelectors` and has no contrast check. Canvas rules: [THEME_GOVERNANCE.md](THEME_GOVERNANCE.md).

- The GDS shell, navigation, consent, legal, recovery and error states stay outside the canvas.
- Never write creator values to `:root`, `html`, `body` or `document.documentElement`, and never inject creator CSS as an unscoped style element.
- Test the route with stored CSS applied: consent, privacy and terms controls stay visible and operable, focus indicators stay visible, text meets WCAG AA contrast, and `runGdsAxeScan` passes. Test it again when `validateCreatorCss` reports an error.
- Record `validateCreatorCss` issues per page and owner, de-duplicated, because `onDiagnostics` runs on every render.

## Chart surfaces

The GDS does not own chart engines or data fetching, but it now owns the canonical chart containment path through `ChartTokenPanel` and the reporting composition path through `ReportingSection`.

It owns:

- chart container framing through `ChartTokenPanel`
- surrounding page rhythm through `ReportingSection`
- period/scope control placement through `PeriodSelector`
- source/freshness/confidence disclosure through `EvidencePanel`
- loading, empty, error, below-threshold, partial, stale, filtered, and permission-limited states
- summary-before-chart priority on mobile
- non-color-only legend placement and GDS token mapping
- accessible table fallback placement
- retry/action slot presentation around analytics panels

It does not own:

- chart library runtime
- data fetching or storage
- retries/timeouts
- timezone calculation
- export file generation

External chart libraries or embeds are valid only when wrapped in the sanctioned chart/reporting contract; colours come from the `--gds-chart-*` tokens.

## Map surfaces

The GDS does not currently own third-party map engines, but it now owns the canonical containment surface through `MapPanel`.

It does own:

- surrounding shell/layout integration
- empty, blocked, and attribution framing
- side-panel, filter, and detail-card consistency around map views
- map/embed header chrome, actions, and fallback states through `MapPanel`

## Embed surfaces

The GDS does not currently own third-party embed runtimes, but it does own the host containment pattern for sanctioned embeds.

It does own:

- host-shell framing
- loading/error/permission handling
- accessibility affordances such as labels and fallback links
- map and iframe containment through `MapPanel`

## Hardware-adjacent capture surfaces

The GDS does not own hardware capture runtimes such as browser camera preview or device-specific media pipelines.

It does own:

- surrounding staged public flow through `PublicFlowShell`
- consent, review, share, and recovery shell structure
- deterministic action ordering and state semantics

Only the live preview belongs to the hardware runtime; everything around it is GDS.

## Playback and kiosk surfaces

The GDS does not own media sourcing, scheduling, or product-specific playback engines.

It does own:

- fullscreen, embedded, and kiosk playback framing through `PlaybackSurface`
- loading, empty, error, and degraded states
- lightweight control and status lanes

## Output that loads no stylesheet

Offline HTML reports, certificates, email and social images cannot read a CSS variable. Generate them from GDS exports (`getGdsVibeThemeCssVariables`, `resolveGdsVibeTheme`) at build or render time, and do not type the values. An export that is missing for such an output is a GDS issue.

Provider-branded sign-in controls render through `SocialAuthButtons`, with the policy declared under `compliance.identityProviderBranding`.
