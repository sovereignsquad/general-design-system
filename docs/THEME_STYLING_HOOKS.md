# Theme Styling Hooks

GDS themes its surfaces through **GDS-owned styling hooks**, not vendor-internal
class names. This decouples the styling contract from the engine: a vendor class
rename can't break GDS theming, and the public CSS surface is enforced by
`verify:css-boundary` (see [`docs/BOUNDARY_CONTRACT.md`](BOUNDARY_CONTRACT.md)).

## How hooks are attached

GDS-owned classes are attached **globally, in one place** — the theme's
`components.<Component>.classNames` config (`packages/gds-theme/src/theme.ts`).
Mantine lands the class on the component's element (by slot) for every instance,
under the base theme and every preset (preset merges preserve base `classNames`).
The published stylesheet then keys on the GDS class.

| Hook | Surface | Attached via |
|------|---------|--------------|
| `.gds-paper` | `Paper` root | `theme.components.Paper.classNames.root` |
| `.gds-card` | `Card` root | `theme.components.Card.classNames.root` |
| `.gds-alert` | `Alert` root | `theme.components.Alert.classNames.root` |
| `.gds-code` | `Code` root | `theme.components.Code.classNames.root` |
| `[data-gds-overlay-surface]` | overlay/dropdown surface | overlay rule (#342) |
| `[data-gds-fixed-tone]` | any element a preset rule repaints | set by the consumer; every preset-gated rule excludes it via `:where(:not(…))` (#724) |

## Opting one element out of preset theming

`[data-gds-fixed-tone]` is the one hook consumers set themselves. Every rule gated on
`html[data-gds-theme-preset]` (outside the forced-colors and reduced-motion blocks, and
excluding `body`) carries `:where(:not([data-gds-fixed-tone]))` on its subject, at zero
specificity, so the element keeps its own styling and nothing else in the cascade moves.
Element-level, not inherited. Contract and test: `THEME_GOVERNANCE.md`, "Opting one element
out of the preset repaint".

Release status: `data-gds-fixed-tone` first ships in 6.13.0; it is not in 6.7.0 or any earlier
release. A consumer on 6.7.0 or earlier has no element-level opt-out.

It is the sanctioned alternative to `!important` against a preset rule. The rules for a
consumer's own stylesheets (element selectors, `!important`, assigning `--mantine-*` variables,
the page background, `color-scheme` and z-index) are in
[`SAFE_STYLING.md`, Global CSS in a GDS app](SAFE_STYLING.md#global-css-in-a-gds-app).

## Migrating a selector off the vendor class

The surface group above is migrated. Remaining `.mantine-*` selectors in
`styles.css` are frozen in `boundary/public-css-allowlist.json` and migrate
incrementally — each migration is a ratchet-down the gate enforces:

1. Add a GDS class via `theme.components.<X>.classNames.<slot>` (this lands it on
   the same element the `.mantine-X-slot` selector targets — so the rule applies
   identically and there is **no visual change**).
2. Rename the selector in `styles.css` (`.mantine-X-slot` → `.gds-<x>`).
3. Verify parity: `npm run verify:theme-trust-runtime && npm run verify:forced-colors-runtime`.
4. Shrink the baseline: `node scripts/verify-css-boundary.mjs --write` and review the diff.

The CSS-boundary gate guarantees the vendor-selector surface only ever shrinks
deliberately, never grows by accident.

## Declared card paint: `--gds-vibe-card`

The preset runtime sets `--gds-vibe-card` on `<html>` only for a preset and scheme whose declared surface is opaque (#865). The `.gds-card`/`.gds-paper` rules, the dark `Popover` dropdown and the Mantine `Card` root read `var(--gds-vibe-card, <previous paint>)`, so a preset gets a flat card from data with no preset-id selector. It is reset inside `data-gds-owned-contrast` and `data-gds-local-contrast` surfaces and set to `Canvas` under forced colours. Switching to a preset without an opaque surface removes it.

## Identity tokens the hooks read

A preset's typography, layout and surface axes emit these variables; `resolveGdsAxisTokens` is the
only writer, and `GdsVibeThemeScope` scopes them for a nested preview. Each row is used for the
surface named; set the axis on the preset rather than the variable on an element. The value
ranges and defaults are in [`THEME_GOVERNANCE.md`](../THEME_GOVERNANCE.md).

| Token | Used for |
| --- | --- |
| `--gds-font-family-body` | Used for body text face of every component |
| `--gds-font-family-display` | Used for heading face read by `Title` |
| `--gds-font-family-mono` | Used for code and numeric face read by `Code` |
| `--gds-type-heading-transform` | Used for letter casing applied to `Title` |
| `--gds-type-heading-tracking` | Used for letter spacing applied to `Title` |
| `--gds-type-heading-weight` | Used for font weight applied to `Title` when a theme declares one |
| `--gds-type-heading-style` | Used for italic slant applied to `Title` |
| `--gds-type-label-transform` | Used for letter casing applied to input labels and accordion controls |
| `--gds-type-label-tracking` | Used for letter spacing applied to input labels and accordion controls |
| `--gds-type-label-weight` | Used for font weight applied to input labels and accordion controls |
| `--gds-type-label-style` | Used for italic slant applied to input labels and accordion controls |
| `--gds-type-button-transform` | Used for letter casing applied to the `Button` label |
| `--gds-type-button-tracking` | Used for letter spacing applied to the `Button` label |
| `--gds-type-button-weight` | Used for font weight applied to the `Button` label |
| `--gds-type-button-style` | Used for italic slant applied to the `Button` label |
| `--gds-type-overline-transform` | Used for letter casing applied to `data-gds-text-role="overline"` captions |
| `--gds-type-overline-tracking` | Used for letter spacing applied to overline captions |
| `--gds-type-overline-weight` | Used for font weight applied to overline captions |
| `--gds-type-overline-style` | Used for italic slant applied to overline captions |
| `--gds-layout-side-rail-width` | Used for width of the contents rail in `ArticleShell` and `DocsPageShell` |
| `--gds-layout-reading-max-width` | Used for maximum line length of the `ArticleShell` reading column |
| `--gds-stroke-width` | Used for border width of bordered `Card` and `Paper`, default inputs, disclosure items and the card header rule |
| `--gds-stroke-width-control` | Used for border width of `Button` |
| `--gds-stroke-style` | Used for border style (solid, dashed or dotted) of the same surfaces as `--gds-stroke-width` |
| `--gds-surface-stripe-block-start` | Used for height of the accent stripe along the top edge of a `Card` |
| `--gds-surface-stripe-inline-start` | Used for width of the accent stripe along the start edge of a `Card` |
| `--gds-surface-header-fill` | Used for background of a `data-gds-card-header` section |
| `--gds-surface-header-rule-width` | Used for stroke under a `data-gds-card-header` section |
| `--gds-disclosure-edge-width` | Used for outer border of a boxed or separated `Accordion` item |
| `--gds-disclosure-rule-width` | Used for rule under each `Accordion` item |
| `--gds-disclosure-joined-edge-width` | Used for top border of an `Accordion` item that follows another |
| `--gds-disclosure-gap` | Used for space between separated `Accordion` items |
| `--gds-disclosure-radius` | Used for corner radius of separated `Accordion` items |
