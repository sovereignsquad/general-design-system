# Accessibility floor

Minimums no GDS theme may cross, checked by `npm run verify:a11y-floor` across every built-in
preset (`getGdsVibeThemes()`) in both colour schemes.

**Scope.** The gate evaluates built-in presets only. `auditGdsAccessibilityFloor()` takes no
argument, so a consumer's brand theme is never an input to it. `validateGdsAccessibilityFloor()`
evaluates the rules against one token map, which can be a consumer's own `--gds-*` values.

**Severity.** Each finding carries a severity (`GdsFloorSeverity`). A `violation` fails the
build. A `report` is printed on every run and never fails the build: it marks a measurement that
is not enforced yet. Severity is set per finding inside each rule's `evaluate`, and
`GdsFloorRule` does not declare it, so this page does not list it per rule;
`npm run verify:a11y-floor` prints report findings grouped by rule.

This file is GENERATED from `packages/gds-theme/src/accessibility-floor.ts`. A floor described
differently from how it is checked is a floor nobody can rely on — run `npm run docs:a11y-floor`.

## Rules (21)

- **focus-ring-min-width** (reaction axis, 2.4.11 Focus Appearance (AA)) — Below 2px a focus ring is not reliably visible, and a keyboard user has no other indication of where they are.
- **focus-ring-is-not-removed** (reaction axis, 2.4.7 Focus Visible (AA)) — A theme must not be able to erase focus indication by setting the ring to none or transparent, directly or through a var() reference, or by pointing it at a role that does not exist. `--gds-focus-ring-color`, with `--gds-focus-ring-width`, `-offset` and `-style`, is the canonical focus role that every GDS focus indicator renders; its colour is held to 3:1 on the page and on the card by the contrast report.
- **control-height-min-target** (density axis, 2.5.5 Target Size (AAA) / 2.5.8 Target Size Minimum (AA)) — A primary control smaller than 44px is unpleasant to hit on a phone and fails the stricter target-size guidance GDS holds itself to.
- **body-line-height-min** (type axis, 1.4.12 Text Spacing (AA)) — Body text below 1.5 line-height is materially harder to read for users with dyslexia or low vision.
- **motion-duration-bounded** (motion axis, 2.2.2 Pause, Stop, Hide (A)) — A transition longer than two seconds is an animation the user cannot skip.
- **reduced-motion-not-overridden** (motion axis, 2.3.3 Animation from Interactions (AAA)) — A theme may make motion calmer than the user asked for; it may never make it louder.
- **badge-tone-pairs-legible** (color axis, 1.4.3 Contrast (Minimum) (AA)) — A status badge is often the only signal that something needs attention, so an illegible one is a functional failure rather than a cosmetic one.
- **state-role-surface-contrast** (color axis, 1.4.11 Non-text Contrast (AA)) — State colours paint meters, chart series, dots and borders, and state text reads as body copy, so both have to be seen on the page and the card.
- **brand-fill-not-text-colour** (color axis, 1.4.11 Non-text Contrast (AA)) — A primary control or info badge filled with the body text colour reads as text, not as a control.
- **surface-hierarchy-legible** (color axis, 1.4.3 Contrast (Minimum) (AA); 1.4.11 Non-text Contrast (AA)) — Text on the sidebar and on raised panels is still text, and a strong border exists to be seen.
- **nav-states-legible** (color axis, 1.4.3 Contrast (Minimum) (AA); 1.4.11 Non-text Contrast (AA)) — The active navigation item is where the user is; its label must be readable and its indicator visible against the sidebar.
- **message-bubbles-legible** (color axis, 1.4.3 Contrast (Minimum) (AA)) — A message bubble is the content of a conversation; its text must be readable for both sides.
- **surface-separation** (color axis, 1.4.11 Non-text Contrast (AA), informative: a surface is not a UI component) — A sidebar whose fill matches both the page and the card (CIE76 below 2.3, a just-noticeable difference) is told apart only by its border. Reported, not enforced: in light schemes a darker sidebar would take muted text below 4.5:1, so most presets keep a two-level fill and rely on borders and elevation.
- **dark-card-separation** (color axis, 1.4.11 Non-text Contrast (AA)) — In a dark scheme a card must stand off the page: its fill at least 1.2:1 from the canvas, or its border at least 3:1 against it. Below both, cards and page read as one washed-out surface.
- **chart-roles-legible** (color axis, 1.4.11 Non-text Contrast (AA); 1.4.3 Contrast (Minimum) (AA)) — A chart series that fades into the card cannot be read or told apart, and axis labels are text.
- **primary-cta-text-contrast** (color axis, 1.4.3 Contrast (Minimum) (AA)) — The filled primary button is used for a page's main action: it paints `--gds-action-fill-fg` on `--gds-vibe-primary`, and its label is normal-weight text.
- **action-fill-separation** (color axis, 1.4.11 Non-text Contrast (AA)) — A filled button or accent mark that matches the page or card it sits on cannot be told apart from it.
- **action-gradient-text-contrast** (color axis, 1.4.3 Contrast (Minimum) (AA)) — A gradient button fill carries a normal-weight label across its whole width, so every stop must clear 4.5:1.
- **ai-accent-text-contrast** (color axis, 1.4.3 Contrast (Minimum) (AA)) — The reserved ai.accent role is a non-text, sub-brand identity colour — the Linen handoff's Scout orange, #ff6b35 — never a general text or action fill. White on it measures 2.84:1, clearing neither AA text threshold. This rule measures and prints that number every run so it stays derived, never retyped as prose, without treating a non-text lane as a text-contrast failure it never claimed to pass.
- **outline-accent-text-contrast** (color axis, 1.4.3 Contrast (Minimum) (AA)) — SemanticButton's `outline-accent` intent renders `--gds-brand-accent-action` as its label and stroke on the page.
- **disabled-control-still-distinguishable** (color axis, 1.4.1 Use of Color (A)) — A disabled control whose text and background are the same value is invisible rather than merely muted.

## What is not here

General colour-pair contrast is scored by `createGdsThemeAccessibilityReport()` across every
built-in preset and scheme, and the floor adopts its blocking findings rather than re-measuring
them. A second contrast implementation could disagree with the first, and two accessibility
verdicts on one pair is worse than one. The colour-axis rules above measure pairs that report
does not score.

Rules needing real rendered geometry belong to the runtime harness rather than this token-level
gate. A rule that cannot be evaluated is worse than a missing rule, because it looks like
coverage.
