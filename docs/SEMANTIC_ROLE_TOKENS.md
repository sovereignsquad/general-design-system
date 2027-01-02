# Default Semantic-Role Token Layer

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-11-13

GDS components speak in **semantic roles** — `var(--gds-bg-surface)`, `var(--gds-text-body)`, `var(--gds-border-card)` — not raw Mantine ramps. Historically those role variables were only *defined* by `createBrandTheme(...)`; the base `gdsTheme` left them undefined, so every component fell back to a per-call-site guess (`--gds-bg-surface` resolved to `#eee` in one place, `white` in another, `gray-1` in a third). That made the default theme's surfaces inconsistent and made a guaranteed contrast contract impossible (issue #451).

This layer fixes that: **`@sovereignsquad/gds-theme/styles.css` now defines the canonical structural roles at `:root`** as the default token layer, so a component reads one governed value regardless of where it's used.

## The default role values

Defined once in `:root` (light / dark via CSS `light-dark()`), matching the contrast-gated `default` theme palette:

| Role variable | Light | Dark | Purpose |
|---|---|---|---|
| `--gds-bg-canvas` / `--gds-bg-page` | `#f8fafc` | `#0f172a` | Page colour role, used for contrast checks; not painted (see below) |
| `--gds-bg-surface` / `--gds-bg-card` | `#ffffff` | `#1e293b` | Card / raised surface |
| `--gds-bg-inverse` | `#111827` | `#111827` | Inverse/emphasis surface (dark in both schemes) |
| `--gds-border-card` | `#e2e8f0` | `#334155` | Subtle card border (decorative) |
| `--gds-text-body` / `--gds-text-primary` | `#111827` | `#f8fafc` | Body / primary text |
| `--gds-text-meta` / `--gds-text-secondary` | `#64748b` | `#cbd5e1` | Meta / secondary text |
| `--gds-text-on-inverse` | `#f8fafc` | `#f8fafc` | Text on an inverse surface |
| `--gds-text-link` | `#1d4ed8` | `#93c5fd` | `GdsProse` links outside presets; a preset paints anchors with `--gds-vibe-link`, scored at 4.5:1 on page and card |
| `--gds-text-danger` | Mantine `red.9` | Mantine `red.2` | Error text, 4.5:1 on every surface role in every preset; declared in `styles.css` |
| `--gds-bg-brand` | theme | theme | Used for an area in the brand colour, at least 3:1 off the page and the card |
| `--gds-text-on-brand` | theme | theme | Used for text on `--gds-bg-brand`, 4.5:1 |
| `--gds-inverse-action` / `--gds-inverse-action-fg` | theme | theme | Used for a brand-coloured control on `--gds-bg-inverse`, at least 3:1 off it, and its label, 4.5:1 |

The brand fill roles are derived per theme and scheme by `emitBrandFillCssVariables`: from a preset's action colour, or from the primary role of a brand theme. The colour is moved only as far as the contrast needs. `brand-fill-roles.test.ts` measures every preset in light and dark.

No provider or shell paints these page roles onto the page: neither `GdsProvider` nor any shell reads `--gds-bg-canvas` or `--gds-bg-page` for the page background. Outside presets the page canvas is `--mantine-color-body`, painted by the `GdsProvider` wrapper and shared with `Paper`, `Card` and modal surfaces; presets paint `body` from `--gds-vibe-canvas`. Components and contrast checks read these roles as the page colour. Consumer rules for the page background are in [`SAFE_STYLING.md`, Global CSS in a GDS app](SAFE_STYLING.md#global-css-in-a-gds-app).

The [Amanoba appendix in `THEME_GOVERNANCE.md`](../THEME_GOVERNANCE.md#appendix-amanoba-dark-shell--yellow-cta) is the worked example of a dark-only product measuring brand text against these values.

### Mantine text variables

`c="dimmed"`, `MetadataText`, Mantine input descriptions and input sections read `--mantine-color-dimmed`; body text reads `--mantine-color-text`. `styles.css` binds both:

| Lane | `--mantine-color-dimmed` | `--mantine-color-text` |
|---|---|---|
| No theme preset (`gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, `createPublicBrandTheme`, `createBrandTheme`) | `--gds-text-secondary` | `--gds-text-primary` |
| Theme preset (`data-gds-theme-preset`) | `--gds-vibe-muted` | `--gds-vibe-text` |
| Forced colours, no preset | `GrayText` | `CanvasText` |

The binding is declared on `body` and on the `GdsProvider` scope, so a theme's `--gds-text-*` values apply inside the provider. Content portalled to `body` (modals, drawers, dropdowns) reads the values the provider writes on the root element. Do not redefine `--mantine-*` variables: change the role, or pass the page colour.

`verify:token-contrast-scoring` scores primary and secondary text on the surfaces each lane paints, and `verify:default-lane-axis-runtime` measures the rendered text. Both fail below 4.5:1 and print the ratios.

### A page colour outside the roles

The default roles are contrast-checked against the default surfaces, not against a page colour a product paints itself. Plain `gdsTheme` on such a page is not covered. Pass the colour to `createPublicBrandTheme`:

```ts
import { createPublicBrandTheme } from '@sovereignsquad/gds-theme/client';

// A string is the light page; { light, dark } sets both.
export const theme = createPublicBrandTheme({ canvas: '#f7f5ef' });
```

The factory darkens the light-scheme text roles (lightens the dark-scheme ones) until each reaches 4.5:1 on the colour, emits them with `--gds-bg-page` and `--gds-bg-canvas`, and throws when the colour has the wrong polarity or cannot be met. It does not paint the page. `createBrandTheme` checks `text.secondary` against the brand's own page colour.

### Focus role (#769)

`--gds-focus-ring-color`, with `--gds-focus-ring-width`, `--gds-focus-ring-offset` and `--gds-focus-ring-style`, is the canonical focus role. Every GDS focus indicator renders it: the global keyboard ring, the preset input focus border and halo, the guided-tour buttons, the `GdsDataTable` focused cell, the `GdsMap` selected marker and the safe-style `focus` border. The same four are used for a focus indicator a product styles itself.

- The tokens come from the reaction axis (`axes.reaction.focusRing`). By default `colorRole` is `vibe-focus`, so `--gds-focus-ring-color` is `var(--gds-vibe-focus)`, the body text colour. A theme can point `colorRole` at another role; `focus-ring` selects `--gds-focus-ring`, the accent action colour.
- `styles.css` declares the defaults at `:root` (the `gds:axis-defaults` block, generated from `GDS_DEFAULT_FOCUS_RING`), so the ring exists before hydration and with no preset.
- The contrast report holds the resolved role, and the accent `--gds-focus-ring`, to 3:1 on `--gds-bg-page` and `--gds-bg-card` for every preset in both schemes. The accessibility floor fails a role that resolves to `transparent` or to a token that does not exist.
- Under forced colours the role maps to `Highlight`.
- The preset input focus border is `!important` and outranks every preset resting input border, so a preset that forces its own input border (cosmic dark) still shows the focus role.

### The default layer follows the CSS `color-scheme` property

The values above are `light-dark()` declarations. `light-dark()` resolves against the CSS `color-scheme` of the element that reads the variable, and Mantine binds `color-scheme` on `:root` to `data-mantine-color-scheme`, which `GdsProvider` writes. A consumer `color-scheme` declaration therefore flips every `light-dark()` value inside its scope regardless of the provider's scheme, while Mantine's own `--mantine-color-*` variables keep following the attribute; the page renders half in each scheme. GDS declares no `color-scheme` of its own, and consumers declare none: use the [`THEME_GOVERNANCE.md`, Colour scheme](../THEME_GOVERNANCE.md#colour-scheme) recipes for the scheme a product needs.

- Follow `color-scheme`: every `light-dark()` value in the `:root` layer of `packages/gds-theme/styles.css` (the roles in the table above with different light and dark values, and the default `--gds-vibe-danger`, `--gds-vibe-warning` and `--gds-vibe-success`), the governed `light` variant tint that `GdsProvider` applies to every theme, and lane styles written with `light-dark()` such as `gdsDarkPublicTheme`'s surfaces.
- Do not follow it: brand values from `theme.other.gdsCssVariables` (resolved per scheme by `GdsProvider` in JS), preset values written by `useGdsThemePresetState`, and Mantine's scheme variables.

### Scope — structural roles only

This layer defines the **structural contract roles** (backgrounds, text, border, on-inverse) — the ones the issue names (`bg`/`surface`/`on-*`/`border`) and the ones the readability contract depends on. It does **not** define the remaining **decorative** roles (`--gds-price`, `--gds-support`, …) at the default layer, when **no preset is active**; those stay **brand/preset-driven**.

The brand and state roles do have defaults (#968), in the generated `gds:brand-defaults` block: `--gds-brand-primary`, `--gds-brand-accent`, `--gds-brand-accent-action` (each with `-fg`) and `--gds-state-success`/`-warning`/`-danger`/`-info`, from `getGdsDefaultLaneCssVariables()`, which returns the `default` preset's roles. Presets and `createBrandTheme` override every one of them inline. In a lane without a preset, controls that used to fall back to `--gds-vibe-primary` or Mantine's primary colour now paint the default preset's brand primary.

### Brand primary and state info are a readable grey, never the body text colour (#970)

A primary control or info badge filled with the body text colour reads as text. Every preset therefore paints `--gds-brand-primary` and `--gds-state-info` with `deriveGdsReadableGrey()`: the preset's muted text colour at 4.5:1 on the card, and in dark the same grey lifted only until it clears 4.5:1 on the dark card (the `default` preset: `#64748b` and `rgb(154, 164, 179)`). Hand-authored lanes keep their values unless one equals the body text colour; `applyGdsGreyWhenText()` replaces those (`ochre`, and `harbor` in dark; `harbor` light keeps its navy). The badge and chart pairs are derived from the result. `createBrandTheme(...)` keeps the brand colours it is given. The accessibility-floor rule `brand-fill-not-text-colour` fails any preset where either role equals the body text colour.

`--gds-focus-ring` (#765) and the badge roles `--gds-badge-*` (#968) are defaulted too, because components read them without a fallback and render broken without them. With no value, a badge painted with no background colour and the inherited text colour. Both are generated into `packages/gds-theme/styles.css` (the `gds:axis-defaults` and `gds:badge-defaults` blocks, by `npm run tokens:axis-css`), the badge roles from `getGdsDefaultLaneCssVariables()`. Each badge role is a background/foreground pair derived and contrast-checked together, so it holds 4.5:1 on any surface. Presets and brand themes override both, as with every role here. The chart roles `--gds-chart-*` (#954) follow the same pattern in a `gds:chart-defaults` block; see [CHART_TOKENS.md](CHART_TOKENS.md).

`MeaningBadge` `validation` paints `--gds-badge-validation` with `--gds-badge-validation-fg` (#964), falling back to the solid success pair. Presets and brand themes set the fill to their success colour and derive the foreground at 4.5:1. A theme or stylesheet that sets the fill sets the foreground with it; `badge-tone-pairs-legible` measures the pair.

No default brand-accent text role exists. `--gds-brand-accent` is undefined at this layer, `createPublicBrandTheme` emits no `--gds-*` roles, and `createBrandTheme` emits `--gds-brand-accent` as its input and `--gds-brand-accent-action` as that colour at 4.5:1 on the page and card (role and five-colour forms). Use [`checkGdsContrast`](CONTRAST_CHECKER.md#brand-text-on-role-surfaces) for the brand-coloured text, measured against these surfaces in each scheme the product renders.

### Button variants keep their emphasis under every preset (#977)

Under a theme preset, only a filled button takes the preset fill. `light`, `outline`, `subtle` and `default` keep their own treatment, so a page has one primary action and the rest read as secondary. `getGdsVibeThemeCssVariables` derives the fill colours and their label colours per preset and scheme:

- `--gds-vibe-primary` and `--gds-vibe-accent` are the brand's primary and accent, moved toward white (dark) or black (light) only as far as needed to stand 3:1 off the canvas and the card (WCAG 1.4.11). The atmosphere lane of `tokens/gds.tokens.json` still publishes the brand's own values; these are what renders.
- `--gds-action-fill-fg` is the foreground on a `--gds-vibe-primary` fill: white or black, whichever reaches 4.5:1. Filled buttons, the active `GdsSegmentedControl` segment and the checked checkbox tick use it, and fall back to white when it is unset. A consumer that sets `--gds-vibe-primary` outside a preset sets this role too; `pickGdsAutoForeground` computes it. A preset may supply its own per scheme with `actionFillFg` in its vibe definition; the floor rejects a value below 4.5:1.
- `--gds-action-outline` is the outline button's border: the fill colour, pushed to 4.5:1 on the canvas and the card. Use it for a primary-coloured stroke on the page. Outline and subtle labels use `--gds-vibe-text`, which holds 4.5:1 on every surface a button can sit on, gradients and glows included.
- A filled red button paints the solid danger badge pair (`--gds-badge-solid-danger` and its `-fg`). Light red keeps the light variant.
- A preset may declare `actionGradient` for one scheme; filled buttons then paint `--gds-vibe-action-gradient` with `--gds-vibe-action-gradient-fg`. Every stop must reach 4.5:1 against the label. Cosmic dark is the only preset that declares one.

The accessibility floor enforces each pairing for every preset and scheme (`primary-cta-text-contrast`, `action-fill-separation`, `action-gradient-text-contrast`, `outline-accent-text-contrast`), and `verify:button-variants-runtime` measures the rendered buttons in a browser.

### Surface hierarchy: sidebar, raised and border roles (#951)

Every preset, both hand-authored lanes and `createBrandTheme(...)` emit four more roles (with `-dark` pairs), from `emitSurfaceHierarchyCssVariables()`:

| Role | Value |
|---|---|
| `--gds-bg-sidebar` | The app shell composited opaque over the page: the colour the navbar paints there. The page itself in a lane with no shell colour (`createBrandTheme(...)`). |
| `--gds-bg-raised` | The card in light; in dark, the card lifted until it is `GDS_SURFACE_STEP_MIN` (1.05:1) above it. |
| `--gds-border-subtle` | The card border composited opaque over the card. |
| `--gds-border-strong` | The subtle border pushed to 3:1 on the card (WCAG 1.4.11). |

Navigation state roles (#955), from the same emitter, measured against the sidebar: `--gds-nav-active-bg` (brand accent at 14% over the sidebar), `--gds-nav-active-fg` (body text at 4.5:1 on it), `--gds-nav-active-indicator` (brand accent at 3:1 on the sidebar and on the active background) and `--gds-nav-hover-bg` (body text at 6% over the sidebar). Lanes without a preset read the `default` preset's values, with `--gds-bg-sidebar`, from the `gds:brand-defaults` block.

`harbor` and `ochre` take their shell from `GDS_CLASS_USA_SHELL` and `GDS_GOLD_ATHLETE_SHELL`, which their presets also read, so both paths emit identical roles. The navbar gradient ends on `var(--gds-bg-sidebar, var(--gds-vibe-shell))`; the painted navbar is unchanged (within 2 of 255 per channel, sampled in six presets and schemes).

Gates: the accessibility-floor rule `surface-hierarchy-legible` requires body and meta text at 4.5:1 on the sidebar and raised surfaces and the strong border at 3:1 on the card, for every preset and scheme. `surface-separation` is reported, not enforced: it flags a sidebar within a just-noticeable CIE76 difference (`GDS_SURFACE_JND_DELTA_E`, 2.3) of both the page and the card. In light schemes the page and card are already within about 1.04:1, and a sidebar darker than the page takes meta text below 4.5:1, so most presets have a two-level fill (the sidebar flush with the page or with the card) and separate the third step with `--gds-border-subtle` and elevation. `high-contrast` and the light `partner-discovery` paint page, sidebar and card the same colour; their sidebar is separated by its border only.

### Card surface from the palette (#865)

A preset's declared card surface (`surfaceLight` / `surfaceDark` on `GdsVibeTheme`) is the card when it is opaque: `getGdsVibeCardSurface(vibe, scheme)` returns it when it parses with alpha 1 and `undefined` otherwise. For that scheme it sets `--gds-bg-card` and `--gds-bg-surface`, every tint and foreground derived against them (badge pairs, the readable grey, chart roles), and `--gds-vibe-card`, which makes `.gds-card`, `.gds-paper`, the Mantine `Card` and the dark `Popover` dropdown paint it flat. A translucent surface keeps the previous behaviour: `#ffffff` in light, the canvas mixed 12% toward white in dark, and the surface gradient paint.

- A hand-authored table (`harbor`, `ochre`) may repeat an opaque surface but never contradict it; a different value throws `GdsCardSurfaceError` at construction.
- Owned- and local-contrast surfaces reset `--gds-vibe-card`, so cards inside paint the local surface. Forced colours set it to `Canvas`.
- Changed presets: `high-contrast` dark card `rgb(31, 31, 31)` -> `#000000`, `colorblind-safe` dark card `rgb(39, 48, 59)` -> `#101b28` (lifted to `#1c2633` by #986, dark card separation). Both declare an opaque `#ffffff` light surface, so their light card role stays `#ffffff` and `colorblind-safe` cards now paint flat in both schemes. Every other preset is unchanged.
- A preset with its own per-preset card rule in `styles.css` (the `sunset` to `royal` gradients) should keep its surface translucent; those rules do not read `--gds-vibe-card`.

### Every preset now defines the full role set (badge-system foundation, #485)

As of 4.0.0, every preset defines the full decorative/state/accent role set — not just `harbor`/`ochre`. `harbor` and `ochre` keep their existing hand-authored values (`classUsaSemanticCssVariables`/`goldAthleteSemanticCssVariables` in `packages/gds-theme/src/vibe-themes.ts`); every other registered preset gets them from `deriveVibeSemanticCssVariables()`, mixed from each preset's own `GdsVibeTheme` palette in sRGB (matching the runtime `color-mix(in srgb, ...)`) and pushed toward black/white until each pair clears WCAG AA (normal text) or non-text AA (3:1) against its background — verified for every preset, both modes, in `vibe-themes.test.ts`. Where a preset supplies no state colour, `--gds-state-danger`/`--gds-state-danger-dark` and `--gds-state-warning-dark` are fixed, non-preset-tinted anchors (`#b3261e`/`#f2786f`/`#e0a23c`).

### Supplying state colours

`GdsVibeTheme.states` takes `success`, `warning`, `danger` and `info`, each with a `light` and a `dark` value of `{ base, text? }`. A supplied `base` is emitted verbatim and drives the badge and chart pairs; anything omitted keeps the derivation above. A value that is not a literal colour throws `GdsStateHueError`.

`--gds-state-success-text`, `--gds-state-warning-text`, `--gds-state-danger-text` and `--gds-state-info-text` are used for words that report a state. `--gds-state-{role}-text` is the colour of text in a state: the supplied `text`, or the role moved only as far as 4.5:1 against the card needs. Components never paint text in the raw role. The floor rule `state-role-surface-contrast` requires every role at 3:1 against the page and the card, and every state-text role at 4.5:1 against the card.

This was a deliberate scope decision for the badge-system epic (#484): badges need a real per-preset color everywhere, not a shared fallback chain, so the semantic role gap was closed at the token layer instead of inside the badge components.

## Precedence — presets always win

The `:root` values are the **base layer only**. At runtime, brand and vibe-preset application injects role variables as **inline `:root` styles** (`getGdsVibeThemeCssVariables`, `GdsProvider`), and an inline style always wins over this stylesheet rule. So:

- Base `gdsTheme` → the `:root` defaults above.
- A vibe preset (Theme Lab) → its `--gds-vibe-*` repaint on top; the structural role defaults remain unless the preset overrides them.
- `createBrandTheme(...)` / `harbor` / `ochre` → their full semantic map overrides every role. The map reaches the page through `theme.other.gdsCssVariables` ([`THEME_GOVERNANCE.md`](../THEME_GOVERNANCE.md#themeothergdscssvariables) documents its shape and write targets). Overriding a role does not validate it: [`THEME_GOVERNANCE.md`, `createBrandTheme` contrast scope](../THEME_GOVERNANCE.md#createbrandtheme-contrast-scope) lists which pairs the factory checks.

There is **no regression to existing presets**: because presets override via inline styles, nothing a preset already renders changes.

## The per-token-pair contrast contract

The readable-text role values are **identical to the `default` theme token nodes that `verify:token-contrast-scoring` already hard-gates** (see [`THEME_GOVERNANCE.md`](../THEME_GOVERNANCE.md)). So the contract below is not a new promise to police separately — it is guaranteed and enforced by the existing release gate.

| Pair | Light | Dark | Min | Gated? |
|---|---|---|---|---|
| `text-body` on `bg-surface` | 17.74 | 13.98 | 4.5 | ✅ hard |
| `text-body` on `bg-canvas` | 16.96 | 17.06 | 4.5 | ✅ hard |
| `text-meta` on `bg-surface` | 4.76 | 9.85 | 4.5 | ✅ hard |
| `text-meta` on `bg-canvas` | 4.55 | 12.02 | 4.5 | ✅ hard |
| `text-on-inverse` on `bg-inverse` | 16.96 | 16.96 | 4.5 | ✅ |
| `border-card` on `bg-surface` | 1.23 | — | — | decorative (non-gated) |

`border-card` is a subtle 1px card border, not text — it is intentionally low-contrast and is scored only at the advisory (INFO) tier, never hard-gated, consistent with how the contrast gate treats decorative borders.

Consumers can verify their own overrides against this same bar with the [consumer contrast checker](CONTRAST_CHECKER.md):

```ts
import { checkGdsContrast } from '@sovereignsquad/gds-theme';

checkGdsContrast('#64748b', '#f8fafc'); // { ratio: 4.55, required: 4.5, passes: true, ... }
```

## Consuming the roles

Read the role variable with a Mantine fallback, so the value degrades gracefully if `styles.css` has not loaded yet:

```tsx
<div style={{ background: 'var(--gds-bg-surface)', color: 'var(--gds-text-body)' }} />
```

Do **not** hard-code `#fff` / `gray-6` / etc. for these structural needs — reach for the role so the default layer, presets, and brand themes can all re-theme it. See [`SAFE_STYLING.md`](SAFE_STYLING.md) for the token-backed style contracts that wrap these roles.

Read `--mantine-*` variables; never assign them in consumer CSS. Mantine declares its scheme variables under `:root[data-mantine-color-scheme='light']` and `:root[data-mantine-color-scheme='dark']`, specificity (0,2,0), so a weaker override loses silently, and a winning override of `--mantine-color-body` repaints the page wrapper, `Paper`, `Card` and modal surfaces together. Rules for consumer stylesheets: [`SAFE_STYLING.md`, Global CSS in a GDS app](SAFE_STYLING.md#global-css-in-a-gds-app).

## Brand roles

`createBrandTheme({ roles })` emits these from the caller's colours. Derivations are in `packages/gds-theme/src/semantic-token-source.ts` (`resolveGdsBrandSchemeColors`, `deriveRoleSemanticCssVariables`).

| Role | Emitted as | When omitted |
| --- | --- | --- |
| `primary` | `--gds-brand-primary`, the Mantine `brand` ramp, the filled button | required |
| `page` | `--gds-bg-page`, `--gds-bg-canvas` | required |
| `text` | `--gds-text-body`, `--gds-text-primary`, `--gds-bg-inverse` (a step up from `surface` when the page is dark in both schemes) | required |
| `surface` | `--gds-bg-card`, `--gds-bg-surface` | `page` toward white, or toward `text` on a dark page |
| `textSecondary` | `--gds-text-secondary`, `--gds-text-meta` | `text` toward `page`, at 4.5:1 on the surface |
| `accent` | `--gds-brand-accent`, `--gds-accent`; at 4.5:1 as `--gds-brand-accent-action` and `--gds-price`, and on the card as `--gds-listing-highlight` | `primary` |
| `neutral` | `--gds-border-card` | `textSecondary` |
| `success`, `warning` | `--gds-state-success`, `--gds-state-warning` | a system anchor mixed with `primary` |
| `danger` | `--gds-state-danger`, the urgency badge tint | the system danger anchor |
| `info` | `--gds-state-info` | `primary` at 3:1 on the surface |
| `posterBadge` | `--gds-poster-badge-bg`, the badge of `EditorialHero layout="poster"`; its text `--gds-poster-badge-fg` is white or black, at 4.5:1 | no token; the badge takes `--gds-brand-accent` and `--gds-brand-accent-fg` |
| `productArtGround` | `--gds-product-art-bg`, the ground of a framed `GdsProductArt`; the pack outline `--gds-product-art-line` stands 3:1 off it | no token; the ground is a tint of `--gds-brand-accent` on the page |
| `pageBand` | `--gds-page-band-bg`, used for the ground of `PageBand`; its secondary text `--gds-page-band-muted` is at 4.5:1. `text` is the text on it and must reach 4.5:1 | no token; the ground is a 10% tint of `--gds-bg-brand` on the page |

`--gds-action-fill-fg` is white or black, whichever reaches 4.5:1 on `primary`. The system anchors are the `UNIVERSAL_*` constants, the only fixed colours besides the chart series.

A single value serves both schemes for the brand and state roles. For a light brand the dark page is `text` mixed toward black and the dark text is derived from `page`; a brand whose page is darker than its text keeps its values in both schemes. Pass `{ light, dark }` to state both.
