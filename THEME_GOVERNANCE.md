# Theme Governance

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-11-13

This document defines the approved adopter-facing theme lanes for products that need branding without creating a second design authority.

## Base rule

- `gdsTheme` is the only shared token authority. Its **default semantic-role token layer** (`--gds-bg-*`, `--gds-text-*`, `--gds-border-card`, `--gds-text-on-inverse`) is defined at `:root` in `styles.css` so every surface resolves one governed value instead of a per-call-site fallback — see [`docs/SEMANTIC_ROLE_TOKENS.md`](docs/SEMANTIC_ROLE_TOKENS.md) for the values, the per-token-pair WCAG AA contrast contract (policed by `verify:token-contrast-scoring`), and the preset/brand override precedence.
- Adopters must use one of the approved theme lanes:
  - `gdsTheme`
  - `gdsDarkPublicTheme`
  - `gdsFlatSurfaceTheme`
  - `gdsEditorialPublicTheme`
  - `createPublicBrandTheme(...)`
  - `createBrandTheme({ roles })`, for a brand with its own colours
- The other `createBrandTheme(...)` forms are not separate lanes: their `mantineTheme` is composed with `createPublicBrandTheme(...)`. The five-colour form is deprecated. See [Choosing a brand factory](#choosing-a-brand-factory).
- Products may not fork the shared theme into a permanent parallel token system.
- Public and operator accent surfaces must resolve from shared semantic contracts such as `AccentPanel`, not product-local `light-dark(...)` patches or raw `*.0` shade assumptions.
- `extendGdsTheme(...)` is no longer a canonical adopter path. It remains temporarily exported only for bounded internal/runtime composition inside GDS-controlled implementation.

## Allowed extension surfaces

- primary color and semantic brand palette
- typography family where product identity or locale coverage requires it
- shell defaults for dark or light products
- component default props when they remain compatible with shared interaction meaning and set no colour on text or surface components: no `c`, `color`, `bg` or colour `styles` defaults on `Text`, `Title`, `Anchor`, `Card`, `Paper`, inputs, `Modal`, `Drawer` or similar. Text and surfaces take their colour from the colour scheme and the [semantic role tokens](docs/SEMANTIC_ROLE_TOKENS.md). Non-colour defaults such as `withBorder` and `radius` are allowed.
- narrow `theme.other` tokens for non-Mantine rendering surfaces such as email, OG images, or certificates

## Not allowed

- changing shared interaction meaning through theme overrides
- declaring a second token layer as the real authority while `gdsTheme` remains nominal
- product-specific page styling that bypasses the theme for repeated surfaces

## Choosing a brand factory

Two factories build a branded theme. Both results descend from `gdsTheme`.

| | `createPublicBrandTheme(options)` | `createBrandTheme(...)` |
| --- | --- | --- |
| Inputs | `editorialSerif`, `flatSurfaces`, `canvas` (the page colour), and `overrides` (a Mantine theme override, merged last) | Role form: `roles`, `primaryShade`, `archetype`, `axes`, `fonts`, `flatSurfaces`, `overrides`, `designRuleProfile`, `strict`. Named forms `'harbor'` and `'ochre'` take optional ramp and font overrides. |
| Returns | A Mantine theme | `{ mantineTheme, cssVariables, tokenGraph, designRuleProfile }`, plus `contrast` in the role form. `mantineTheme` is built with `createPublicBrandTheme` and carries `cssVariables` as `other.gdsCssVariables`. |
| `--gds-*` role values | None without `canvas`: the page keeps the default role layer ([`docs/SEMANTIC_ROLE_TOKENS.md`](docs/SEMANTIC_ROLE_TOKENS.md)). With `canvas`, the text and page roles ([Page colour](docs/SEMANTIC_ROLE_TOKENS.md#a-page-colour-outside-the-roles)). | The full semantic map, light and `-dark`, applied by `GdsProvider` through [`theme.other.gdsCssVariables`](#themeothergdscssvariables). |
| Contrast validation | None, except that `canvas` text roles are derived to 4.5:1 and the call throws when that is impossible | Throws `GdsBrandThemeError` on the pairs in [`createBrandTheme` contrast scope](#createbrandtheme-contrast-scope). Every other pair is the consumer's to measure. |
| Fonts | Mantine `fontFamily`/`headings` overrides, or `applyGdsFontLane(theme, lane)` | `fonts` families are written into `fontFamily` and `headings.fontFamily` without a lane check, and nothing loads them. See [Font lanes](#font-lanes-must-cover-every-supported-language). |

The role form takes `primary`, `page` and `text`, and optionally `accent`, `success`, `warning`, `danger`, `info`, `neutral`, `surface`, `textSecondary`, `posterBadge`, `productArtGround` and `pageBand`. Each is one colour, a 10-step ramp painted at `primaryShade`, or a `{ light, dark }` pair; see [Brand roles](docs/SEMANTIC_ROLE_TOKENS.md#brand-roles).

The deprecated five-colour form, `createBrandTheme({ brandColors, fonts })`, maps onto it: `navy` to `primary` and `text`, `terracotta` to `accent`, `sage` to `success`, `cream` to `page` and `slate` to `textSecondary`. In the dark scheme `primary` is `cream`.

A `primary` per scheme needs a shade per scheme, since one ramp step cannot hold two colours. When `primaryShade` is one number, the light primary sits on it and the dark one two steps away: `6` gives `{ light: 6, dark: 8 }`.

**Page and panels.** `GdsProvider` paints the `page` colour on the page and the `surface` colour on `Paper` and `Card`: the role and five-colour forms set `--gds-neutral-page` and `--gds-neutral-panel` from `--gds-bg-page` and `--gds-bg-card`, in both schemes. Set a neutral token in `cssVariables` to paint something else for the page or its panels. A dark `page` stays dark in the light scheme, where Mantine's input backgrounds are white; run such a brand with `forceColorScheme="dark"`. The named forms take no page colour and keep the Mantine page.

**Label of a filled button.** `--gds-action-fill-fg` is measured against the primary. When Mantine's next shade does not carry that label at 4.5:1, the hover fill moves away from the label instead: lighter under a dark label, darker under a light one. The same holds for a filled control with Mantine's `autoContrast`, in every theme built on `gdsTheme`. A label set by hand, and the white label Mantine uses without `autoContrast`, are not measured.

### What `GdsProvider` does with `theme`

`theme` replaces `gdsTheme`; it is not merged onto it. `GdsProvider` adds only the governed `light` variant resolver (`withGdsGovernedVariants`) and passes the result to `MantineProvider`, which merges it onto Mantine's own defaults. A theme that does not descend from `gdsTheme` renders without what `gdsTheme` defines in `packages/gds-theme/src/theme.ts`:

- the `gds-card`, `gds-paper`, `gds-alert`, `gds-code` and `gds-navlink` class hooks that `styles.css` keys on
- the `Input` font-size floor that stops iOS browsers zooming the page on focus
- the `NavLink` minimum height bound to `--gds-control-height-md` (the touch-target floor)
- the `Button`, `Card`, `Paper`, `Popover`, `TextInput`, `Table` and `Badge` defaults
- the governed shadows and heading scale
- the binding of Mantine spacing and radius to the density and shape axes

Inputs that descend from `gdsTheme`: `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, `createPublicBrandTheme(...)`, `createBrandTheme(...).mantineTheme`, and `applyGdsFontLane(theme, lane)` when `theme` is one of these. `resolveGdsThemePreset(id)` (and `useGdsThemePresetState().selection.theme`) descends from `gdsTheme` for presets built on those lanes; `padelAfricaThemePreset` and `yourFieldThemePreset` are plain override objects, so the `meadow` and `linen` presets do not. A hand spread such as `{ ...gdsTheme, components: { … } }` replaces the whole component map; pass changes through `createPublicBrandTheme({ overrides })`, which merges.

### `theme.other.gdsCssVariables`

The channel that puts brand `--gds-*` role values on the page.

- **Shape.** A flat record keyed by custom-property name. A dark-scheme value uses the same name with a `-dark` suffix, for example `--gds-bg-page` and `--gds-bg-page-dark`.
- **Filter.** Only entries whose key starts with `--gds-` and whose value is a string are applied. Every other entry is ignored.
- **Write targets.** `GdsProvider` writes every entry, base and `-dark` keys alike, as an inline custom property on the colour-scheme root (`colorSchemeRootElement()`, default `<html>`), and removes them when the theme changes or the provider unmounts. It also writes the entries to its wrapper element resolved for the computed scheme, so under the dark scheme each base name takes its `-dark` value there. Content rendered outside the wrapper, such as a Mantine portal attached to `body`, inherits the root values, where each base name holds the light value.
- **Precedence.** Inline values win over the `:root` default layer in `styles.css`.
- **Populated by.** Every `createBrandTheme(...)` overload, and so the `harbor` and `ochre` presets. `gdsTheme`, the other lanes and `createPublicBrandTheme(...)` set no entries. Any theme that carries the key gets the same treatment; the provider derives nothing from it.

### Neutral paint tokens

`theme.other.gdsCssVariables` entries named `--gds-neutral-*` replace Mantine's neutral variables, which the role tokens do not reach. A base name applies to the light scheme and its `-dark` twin to the dark scheme; an unset scheme keeps the Mantine default. The values are not contrast-checked: the consumer measures them.

Use these tokens for a warm or tinted light theme that keeps the Mantine colour ramps. `createBrandTheme` with `roles` or `brandColors` sets the page and panel tokens itself. For a brand whose `page` is dark in the light scheme too, it also sets the field, control, ink, placeholder and border tokens, so inputs and default buttons are dark in both schemes.

| Token | Use |
| --- | --- |
| `--gds-neutral-page` | Used for the page, header and bars (`--mantine-color-body`) |
| `--gds-neutral-panel` | Used for `Paper` and `Card` (a preset's surface takes precedence) |
| `--gds-neutral-field` | Used for input backgrounds (a preset's own takes precedence) |
| `--gds-neutral-white` | Used for input backgrounds without `--gds-neutral-field`, and labels on filled controls (`--mantine-color-white`) |
| `--gds-neutral-control` | Used for default buttons |
| `--gds-neutral-control-hover` | Used for the hover of default buttons |
| `--gds-neutral-ink` | Used for body, bright and default-control text |
| `--gds-neutral-muted` | Used for dimmed text and grey icon buttons |
| `--gds-neutral-placeholder` | Used for input placeholders. `createBrandTheme` sets it for a page that is dark, in the light and in the dark scheme |
| `--gds-neutral-border` | Used for input and default-button borders |
| `--gds-neutral-divider` | Used for grey dividers (`gray-3`) |
| `--gds-neutral-soft` | Used for grey light-variant fills |
| `--gds-neutral-soft-hover` | Used for the hover of grey light-variant fills |
| `--gds-neutral-disabled` | Used for disabled control fills |
| `--gds-neutral-disabled-text` | Used for disabled control labels |
| `--gds-neutral-disabled-border` | Used for disabled control borders |

The colour and theming page of the reference site shows each token's paint. Mantine 7 does not read the three disabled variables, so those tokens have no effect there.

### `createBrandTheme` contrast scope

`createBrandTheme` throws `GdsBrandThemeError` when a pair it checks falls below its minimum. The checked pairs are `assertContrast` in `packages/gds-theme/src/brand-tokens.ts`, plus one filled-button label check in each named overload. This list is written from that source, not generated from it; the source is authoritative.

- The role and five-colour forms check `text` and `textSecondary` on the page and surface in both schemes, and throw on a miss. They report the filled button's label on `primary` (4.5:1) and `accent` on the page (3:1) on `contrast`, and throw on those only under `strict: true`. The five-colour form does not return the report.
- `'harbor'` and `'ochre'` check primary and secondary text on the page, primary text on the surface, on-inverse text, the on-support label, and white on the action colour (`harbor`) or primary (`ochre`).
- Every form checks the text on a poster badge colour (4.5:1), and the role form reports the pack outline on a product art ground (3:1), when the theme sets one of them.
- No form checks the focus ring or `info`, `success`, `warning` and `danger` against the page. [`docs/CONTRAST_CHECKER.md`, Checking a brand theme](docs/CONTRAST_CHECKER.md#checking-a-brand-theme) scores further pairs.

### `createBrandTheme` CSS variables

Every `createBrandTheme` form takes `cssVariables`, a map of `--gds-*` names to values:

```ts
createBrandTheme({
  roles,
  cssVariables: { '--gds-bg-surface': '#fafafa', '--gds-bg-surface-dark': '#101820' },
});
```

- The values are applied after derivation and after `overrides`, are returned in `cssVariables`, and reach the page through `GdsProvider`. A name without the `-dark` suffix sets the light value; the `-dark` name sets the dark one.
- A name outside `--gds-*` or an empty value throws `GdsBrandThemeError`.
- A checked pair with a replaced side is measured again in each scheme. Replaced text on the page or surface that falls below 4.5:1, or a replaced colour that is not a literal, throws. Other pairs are reported on `contrast` by the role and five-colour forms, and throw under `strict: true`.
- The filled button's label is measured against the primary role that paints the button, and also against a replaced `--gds-vibe-primary`, which a theme preset paints. `--gds-brand-primary` does not paint that button.
- Where two variables paint one side (`--gds-text-primary` and `--gds-text-body`, for example), the derived colour stays measured until both are replaced.
- Only the pairs of the contrast scope above are measured. Component tokens derived from a replaced colour keep their derived value.

## White-label and tenant theming

White-label or tenant theming is allowed only when:

- the base product still resolves from `gdsTheme`
- tenant overrides remain scoped to brand surfaces, as defined below
- contrast, readability, and focus states still meet the shared baseline
- switching tenants does not introduce a second runtime provider authority

A **brand surface** is an element inside a product-owned canvas, such as a tenant-branded section or a `CreatorThemeBoundary` canvas, where the product applies the tenant colour through component props or variables scoped to that canvas. GDS-owned chrome is never a brand surface: shells, navigation, consent, legal and recovery controls, and system messaging keep the product theme. Tenant values never write to the document root ([Runtime-authored styling and the document root](#runtime-authored-styling-and-the-document-root)).

### Tenant seed colour

GDS has no runtime scope that derives a tenant theme for a subtree from one seed colour. The partial paths and their limits:

| Path | Limit |
| --- | --- |
| `createBrandTheme(...)` | Needs five role colours and two fonts, throws on contrast failure, and returns a whole Mantine theme for `GdsProvider`, not a subtree scope. |
| `deriveVibeSemanticCssVariables(vibe)` | Needs a complete `GdsVibeTheme`. |
| `deriveGdsAccentShades(ramp, scheme)` | Covers the categorical accent ramps only. |

Without a seed scope, a tenant colour (`seed`) on a brand surface follows these steps:

1. Resolve the seed to a concrete `#hex` (3 or 6 digits), `rgb()` or `rgba()` value before measuring. On a `var()` or `color-mix()` value, `pickGdsAutoForeground` returns its first candidate without measuring and `checkGdsContrast` throws.
2. Derive the label on a tenant fill with `pickGdsAutoForeground(seed)` and confirm it with `checkGdsContrast(label, seed)` (4.5:1).
3. Measure tenant fills and borders that identify a control against the adjacent surface with `checkGdsContrast(seed, surface, { size: 'large' })` (3:1, WCAG 1.4.11). `checkGdsContrast` has no non-text mode; `size: 'large'` applies the same threshold.
4. Measure against the surfaces of every scheme the product renders, or pin the scheme ([Colour scheme](#colour-scheme)). No GDS helper derives a seed per scheme.
5. Never pass a raw seed to Mantine `color=` on a filled component without also setting the derived label on it. `gdsTheme` does not set `autoContrast`, so Mantine labels every filled colour with `theme.white`. Mantine's `autoContrast` chooses `theme.black` or `theme.white` by luminance, not by contrast ratio, so its choice is measured like any other label.
6. Derive tints with `color-mix(in srgb, <seed> <weight>, var(--gds-bg-surface))`, never by appending alpha digits to a hex string: a 3-digit hex plus two alpha digits is not a valid colour. `checkGdsContrast` cannot parse a `color-mix()` value, so text stays on role surfaces unless the mixed colour is resolved and measured.

Worked example for the label and surface checks above: [`docs/CONTRAST_CHECKER.md`, Tenant seed colour](docs/CONTRAST_CHECKER.md#tenant-seed-colour).

## One brand colour for a part of the page

`GdsBrandScope color` (gds-theme) gives its content one colour, such as the colour of a customer on
that customer's survey, and leaves the rest of the page and the document alone. Use it for a colour
that comes from data; a product's own brand is a theme (`createBrandTheme`).

- The colour is fitted to the light and the dark surfaces of the active preset: the fill holds 3:1
  on the page, a card and a progress track, text on the fill 4.5:1, and the colour as text 4.5:1. A
  colour with enough contrast stays as given. White, black and pale colours stay visible.
- An app on a brand theme passes `theme={brandTheme}`, so that its own surfaces are used.
- Status colours, category accents and the focus ring stay the theme's.
- Dialogs and menus render outside the scope and keep the theme's colour.
- `fillHeight` hands the height of the parent on, for a layout inside that fills the screen, such as `GdsAnchoredLayout`.
- `getGdsBrandScopeColors(color, theme)` returns the same values, with `adjusted` for a note to the
  person who picks the colour. It is safe on the server.

## Identity provider branding policy

Identity providers are part of the same governance envelope as theme authority. Adopters that render social auth must use `SocialAuthButtons` and pass providers from the approved policy list in `gds-adoption.json`.

- approved providers are declared under `compliance.identityProviderBranding.approvedProviders`
- forbidden customizations are declared under `compliance.identityProviderBranding.forbiddenCustomizations`
- allowed visual variants are declared under `compliance.identityProviderBranding.allowedVariants`
- minimum accessible touch target is declared under `compliance.identityProviderBranding.minTouchTargetPx`
- color authority is declared under `compliance.identityProviderBranding.colorAuthority`

Allowed policy:

- keep visual identity within policy-approved SocialAuth behavior
- never implement local third-party-branded auth controls that bypass GDS action semantics
- do not mutate provider icon/mark, loading, disabled, or label mechanics via per-product wrappers unless approved in policy
- use `getSupportedProviderIdentityIds()` and `getProviderIdentityPolicy(provider)` when a consumer needs runtime audit or logging metadata
- represent tenant-disabled and provider-error states through the shipped provider props, not local disabled button wrappers

Recommended model:

1. start from the closest shipped lane
2. use `createPublicBrandTheme(...)` when a branded public product needs governed overrides
3. apply tenant-level overrides only on brand surfaces ([White-label and tenant theming](#white-label-and-tenant-theming)) and only through the approved lane

For public/editorial products that want one sanctioned entrypoint instead of ad hoc merging, use `createPublicBrandTheme({ editorialSerif, flatSurfaces, overrides })` from `@sovereignsquad/gds-theme`.

## Creator-authored experience theming

Some products need a bounded creator-, editor-, or customer-authored visual canvas. GDS allows this only as a narrow experience override lane, never as a second app-wide theme authority.

Ownership boundary:

- GDS owns app chrome, navigation, shells, shared controls, consent surfaces, legal rows, recovery states, and system messaging. The consent surface GDS ships is `PublicConsentStep`, the `consent` stage of `PublicCaptureFlow` (`@sovereignsquad/gds-core` root and `/client` entry points): a layout that renders consent copy above a control the product supplies, such as a labelled Mantine `Checkbox`. GDS ships no cookie-consent banner, accept-state persistence or consent-gated CTA primitive; those are product-owned under the next point.
- The adopting product owns storage, moderation, sanitization, and publish flow for creator-authored presentation data.
- Authored content shown inside the canvas renders through `GdsProse`. It inserts `trustedHtml` as given, so sanitisation stays with the product.
- Creator-authored overrides may own only the approved experience canvas.

Allowed override modes:

- scoped class hooks on a bounded canvas root
- scoped CSS injected after base experience styles
- creator-authored media, colors, and decorative presentation inside the approved canvas

Not allowed:

- replacing `PublicShell`, `PublicNav`, `DocsPageShell`, or other GDS-owned chrome
- hiding required consent, legal, or recovery controls
- redefining shared action semantics, focus handling, or system state meaning
- unbounded CSS that leaks into the surrounding page
- treating creator CSS as a second theme authority for the full product

Required render order:

1. render GDS shell and system-owned controls
2. render the approved creator canvas
3. apply creator-scoped overrides after base experience styles only inside that canvas
4. fall back safely to the base GDS presentation if overrides are missing or invalid

Required documentation path:

- declare the exception in `gds-adoption.json` with category `product-authored-experience`
- keep `scope` narrow to the actual canvas files
- include `a11yRequirements`, `testingRequirements`, and `observabilityRequirements`
- describe what shared controls must remain governed outside the canvas

Products still own storage and moderation, but they may not use that as justification for replacing GDS-owned application structure.

### The shipped boundary

`@sovereignsquad/gds-core` (root, `/client` and `/server` entry points) exports `CreatorThemeBoundary`, `validateCreatorCss` and `CreatorThemeDiagnostics`.

```tsx
import { CreatorThemeBoundary } from '@sovereignsquad/gds-core/client';

<CreatorThemeBoundary scopeId={page.id} css={page.customCss} onDiagnostics={recordCreatorCssIssues}>
  <CreatorCanvas page={page} />
</CreatorThemeBoundary>
```

`CreatorThemeBoundary` props: `css`, `scopeId`, `policy`, `requiredVisibleSelectors`, `children`, `onDiagnostics`. Render behaviour:

- Children render inside `<div data-gds-creator-theme="<scopeId>">`. The boundary sets the policy's `scopeSelector` to `[data-gds-creator-theme="<scopeId>"]`, replacing any `policy.scopeSelector`, so every selector in `css` must start with it.
- `validateCreatorCss(css, policy)` runs on every render, and `onDiagnostics(issues)` is called during render. It can fire more than once for the same CSS; treat it as a report of the current state, not as an event.
- `css` is injected as a `<style>` element inside the wrapper only when no issue has severity `error`.
- When any issue is an `error`, the styles are not injected and `CreatorThemeDiagnostics` renders inside the wrapper, visible on the page. Its copy is English only.
- Children always render; with blocking errors they keep the base GDS presentation.

`validateCreatorCss` returns `CreatorCssValidationIssue[]` (`code`, `severity`, `message`, optional `selector` and `property`):

| Code | Severity | Raised when |
| --- | --- | --- |
| `creator-css-too-large` | error | `css` is longer than `policy.maxLength` |
| `creator-css-unsafe-function` | error | `css` contains `javascript:`, `expression(` or `@import` |
| `creator-css-out-of-scope` | error | a comma-separated part of a selector does not start with `policy.scopeSelector` |
| `creator-css-blocked-selector` | error | a selector matches a `policy.blockedSelectorPatterns` entry |
| `creator-css-blocked-property` | error | a declaration sets a `policy.blockedProperties` entry |
| `creator-css-raw-color` | warning | a value contains a hex or `rgb()`/`rgba()` colour and no `var(--gds-` or `var(--mantine-` reference |

The default `maxLength`, `blockedProperties` and `blockedSelectorPatterns` are module constants in `packages/gds-core/src/CreatorTheme.tsx`. They are not exported; read them there.

### What the boundary does not enforce

Behaviour of `validateCreatorCss` with the default policy:

| Gap | Consequence |
| --- | --- |
| `requiredVisibleSelectors` (prop and policy field) is accepted and never read. | No selector is protected from being hidden. |
| There is no contrast check. | Creator colours are not measured against each other or against GDS surfaces. |
| Properties outside the default block list pass, including `opacity`, `height`, `overflow`, `transform`, `clip-path`, `color` and `outline`. | Creator CSS can hide, clip or make transparent any content inside the canvas, and can remove focus outlines. |
| The scope check is a prefix test. | A selector that starts with the scope can reach elements outside the canvas through a sibling combinator (`~`, `+`). |
| Rules inside `@media` or `@supports` are validated; the at-rule itself is not. | An at-rule prelude is never checked. |
| Raw colours only warn, and only hex and `rgb()`/`rgba()` are detected. | Named colours and `hsl()` raise nothing. |
| The default `script` selector pattern matches any selector containing that text. | A class such as `.description` is rejected as `creator-css-blocked-selector`. |

Consent, legal and recovery controls therefore render outside the canvas (required render order above), and the product's `product-authored-experience` exception covers their visibility and focus visibility in `a11yRequirements` and `testingRequirements`.

## Runtime-authored styling and the document root

Styling authored at runtime by a creator, tenant or admin never writes to `:root`, `html`, `body` or `document.documentElement`, whether through `style.setProperty`, an injected `<style>` rule, or a stylesheet loaded at runtime. It is scoped to a canvas root element the product renders, such as the `CreatorThemeBoundary` wrapper or a report root, so GDS shell chrome is never restyled by it. `!important` against GDS chrome is never valid.

- Root attributes and root custom properties belong to the theme runtime: `GdsProvider`, `useGdsThemePresetState`, `getGdsThemePresetDocument` (a fixed preset rendered on the server), and the Mantine provider they wrap.
- Admin- or tenant-configured shell styling is a theme-lane change, not a runtime root write.
- Report styling that also feeds a print or PDF path scopes its variables to the report root element.
- `<meta name="theme-color">` is browser chrome outside any canvas. `getGdsThemeColorMeta(theme)` returns its light and dark values ([`docs/PWA_VIEWPORT_POLICY.md`](docs/PWA_VIEWPORT_POLICY.md#pwa-thin-build-helpers-458)); writing the tag is product-owned.

## State colours

A brand's status colours are a preset decision, set through `GdsVibeTheme.states` and held to the contrast floor. See [`docs/SEMANTIC_ROLE_TOKENS.md`](docs/SEMANTIC_ROLE_TOKENS.md#supplying-state-colours).

## Atmosphere has a scale

A preset's atmosphere is published at **two** scales; using the wrong one is a defect.

| Token | Composed for | Use it for |
| --- | --- | --- |
| `--gds-vibe-hero` | a full-width band | page washes, hero sections, anything hundreds of pixels wide |
| `--gds-vibe-swatch` | a small box | swatches, legend dots, chips, preview tiles — any surface previewing a theme at small size |

`--gds-vibe-hero` is a `linear-gradient(135deg, …)` — a barely-perceptible wash across a hero
band, but a hard diagonal when cropped into a small box (a long gradient sampled through a
small window, not a scale-independent ramp). `--gds-vibe-swatch` is a radial from the centre,
which reads identically at any size since there's no axis for a small box to crop differently.
It's derived from the same `primary`/`accent` the vibe is built from, mixed against the
scheme's own surface, so it can't drift from the preset it describes.

A `flatSurfaces` brand lane (Harbor, Ochre) has no atmosphere by definition and gets
a flat tint instead of an invented gradient — same reasoning that neutralises `glow` and
`gradient` for those lanes.

**Surface separation threshold (#951).** A sidebar is reported when its fill is within CIE76 2.3 (`GDS_SURFACE_JND_DELTA_E`, the just-noticeable difference given in Sharma's *Digital Color Imaging Handbook*) of both the page and the card. It is reported rather than enforced because, in light schemes, the page and card sit about 1.04:1 apart and a darker sidebar takes `--gds-text-meta` below 4.5:1; a fill ladder there would trade text legibility for decoration. Text legibility on `--gds-bg-sidebar`/`--gds-bg-raised` and the 3:1 `--gds-border-strong` are enforced (`surface-hierarchy-legible`). Details: [SEMANTIC_ROLE_TOKENS.md](docs/SEMANTIC_ROLE_TOKENS.md#surface-hierarchy-sidebar-raised-and-border-roles-951).

**Dark card separation (#986).** In every dark scheme a card stands off the page: its fill is at least `GDS_DARK_CARD_SEPARATION_MIN.fill` (1.2:1) from `--gds-bg-canvas`, or its `--gds-border-card` is at least `GDS_DARK_CARD_SEPARATION_MIN.border` (3:1) against it. The accessibility floor enforces this as `dark-card-separation`. A preset that declares its own dark card surface lifts it toward white until the fill step is met.

**Base component defaults (#986).** `baseTheme` in `packages/gds-theme/src/theme.ts`, which every lane builds on, gives Modal and Drawer titles `--gds-weight-semibold` (they render as `<h2>`) and makes every ScrollArea viewport focusable, so an overflowing scroll area can be scrolled from the keyboard (WCAG 2.1.1).

**An opaque declared surface is the card (#865).** When a preset's `surfaceLight` or
`surfaceDark` is opaque, it becomes `--gds-bg-card`/`--gds-bg-surface` for that scheme and paints
cards flat through `--gds-vibe-card`, with no preset-id selector. A preset that has its own
per-preset card rule in `styles.css` keeps its surface translucent. Rules and the two changed
presets: [SEMANTIC_ROLE_TOKENS.md, "Card surface from the palette"](docs/SEMANTIC_ROLE_TOKENS.md#card-surface-from-the-palette-865).

### Consuming it

Apply `[data-gds-theme-swatch]` and the governed value is used for you:

```html
<span data-gds-theme-swatch></span>
```

Or read the token directly. A component previewing a preset **other** than the active one asks
`getGdsVibeThemeCssVariables(preset, scheme)` for that preset's values, which is what
`VibeThemePicker` does for all 25 swatches — the ambient `var()` describes the active theme only.

## Font lanes must cover every supported language

Only a font stack that supports 100% of the languages GDS ships may be a font lane — no
partial lane, no lane covering "most" scripts. A lane that covers some languages silently
determines which languages a product can display, with nothing said at the point of choice —
and pushes every consuming app to rediscover and solve that locally.

### The contract

- Every lane's stack ends with the **universal script fallback** — one Noto family per script
  in the locale catalog (`Noto Sans`, `Noto Sans Hebrew`, `Noto Sans Arabic`, `Noto Sans SC`,
  `Noto Sans JP`, `Noto Sans KR`). The lane's own display face still leads, so Latin text keeps
  the lane's character; the browser only reaches a Noto entry for glyphs the display face
  lacks.
- Every lane declares `localeCoverage` of the **entire** locale catalog. A lane that cannot is
  not a lane.
- The script list is **derived** from `gdsLocaleMetadata` via `getGdsLocaleScripts()`, never
  written out. Adding a locale in a new script makes the font map incomplete and **fails the
  build** rather than shipping a lane that cannot draw it.
- Every stack leads with a Google font, and the app serves the files. `packages/gds-theme/fonts.css`,
  which `styles.css` imports, declares the lanes' families and Noto Sans, Hebrew and Arabic with
  `font-display: swap`. Nothing in GDS asks a Google server for a font.
- The Chinese, Japanese and Korean families have a stylesheet each, `fonts/zh.css`, `fonts/ja.css`
  and `fonts/ko.css`, which an app imports for the languages it shows. Their order in a stack is
  `--gds-font-family-cjk`, which `styles.css` sets by `:root:lang()`: the three languages draw the
  same characters differently.
- System fonts follow the Google fonts in every stack. The one exception is code: the default
  `mono` stack names `monospace` before the Noto families, so columns hold in every language.

### Fonts outside the registry

The lanes are the module-private array in `packages/gds-theme/src/font-lanes.ts`; read them with
`getGdsFontLanes()`. There is no registration API, and none is needed for a brand font: any Google
font works by family name in `createBrandTheme` (`fonts`), `createPublicBrandTheme` (`overrides`)
and `createGdsFontStack`. The app adds its files
([INSTALLATION_GUIDE.md, "Any other Google font"](INSTALLATION_GUIDE.md#any-other-google-font)).

- A stored lane id must be a lane id, not a family name: `resolveGdsFontLane` falls back to
  `inter` for an unknown id, and `resolveGdsTypographyTokens` throws `GdsAxisError` when a
  typography axis names an unregistered lane.
- `fonts.css` is generated: `scripts/lib/font-families.mjs` lists the families and the pinned
  `@fontsource` packages their files are copied from, and `npm run artifacts:refresh` writes the
  stylesheet. A family is added there and in the lane table together.
- `gds-compliance` reports a stack led by another font (`font.not-google`) and a request to a
  Google font server (`font.google-request`) as warnings, and as errors from 8.0.0.

### Enforcement

- `verify:font-lane-coverage` compares the locale catalog, the lane stacks and the `@font-face`
  rules: every lane covers every script, every leading family is declared, every file exists, and
  no package stylesheet loads from another host.
- `verify:self-hosted-fonts-runtime` renders every lane in every script, and the reference site in
  every language, in a browser that reaches only the local server. It fails on text in a device
  font and on a font request to another host.
- `verify:umbrella-stylesheets` checks that Vite and Next.js production builds carry the files.

## Dark-mode rule

- a product may default to dark when that is part of its deliberate shell identity
- a dark-only product pins the scheme with recipe (a) in [Colour scheme](#colour-scheme). No theme option declares a theme dark-only; the pin is the runtime `forceColorScheme` prop, and a theme validated in one scheme only can fall below AA contrast in the other
- dark products must still provide readable tokens for text, paper, card, alert, table, and link surfaces
- mixed-mode islands remain exceptions, not the default layout strategy
- preset styles must set `--mantine-color-text` and `--mantine-color-dimmed` from `--gds-vibe-text` and `--gds-vibe-muted` on body, shell, card, and paper surfaces so nested Mantine components cannot keep stale light-mode foregrounds on dark backgrounds
- lanes without a preset set `--mantine-color-dimmed` from `--gds-text-secondary` and `--mantine-color-text` from `--gds-text-primary`, on `body` and on the `GdsProvider` scope (`[data-gds-provider-scope]`), so a theme's own role values apply; forced colours map them to `GrayText` and `CanvasText`. `verify:token-contrast-scoring` scores the lanes' tokens and `verify:default-lane-axis-runtime` measures the rendered text, in light and dark
- dark and dark-forward VibeTheme controls must use `--gds-vibe-control` and `--gds-vibe-control-text` for inputs, default buttons, and code-like surfaces rather than assuming the base Mantine default variant remains readable
- mixed-preview surfaces, such as the Theme Lab shipped-lane gallery and VibeTheme contract preview, must use `data-gds-local-contrast` plus local `--gds-vibe-*`, Mantine foreground variables, local control tokens, and a local radius token when they intentionally render a light preview card inside a dark page

## Colour scheme

`GdsProvider` is the only owner of the colour scheme. Through Mantine it writes
`data-mantine-color-scheme` on the root element. Mantine's colour variables follow that
attribute, and Mantine binds the CSS `color-scheme` property on `:root` to it. Every
`light-dark()` value GDS ships follows that property
(see [`docs/SEMANTIC_ROLE_TOKENS.md`](docs/SEMANTIC_ROLE_TOKENS.md#the-default-layer-follows-the-css-color-scheme-property)).

Consumers must not:

- run a second scheme library, such as `next-themes`, or toggle a class on `html` to switch schemes
- declare `color-scheme` in their own CSS
- write `data-mantine-color-scheme` themselves. Its writers are `GdsProvider`,
  `useGdsThemePresetState`, `getGdsAppearanceScript` and Mantine's `ColorSchemeScript`.

To style a third-party widget per scheme, read the scheme with Mantine's `useComputedColorScheme()`
or from the `data-mantine-color-scheme` attribute; never set it. `gds-compliance` does not detect
a second scheme library or a consumer `color-scheme` declaration.

### One recipe per product shape

| Product shape | `GdsProvider` | Theme toggle | `ColorSchemeScript` (server-rendered apps) |
| --- | --- | --- | --- |
| (a) Single scheme | `forceColorScheme="dark"` (or `"light"`) | `AppShell showThemeToggle={false}`; render no `ThemeToggle` | `forceColorScheme` with the same value |
| (b) Follows the OS, no user choice | `defaultColorScheme="auto"` | `AppShell showThemeToggle={false}` | `defaultColorScheme="auto"` |
| (c) User-switchable and persisted | `defaultColorScheme` and `forceColorScheme` derived from `useGdsThemePresetState` (below) | `AppShell showThemeToggle={false}`, and `<ThemeToggle onColorSchemeChange={setScheme} />` in `headerActions` | `defaultColorScheme` matching the initial selection |

Recipe (c):

```tsx
const { selection, setScheme } = useGdsThemePresetState({
  storageKey: 'my-app-theme-selection',
  applyToDocument: false,
});

<GdsProvider
  theme={brandTheme}
  defaultColorScheme={selection.colorScheme}
  forceColorScheme={selection.colorScheme === 'auto' ? undefined : selection.colorScheme}
>
  <AppShell showThemeToggle={false} headerActions={<ThemeToggle onColorSchemeChange={setScheme} />}>
    {children}
  </AppShell>
</GdsProvider>;
```

- `applyToDocument: false` is required for a brand or any other non-preset theme. With the
  default `true`, the hook also writes `data-gds-theme-preset`, which turns on every
  preset-gated rule in `styles.css`, and the preset's `--gds-vibe-*` variables. Pass the
  product's own `theme`, not `selection.theme`.
- With nothing stored, the selection starts at `light`. Pass
  `initialSelection: { colorScheme: 'auto' }` to start from the OS preference.
- `prefers-color-scheme`, including changes during the session, is followed in (b), and in (c)
  when the stored selection is `auto` at load.

### Remembering the choice and painting it first

`colorSchemeStorageKey` makes `GdsProvider` store the reader's scheme in `localStorage` and start
from it on the next load, so a `ThemeToggle` (the `AppShell` built-in one included) keeps its
choice without other wiring. It applies to recipes without `forceColorScheme`, which wins over a
stored value.

```tsx
<GdsProvider defaultColorScheme="auto" colorSchemeStorageKey="my-app-scheme">
```

`getGdsAppearanceScript` returns an inline script that applies the stored scheme, accessibility
mode and text size to `<html>` before the first paint. Pass it the provider's keys and defaults,
and the provider's `forceColorScheme` if it has one (the script then ignores the stored scheme),
place it in `<head>` after the viewport meta, and load `styles.css` in the head.

Server rendering (`suppressHydrationWarning` covers the attributes the script adds to `<html>`):

```tsx
import { getGdsAppearanceScript } from '@sovereignsquad/gds-theme/server';

const appearance = getGdsAppearanceScript({
  colorSchemeStorageKey: 'my-app-scheme',
  defaults: { colorScheme: 'auto' },
});

<html suppressHydrationWarning>
  <head>
    <script nonce={nonce} dangerouslySetInnerHTML={{ __html: appearance }} />
  </head>
  <body>{children}</body>
</html>;
```

Static HTML built with Vite:

```ts
import { getGdsAppearanceScript } from '@sovereignsquad/gds-theme/server';

const appearance = getGdsAppearanceScript({ colorSchemeStorageKey: 'my-app-scheme' });

export default defineConfig({
  plugins: [{
    name: 'gds-appearance',
    transformIndexHtml: () => [{ tag: 'script', children: appearance, injectTo: 'head' }],
  }],
});
```

- Strict content security policy: give the `<script>` element the response's `nonce`, the same
  value as in `script-src 'nonce-…'`. A static host that cannot issue a nonce lists the script's
  `sha256` hash instead; the hash changes with the options and with the GDS version.
- Storage that cannot be read leaves the defaults in place.
- An app that kept these values under its own keys copies them to the GDS keys with its own
  one-time script that runs first; GDS migrates no keys.
- The script writes `<html>` only. A theme's `theme.other.gdsCssVariables` are applied by the
  provider after load.

### Current behaviour

- Without `colorSchemeStorageKey`, `GdsProvider` stores nothing: after a reload the scheme returns
  to `forceColorScheme ?? defaultColorScheme`. Tabs do not sync with or without it.
- `AppShell` renders the built-in `ThemeToggle` unless `showThemeToggle={false}`. That toggle
  passes no `onColorSchemeChange`, so only `colorSchemeStorageKey` keeps its choice.
- Under `forceColorScheme`, Mantine's `setColorScheme` does nothing, so a toggle without
  `onColorSchemeChange` wiring renders and has no effect. `ThemeToggle` still calls
  `onColorSchemeChange`, which is why recipe (c) works with a derived `forceColorScheme`.
- Mantine's `ColorSchemeScript` reads its own storage key, which neither `GdsProvider` nor
  `useGdsThemePresetState` writes. Use `getGdsAppearanceScript` instead. Recipe (c) stores its
  selection in `useGdsThemePresetState`, which the script does not read, so that choice applies at
  hydration.
- No theme object declares which schemes it supports. A theme contrast-checked in one scheme can
  fall below AA in the other, so a single-scheme product leaves the other scheme unreachable
  with recipe (a).

## Theme trust hardening

Owned contrast is a first-class contract. A surface that intentionally renders with a different readability envelope than the surrounding page must not rely on ambient page colors or ad hoc route-local `Paper` styling.

Required split of responsibilities:

- `BoundedPreviewSurface` owns preview isolation. It prevents nested shell demos from escaping their frame and painting over the page.
- `getGdsOwnedContrastProps(...)` owns mixed-surface readability. It marks the surface with `data-gds-owned-contrast` and `data-gds-local-contrast`, then applies the package-owned `--gds-local-background`, `--gds-local-radius`, `--gds-vibe-*`, and control-text tokens.
- These are separate contracts. Preview isolation does not replace owned contrast, and owned contrast does not replace preview isolation.

Required runtime behavior:

- any GDS-controlled route that renders a live shell inside documentation must use `BoundedPreviewSurface`
- any GDS-controlled route that renders a light card inside a dark shell, a dark control cluster inside a light shell, or any other mixed readability island must use `getGdsOwnedContrastProps(...)`
- consumers may not declare `data-gds-owned-contrast` or `data-gds-local-contrast` directly in product-local route code
- package-owned controlled surfaces must keep local control tokens for buttons, inputs, selects, code blocks, badges, labels, and dimmed copy

Release blocking policy:

- `npm run verify:theme-trust-runtime` is mandatory for release verification
- `npm run verify:forced-colors-runtime` is mandatory for release verification
- source-level owned-contrast compliance must fail if route code declares owned-contrast markers directly instead of using the package helper
- if a route-level preview or mixed-theme surface fails owned contrast or preview isolation, rollback to the previous stable release line and keep the board item open
- exceptions require a documented package-owned helper or primitive, never a route-local style patch

Forced-colors contract:

- `@media (forced-colors: active)` must replace decorative gradients with system-backed canvas/control colors
- controls must resolve from `ButtonFace` / `ButtonText`
- disabled states must resolve from `GrayText`
- selected/active states must resolve from `Highlight` / `HighlightText`
- focus indicators must stay visibly outlined in forced-colors mode
- this contract binds **every** theme lane, including the expressive vibe/brand presets (`cosmic`, `neon-night`, …) whose `!important` gradients must not out-specify the forced-colors reset; a specificity backstop in `styles.css` guarantees this
- runtime acceptance requires the browser-level `verify:forced-colors-runtime` gate, not only static CSS review — which now sweeps the new-component pattern routes across 8 presets (including the vibe lanes) so a gradient-leak regression in any lane is caught

## Links (#1098)

Under a theme preset, a Mantine `Anchor` takes the link colour `--gds-vibe-link`, in both schemes. Inside a `data-gds-owned-contrast` or `data-gds-local-contrast` region, the token resolves to that region's value. `Text` and `Title` keep inheriting their parent's colour.

Links that read in the text colour on purpose carry `data-gds-link-tone="text"`:
- the card-title link in `ReferenceLinkGrid`;
- the `EditorialCard` arrow;
- `PublicNav` items;
- `BottomTabBar` items.

An `Anchor` with its own colour (Mantine `c`, or `style.color`) keeps it. Use `data-gds-link-tone="text"` for navigation that must read as text; never set `c="inherit"` to get the same effect.

A link inside running text (inside a `p` or a Mantine `Text`) is underlined at rest, so it is told apart from the sentence without colour. That rule is not gated on a preset. `GdsInlineLink` is always underlined. An explicit `underline="never"` is left alone. Standalone links, such as "Open section" or footer links, rely on colour and position.

`verify:link-color-runtime` renders `/systems` and `/install` under every preset in light and dark. It checks that each link-tone anchor computes the colour `--gds-vibe-link` resolves to at that element, that the colour reaches 4.5:1 on the surface behind it, and that each link in running text is underlined. A layer painted with the preset surface gradient is measured as the preset card colour (`--gds-bg-card`).

## Component surface tints (#1102)

Many presets paint `.gds-paper` and `.gds-card` with an `!important` background, which beats an inline `background`. A component that sets its own surface colour passes it as the custom property `--gds-surface-tint` and marks the element with `data-gds-surface-tint`. One rule in `packages/gds-theme/styles.css` paints `var(--gds-surface-tint)` with a selector more specific than every preset surface rule, so the tint reaches the rendered surface on every preset. Components that do this:
- `SectionPanel` with `tone` `supporting`, `warning` or `critical`;
- a featured `EditorialCard` with `tone` `warm`, `cool` or `muted`;
- `AccentPanel`.

A consumer component that tints a `Paper` or `Card` uses the same pair. `verify:card-surface-runtime` checks it on harbor and sunset in light and dark, and checks that the untinted control on those presets still loses its inline background, so the case stays real.

## Opting one element out of the preset repaint (`data-gds-fixed-tone`, issue #724)

The active theme preset repaints surfaces through `html[data-gds-theme-preset] …` rules in
`styles.css`: `.gds-paper`/`.gds-card`, `.mantine-Button-root`, `.mantine-Popover-dropdown`,
the `AppShell` header/navbar/footer/main, inputs, checkboxes, links, headings, dimmed text, and
the expressive vibe lanes' own variants of each. Several of those rules are `!important`. That
repaint is what makes an unstyled app coherent under any preset, and it stays. An element that
carries its own intentional styling opts out by setting `data-gds-fixed-tone` on that element:

```tsx
<Paper data-gds-fixed-tone bg="navy.2">…</Paper>
<Button data-gds-fixed-tone variant="outline">…</Button>
<Popover.Dropdown data-gds-fixed-tone>…</Popover.Dropdown>
```

Contract:

- Every preset-gated rule outside the `forced-colors` and `prefers-reduced-motion` blocks carries
  `:where(:not([data-gds-fixed-tone]))` on its subject, so an opted-out element is not matched at
  all. No counter-rule, no consumer-side `!important`, no source-order dependency.
- `:where()` has zero specificity. Adding the clause changed no rule's specificity, so every
  existing cascade relationship — between GDS's own rules, and against any consumer counter-rule
  written before the attribute existed — is unchanged.
- Element-level only. Descendants are not opted out; the attribute goes on each element that keeps
  its own styling.
- `body` is never opted out: its rules publish the `--mantine-color-text` and
  `--mantine-color-dimmed` values the page depends on. The forced-colors and reduced-motion resets
  apply to every element regardless of the attribute.
- Contrast on an opted-out element is the consumer's responsibility, as for any consumer styling.

A long button label wraps by itself. In a table, or for a taller button, there is a second element-level hook, `data-gds-button-wrap` (or `wrap` on
`SemanticButton`); see ["Wrapping a button label"](docs/THEME_STYLING_HOOKS.md#wrapping-a-button-label).

`data-gds-badge-fixed-tone` (`GdsBadge`, `StatusBadge`, `GdsCountBadge`, `GdsRemovableTag`) is
the component-specific precedent and keeps working; the Badge rule honours both attributes.
`data-gds-local-contrast` is a different contract: package-owned, set only by
`getGdsOwnedContrastProps`, and it excludes descendants too.

`packages/gds-theme/src/preset-fixed-tone.test.ts` enforces the contract on every preset-gated
selector in both directions.

## Appendix: Amanoba dark shell + yellow CTA

Worked recipe on `createPublicBrandTheme` for a dark-only product with a yellow call to action,
such as the Amanoba LMS/game product:

```ts
// theme.ts
import { createPublicBrandTheme } from '@sovereignsquad/gds-theme/client';

export const amanobaMantineTheme = createPublicBrandTheme({
  flatSurfaces: true,
  overrides: {
    primaryColor: 'amanoba',
    // Mantine labels filled controls with `theme.black` when the primary colour is light.
    // The test below verifies the label against the fill that renders.
    autoContrast: true,
    colors: {
      amanoba: [/* the one yellow ramp, 10 steps */],
    },
    other: {
      brand: { /* email, OG and certificate tokens for non-Mantine surfaces */ },
      email: { /* transactional email palette */ },
    },
    components: {
      Card: { defaultProps: { withBorder: true } },
    },
  },
});
```

```tsx
// providers.tsx and the admin/editor layouts: the scheme is pinned (Colour scheme, recipe (a))
<GdsProvider theme={amanobaMantineTheme} forceColorScheme="dark">
  <AppShell showThemeToggle={false} {...shellProps}>
    {children}
  </AppShell>
</GdsProvider>
```

```ts
// brand-contrast.test.ts: brand colour is measured, not picked
import { getPrimaryShade, isLightColor } from '@mantine/core';
import { checkGdsContrast, pickGdsAutoForeground } from '@sovereignsquad/gds-theme/tokens';
import { amanobaMantineTheme as theme } from './theme';

// Every dark surface brand-coloured text renders on. Card, Paper and the GdsProvider wrapper
// paint `--mantine-color-body`, which is `theme.colors.dark[7]` in the dark scheme; role
// surfaces take their dark values from docs/SEMANTIC_ROLE_TOKENS.md.
const darkSurfaces: string[] = [theme.colors.dark[7] /* , role surfaces the text sits on */];
// Ramp indices rendered as text, including the step `--mantine-color-anchor` uses for links.
const brandTextSteps: number[] = [/* … */];

it('labels the filled CTA with a passing colour', () => {
  const fill = theme.colors.amanoba[getPrimaryShade(theme, 'dark')];
  const label = pickGdsAutoForeground(fill, { candidates: [theme.white, theme.black] });
  // Under `autoContrast`, Mantine picks the label from the light-scheme primary shade.
  const lightShade = theme.colors.amanoba[getPrimaryShade(theme, 'light')];
  expect(isLightColor(lightShade, theme.luminanceThreshold) ? theme.black : theme.white).toBe(label);
  expect(checkGdsContrast(label, fill).passes).toBe(true);
});

it.each(brandTextSteps)('brand text step %i reads on every dark surface', (step) => {
  for (const surface of darkSurfaces) {
    expect(checkGdsContrast(theme.colors.amanoba[step], surface).passes).toBe(true);
  }
});
```

Rules:

- One palette per hue. No alias ramps: a second name for the same ramp makes a "CTA hue for
  primary actions only" rule impossible to check by name.
- No colour default props on text or surface components ([Allowed extension surfaces](#allowed-extension-surfaces)).
  The dark look comes from the pinned scheme, not from per-component colours. Non-colour
  defaults such as `withBorder` stay.
- Pin the scheme with [Colour scheme](#colour-scheme) recipe (a): `forceColorScheme="dark"` on
  `GdsProvider` and `ColorSchemeScript`, `showThemeToggle={false}` on every `AppShell`, and no
  second scheme library or `html` class toggle. Under the pin the built-in toggle renders and
  does nothing.
- Surfaces and text use the scheme defaults and the [semantic role tokens](docs/SEMANTIC_ROLE_TOKENS.md)
  (`var(--gds-bg-surface)`, `var(--gds-text-body)`, `var(--gds-text-meta)`). Secondary text is
  `MetadataText` or `c="dimmed"`, which resolve to `--gds-text-secondary`
  ([Default Semantic-Role Token Layer](docs/SEMANTIC_ROLE_TOKENS.md#mantine-text-variables)).
  Emphasis surfaces use `AccentPanel`, not `bg="<ramp>.0"` tints.
- Brand-coloured text and the CTA label are measured with the test above, against the surfaces
  that render in the pinned scheme. The filled CTA uses the shade Mantine resolves for the
  pinned scheme (`getPrimaryShade`), not a fixed step. A step that passes on dark surfaces is
  not guaranteed on light ones.
- The CTA hue is never the only signal of a state; pair it with a label or icon (WCAG 1.4.1).
- `theme.other.brand` and `theme.other.email` feed non-Mantine surfaces (email, OG images,
  certificates) only, never UI text.
- use `@sovereignsquad/gds-theme/client` in client providers; use `@sovereignsquad/gds-theme/server` for theme objects during server rendering of client components (it loads `@mantine/core`); use `@sovereignsquad/gds-theme/tokens` for token, preset-data, contrast and PWA helpers in Next.js route handlers, server components and other code that must not load Mantine or React
- do not call `withGdsMotion()` unless product marketing explicitly wants shared hover motion
- keep provider-branded OAuth colors in documented exception surfaces, not in `primaryColor`

What GDS does not provide for this shape:

- No scheme-aware brand-accent text role. `--gds-brand-accent` is not defined at the default
  role layer, `createPublicBrandTheme` emits no `--gds-*` roles, and `createBrandTheme` emits
  `--gds-brand-accent` as its raw input in both schemes. A product that renders both schemes
  runs the test above for the brand text of each scheme, or stays pinned.
- No surface-role inputs on `createPublicBrandTheme` beyond the page colour (`canvas`, which
  derives the text roles). A non-preset brand sets other role
  values through [`theme.other.gdsCssVariables`](#themeothergdscssvariables), which takes literal
  values and derives nothing. Nothing paints `--gds-bg-page` as the page; in non-preset lanes
  the page is `--mantine-color-body`.
- No exported resolver returns the default role values for a non-preset lane; the table in
  `docs/SEMANTIC_ROLE_TOKENS.md` is the source for the test's role surfaces.
- No `amanoba` preset (`GdsThemePresetId`).

## Approved preset modes

- `high-contrast` (`resolveGdsThemePreset('high-contrast')`) is the approved **accessibility** lane: a maximal-contrast, flat, undecorated preset with pure black/white surfaces, WCAG AAA body and meta text in both schemes, solid borders, near-black filled controls, and no decorative gradients. It is a first-class selectable preset (issue #453) — distinct from OS-driven `forced-colors` support, which GDS also honors — for products or users that want a deliberately high-contrast shell. Verified by `verify:token-contrast-scoring` and `verify:theme-accessibility`.
- `colorblind-safe` (`resolveGdsThemePreset('colorblind-safe')`) is the approved **accessibility** lane whose brand palette is drawn from the Okabe-Ito colorblind-safe qualitative set (blue `#0072b2` / vermillion `#d55e00`) so categorical/brand color stays distinguishable across deuteranopia, protanopia, and tritanopia (issue #453). It complements — it does not replace — GDS's standing rule that state is never signalled by hue alone (semantic components carry a label + icon per WCAG 1.4.1), which is what keeps success/danger distinguishable under every preset.
- `gdsDarkPublicTheme` is the approved preset for products that deliberately default to a dark public shell. The lane sets no colour scheme: pass `defaultColorScheme="dark"` to `GdsProvider`, or pin the scheme with [Colour scheme](#colour-scheme) recipe (a) for a dark-only product. No theme option declares a theme dark-only. It binds no text roles of its own: dimmed and body text read the default role layer, as in every lane without a preset.
- `gdsFlatSurfaceTheme` is the approved preset for products that need flatter operational surfaces without creating a second token authority.
- `gdsEditorialPublicTheme` is the approved preset for public/editorial products that need serif-forward storytelling and flatter public surfaces without creating a private token branch.
- `createPublicBrandTheme()` is the approved composition helper for branded public products that need to layer serif headings, flat surfaces, and product-local token overrides in one governed merge path.
- `extendGdsTheme()` is deprecated for consumer use and should not appear in adopter docs, templates, or theme ownership files.
- the live token/theme lab at `https://sovereignsquad.github.io/general-design-system/themes` is the public reference surface for testing these shipped preset lanes interactively
- `withGdsMotion()` remains opt-in only. Shared motion is not part of the canonical base theme.
- `AccentPanel` is the approved cross-mode accent-surface primitive. If a product needs emphasis or rollout surfaces, start there before inventing page-local color-mode handling.

## Theme identities (#1074, #1080)

Meadow, Ruby spark, Mint circuit, Gilded, Linen, Harbor, Sunset pulse, Cosmic burst, Monochrome
and Wireframe sketch each declare a complete identity on every axis: radius scale and roles,
space roles, layout structure, display and body lanes with text treatments, elevation and
surface treatment. The declarations are in `packages/gds-theme/src/presets/identities.ts`; the
Theme Lab and `verify:theme-geometry-runtime` read them from there. No two of these presets
share the same display and body lane pair, so a switch between any two of them changes the
typefaces as well as the layout and the surfaces.

- **Monochrome** (`monochrome`) is black and white only: grey primary palette shaded to black in
  light and to white in dark, no shadows, square corners and 2px strokes.
- **Wireframe sketch** (`wireframe`) renders the page as a low-fidelity prototype: the
  handwritten `patrick-hand` lane at a single weight, grey dashed 2px strokes on a paper canvas,
  flat surfaces and no decoration.

Both pass the same accessibility floor as every other preset.

A preset's fonts and corner radii come only from its axes. Presets whose Mantine theme once set
faces or radii directly now declare them as lanes and shape roles: Editorial (`instrument-serif`),
Partner Discovery (`jost`), Ochre (`archivo` and `inter`, the open fallbacks of its licensed
faces), Meadow and Linen (radius roles). Harbor and Ochre emit their variables from
`GDS_HARBOR_AXES` and `GDS_OCHRE_AXES`, the values their presets declare.

`GdsThemeCardWall` (gds-core) renders one card per preset inside `GdsVibeThemeScope`, so each
card is set in its own preset's fonts, text treatments, surface treatment and colours, and lists
its lanes and layout structure. Its button calls `onChange` with the preset id. With
`collapsedCount`, it shows that many cards and the selected one until the reader asks for all of
them. The Theme Lab opens with it, showing these ten presets first.

## Cobalt (#846)

Cobalt (`cobalt`) is a light, utilitarian lane for sign-in, account and admin surfaces: one
action blue (`#2563eb`), white bordered cards on a soft shadow, Inter for
body and headings and JetBrains Mono for code. Its Mantine theme extends `gdsTheme` with a
ten-step `cobalt` ramp, the blue at index 6 pinned as the primary shade in both schemes; it
redefines no Mantine radius step. Corners and shadows come from `COBALT_IDENTITY`: 12px
buttons, inputs and chips, 16px cards, panels and modals, and a resting card shadow.

- **Brand primary.** `--gds-brand-primary` is blue in both schemes, set by
  `emitCobaltCssVariables()` in `semantic-token-source.ts`: the action blue `#2563eb` in light
  and ramp step 4 (`#60a5fa`) in dark, where components also set the role as text on the card
  and canvas and the action blue measures 2.94:1. Every other derived preset paints this role
  with its readable grey. Its label colour is derived against each value.
- **Accent.** Blue-700 (`#1d4ed8`), so the derived focus ring stays in the action family.
- **Dark scheme.** Designed for the lane, not inverted from light: a `#0b1220` canvas, a
  `#1a2540` card at 1.23:1 from the canvas, and meta text `#9fadc2` at 4.5:1 or more on the
  card, the page and the raised surface. The accessibility floor checks every pair in both
  schemes.

## Style profiles

A style profile is a visual personality built from the shape, density and elevation axes. It is independent of the colour preset, so any profile combines with any preset (#987).

| Profile | Radius role map | Density | Resting elevation (card, panel, sidebar) | Area-chart gradient (start → baseline) | Suited to |
|---|---|---|---|---|---|
| `default` | the preset's own | the preset's own | the preset's own | stylesheet default, 0.28 → 0.02 | — |
| `minimal` | `sm` throughout | comfortable | flat | 0.16 → 0.02 | internal tools, data dashboards |
| `soft` | `xl` cards, `lg` buttons, pill chips | spacious | step 1 | 0.36 → 0.04 | consumer apps |
| `structured` | `xs` controls and cards, square images | compact | flat | 0.12 → 0 | enterprise and dense operations |

- A profile replaces the radius role map, the density mode and the resting elevation roles. It keeps the preset's radius scale, spacing scale, shadow values, typography and colours, and overlays (modal, drawer, sheet, menu, tooltip) keep their elevation.
- **Utility radius cap:** the utility roles (`surface`, `input`: tables, lists, sidebars, toolbars, fields) never exceed `md` in any profile (`GDS_UTILITY_RADIUS_ROLES`, `GDS_UTILITY_RADIUS_CAP`), so `soft` does not heavily round a dense utility surface.
- **Where to set it:**
  - `useGdsThemePresetState` (`setStyleProfile`, persisted with the selection, `data-gds-style-profile` on `<html>`);
  - `getGdsVibeThemeCssVariables(preset, scheme, { styleProfile })`;
  - `GdsVibeThemeScope styleProfile` for a scoped preview;
  - `applyGdsStyleProfile(axes, profile)` for custom axes.
- **Theme Lab:** it has a Style profile select.
- **Floor:** every preset passes the accessibility floor under every profile in both schemes (`style-profiles.test.ts`).
- **No "vibrant" profile:** vibrancy is a colour decision, made with the colour presets (`vibrant`, `neon-night`, `cosmic` and others). Heading sizes come from the Mantine theme's `headings`, not from the type-axis tokens, so a profile that changed the type scale would change tokens no heading reads.

## Z-index / stacking layers

GDS does not publish a second, competing z-index scale. `@mantine/core/styles.css` (loaded via the mandatory `@sovereignsquad/gds-theme/styles.css` import) already ships a documented CSS variable scale — `--mantine-z-index-app` (100), `--mantine-z-index-modal` (200), `--mantine-z-index-popover` (300), `--mantine-z-index-overlay` (400), `--mantine-z-index-max` (9999) — and GDS defers to it as the single stacking authority rather than inventing a parallel one that could drift out of sync.

`gdsZIndexToken` (`@sovereignsquad/gds-theme`) exposes this scale by documented, typed tier name (`app`, `modal`, `nestedModal`, `popover`, `overlay`, `max`) so GDS's own components and consumers don't need to know Mantine's internal variable names. Any GDS component that renders fixed/sticky page-level chrome outside a Mantine overlay primitive (e.g. `BottomTabBar`, `FloatingActionPlacement`) must use `gdsZIndexToken.app` rather than an ad hoc number — this was a real, unpublished gap (see `DESIGN_SYSTEM_COMPETITIVE_GAP_ANALYSIS.md` P0 item 3) where two such components independently hardcoded different arbitrary values (200 and 20) with no shared authority.

Consumer rule: consumer fixed and sticky chrome (headers, sidebars, bars, floating buttons) and consumer overlays must take their stacking value from these tiers, through `gdsZIndexToken.<tier>` in JS or, in CSS, the `--mantine-z-index-*` variable the tier resolves to. Consumer chrome must stay at or below the `app` tier, so GDS overlays on the `modal`, `popover` and `overlay` tiers render above it. A parallel numeric scale is not allowed: chrome numbered above the `modal` tier covers every GDS modal. `nestedModal` (`calc(var(--mantine-z-index-modal) + 1)`) is the tier for a modal opened over an open modal or drawer: `ConfirmDialog` uses it, because the `GdsConfirmProvider` portal mounts at app start, before any page modal, and at equal z-index the later portal paints on top. GDS publishes no `--gds-*` z-index variables; CSS reads Mantine's names. Content that must sit above a GDS overlay uses a GDS overlay or notification surface rather than a higher number; the Mantine `Notifications` mount inside `GdsProvider` sits on the `overlay` tier. The same rule, with its identifier, is `global-css.z-index` in [`docs/SAFE_STYLING.md`](docs/SAFE_STYLING.md#global-css-in-a-gds-app).

## Elevation

FOUNDATION.md's "no decorative shadow layering" policy governs cards and surfaces, not overlays — FOUNDATION.md explicitly says "Overlays may use elevation." Previously this had no published contract at all (issue #395): `gdsTheme.components.Popover.defaultProps.shadow` is now explicitly set to `'md'` (`shadows.md`'s already-established, deliberate soft-shadow value), giving Popover and everything built on top of it — Menu, HoverCard, and Select/Combobox/MultiSelect/Autocomplete dropdowns, none of which set their own `shadow` prop internally — a documented elevation tier instead of an undocumented Mantine default. `shadows.sm` is deliberately left untouched: `Card`'s own `shadow: 'sm'` default already depends on it, and changing it would be a real visual regression for every card in the system. Mantine's `Modal` does not expose a theme-configurable `shadow` prop at all, so its elevation remains Mantine's own fixed, non-GDS-owned styling.

## Density

`GdsDensityProvider`/`useGdsDensity` (`@sovereignsquad/gds-core`) publish a global density-mode axis (`compact`/`comfortable`/`spacious`) that a product can set once at the app or section level, rather than relying only on each component's own scattered local density prop (`AdvancedDataTable`'s density state, `CardContracts`'s `density` prop). The provider does not change spacing tokens; the axis `mode` does (see Space roles). New density-aware call sites should read `useGdsDensity()` (or use `useGdsCardContract()`, the density-aware wrapper around `resolveGdsCardContract`) as the extension pattern, falling back to the ambient value only when no explicit `density` prop is passed — an explicit prop always wins.

## Where each lane gets its axis tokens (issue #765)

The axis tokens (`--gds-space-*`, `--gds-radius-*`, `--gds-elevation-*`, `--gds-control-height-*`, `--gds-shell-height-*`, `--gds-layout-*`, the type scale, `--gds-reaction-*`, `--gds-focus-ring-*` and the accent ramps) come from one resolver, `resolveGdsAxisTokens`, exported from `@sovereignsquad/gds-theme`, `/client` and `/server`. Each lane reaches it this way:

| Lane | Source of its axis tokens |
|---|---|
| `gdsTheme`, `gdsDarkPublicTheme`, `createPublicBrandTheme(...)` | The generated `:root` block between the `gds:axis-defaults` markers in `packages/gds-theme/styles.css`, which declares `resolveGdsAxisTokens(undefined)` (the `GDS_DEFAULT_*` axes) plus the `default` preset's `--gds-focus-ring`, the `gds:badge-defaults` and `gds:brand-defaults` blocks with the default-lane badge, brand and state roles from `getGdsDefaultLaneCssVariables()` (#968; brand primary and state info on the muted grey, see SEMANTIC_ROLE_TOKENS.md), and the `gds:chart-defaults` block with its chart roles (#954, docs/CHART_TOKENS.md). These themes inject no axis tokens of their own. |
| `createBrandTheme('harbor' \| 'ochre')` and the generic `createBrandTheme({ brandColors, fonts })` | `cssVariables`, which `GdsProvider` writes inline on the root element through `other.gdsCssVariables`. It holds the same axis set as the `:root` block, followed by the lane's semantic roles. |
| A theme preset (`useGdsThemePresetState`, the reference site) | The preset runtime writes `resolveGdsAxisTokens(preset axes)` inline on `<html>`. |

The `:root` block is a plain `:root` rule, so the provider's and the preset runtime's inline values, and subtree scopes such as `VibeThemeScope`, always override it. `gdsSpace()`, `gdsRadius()` and `gdsElevation()` therefore resolve in every lane. The block is generated by `npm run tokens:axis-css` (part of `npm run artifacts:refresh`) and drift-checked by `npm run verify:axis-css`; read the block for the values. `npm run verify:default-lane-axis-tokens` fails when a GDS component reads an axis token without a fallback that one of these lanes leaves undefined, and `npm run verify:default-lane-axis-runtime` measures the result in a browser.

**Flat-surface lane elevation.** `createPublicBrandTheme({ flatSurfaces: true })` (`gdsFlatSurfaceTheme`) sets Mantine's own shadow scale to `none` but keeps the default `--gds-elevation-*` tokens, the same as the flat presets (`high-contrast`, `harbor`, `ochre`, `meadow`, `linen`), which all emit a non-`none` `--gds-elevation-card`. Mantine components render flat in this lane; GDS components that read `--gds-elevation-*` keep their elevation.

## Raw `--gds-*` custom properties and Mantine's scales (#642, #1069)

Mantine's `xs`-`xl` steps for radius, spacing and font size are `var()` references to the axis
variables: `theme.radius.md` is `var(--gds-radius-md)`, `theme.spacing.md` is
`var(--gds-space-md)`, `theme.fontSizes.md` is `var(--gds-font-size-md)`. `theme.spacing` also
carries `none`, `3xs`, `2xs`, `2xl`, `3xl` and every space role (next sections), so
`gap="2xs"` and `gap="stack-gap-tight"` resolve. Before #1078 it carried only `xs`-`xl`, and a
prop naming any other key read an undefined `--mantine-spacing-*` variable and fell back to the
component's own default (16px for `Stack` and `Group`). A preset that declares
a shape, density or typography axis therefore changes what `radius="md"`, `p="md"`, `fz="md"` and
every `var(--mantine-radius-md)` render, with no Mantine override of its own. The defaults in
`styles.css` and in the default preset equal Mantine's own values, so the default lane renders
the same as before.

The references carry no fallback. Mantine converts scale values with `rem()`, which splits a
string on commas, so `var(--gds-radius-md, 0.5rem)` would be broken apart. The variables are
always defined: the `:root` block in `styles.css`, the provider and every preset resolver emit
them. `--mantine-radius-md` is declared on the theme root, so it resolves against the
`--gds-radius-md` in effect there; a subtree scope that redeclares `--gds-radius-md` changes the
role tokens and `var(--gds-radius-md)` inside it, not `--mantine-radius-md`.

Heading sizes, line heights, heading weights and font families are routed through the
typography axis ([Heading scale](#heading-scale)). `GdsThemeGeometryReference` measures each of
them per preset, and the `verify:theme-geometry-runtime` canary overrides every one of them.

## Control sizing per size step (#1070)

How large each `xs`-`xl` control renders is part of the density axis. `gdsTheme` sets each
control's size variables through Mantine's `vars` channel, which Mantine 7 and 9 share:

| Token | Default | Read by |
|---|---|---|
| `--gds-control-height-<size>` (`controlHeights`) | 32, 36, 44, 52, 60px | `Button`, every Input-based field (`TextInput`, `Select`, `MultiSelect`, `Autocomplete`, `NumberInput`, date inputs and the rest), `ActionIcon` at `input-<size>` |
| `--gds-control-padding-x-<size>` (`controlPaddingX`) | Mantine's button padding | `Button` |
| `--gds-control-font-size-<size>` (`controlFontSizes`) | `var(--gds-font-size-<size>)` | `Button`, Input-based fields, `SegmentedControl`, `Chip` |
| `--gds-control-icon-size-<size>` (`controlIconSizes`) | `1rem` | Tabler icons in a `Button` section |
| `--gds-control-gap-<size>` (`controlGaps`) | `var(--gds-space-xs)` | space between a `Button` label and its section |
| `--gds-control-scale-<size>` (`controlScale`) | `1` | `ActionIcon`, `CloseButton`, `Checkbox`, `Radio`, `Switch`, `Chip`, `Badge`, `Pill`: a multiplier on Mantine's own per-size dimensions |

Padding and gap scale with the density mode like spacing. Heights below 44px are clamped except
the recorded `xs` and `sm` exceptions. Input-based fields never render their label below 16px,
whatever `controlFontSizes` declares, so mobile browsers do not zoom on focus. A size with no
named step (`compact-*`, a literal length) keeps Mantine's values; a compact `Button` still sizes
its icons and gap from its base step. `Tabs` has no size prop: its tab padding and label follow
the spacing and font-size steps.

On a touch screen (`pointer: coarse`) `styles.css` sets `--gds-touch-target-min` to
`--gds-control-height-md`, and no governed control is drawn lower: every `Button` (compact sizes
too), every Input-based field, `ActionIcon` and `CloseButton` from `md` up, the button of a `PasswordInput`, filter
chips, removable tags, sortable table headers, and the first line of a `Checkbox`, `Radio` or `Switch` label. With a mouse the variable
is unset and the heights above apply. `ActionIcon` and `CloseButton` at `xs` and `sm`, and one marked
`data-gds-target-exception`, keep their size. Use `max(<height>, var(--gds-touch-target-min, 0px))`
for a control of your own. `verify:touch-target-floor-runtime` counts what is still smaller on the
reference site and fails above its budget.

Every registered preset composes over `gdsTheme`, so a preset's own component overrides add to
these routes rather than replacing them. A preset that wants different control sizes declares
them on its density axis; `harbor`, `ochre`, `partner-discovery` and `linen` use
`GDS_BRAND_LANE_DENSITY_AXIS`, whose `xs` and `sm` controls are 38px.

Default-lane change: `Button` and Input-based fields at `xs`, `md` and `lg` render 2px taller
than Mantine's 30, 42 and 50px, matching the declared 32, 44 and 52px; `md` now meets the 44px
target floor. Tabler icons in button sections render at the theme's icon size, 1rem by default;
pass `style` on the icon to size one differently.

## Space roles (#1071)

Spacing inside components is part of the density axis. A component names a space role and a
tier for every gap, padding and margin (`gap="stack-gap-tight"`, `p="card-padding"`), never a
step, so a theme can open up card padding without moving the gap between a title and its
description.

| Role | Where it applies |
|---|---|
| `card-padding` | inset of a `Card` or `Paper` |
| `panel-padding` | inset of an unframed region, toolbar or row container |
| `pill-padding` | block inset of a pill-shaped label |
| `section-gap` | space between page sections, and the margin around a block |
| `stack-gap` | space between stacked blocks inside one region |
| `inline-gap` | space between items in a row |
| `grid-gap` | gutter of a card or tile grid |
| `form-row-gap` | space between the rows of a form |
| `list-item-padding` | inset of a table cell or list item |
| `page-gutter` | inline inset of page content from the viewport edge |
| `text-gap` | space between tightly related elements: a title and its description, an icon and its label |

Each role has seven tiers, tightest first: `2xtight`, `xtight`, `tight`, `default`, `loose`,
`xloose`, `2xloose`. The name of the `default` tier is the role itself (`stack-gap`); the others
append the tier (`stack-gap-tight`). `GDS_SPACE_ROLE_KEYS` lists all 77 names, and
`gdsSpaceRoleKey(role, tier)` builds one. Each resolves to `--gds-space-<name>`, and
`gdsTheme.spacing` names every one, so Mantine spacing props, Mantine style props and the
`GdsStack`/`GdsInline`/`GdsGrid` layout primitives all accept them. Mantine style props
(`p`, `px`, `py`, `m*`) drop the first hyphen of a key before looking it up, so
`gdsTheme.spacing` also carries that spelling of every role key (`cardpadding-tight`), reading
the same token; without it `p="card-padding"` renders 0px. `theme.test.ts` checks both
spellings, and `verify:theme-geometry-runtime` measures a style-prop role (`panel-padding`,
`pill-padding`) in every preset.

No `space` step is 6px or 8px. Use `text-gap` (6px) and `text-gap-loose` (8px), or `list-item-padding-xtight` and `-tight` inside a row; where no role fits the meaning, use `2xs` (4px) or `xs` (10px).

Default tiers (`GDS_DEFAULT_SPACE_ROLES`), in px at the default scale:

| Roles | `2xtight` | `xtight` | `tight` | `default` | `loose` | `xloose` | `2xloose` |
|---|---|---|---|---|---|---|---|
| `text-gap`, `pill-padding` | 0 | 2 | 4 | 6 | 8 | 10 | 12 |
| `list-item-padding` | 4 | 6 | 8 | 10 | 12 | 16 | 20 |
| `section-gap` | 4 | 10 | 12 | 16 | 20 | 32 | 64 |
| every other role | 4 | 10 | 12 | 16 | 20 | 32 | 48 |

A tier that defaults to a step reads that step's token, so it follows the theme's scale and the
density factor. A theme moves a tier with `GdsDensityAxis.spaceRoles`, to a step or a CSS length:

```ts
axes: { density: { ...GDS_DEFAULT_DENSITY_AXIS, spaceRoles: { 'card-padding': { default: 'xl' }, 'inline-gap': { tight: '14px' } } } }
```

A length is scaled by the density factor too, so `compact` and `spacious` change every role.

There are no 6px or 8px steps. At the default density those sizes are roles: `text-gap` and
`pill-padding` (6px, `-loose` 8px) and `list-item-padding-xtight` (6px) and `-tight` (8px).
Where no role fits the meaning, use the 4px or 10px step.
An unknown role, an unknown tier, or a value that is neither a step nor a length throws
`GdsAxisError`.

The defaults reproduce the steps the components named before, with one change: the `gap="2xs"`
and `gap="4xs"` sites, which rendered 16px through an undefined variable (#1078), now render 4px. Literal pixel gaps (`gap={4}`, `gap={6}`) moved onto `text-gap` tiers of the
same size and now follow the density factor. `resolveGdsCardContract` returns `padding` as a
`card-padding` tier and `gap` as a `stack-gap` tier; `DetailProfileShell`'s `padding` prop takes
`card-padding-tight`, `card-padding` or `card-padding-loose`.

`npm run verify:density-token-adoption` fails a JSX spacing prop in a gds-core or gds-admin
component that names a step, a number other than `0`, or a key `gdsTheme.spacing` does not
declare. `0`, `none`, `auto` and props passed through from a caller are allowed.

**Radius roles (#953).** `gdsTheme`'s Card, Paper, Button, TextInput, Badge, Chip, Modal and Drawer take their `radius` from the role tokens (`var(--gds-radius-card)` and so on). The `default` shape profile sets the roles to what the components rendered before: card and panel `lg`, badge `xl`, chip `pill`, drawer `none`, the rest `md`. A lane with its own radius scale declares it on its shape axis (`GDS_CLASS_USA_SHAPE_AXIS`); presets whose Mantine `defaultRadius` is not `md` carry it on the `modal` role (`high-contrast` `sm`, `ochre` `lg`). `Avatar` takes the `avatar` role and `ActionIcon` and `CloseButton` the `button` role (#1184). Package components set no literal radius: they use these defaults or a `var(--gds-radius-<role>)`, which `verify:shape-token-adoption` enforces. A `radius` a consumer passes, and a brand theme that overrides component defaults, still win. `GdsShapeElevationSystemReference` states live how many of the 14 radius roles a theme differentiates.

## Declared versus rendered geometry (#1068)

`GdsThemeGeometryReference` (Foundations, "Sizes and Shapes per Theme") renders real components in the active theme beside hidden probes that resolve the tokens the theme declares, and measures both: radius steps and the button, input and card radius roles; spacing steps `3xs`-`3xl` and the `default` tier of every space role; at every size step, the height, padding, label size, icon size and gap of `Button`, the height and label size of inputs, and the size of `ActionIcon`, `CloseButton`, `Checkbox`, `Radio`, `Switch`, `Chip`, `Badge`, `Pill` and the `SegmentedControl` label; text sizes; body and display font lanes. Each row states the declared value, the rendered value and whether they match, within 0.5px.

`npm run verify:theme-geometry-runtime` reads those rows on the built reference site for every preset, plus:

- the shell: header height against `--gds-layout-header-height` (`--gds-layout-header-height-tall` for a `tall` header) and sidebar width against `--gds-layout-sidebar-width` (`--gds-layout-rail-width` for a `rail`);
- the layout structure (#1072): `layout.structure.navigation` (the column is visible on the declared side; hidden for `drawer` and for a `hidden` sidebar; for `top`, a horizontal band below the header and no column), `layout.structure.headerAlign` (the brand row is centred within 2px for `center`) and `layout.structure.contentWidth` (the docs content column is the declared container width, the full width for `auto`);
- every preset again in the dark scheme (`<preset>:dark`);
- every preset at 390px (`<preset>:phone`): a `bottom-bar` preset renders its navigation in a bar on the bottom edge at `--gds-layout-bottom-bar-height`, with a safe-area inset and no menu toggle; any other preset shows the toggle and no bar;
- RTL scopes (`<preset>:rtl`, the Arabic locale): the navigation column is on the mirrored side, for a start and an end placement;
- the theme card wall on `/themes` (#1081): a radio group with the page's preset checked, and every card's radius and title typeface equal to what its own preset declares when that preset runs the page;
- `canary` scopes: the default preset, a preset with a tall header and a preset with a rail, with every checked token overridden to an off-scale value, which fails any component that ignores a token even when no preset changes it;
- `identity`: a preset whose declared geometry equals the default preset's.

Known failures are listed in `scripts/theme-geometry.baseline.mjs`, each with the issue that removes it. An unlisted failure fails the gate, and so does a listed failure that no longer occurs, so the list only shrinks. The current result is in `audit/theme-geometry-runtime.json`. The two-scale split described in the previous section is one of the listed failures: the Mantine spacing, radius and font-size scales do not follow a theme's axes until #1069.

### Shape profiles (#953)

`GdsShapeAxis.profile` selects a role map from `GDS_SHAPE_PROFILES`: `default`, `operations` (cards, panels, surfaces, buttons, inputs, chips and media on `sm`, for dense tables and lists) or `workspace` (surfaces, modals, drawers, sheets and media on `lg`). `operations` and `workspace` are layered over `default`, and explicit `roles` win over the profile. No preset selects a profile, so the default output is unchanged.

For one part of a page, `GdsShapeScope` (`@sovereignsquad/gds-core`) sets the profile's own role variables on its own element, never the document root; roles the profile does not list, and every role under `default`, stay the theme's. Each role points at a step token (`var(--gds-radius-sm)`), so it follows the active theme's own scale. Modals and drawers render in a portal outside the scope: give them `withinPortal={false}` or spread `getGdsShapeScopeStyle(profile)` into their `styles`. `GdsShapeElevationSystemReference` renders the same components under each profile.

**One-time code spacing.** `GdsTypographyAxis.codeTracking` (0.3em by default) is emitted as
`--gds-tracking-code` for every theme and validated like a `tracking` value. `GdsOneTimeCodeInput`
uses it.

**Typography tracking follows the same split, with one real gap.** `GdsTypographyAxis`
supports a `tracking` map, and `resolveGdsTypographyTokens()` emits `--gds-tracking-*` from
it — but `createBrandTheme(...)`'s `cssVariables` carry the default typography axis, which
declares no `tracking` map, so they contain no `--gds-tracking-*`. A theme that wants
tracking applied to the document must call `resolveGdsTypographyTokens()` with its own
`tracking` map and merge the result. Whether a
given brand lane (e.g. `harbor`) *should* populate a tracking scale by default is a
brand-design decision left to that theme, not a system default every lane must set.
`tracking` values ARE validated at resolution time (issue #695) — `normal`, a signed
px/rem/em/ch length, or a `var()` reference; a percentage, a bare unitless number, or an
arbitrary string throws `GdsAxisError` instead of shipping straight through to CSS.

**Elevation roles and italic typography (issue #695).** `GdsElevationRole` carries two more
members, `sidebar` and `pin` (appended after `tooltip`), each defaulting to step 1 in
`GDS_DEFAULT_ELEVATION_AXIS.roles`. `GdsElevationAxis.roles` accepts `GdsElevationStep |
GdsElevationValue` per role — a role may either pin a shared step or declare its own
directional shadow (or `{ kind: 'none' }`) without touching the shared, monotonic step ramp,
mirroring how a shape-axis role can already carry a literal radius instead of a step name.
`GdsTypographyAxis` also gained `fontStyles?: Partial<Record<GdsTextSizeStep, GdsFontStyle>>`
(`GdsFontStyle = 'normal' | 'italic'`), resolving to `--gds-font-style-<step>` and emitted only
for the steps a theme declares. No preset declares any of these inputs yet; this is pure
mechanism work in `packages/gds-theme/src/axes.ts`.

## Layout (shell geometry, issue #698)

`GdsThemeAxes` carries a `layout?: GdsLayoutAxis` key (`packages/gds-theme/src/axes.ts`),
following the file's own recipe for adding an axis: a type, `GDS_DEFAULT_LAYOUT_AXIS`,
`validateGdsLayoutAxis`, and a `resolveGdsLayoutTokens` branch in `resolveGdsAxisTokens`.

Unlike `motion` (which emits only declared overrides), `layout` is emitted unconditionally, like
`shape` and `density`: every preset resolves the full `--gds-layout-*` namespace
whether or not it declares `layout` at all, so `DiscoveryShell`/`BottomTabBar` reading
`var(--gds-layout-*, ...)` get a real token on every preset, and their literal fallback is a
safety net for rendering with no GDS theme runtime present, not the normal path.

The tokens: `sidebar-width` (280px default), `header-height` (60px), `footer-height`
(68px), `nav-item-height` (44px), `content-max-width` (1400px), `list-rail-width` (480px),
`bottom-bar-height` (64px), `content-bottom-padding` (derived, `calc(bottom-bar-height +
space-xl)`), `sheet-top-radius` (defaults to the shape axis's `sheet` ROLE token, not a
step, so repointing that role repaints bottom sheets without a second declaration),
`side-rail-width` (240px, the on-page contents rail of `DocsPageShell` and `ArticleShell`) and
`reading-max-width` (760px, the `ArticleShell` reading column).

### Layout structure (#1072)

`GdsLayoutAxis.structure` decides the page structure. It holds keywords, not lengths, so it is
not emitted as CSS: the shells read it at render time through `useGdsLayoutStructure()`, which
follows the preset the theme runtime has applied to `<html>`, and re-render when it changes.
Inside a `GdsVibeThemeScope`, it returns the scoped preset's structure instead, so a shell in a
nested preview is laid out by that preset.
`getGdsThemeLayoutStructure(presetId)` and `resolveGdsLayoutStructure(axis)` return the same
value outside React. Each field is a closed set, and an unknown value throws.

| Field | Values (default first) | Read by |
| --- | --- | --- |
| `navigation` | `sidebar`, `sidebar-end`, `drawer`, `top` | `DiscoveryShell` and every shell built on it (`DocsShell`, the gds-admin `AppShell`): a column at the inline start, a column at the inline end (Mantine's `aside` region), no column with the header toggle shown at every width, or a horizontal band at the top of the main region |
| `sidebarStyle` | `full`, `rail`, `hidden` | `DiscoveryShell`: a labelled column at `--gds-layout-sidebar-width`; an icon-only column at `--gds-layout-rail-width` whose items keep their label as their accessible name; or a column closed until the header toggle opens it |
| `headerAlign` | `start`, `center` | `DocsShell`: the brand row at the inline start, or centred between the toggle and the actions |
| `headerStyle` | `auto`, `compact`, `tall` | `DiscoveryShell`: `tall` uses `--gds-layout-header-height-tall`. `PublicShell`: `compact` selects its compact header, and its default height is `--gds-layout-header-height-tall` |
| `phoneNavigation` | `auto`, `drawer`, `bottom-bar` | `DiscoveryShell`: `bottom-bar` puts the navigation in a bar on the bottom edge at phone width, with a safe-area inset and no menu toggle; items stack icon over label and share the width, and the document's `scroll-padding-bottom` matches the bar. `PublicShell`: `bottom-bar` with `navItems` selects the bottom tab bar, `drawer` the drawer |
| `contentWidth` | `auto`, `full`, `narrow` (720px), `standard` (960px), `wide` (1320px) | `DocsShell`'s content column, through the Mantine container sizes `sm`, `md` and `xl`; `PublicShell` and `ArticleShell` through `--gds-layout-content-width`. `auto` keeps each shell's own width: full in `DocsShell`, `lg` in `PublicShell` and `ArticleShell` |
| `gridColumns` | `12` (an integer from 1 to 24) | `GdsColumnGrid` without a `columns` prop, through `--gds-layout-grid-columns` |

#### Change the place of the navigation in a preset

Pass `structure` where the app resolves its preset. It replaces only the fields it names; colours,
shapes, type and the other structure fields stay the preset's.

```tsx
const theme = resolveGdsThemePreset('high-contrast', { structure: { navigation: 'sidebar' } });
<GdsProvider theme={theme}>…</GdsProvider>
```

A server-rendered app passes it to `getGdsThemePresetDocument('high-contrast', { structure: { navigation: 'sidebar' } })`,
and a preview to `GdsVibeThemeScope structure`. A brand theme declares it as
`createBrandTheme({ …, axes: { layout: { structure: { navigation: 'sidebar' } } } })`. For one shell only,
use its `navigation` prop. The option travels as `theme.other.gdsLayoutStructure`, with `contentWidth` and `gridColumns` also as custom properties; do not write that
field by hand. It belongs to the theme object, so it stays when the reader picks another preset in a
theme picker.

`DiscoveryShell navigation="adaptive"` is a prop value only: it places the navigation by the layout class
of the screen and does not read `navigation`, `sidebarStyle` or `phoneNavigation`.

`auto` means each shell's own default. A shell prop (`navigation`, `sidebarStyle`, `headerStyle`,
`phoneNavigation`, `headerAlign`, `contentWidth`) overrides the theme. At phone width every
placement except a bottom bar opens the navigation from the header toggle. `SidebarNav` reads
`useGdsNavPresentation()`, which `DiscoveryShell` provides: horizontal in a top band or bottom
bar, a rail in a `rail` column. `PublicShell` keeps its own `maxContentWidth` and `compact`
props; its footer height and the padding above a bottom tab bar read
`--gds-layout-footer-height` and `--gds-layout-content-bottom-padding`.

Lengths that go with the structure: `header-height-tall` (72px), `rail-width` (72px),
`lede-max-width` (640px, the lede under a page title in `GdsPageTemplates` and the gds-admin
`WorkspaceHeader`) and `form-max-width` (540px, the `AuthShell` form column). `header-height-tall`
and `rail-width` keep the 44px target floor.

### Headings that grow with the screen (#1348)

Give a heading level a `minSize` and it grows from that size on a phone (360px wide) to `size` on a
desktop (1200px wide):

```ts
createBrandTheme({
  name: 'shop',
  roles: { primary, page, text },
  axes: { type: { headings: { h2: { minSize: '1.75rem', size: '3rem', lineHeight: 1.05 } } } },
});
```

Both sizes are a text step or a rem or px length, the smaller one first; anything else is an error. They
keep the reader's text size. The `lineHeight` of such a level also applies to the title role of that size,
as `--gds-heading-<level>-title-line-height`: `PageTitle` (`h1`), `SectionTitle` (`h2`) and `CardTitle`
(`h4`). A level without `minSize` has one size, and its title role keeps its own line height.

### Poster headline (#1325)

`GdsTypographyAxis.posterTitle` sets the headline of `EditorialHero layout="poster"`: `size` (the largest
size, rem or px), `lineHeight` (0.8 to 2), `tracking` and `weight`, merged over
`GDS_DEFAULT_POSTER_TITLE` and emitted as `--gds-poster-title-*`. Arabic, Hebrew, Chinese, Japanese and
Korean headlines use normal tracking and a line height of at least 1.15. The brand
colour of the band and its text are the roles `--gds-bg-brand` and `--gds-text-on-brand`; see
[`docs/SEMANTIC_ROLE_TOKENS.md`](docs/SEMANTIC_ROLE_TOKENS.md).

### Poster badge and product art ground (#1342)

Two optional brand roles colour the storefront parts that follow the accent by default:

```tsx
createBrandTheme({
  roles: { primary, accent, page, text, posterBadge: '#0b5d3b', productArtGround: { light: '#d8ecff', dark: '#12263a' } },
});
```

`posterBadge` is the round badge of `EditorialHero layout="poster"`; its text is derived at 4.5:1.
`productArtGround` is the ground behind a framed `GdsProductArt`; the outline of the pack is derived at 3:1.
One value serves both schemes. A named brand sets `--gds-poster-badge-bg` and `--gds-product-art-bg` in
`cssVariables`, with `-dark` for the dark scheme, and gets the same derived colours. A text or outline
colour of your own is measured with the other [contrast pairs](#createbrandtheme-contrast-scope). A
theme without these roles emits no token for them and looks as before.

### Page band ground (#1360)

The optional role `pageBand` is the ground of `PageBand`. Without it the band is a light tint of the brand
colour, which does not suit every page: a red brand on a sand ground would get a pink band.

```tsx
createBrandTheme({ roles: { primary: '#c8102e', page: '#ffffff', text: '#1a1a1a', pageBand: '#e8d9c2' } });
```

The text of the theme stands on the band, so a ground on which it does not reach 4.5:1 throws, and the
secondary text is derived at 4.5:1. One colour of a light brand is for the light scheme only, as with
`page`, and the dark scheme keeps the tint; pass `{ light, dark }` for both. A named brand sets
`--gds-page-band-bg` in `cssVariables`, with `-dark` for the dark scheme. `PageBand` itself takes no colour.

### Geometry archetypes (#1074)

`GDS_GEOMETRY_ARCHETYPES` (`@sovereignsquad/gds-theme`) holds five complete starting geometries:
`compact-operations`, `comfortable-product`, `spacious-editorial`, `rounded-playful` and
`structured-enterprise`. Each sets shape, density, layout (with its structure), type scale,
elevation, motion and surface; type lanes stay on the default lane so a preset's own faces
apply. `gdsArchetypeAxes(id, deviations)` returns a preset's axes: the archetype with the preset's
deviations merged one level deep (`shape.roles`, `density.spaceRoles`, `type.treatments`,
`elevation.roles` and `layout.structure` key by key). Every colour preset declares an archetype;
the identity presets declare their own axes.

A brand theme declares geometry the same way: `createBrandTheme` takes `archetype` and `axes`
(`GdsBrandGeometryOptions`) on every lane, resolved with `mergeGdsThemeAxes`. Without either the
Harbor and Ochre lanes keep their own axes and the custom lane uses the defaults. When either is
set, the layout structure travels as `mantineTheme.other.gdsLayoutStructure`, and
`useGdsLayoutStructure()` reads it in preference to the ambient preset's, so the shells follow
the brand (#1076).

Governance rules:

- **Scheme-independent.** The resolver takes no `scheme` parameter; shell geometry does not
  fork light/dark the way color and accent do.
- **Density-invariant, deliberately.** `compact`/`spacious` do not scale `--gds-layout-*`
  values — the density resolver's own rationale (scaling would redesign, not adjust: a 240px
  sidebar at 0.75 becomes an unreadable 180px) applies here even more directly, since shell
  regions are structural, not typographic rhythm.
- **44px target floor, same enforcement shape as density.** `headerHeight`/`footerHeight`/
  `bottomBarHeight` throw below 44px with no exception path — these regions host interactive
  44px targets (the burger toggle, footer actions, bottom-tab items) and cannot be shorter than
  the targets they contain. `navItemHeight` enforces the same floor through one recorded
  exception, `GDS_LAYOUT_DIMENSION_EXCEPTIONS.navItemHeight`, mirroring
  `GDS_CONTROL_HEIGHT_EXCEPTIONS`'s precedent: a dense sidebar nav row may render below 44px
  visual height only where the interactive row (full row width plus vertical padding) still
  preserves a 44px effective hit target. A consumer declaring a sub-44px `navItemHeight` owns
  that obligation.
- **Backward-compatible by construction, with one change.** `DocsShell` no longer passes a
  72px header height, so its header follows `--gds-layout-header-height` (60px by default).
  `DiscoveryShell`'s `sidebarWidth`/`headerHeight`
  prop defaults and its inline footer height, and `BottomTabBar`'s bar-height `calc()`, changed
  to `var(--gds-layout-*, <same literal as before>)` — with no theme runtime present, rendered
  geometry is pixel-identical to before this axis existed. An explicit prop still wins over the
  token default.
- **Not the `GDS_SHELL_HEIGHTS` constants.** `resolveGdsShellHeightTokens`'s `--gds-shell-height-*`
  set is a separate, fixed, non-themed `PublicShell` header-variant table; the two namespaces
  are not interchangeable and folding one into the other is a distinct, future decision.

## Design rule profiles (milestone: Design Rule Profiles, issues #643-#653)

Full narrative, research grounding, worked adoption example, and FAQ:
[`docs/DESIGN_RULE_PROFILES.md`](docs/DESIGN_RULE_PROFILES.md). This section states only the
governance rules — the constraints future changes to this axis must keep satisfying — not the
full technical explanation, matching how this file treats every other cross-cutting axis.

`GdsThemeAxes` carries a ninth, optional axis: `designRuleProfile?: GdsDesignRuleProfile`
(`packages/gds-theme/src/axes.ts`). Governance rules:

- **Additive and optional, always.** `GDS_DEFAULT_DESIGN_RULE_PROFILE` (no proportion claim,
  `custom` harmony, `1.25` Major Third type scale, `AA` contrast) is a profile every existing
  theme already satisfies with zero behavior change. A future change to this axis must
  preserve that: no theme may be silently opted into a stricter profile.
- **Computed, never hand-typed.** Color-proportion classification (`resolveGdsColorProportionProfile`),
  type-scale naming (`resolveGdsTypeScaleProfile`), and color-harmony classification
  (`resolveGdsColorHarmonyProfile`) all read live source values (role names, the real
  typography axis ratio, real preset hex colors) — a hand-asserted classification for any
  preset is a governance violation of this axis, not an acceptable shortcut.
- **`validateGdsDesignRuleProfile(profile, themeId)`** follows this file's own `axes.ts`
  established pattern: throws a single `GdsAxisError` on the *first* violation found, matching
  `validateGdsShapeAxis`/`validateGdsDensityAxis` — it does not accumulate every violation into
  one report (that is `GdsBrandThemeError`'s distinct, separate pattern in `brand-tokens.ts`).
- **Declared and measured are two different, non-reconcilable metrics — never conflate them.**
  Declared/intended (token-role classification) and measured/rendered (real pixel-area
  sampling on the reference site) can legitimately diverge; no future work may present one as
  a "correction" of the other, or silently drop the distinction in UI or docs.
- **Enforcement stays source-level and advisory-first.** The lint rule, dev-time warning, and
  `gds-compliance check-design-rules` CLI are opt-in and `warn`-severity by default; the
  measurement budget (`designRuleUnclassifiedRate`) is `advisory: true`. Promoting any of
  these to a hard blocking gate is an explicit, separate governance decision — not a change
  bundled silently into an unrelated fix.
- **No simulated or estimated measurement.** Anywhere a measured percentage is shown (the
  Theme Lab panel included), it must be read from the real, committed
  `audit/design-rule-coverage.json` artifact — never a placeholder or hand-typed estimate.

## CSS VibeThemes

GDS must provide expressive color lanes for real products. Light mode and dark mode are scheme choices, not the full theme offering. A VibeTheme is a package-owned visual contract that combines a Mantine theme preset with CSS variables for canvas, shell, surface, border, text, muted text, primary, accent, glow, gradient, and hero treatments.

Approved colorful preset ids:

- `sunset` - warm orange product energy
- `oceanic` - cool cyan-blue product clarity
- `forest` - grounded green product trust
- `ruby` - bold red high-attention product surfaces
- `amber` - golden operational warmth
- `neon-night` - dark-forward lime campaign surfaces
- `skyline` - indigo technology surfaces
- `aurora` - teal-cyan optimistic app surfaces
- `coral` - expressive creator, commerce, and social surfaces
- `mint` - clean growth, health, and learning surfaces
- `orchid` - grape editorial and premium surfaces
- `royal` - confident violet SaaS and professional surfaces
- `cosmic` - highly saturated blue-violet-cyan-magenta launch and showcase surfaces

Usage rule:

```ts
import {
  getGdsVibeThemes,
  resolveGdsThemePreset,
  resolveGdsVibeTheme,
  useGdsThemePresetState,
} from '@sovereignsquad/gds-theme/client';

const theme = resolveGdsThemePreset('coral');
const vibe = resolveGdsVibeTheme('coral');
const availableVibes = getGdsVibeThemes();

const { selection, setPreset, setScheme, setFontLane, reset } = useGdsThemePresetState();
```

Runtime rule:

- `useGdsThemePresetState(...)` must set `data-gds-theme-preset`, `data-gds-theme-runtime`, `data-gds-font-lane`, `data-mantine-color-scheme`, and the `--gds-vibe-*` CSS variables on the document root.
- `useGdsThemePresetState(...)` switches fonts by setting `--gds-font-family-body`, `--gds-font-family-display` and `--gds-font-family-mono`. It adds no stylesheet: `styles.css` declares the fonts of every lane.
- The official site must use the selected VibeTheme across the whole shell, not only inside the Theme Lab card.
- VibeTheme visuals must be CSS-only: gradients, color-mix, surface variables, and component tokens are allowed; pixel/image backgrounds are not the default theme mechanism.
- `cosmic` is the sanctioned high-saturation reference lane. If teams need a dramatic multicolour app vibe, start from `cosmic` instead of building route-local image or gradient systems.

### A preset as a product's fixed theme

A product that uses one preset as its theme, with no user switching, takes it from
`getGdsThemePresetDocument(id, { colorScheme })`. Every entry exports it (`/server` included) and it
needs no DOM, so the server renders all of it on the first paint:

| Field | Where it goes |
|---|---|
| `htmlAttributes` | on `<html>`: `data-gds-theme-preset`, `data-mantine-color-scheme`, `data-gds-font-lane`, `data-gds-style-profile`, and `data-gds-sketch` for a sketch preset. The preset rules in `styles.css` are keyed on `html[data-gds-theme-preset]`, so they must be on `<html>` itself. |
| `css` | in a `<style>` element in `<head>`: the `getGdsVibeThemeCssVariables` values for both schemes, under `:root[data-gds-theme-preset='<id>']` and its `[data-mantine-color-scheme='dark']` variant. |
| `fontStylesheetUrls` | nowhere: deprecated and always empty. `styles.css` serves the fonts. |
| `theme` | `GdsProvider`'s `theme`: `resolveGdsThemePreset(id)` with `other.gdsPresetId` set. |

```tsx
// app/layout.tsx (Next.js App Router)
import '@sovereignsquad/gds-theme/styles.css';
import { getGdsThemePresetDocument } from '@sovereignsquad/gds-theme/server';
import { GdsProvider } from '@sovereignsquad/gds-theme/client';

const preset = getGdsThemePresetDocument('cobalt', { colorScheme: 'light' });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...preset.htmlAttributes}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: preset.css }} />
      </head>
      <body>
        <GdsProvider theme={preset.theme} defaultColorScheme="light">{children}</GdsProvider>
      </body>
    </html>
  );
}
```

Pass the same scheme to `GdsProvider` as to `getGdsThemePresetDocument`. Do not also mount
`useGdsThemePresetState`: it writes the stored selection inline on `<html>`, over these values.
`verify:theme-preset-ssr-runtime` server-renders this document for every preset in both schemes,
loads it with script execution disabled, and fails when a variable inside `GdsProvider` computes
differently from `getGdsVibeThemeCssVariables`.

Do not create a product-local theme catalog to achieve colorful branding. If a color lane is missing, add it to the GDS preset registry (see "Preset registry"), document the intended product use, add live Theme Lab coverage, and verify the lane through package tests.

Avoid:

- route-local theme state that resets on navigation
- hardcoded app-only gradients outside the GDS VibeTheme registry
- using image backgrounds as the theme identity
- changing only `primaryColor` while leaving shell, controls, cards, nav, focus, and page canvas visually neutral
- consumer-owned `createTheme(...)`, `mergeMantineTheme(...)`, or `extendGdsTheme(...)` theme catalogs

## Preset registry (issue #961)

A built-in preset is one module, `packages/gds-theme/src/presets/<id>.ts`, whose default export is `defineGdsThemePreset({ id, catalog, vibe, mantine?, semanticOverrides? })`, and one entry in `gdsThemePresetRegistry` (`presets/index.ts`). Everything else is derived from that list:

| Derived surface | Source |
|---|---|
| `GdsThemePresetId` union | `(typeof gdsThemePresetRegistry)[number]['id']` |
| `getGdsThemePresets()` | each preset's `catalog`, in registry order |
| `resolveGdsThemePreset(id)` | each preset's `mantine` (a theme, or a function of `{ createBrandTheme }` called once); `brand` is composed per call from its options |
| `getGdsVibeThemes()` / `resolveGdsVibeTheme(id)` | each preset's `vibe`, in registry order |
| Hand-authored semantic roles | each preset's `semanticOverrides`, emitted by `semantic-token-source.ts` |

`defineGdsThemePreset` throws when `vibe.id` differs from `id`. Registry order is the order of the Theme Lab select, the vibe picker and the token graph. `verify:theme-governance` reads the built registry: every approved colorful id must be in both the catalog and the vibe list, ids are unique, and both lists carry the same ids in the same order. `verify:token-single-source` scans the preset modules, so a literal semantic-role table in one fails it.

## Fonts and text treatment belong to the theme (#1073, #1079)

A theme's typography axis decides which faces render and how each text role is set.

### Font families

`GdsTypographyAxis.lanes` names a body lane and a display lane from the closed lane registry
([Font lanes](#font-lanes-must-cover-every-supported-language)); an unregistered id throws. The
axis emits:

| Token | Value |
| --- | --- |
| `--gds-font-family-body` | the body lane's `body` stack |
| `--gds-font-family-display` | the display lane's `heading` stack |
| `--gds-font-family-mono` | the `mono` stack of `lanes.mono` (defaults to the body lane) |

`gdsTheme.fontFamily`, `fontFamilyMonospace` and `headings.fontFamily` read these variables, so
switching the preset changes every face without rebuilding the Mantine theme.
`getGdsThemeFontLanes(presetId)` returns the lanes a preset declares. `useGdsThemePresetState`
loads the stylesheet of each declared lane other than `inter`.

A visitor can still choose a lane. The runtime stores `fontLaneSource: 'user'` with it, keeps the
preset's Mantine theme (recording the lane in `theme.other.gdsFontLane`) and overrides
`--gds-font-family-body` and `--gds-font-family-display` with that lane's stacks; the mono face
stays the theme's. `setFontLane(null)` returns to the theme's fonts. A stored value without `fontLaneSource` is read as `'theme'`.
`GdsVibeThemeScope` maps Mantine's font variables onto the scoped ones, so a scoped preview
renders its own faces.

### Heading scale

`GdsTypographyAxis.headings` sets `size`, `lineHeight` and `weight` per level, merged over
`GDS_DEFAULT_HEADING_SCALE`:

| Level | Size | Line height | Weight |
| --- | --- | --- | --- |
| `h1` | 2.5rem | 1.3 | 800 |
| `h2` | 1.75rem | 1.35 | 700 |
| `h3` | 1.25rem | 1.4 | 600 |
| `h4` | 1.125rem | 1.45 | 700 |
| `h5` | 1rem | 1.5 | 700 |
| `h6` | 0.875rem | 1.5 | 700 |

`size` is a text step of the axis scale (emitted as `var(--gds-font-size-<step>)`) or a rem/px
length (emitted as `calc(<length> * var(--mantine-scale))`); `lineHeight` is unitless, 1.0 to 2.5;
`weight` is 100 to 900 in steps of 100. Anything else throws `GdsAxisError`. The axis emits
`--gds-heading-<level>-size`, `-line-height` and `-weight`, and `gdsTheme.headings.sizes` reads
them, so `Title` and `h1`-`h6` follow the active preset without a Mantine heading override.
Enlarged text stops growing at `--gds-heading-max-size`: on a phone no enlarged heading is larger
than the largest heading at 100% text. It is `headingMaxSize` (default `10vw`; px, rem, vw, vi or cqi) and never below the
theme's largest heading at 100% text, so headings at 100% are unchanged. `100vw` lifts the limit.
`lineHeights` sets the unitless line height of each text step (`--gds-line-height-<step>`), read
by `gdsTheme.lineHeights`.

### Text treatment

Four roles carry a treatment of `transform`, `tracking`, `weight` and `style`, merged over
`GDS_DEFAULT_TEXT_TREATMENTS`:

| Role | Default | Rendered by |
| --- | --- | --- |
| `heading` | none, normal, bold, normal | `Title` |
| `label` | none, normal, medium, normal | input labels, accordion controls, `[data-gds-text-role='label']` |
| `button` | none, normal, semibold, normal | `Button` and its label |
| `overline` | uppercase, normal, bold, normal | `[data-gds-text-role='overline']` captions in gds-core and gds-admin |

Each value is emitted as `--gds-type-<role>-transform|tracking|weight|style`. The `heading`
weight is `initial` unless a theme declares one, so each level keeps its heading-scale weight
(`--gds-heading-<level>-weight`); a declared heading weight replaces it on every level. The rules live in `packages/gds-theme/styles.css`; components mark
captions with `data-gds-text-role` and set no casing, tracking or weight of their own.
`--gds-type-*` is separate from `--gds-text-*`, which holds text colours.

### Surface treatment

`GdsSurfaceAxis` (`axes.surface`) sets strokes, card accents and disclosure framing. Each field
is a closed set or a bounded length, and a value outside it throws `GdsAxisError`. The defaults
reproduce Mantine's own borders.

| Field | Values (default first) | Tokens | Rendered on |
| --- | --- | --- | --- |
| `strokeWidth` | `1px`, any px from 0 to 4 | `--gds-stroke-width` | bordered `Card` and `Paper`, default-variant inputs, disclosure items (default and contained `Accordion`), the card header rule |
| `controlStrokeWidth` | `1px`, any px from 0 to 4 | `--gds-stroke-width-control` | `Button` |
| `strokeStyle` | `solid`, `dashed`, `dotted` | `--gds-stroke-style` | the same surfaces as `strokeWidth` |
| `controlStrokeStyle` | `solid`, `dashed`, `dotted` | `--gds-stroke-style-control` | `Button` |
| `dividerStrokeWidth` | `1px`, any px from 0 to 4 | `--gds-stroke-width-divider` | `Divider` |
| `dividerStrokeStyle` | `solid`, `dashed`, `dotted` | `--gds-stroke-style-divider` | `Divider` |
| `sketch` | `false`, `true` (needs `strokeWidth` of at least 2px) | `data-gds-sketch` on the document root and on a `GdsVibeThemeScope` | bordered `Card` and `Paper`, default-variant inputs and ungrouped buttons get uneven corner radii offset from the declared radius |
| `primaryAction` | `filled`, `outline`, `pill`, `block` | `--gds-primary-action-bg`, `-hover`, `-fg`, `-border-color`, `-border-width`, `-radius`, `-width` | a `Button` marked `data-gds-action-role="primary"`, or any `Button` inside an element marked `data-gds-primary-action-slot`: the preset's filled button, a transparent button with a primary stroke, a fully rounded button, or a square full-width button. Colours apply to filled buttons only, so a primary slot holding a light or subtle button keeps its variant |
| `accentStripe` | `none`, `block-start`, `inline-start` | `--gds-surface-stripe-block-start`, `--gds-surface-stripe-inline-start` | a stripe in the preset primary (`--gds-vibe-primary`) along one edge of every `Card` |
| `accentStripeWidth` | `4px`, any px from 2 to 12 | as above | |
| `cardHeader` | `plain`, `rule`, `band` | `--gds-surface-header-fill`, `--gds-surface-header-rule-width`, `--gds-surface-header-inset`, `--gds-surface-header-bleed` | an element marked `data-gds-card-header` inside a `Card` (the theme card wall and `ProductCard` mark theirs): no treatment, a stroke under it, or a 12% tint of the preset primary (`--gds-vibe-primary`) with the stroke. A header that is not a `Card.Section` spans the card edge to edge with a `stack-gap-tight` block inset under `rule` and `band` |
| `disclosure` | `rule`, `boxed`, `separated`, `pill` | `--gds-disclosure-*` | items of a default-variant `Accordion`: a rule under each item, joined boxes, separate boxes with the card radius and the `stack-gap-tight` gap, or separate boxes rounded to half the `md` control height |

The rules are in `packages/gds-theme/styles.css`. A component that wants a card header marks
it with `data-gds-card-header` and sets no fill or rule of its own.

## Reserved sub-brand accent lanes (`ai.*`, issue #697)

A preset may declare a reserved sub-brand accent lane — `GdsVibeTheme.ai` in
`packages/gds-theme/src/vibe-themes.ts` — when its brand carries a distinct identity for one
sub-system that is deliberately never a general action color. The first (and, at the time of
writing, only) lane is Linen's Scout AI identity: `--gds-ai-gradient` (an orange identity
gradient), `--gds-ai-panel` (a navy promo-panel gradient), and `--gds-ai-accent` (the Scout
orange used as a static color). Every preset without an `ai` field emits none of these
variables; their absence is the default, not an omission.

Reserved-usage contract, exhaustive:

> The `ai.*` token family is a reserved sub-brand lane. Its sanctioned consumers are,
> exhaustively: AI search/entry surfaces (`AISearchCard`), chat surfaces (`ChatThread`,
> `ChatMessage`, `ChatInput`, `StreamingIndicator`), the AI promo panel component, the
> emphasized AI tab disc in `BottomTabBar`, the preset's focus ring (via
> `GdsFocusRingSpec.colorRole` referencing the ai accent role), the featured ring, and —
> widened by issue 700 — `SemanticButton`'s `gradient` brand intent exclusively, for
> AI-identity call-to-action buttons (e.g. "Ask Scout AI"). It is never a general action color
> beyond that one opt-in intent: every other `SemanticButton` intent, link, badge, and non-AI
> control keeps the preset's primary/accent roles. A gradient-filled control carries text at
> 14px minimum and weight 600 minimum, since white on the Scout orange fill measures 2.84:1 —
> below the AA text floor — and is never claimed as a text-contrast pass; `SemanticButton`
> enforces this floor itself via `GDS_BUTTON_GRADIENT_TEXT_FLOOR`. Where a preset declares no
> `ai` lane, the `gradient` intent renders a solid primary-fill fallback rather than a broken
> transparent button.

Governance rules:

- **Encoded twice, checked once each way.** The reservation is declared as a claim
  (`axes.designRuleProfile.reservedAccents`, an array of `{ role, surfaces }`) and enforced as a
  mechanical gate (`scripts/verify-ai-reserved-usage.mjs`, wired as `verify:ai-reserved-usage`
  into `verify:release`), which scans `packages/gds-core/src/**` and
  `packages/gds-theme/styles.css` for the literal string `--gds-ai-` against an explicit
  allowlist and fails loudly, naming file and line, on anything unlisted.
- **Widening the allowlist is a governance decision.** Adding a sanctioned consumer's file to
  the gate's allowlist happens in the same change set as that consumer, never ahead of it and
  never as an unrelated drive-by edit.
- **`reservedAccents` is validated, not just typed.** `validateGdsDesignRuleProfile` throws if a
  role is reserved more than once, or if a reservation names zero surfaces — a reservation
  nothing may consume is a contradiction.
- **Classified as non-text, everywhere.** `ai-gradient`/`ai-panel` are the `effect` token
  category; `ai-accent` is `color` but excluded from the readable-text hard gates
  (`verify:token-contrast-scoring`). The `ai-accent-text-contrast` accessibility-floor rule
  measures white on the accent fill and prints the ratio every run at `report` severity — it
  never fails the build, because the lane never claims a text-contrast pass in the first place.
- **Dark values are authored, never copied.** The handoff a reserved lane's light values come
  from may define no dark scheme at all; the dark sibling for each field is a deliberate
  decision derived with this package's own contrast machinery (`ensureContrast`/
  `mixCssColors`), documented in the vibe entry's own comment — never the light value reused
  silently in dark mode.
- **No consuming component may construct an `ai.*` variable name dynamically** (string
  concatenation, template interpolation of the role name, etc.) — the gate matches the literal
  `--gds-ai-` substring, and a dynamically-built reference would evade it while still violating
  the reservation.

## Two unrelated "accent" concepts, and why `outline` mode was not enforced (issue #700)

GDS carries two structurally unrelated mechanisms that both use the word "accent":

- `GdsAccentAxis`/`GDS_ACCENT_NAMES` (`packages/gds-theme/src/accent-axis.ts`) — ten
  categorical accent names (plum, indigo, ocean, teal, forest, bronze, terracotta, magenta,
  slate, grape), each with a shade ramp, consumed by `GdsIconBadge` for categorical/tag UI. Its
  `GDS_ACCENT_MODE_ENFORCEMENT.outline` entry is measured but deliberately left
  `enforced: false` — no component renders one of these ten named accents as label text.
- The single brand accent role — `vibe.accent` / `--gds-brand-accent-action` — consumed by
  `SemanticButton`'s `accent` brand intent (fill) and, since issue 700, its `outline-accent`
  intent (stroke + label on a transparent ground).

`outline-accent` is the first component to render the *second* mechanism's accent role as label
text, but it does **not** flip `accent-axis.ts`'s `outline` enforcement: that entry governs the
unrelated ten-name categorical ramp, and flipping it was measured (issue 700) to produce 1080
real, pre-existing contrast failures across the preset catalog that have nothing to do with
`SemanticButton`. Instead, `accessibility-floor.ts` carries a purpose-built rule,
`outline-accent-text-contrast`, that measures `--gds-brand-accent-action` against
`--gds-bg-page` (the surface a transparent-fill button actually sits on) across every preset
and scheme. Measured result: every light-scheme pairing clears 4.5:1 (the generic derivation
path in `semantic-token-source.ts` `ensureContrast`s this role against `canvasLight`), but 25 of
27 dark-scheme pairings do not — that derivation reuses the light-derived value unchanged in
dark mode rather than re-deriving against `canvasDark` (harbor and ochre's bespoke
emission paths are the two that pass in both schemes). The rule is therefore `report`, not
enforced, exactly like `primary-cta-text-contrast` and `ai-accent-text-contrast` before it: a
real, honestly-measured gap, printed every run, closed at the source (re-deriving the dark
value) rather than papered over by enforcing a mode that would fail 1080 unrelated cases.

## Importing an externally-produced design (issue #535)

A theme lane's source material — a Figma file, a screenshot, an AI design
tool's output (Claude Design or otherwise), a brand guideline PDF — is
allowed to originate outside this repository. What that source material is
allowed to become is not: it must be re-derived into the same governed
`GdsVibeTheme`/brand-token contract every other lane uses, never consumed
directly as CSS, an image, or a copy-pasted color value.

The concrete shape an incoming handoff should take is
[`TEMPLATES/DESIGN_HANDOFF_TEMPLATE.md`](TEMPLATES/DESIGN_HANDOFF_TEMPLATE.md) (issue 539) —
the fill-in structure codified from the ClassScout v2 handoff, whose defining property is that
an implementer never has to guess: every rule carries its rationale, ambiguities are named in
an "open items" list rather than left to be discovered, and the states/content/count contracts
arrive as requirements rather than afterthoughts.

This is the same one-directional principle [`docs/FIGMA_UI_KIT.md`](docs/FIGMA_UI_KIT.md)
already states for the opposite direction — "the code tokens and component
contracts are authoritative... never the reverse" — and the same
"borrowing" discipline [`PATTERN_SERVICE_MODEL.md`](PATTERN_SERVICE_MODEL.md)
already requires when studying an external reference: "study the shape,
rebuild as a governed contract" — not "copy the external artifact as
product styling authority."

Required process for any externally-sourced design:

1. **Extract intent, not values.** Identify the palette (primary, accent,
   any secondary hues), the light/dark surface treatment, and the overall
   feel (flat/brand-serious vs. expressive/gradient-forward). Do not lift a
   hex value straight from a screenshot or a Figma variable and drop it
   into a token file unverified — every value that ships must be
   deliberately chosen for both schemes, not "whatever the source file
   happened to show in whichever mode it was captured in."
2. **Map into the full `GdsVibeTheme` field list** (the preset module's `vibe`, see "Preset registry")
   — every light/dark pair, not just the ones the source material made
   obvious. A source design that only shows one color scheme does not
   excuse skipping the other; the missing scheme must be deliberately
   designed and contrast-checked, not derived by an unverified brightness
   flip. This is not a hypothetical risk — issues #533/#534 were exactly
   this failure mode (a dark-mode value silently inherited from a
   light-mode source instead of being independently designed), shipped to
   production before being caught.
3. **Verify every pairing the new lane produces** against WCAG AA (4.5:1
   normal text, 3:1 large text/UI components) in both schemes, from real
   computed styles on the live pattern catalog — not visual impression of
   the source material.
4. **Register and verify exactly like any other lane** — add it to the
   preset registry, add live Theme Lab coverage, add package tests, pass
   `npm run verify:release`. An externally-sourced theme gets no exemption
   from any rule in this document.
5. **Trace it to a GitHub issue** and document the source (which design,
   whose brand, what tool produced it) in the commit/PR — a future
   maintainer needs to know a lane's provenance without guessing.

The operational tool for this — a copy-pasteable prompt that walks a fresh
Claude Code session through this exact process, including how to handle a
source design as input — is [`TEMPLATES/GDS_THEME_CREATION_PROMPT.md`](TEMPLATES/GDS_THEME_CREATION_PROMPT.md).
See `CONTRIBUTING.md`'s "Importing an externally-designed theme" section
for the maintainer-facing walkthrough.

## 3.0.0 theme explorer proof contract

The GitHub Pages theme route must prove all approved lanes before the 3.0.0 release:

- preset selection for `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, and `createPublicBrandTheme(...)`
- light, dark, and auto color-scheme proof copy
- comparison mode between two shipped lanes
- reset behavior that returns to the baseline `gdsTheme` lane
- explicit unsupported-lane guidance that explains why `extendGdsTheme(...)`, `createTheme(...)`, and `mergeMantineTheme(...)` are prohibited in consumer-owned theme files

If any lane regresses contrast or keyboard/focus visibility, block the release and keep consumers on the previous stable package line until the lane is fixed.

## Runtime persistence contract

Theme selection is part of the public reference-site runtime contract, not temporary page state.

The official website and any governed adopter that offers theme or typography switching must preserve the selected runtime across:

- internal navigation
- direct links to nested routes
- GitHub Pages or static-host SPA fallback reloads
- full browser refreshes
- remounting the theme explorer after visiting another route

Required implementation:

1. Store only serializable theme intent:
   - preset id
   - effective color scheme
   - font lane id
   - brand primary id
   - governed brand flags
   - runtime key
2. Reconstruct the Mantine theme from GDS helpers on startup:
   - `resolveGdsThemePreset(...)`
   - `applyGdsFontLane(...)`
   - or use the canonical `useGdsThemePresetState(...)` hook, which performs the same validation, reconstruction, persistence, and root attribute application
3. Apply the reconstructed runtime to the root provider before route content depends on it.
4. Set root runtime attributes for inspection and regression checks:
   - `data-mantine-color-scheme`
   - `data-gds-theme-runtime`
   - `data-gds-font-lane`
5. Pass the active runtime selection back into `ReferenceThemeExplorer` so controls reflect the whole-site runtime instead of resetting to local defaults.
6. Treat storage as best-effort. If `localStorage` is blocked, theme application must still work for the current session.
7. Add regression coverage that selects a non-default preset and non-default font lane, remounts the app on a nested route, and verifies the selected runtime survives.

What ruins the system:

- keeping theme selection only in component-local `useState`
- storing a full Mantine theme object instead of serializable intent
- rebuilding the root provider from `gdsTheme` defaults on every direct route load
- letting `/themes` controls own a private runtime that differs from the site shell
- using route-local CSS, `light-dark(...)` patches, or page-specific providers to fake runtime changes
- persisting only color scheme while dropping preset, font lane, or brand-generator options
- allowing static-host 404 fallback loads to reset the runtime
- using `extendGdsTheme(...)`, `createTheme(...)`, or `mergeMantineTheme(...)` in consumer-owned theme files as a shortcut around the approved lane contract

Preferred reference-site shape:

```ts
const {
  selection,
  setSelection,
  setPreset,
  setScheme,
  setFontLane,
  reset,
} = useGdsThemePresetState({ storageKey: 'gds-reference-theme-selection' });

<GdsProvider
  theme={selection.theme}
  defaultColorScheme={selection.colorScheme}
  forceColorScheme={selection.colorScheme === 'auto' ? undefined : selection.colorScheme}
>
  <DocsShell actions={<ThemeToggle onColorSchemeChange={setScheme} />}>
    <ReferenceThemeExplorer
      initialSelection={selection}
      onSelectionChange={setSelection}
    />
  </DocsShell>
</GdsProvider>;
```

`ThemeToggle` reports each change through `onColorSchemeChange`, and the selection drives `forceColorScheme`, so the toggle works under the pin and the choice is persisted. See [Colour scheme](#colour-scheme) for the same wiring in a product.

Review checklist for runtime-theme work:

- Can a visitor choose `Oceanic wave`, switch to dark mode, choose `Space Grotesk`, then open `/live-proofs/surfaces` directly without losing the runtime?
- Do direct links and static-host fallback pages serve the same persisted runtime as normal internal navigation?
- Are font files or imports available for every advertised font lane?
- Does `createGdsTokenGraph()` still expose a complete light/dark token pair for every shipped lane?
- Does `gds-theme-tokens validate` pass before the release branch is promoted?
- Has `gds-theme-tokens diff --compare <previous-graph.json>` been reviewed for intentional token changes and rollback safety?
- Does the test harness use a real in-memory storage implementation instead of a no-op storage mock?
- Does CI fail if the persistence contract is removed from the official reference app?
