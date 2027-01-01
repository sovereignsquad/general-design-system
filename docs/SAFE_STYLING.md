# Safe Styling API

Status: Active SSOT
Version: 7.19.0
Last updated: 2026-11-13

The safe styling API is the approved replacement for product-local inline styles and arbitrary CSS when a full component contract is not the right fit. It constrains common visual needs to GDS tokens and semantic enums.

## Package API

Use these exports from `@sovereignsquad/gds-core`, `@sovereignsquad/gds-core/server`, `@sovereignsquad/gds-core/client`, or the aggregate `@sovereignsquad/gds` entrypoints:

- `gdsStyle`
- `createGdsStyleContract`
- `GdsSafeBox`
- `GdsMediaFrame`
- `GdsOverflowFrame`
- `GdsResponsiveVisibility`

## Runtime Flow

```text
consumer styling intent
  -> GdsSafeStyleProps enum/token contract
  -> token resolver and scanner marker attributes
  -> scoped responsive visibility CSS when needed
  -> GDS-rendered media/overflow/visibility helper
  -> compliance scanner or codemod evidence
```

The helpers do not perform I/O, do not retry, do not use timers, and do not add a runtime CSS framework dependency.

## Approved Props

```tsx
<GdsSafeBox
  safeStyle={{
    background: 'surface',
    border: 'default',
    radius: 'lg',
    shadow: 'subtle',
    overflow: 'contained',
    inset: 'md',
  }}
>
  Governed content
</GdsSafeBox>
```

Supported groups, one per field of `GdsSafeStyleProps` in `packages/gds-core/src/SafeStyles.tsx`. The type is authoritative; TypeScript rejects any other value.

- `background`: `canvas`, `surface`, `subtle`, `accent`, `danger`, `success`, `warning`, `info`, `transparent`
- `border`: `none`, `default`, `subtle`, `accent`, `danger`, `success`, `focus` (`focus` paints the canonical focus role: `--gds-focus-ring-color` with the ring's width, style and offset)
- `radius`: `none`, `sm`, `md`, `lg`, `xl`, `round`, `surface`, `image`
- `shadow`: `none`, `subtle`, `raised`
- `overflow`: `visible`, `clip`, `scroll-x`, `scroll-y`, `auto`, `contained`
- `mediaFit`: `cover`, `contain`, `fill`, `scale-down`
- `aspectRatio`: `square`, `video`, `photo`, `wide`, `portrait`
- `inset`: a `GdsLayoutToken` spacing step (see [Spacing, size and type steps by prop](#spacing-size-and-type-steps-by-prop))
- `visibility`: `visible`, `hidden`, `screen-reader-only`, including responsive breakpoint objects
- `focusRing`: `default`, `inset` (`inset` sets the outline offset to minus `--gds-focus-ring-width`)
- `forcedColors`: `auto` (default), `preserve`

## Helpers

Media:

```tsx
<GdsMediaFrame fit="cover" aspectRatio="video">
  <img src={src} alt={alt} />
</GdsMediaFrame>
```

`aspectRatio="natural"` keeps the shape of the picture itself, at most as wide as its container, with the card radius and no background:

```tsx
<GdsMediaFrame aspectRatio="natural">
  <img src={src} alt={alt} />
</GdsMediaFrame>
```

Overflow:

```tsx
<GdsOverflowFrame policy="contained" label="Transaction table overflow">
  <SimpleDataTable rows={rows} columns={columns} />
</GdsOverflowFrame>
```

Responsive visibility:

```tsx
<GdsResponsiveVisibility visibility={{ base: 'screen-reader-only', md: 'visible' }}>
  Expanded guidance
</GdsResponsiveVisibility>
```

Low-level contract:

```tsx
const contract = createGdsStyleContract('product-preview', {
  background: 'subtle',
  border: 'default',
  radius: 'lg',
});
```

Use the low-level contract for GDS-owned package integration or reviewed adapter code. Product UI should prefer `GdsSafeBox`, `GdsMediaFrame`, `GdsOverflowFrame`, and `GdsResponsiveVisibility`.

Axis token references:

```tsx
import { gdsElevation, gdsRadius, gdsSpace } from '@sovereignsquad/gds';

const style = { padding: gdsSpace('md'), borderRadius: gdsRadius('card'), boxShadow: gdsElevation('card') };
```

`gdsSpace()`, `gdsRadius()` and `gdsElevation()` return `var(--gds-…)` references, not resolved values, so the element follows the active theme. They resolve in every lane: `styles.css` declares the default axis tokens at `:root`, and brand lanes and theme presets override them (THEME_GOVERNANCE.md "Where each lane gets its axis tokens").

## Spacing, size and type steps by prop

Which step names a prop accepts depends on the prop family. GDS layout primitives and `safeStyle` reject unknown names at compile time. Mantine props accept any string: a name outside the family's set becomes an invalid CSS value or an undeclared variable, and the style is not applied.

This table is not generated. Each row names the declaration it describes; where the two differ, the declaration is correct.

| Prop family | Accepted step names | Resolves to | Follows a density-axis mode | Declared in |
|---|---|---|---|---|
| Mantine style props `m*` and `p*` (`p`, `px`, `py`, `mt`, …) | The keys of `gdsTheme.spacing`: every space role name (`GDS_SPACE_ROLE_KEYS`, such as `stack-gap-tight`) and every density step, `none` and `3xs`–`3xl` | `var(--mantine-spacing-<key>)`, which is `var(--gds-space-<key>)`. Any other string is passed through as the CSS value. A number becomes a literal `rem` length. | Yes: every key reads the density axis (#1069, #1071) | `packages/gds-theme/src/theme.ts` (`GDS_MANTINE_SPACING`) |
| Mantine component `gap` and `spacing` (`Stack`, `Group`, `SimpleGrid`, `Card` `padding`, `Table` `verticalSpacing`, …) | Same keys | `var(--mantine-spacing-<key>)`. Another name produces an undeclared variable and the component's own default applies (16px for `Stack` and `Group`, #1078). | Yes | `packages/gds-theme/src/theme.ts` (`GDS_MANTINE_SPACING`) |
| GDS layout primitives `gap`, `padding`, `margin`, `bleed`; `safeStyle.inset` | `GdsLayoutToken`: `0`, `none`, `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, and every space role name | Role names: `var(--gds-space-<name>)`. `xs`–`xl`: `var(--mantine-spacing-<step>)`. `2xl`: `calc(var(--mantine-spacing-xl) * 1.5)`, declared by the layout primitives themselves. `3xl` is not accepted. | Role names and `xs`–`xl` | `GdsLayoutToken` in `packages/gds-core/src/LayoutPrimitives.tsx`; spacing maps in `LayoutPrimitives.tsx` and `SafeStyles.tsx` |
| GDS layout widths: `maxWidth`, `GdsContainer` `size`, `GdsSidebar` `sidebarWidth`, `GdsGrid` `minColumnWidth` | `GdsLayoutSize`: the `GdsLayoutToken` names except `0`, plus `aside`, `content`, `narrow`, `page`, `wide`, `full` | Spacing names as above. `aside`–`wide` are fixed `rem` widths in `LayoutPrimitives.tsx`, not axis tokens. `full` is `100%`. `maxWidth` and `GdsContainer` `size` set a maximum width, so content reflows below it. | No | `GdsLayoutSize` in `LayoutPrimitives.tsx` |
| `safeStyle.radius` | `GdsRadiusToken`: `none`, `sm`, `md`, `lg`, `xl`, `round`, `surface`, `image` | `var(--gds-radius-<step or role>)`; `round` is the `pill` step. There is no `xs`. | No | `SafeStyles.tsx` |
| Mantine `radius` prop | The keys of `gdsTheme.radius`: `xs`, `sm`, `md`, `lg`, `xl` | `var(--mantine-radius-<step>)`, fed from `GDS_DEFAULT_SHAPE_AXIS.scale`. The shape axis's `none` and `pill` are not Mantine keys and resolve to undeclared variables. | No | `packages/gds-theme/src/theme.ts` (`radius`) |
| Component default radius | No prop: Card, Paper, Button, ActionIcon, CloseButton, Avatar, TextInput, Badge, Chip, Modal and Drawer read `var(--gds-radius-<role>)` | The shape axis role, which the theme's profile sets and `GdsShapeScope` can change for a subtree | No | `packages/gds-theme/src/theme.ts` (`components`), `packages/gds-core/src/GdsShapeScope.tsx` |
| Text: `fz` style prop, `Text` `size` | The theme's `fontSizes` keys, `xs`–`xl` (`gdsTheme` keeps Mantine's); `fz` also takes `h1`–`h6` | `var(--mantine-font-size-<step>)` or `var(--mantine-h<n>-font-size)`. `fz="2xl"` passes through as the invalid value `2xl`; `<Text size="2xl">` resolves to an undeclared variable. | Not applicable | Mantine default theme |
| Headings: `Title` `size`; `PageTitle`, `SectionTitle`, `CardTitle` | `Title` `size`: `h1`–`h6`, `xs`–`xl`. The heading roles fix their size (`h1`, `h2`, `h4`) and take `order` for the semantic level. | `var(--mantine-h<n>-font-size)`, set from `gdsTheme.headings.sizes` for `h1`–`h3`. Other strings pass through as literals. The largest step is `h1`. | Not applicable | `theme.ts` (`headings`); `packages/gds-core/src/Typography.tsx` |
| `GdsIcon` `size` | `xs`, `sm`, `md`, `lg` | Fixed `rem` sizes in `packages/gds-core/src/icons.ts`, not axis tokens. A number or other string is used as a literal size. | No | `icons.ts` |
| Axis variable in a prop or style value: `var(--gds-space-<step or role>)`, `var(--gds-font-size-<step>)` | `GDS_SPACE_STEPS`: `none`, `3xs`, `2xs`, `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, and `GDS_SPACE_ROLE_KEYS`. `GDS_TEXT_STEPS`: `2xs`–`4xl`. | The custom property, declared in every lane (THEME_GOVERNANCE.md "Where each lane gets its axis tokens") | `--gds-space-*` follows the lane's density-axis mode | `packages/gds-theme/src/axes.ts` |

The density, typography and shape scales render on the reference site through `GdsDensitySpacingSystemReference`, `GdsTypographySystemReference` and `GdsShapeElevationSystemReference`, which read the resolved values from the same resolvers a theme calls. Those three show the default values. `GdsThemeGeometryReference` measures what the active theme renders, against what it declares.

### Section-scale spacing

The density axis declares `2xl` and `3xl` above `xl`. Mantine props reach both, as steps (`py="3xl"`) or through the `section-gap` role, whose `xloose` and `2xloose` tiers default to `xl` and `3xl` (`py="section-gap-2xloose"`). GDS layout primitives accept the role names and their own `2xl`.

### No step exists

These values have no token a prop can reach on this version:

- spacing above the density-axis `3xl`
- content measures other than the named layout widths (`aside`, `content`, `narrow`, `page`, `wide`); there is no text-measure (line-length) token
- display type larger than the `h1` heading size: no heading role or `Title` step is larger, and text steps above `xl` are not reachable from `fz` or `size`
- letter spacing: the default typography axis declares no tracking, so no `--gds-tracking-*` is emitted by default, and no GDS component reads one
- icon sizes above `GdsIcon`'s `lg`, and any icon-size axis token

For a value with no step, use the nearest step that exists. If none fits, record the gap in the pull request with a reference to the GDS issue that tracks it, and keep the nearest step until GDS ships one. A numeric or `rem` literal is not a governed substitute, and passing lint does not make it one (see [Compliance Scanner Behavior](#compliance-scanner-behavior)).

### Responsive values, zero, and values between steps

- Each value in a responsive object (`{ base: …, md: … }`) follows the same table.
- `0` and `none` are allowed wherever `GdsLayoutToken` is accepted.
- A value between two steps rounds to the nearer step.
- `ImageResponse` and Open Graph image routes render outside the React DOM theme. They fall under the certificate, email and OG rendering exception in [`EXCEPTION_SURFACES.md`](../EXCEPTION_SURFACES.md#permanent-or-likely-long-lived-exceptions).

Text sizes are `rem`-based, so they follow the user's browser font size; do not set font sizes in `px` (WCAG 1.4.4). Visual size and heading level are separate: a heading role keeps its size when `order` changes, and a larger visual size never requires a different heading level (WCAG 1.3.1).

## Do Not Use

Do not use raw inline values:

```tsx
<div style={{ color: '#111', padding: '17px', borderRadius: 13 }} />
```

Of the three values in this example, `gds/no-raw-design-values` reports only the color; the padding string and the numeric radius pass lint. `gds-compliance` reports the color as `forbidden-color` in every mode; with `compliance.strictMode: true` it also reports the file under `strict.raw-color`, `strict.inline-color`, `strict.non-token-radius` and `strict.inline-style`.

Do not hide content with unlabelled CSS:

```tsx
<div style={{ display: isMobile ? 'none' : 'block' }} />
```

Do not create local media wrappers:

```tsx
<div className="card-image-frame"><img /></div>
```

Use the safe styling helpers instead so color, spacing, radius, overflow, and visibility remain token-backed and scanner-visible.

## Global CSS in a GDS app

A consumer stylesheet reaches every GDS and Mantine element its selectors match. These rules apply to every stylesheet the app loads: global CSS, CSS Modules and injected `<style>` elements. Each rule has an identifier for reviews and exception records.

| Identifier | Rule | Why it breaks GDS | Governed path |
|---|---|---|---|
| `global-css.element-selectors` | No element or type selectors that can match GDS or Mantine controls: `html`, `body`, `*`, `button`, `a`, `input`, `select`, `textarea`, `h1`–`h6`, `[role="button"]`, inside or outside media queries. | GDS components render these elements, and Mantine sizes them through component classes and CSS variables. An element rule that adds padding, a minimum height, a font size or a color changes every matching control, for example block padding inside a fixed-height button. | Style the app's own elements through the app's own classes. Base typography comes from the theme passed to `GdsProvider`. |
| `global-css.important` | No `!important` against GDS or Mantine rules. | `!important` overrides the component's own declarations, and can defeat GDS's `:focus-visible`, `forced-colors` and `prefers-reduced-motion` rules in `@sovereignsquad/gds-theme/styles.css`. | Component props and theme inputs. To keep an element's own styling under a theme preset, set `data-gds-fixed-tone` on it ([`THEME_STYLING_HOOKS.md`](THEME_STYLING_HOOKS.md#opting-one-element-out-of-preset-theming)). `data-gds-fixed-tone` first ships in 6.13.0; it is not in 6.7.0 or earlier releases. |
| `global-css.mantine-variables` | Never assign a `--mantine-*` custom property. Reading one with `var()` is allowed. | Mantine declares its color-scheme variables under `:root[data-mantine-color-scheme='light']` and `:root[data-mantine-color-scheme='dark']`, specificity (0,2,0). An override written as `html[data-mantine-color-scheme='dark']`, specificity (0,1,1), loses without any error. An override that wins repaints every component that reads the variable: `--mantine-color-body` is the background of `body`, the `GdsProvider` wrapper, `Paper` (which `Card` and Modal content render), the Modal header, and GDS `Card` roots. | Set colors through the theme passed to `GdsProvider`: a theme preset or a brand theme. For text on your own page colour, `createPublicBrandTheme({ canvas })`. |
| `global-css.page-background` | Do not set the page background by reassigning `--mantine-color-body`. | Outside theme presets, the page canvas is `--mantine-color-body`, painted by the `GdsProvider` wrapper (at least the viewport height) and shared with every surface listed above. Preset lanes also paint `body` from `--gds-vibe-canvas` and the preset gradient. `--gds-bg-page` is declared in `styles.css`, but nothing paints the page from it. A gradient assigned to `--mantine-color-body` is invalid wherever the variable is read as `background-color` (Mantine's `body` and `Paper` rules), which leaves those surfaces with no background color, and it repaints the gradient wherever the variable is read through `background` (the `GdsProvider` wrapper, GDS `Card` roots). | None on this version. GDS has no governed way to set a page background separate from surface colors, including a gradient. Use a theme preset or a brand theme, which sets the page and surface colors together. |
| `global-css.z-index` | Fixed or sticky consumer chrome (headers, sidebars, bottom bars) must use the `gdsZIndexToken` tiers and stay at or below the `app` tier. No parallel numeric z-index scale. | GDS overlays sit on the higher tiers. `ConfirmDialog`, which `GdsConfirmProvider` renders, sits on the `nestedModal` tier, one above `modal`, so it stays above a page modal or drawer it was opened from. Chrome stacked above these tiers covers the dialog while it holds focus. | In JS, `gdsZIndexToken.app` from `@sovereignsquad/gds-theme`. In CSS, read the same tiers by the variables `gdsZIndexToken` resolves to (`var(--mantine-z-index-app)` and the other tiers in `packages/gds-theme/src/z-index.ts`); GDS publishes no z-index custom properties of its own on this version. Content that must appear above overlays, such as a global toast, goes through `GdsToastProvider` and `useGdsToasts`, not a higher number. |
| `global-css.color-scheme` | No `color-scheme` declarations in consumer CSS. | `GdsProvider` owns the color scheme: it writes `data-mantine-color-scheme` on the root, and Mantine binds `color-scheme` on `:root` to it. GDS tokens use `light-dark()`, which follows the computed `color-scheme`. A consumer declaration can make `light-dark()` tokens resolve for one scheme while Mantine's scheme variables resolve for the other. | Set the scheme through `GdsProvider` (`defaultColorScheme`, `forceColorScheme`), using the recipes in [`THEME_GOVERNANCE.md`, "Colour scheme"](../THEME_GOVERNANCE.md#colour-scheme). |

A long button label wraps by itself, so it needs no `white-space` or label override in a CSS module. For one that must also wrap in a table, set `data-gds-button-wrap` on `Button`, or `wrap` on `SemanticButton` ([`THEME_STYLING_HOOKS.md`](THEME_STYLING_HOOKS.md#wrapping-a-button-label)).

### Open gaps

These have no governed fix on this version:

| Identifier | Gap |
|---|---|
| `global-css.gap.placeholder-color` | GDS sets the input placeholder color only in preset lanes (`html[data-gds-theme-preset] … ::placeholder` in `styles.css`). Elsewhere the placeholder is Mantine's `--mantine-color-placeholder`, which is below the WCAG 1.4.3 minimum against the light-scheme input background. Removing a consumer's `!important` placeholder pin does not fix this; it is a GDS gap. |
| `global-css.gap.button-height` | Narrowed in the unreleased version (#1070): every `Button` size reads its height from `--gds-control-height-<size>`. `gdsTheme` still sets the default `size` to `sm`, which is 36px under the recorded `sm` exception and below `GDS_MIN_TARGET_PX`, the `control-height-min-target` floor in [`ACCESSIBILITY_FLOOR.md`](ACCESSIBILITY_FLOOR.md) (WCAG 2.5.5). Removing a consumer's global `button` minimum height lowers its targets to that default; pass `size="md"` for a primary target. |
| `global-css.gap.dimmed-text` | Closed: lanes without a preset bind `--mantine-color-dimmed` to `--gds-text-secondary` and `--mantine-color-text` to `--gds-text-primary`, and preset lanes bind them to `--gds-vibe-muted` and `--gds-vibe-text` ([`SEMANTIC_ROLE_TOKENS.md`](SEMANTIC_ROLE_TOKENS.md#mantine-text-variables)). A page colour outside the roles goes through `createPublicBrandTheme({ canvas })`. In 6.8.0 and earlier, lanes without a preset render Mantine's own dimmed colour, which is 3.32:1 on the light body and 4.04:1 on the dark body. `--gds-text-primary` is used for body text, and `--gds-vibe-text` for body text under a theme preset. |

### Special cases

- **Typed line breaks** (a chat message, a note): `preserveLineBreaks` on `BodyText` or `InlineText`. Add no `white-space` style.
- **User-generated HTML** (CMS output, rendered Markdown): render it in `GdsProse`, which styles headings, lists, links, quotes, code, tables and media from tokens. Add no element rules of your own. GdsProse does not sanitise; sanitise untrusted HTML first. For a Markdown string use `GdsMarkdown`, which shows raw HTML as text.
- **Third-party widgets that need global CSS**: scope the rules to the widget's root element, and declare the stylesheet as an `approvedExceptions` entry in `gds-adoption.json`.
- **Reading a Mantine variable** (a z-index tier, a scheme color) is allowed; `global-css.mantine-variables` forbids assignment only.

## Compliance Scanner Behavior

`gds-compliance` reports `strict.inline-style` for a source file that contains a `style={{` attribute. It runs only when `compliance.strictMode` is `true` in `gds-adoption.json`; with strict mode off or absent, it does not run (see [`COMPLIANCE_TOOLKIT.md`](../COMPLIANCE_TOOLKIT.md#covered-rule-classes)). Its remediation points to:

- `GdsSafeBox`
- `GdsMediaFrame`
- `GdsOverflowFrame`
- `GdsResponsiveVisibility`
- layout primitives from `docs/LAYOUT_PRIMITIVES.md`

`gds/no-raw-design-values` (`@sovereignsquad/gds-eslint-config`) inspects string literals and template-literal text only. It reports:

- a hex, `rgb()` or `rgba()` color anywhere in a string
- a string that holds a `padding`, `margin`, `gap`, `radius` or `borderRadius` declaration together with a `px` or `rem` value, as in CSS text (`RAW_SPACING_PATTERN` in `packages/gds-eslint-config/index.js`)

It does not report:

- numeric props, such as a number passed to `gap`, `py`, `maw` or `size`, including inside responsive objects
- `px` or `rem` strings passed as props, such as `fz`, `maw` or `size`
- spacing and radius values in style objects, numeric or string, because the property name and the value are separate syntax nodes
- properties outside its pattern, such as `letterSpacing`
- files under a `theme/` or `tokens/` path segment

A clean lint run therefore does not show that spacing, sizes and type are tokenized. The opt-in rule `gds/no-raw-numeric-design-values` reports the numeric and unit forms above, and the opt-in compliance rule `strict.raw-css-value` reads `.css` files for hand-written values, colour literals and `!important` ([Hand-written values](../COMPLIANCE_TOOLKIT.md#hand-written-values)).

With the default configuration neither tool reads stylesheets, and no other rule in [Global CSS in a GDS app](#global-css-in-a-gds-app) is enforced by either tool.

The `inline-styles` codemod remains dry-run classification only and emits governed exception stubs for cases that require design-token review.

## Accessibility

- contrast-sensitive backgrounds use semantic roles, not arbitrary color values
- focus indicators cannot be disabled by safe-style props
- `screen-reader-only` keeps content available to assistive technology
- overflow regions should be labelled when independently scrollable
- media frames must preserve meaningful `alt` text on the media element
- forced-colors mode is declared through `data-gds-forced-colors`
- consumer stylesheets must not override GDS focus, forced-colors or reduced-motion rules (`global-css.element-selectors`, `global-css.important`)
- fixed and sticky chrome stays below GDS dialogs, so a focus-trapped dialog is never covered (`global-css.z-index`, WCAG 2.4.11)

## Operational Behavior

- invalid styling values fail at TypeScript compile time
- `strict.inline-style` runs only when `compliance.strictMode` is `true`
- no secrets, credentials, user data, or source contents are emitted by helpers
- rollback is additive: revert the helper usage or pin the previous package version

## Verification

Run:

```bash
npm run build
npm run test:run
npm run verify:release
```

The core tests cover token resolution, scanner marker attributes, responsive visibility CSS, media fit/aspect behavior, overflow policy, and compliance remediation text.
