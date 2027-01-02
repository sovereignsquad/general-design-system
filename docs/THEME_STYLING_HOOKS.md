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
| `.gds-accordion-control`, `.gds-accordion-content` | `Accordion` control and panel content | `theme.components.Accordion.classNames` |
| `.gds-notification-close` | `Notification` close button | `theme.components.Notification.classNames.closeButton` |
| `[data-gds-overlay-surface]` | overlay/dropdown surface | overlay rule (#342) |
| `[data-gds-button-wrap]` | `Button` root | set by the consumer, or by `wrap` on `SemanticButton`; the label wraps in a table too, and the button is at least the medium control step (#864) |
| `[data-gds-button-wrap='start']` | `Button` root | as above, or `wrap="start"` on `SemanticButton`; the lines of the label start at the same edge |
| `[data-gds-accordion-flush]` | `Accordion` root | set by the consumer; the controls and panels have no side padding, so they line up with the content around the accordion |
| `[data-gds-fixed-tone]` | any element a preset rule repaints | set by the consumer; every preset-gated rule excludes it via `:where(:not(…))` (#724) |

## Wrapping a button label

A label that does not fit its button runs to more lines and the button grows. In a `Table` a label stays on one line, so a narrow column does not break it.

`data-gds-button-wrap` also wraps the label in a table, and gives a button whose label may run to two or three lines more padding and at least the medium control height:

```tsx
<Button data-gds-button-wrap fullWidth>{label}</Button>
<SemanticButton action="save" wrap />
```

`data-gds-button-wrap="start"` (`wrap="start"`) aligns the lines to the start, for a button that holds a sentence:

```tsx
<Button data-gds-button-wrap="start" justify="flex-start">{suggestion}</Button>
```

The button is never shorter than its own size or the medium (44px) control step. It is for one label, not for stacked icon and text.

## Named sizes

| Token | Purpose |
|---|---|
| `--gds-avatar-size-2xs` | Used for `GdsGeneratedAvatar` `size="2xs"` (24px) |
| `--gds-avatar-size-xs` | Used for `size="xs"`; follows `--gds-control-height-xs`, so it moves with density |
| `--gds-avatar-size-sm` | Used for `size="sm"`; follows `--gds-control-height-sm`, so it moves with density |
| `--gds-avatar-size-md` | Used for `size="md"`; follows `--gds-control-height-md`, so it moves with density |
| `--gds-avatar-size-lg` | Used for `size="lg"`; follows `--gds-control-height-lg`, so it moves with density |
| `--gds-avatar-size-xl` | Used for `size="xl"`; follows `--gds-control-height-xl`, so it moves with density |
| `--gds-avatar-size-2xl` | Used for `size="2xl"` (96px) |
| `--gds-icon-size-xs` | Used for `GdsIcon` `size="xs"` (0.875rem) |
| `--gds-icon-size-sm` | Used for `GdsIcon` `size="sm"` (1rem) |
| `--gds-icon-size-md` | Used for `GdsIcon` `size="md"` (1.125rem) |
| `--gds-icon-size-lg` | Used for `GdsIcon` `size="lg"` (1.35rem) |
| `--gds-icon-size-action` | Used for `GdsIcon` `size="action"` and the `GdsSortableList` move buttons (1.25rem) |
| `--gds-icon-size-xl` | Used for `GdsIcon` `size="xl"` (1.5rem) |
| `--gds-icon-size-2xl` | Used for `GdsIcon` `size="2xl"` (1.75rem) and for a small logo beside text |
| `--gds-icon-size-3xl` | Used for `GdsIcon` `size="3xl"` (3.5rem) and for a large logo above text |

Mantine `Avatar` has its own size scale; these tokens do not change it. An avatar that can be clicked needs a 44px target, so give a smaller one a larger button around it.

A sheet or notice takes a height token from the product:

```tsx
<GdsSheet opened={opened} onClose={close} size="var(--gds-layout-sheet-height)" policy={{ mobileFullscreen: false }}>
```

`GdsSheet` is full screen on a phone by default and then ignores `size`.

`--gds-chat-mention-list-max-height`, set on or above a `GdsChatComposer`, caps its mention list. The list still shows whole rows, never more than fit the visible viewport. `mentionListMaxRows` caps the row count.

`--gds-pull-to-refresh-offset` is written by `GdsPullToRefresh` and read inside its content: the height of the header row and a failure message above the content. Do not set it.

## Sizes that grow with large text

Control heights are pixel values and do not follow the accessibility text size. A minimum tap size
that should grow with the text reads a scaled name:

| Token | Purpose |
|---|---|
| `--gds-control-height-md-scaled` | Used for tap sizes: `--gds-control-height-md` times `--gds-text-scale`, at least 44px |
| `--gds-control-height-lg-scaled` | The same for `--gds-control-height-lg` |

```tsx
<Button mih="var(--gds-control-height-md-scaled)">{label}</Button>
```

Outside accessibility mode each equals the plain token. A subtree that sets a control height in its
own stylesheet declares the scaled name beside it; theme variables already do.

`gdsScaleWithText(value)` from `@sovereignsquad/gds-theme` scales any other pixel length, such as a
column width, and returns `rem` and `em` lengths unchanged.

A short scrolling list or menu takes `--gds-layout-menu-max-height`, the smaller of 15rem and 40% of
the visible viewport:

```tsx
<Menu.Dropdown mah="var(--gds-layout-menu-max-height)" style={{ overflowY: 'auto' }}>
```

## Wrapping a badge label

In accessibility mode a badge wraps its label and grows; a circle badge keeps its shape. Outside the mode, `GdsBadge` takes `wrap`, and any other badge takes `data-gds-badge-wrap`.

## Opting one element out of preset theming

`[data-gds-fixed-tone]` is a hook consumers set themselves. Every rule gated on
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

## Markers a component sets

A component marks an element so the theme's treatment reaches it, and sets no paint of its own:

| Marker | Effect |
| --- | --- |
| `data-gds-card-header` | The theme's card header treatment (`cardHeader`): no treatment, a rule or a tinted band |
| `data-gds-text-role="label"` or `"overline"` | The theme's label or overline text treatment |
| `data-gds-action-role="primary"` on a `Button` | The theme's primary action style (`primaryAction`) |
| `data-gds-primary-action-slot` on any element | The same style on every `Button` inside it; composites with a primary action slot (`CtaButtonGroup`, `ProductCard`, `PublicProductCard`, `PublicFoodCard`, `ListingCard`, `FilterDrawer`, `GdsMapPinPreviewCard`, `PageHeader`, `WorkspaceHeader`, `ContentOpsActionBar`) set it |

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
| `--gds-font-family-cjk` | Used for the order of the Chinese, Japanese and Korean fonts in every stack; `styles.css` sets it by page language |
| `--gds-heading-h1-size` | Used for the font size that `Title order={1}` and `h1` render; the theme's heading scale sets it |
| `--gds-heading-h1-line-height` | Used for the line height that `Title order={1}` and `h1` render; the theme's heading scale sets it |
| `--gds-heading-h1-weight` | Used for the font weight that `Title order={1}` and `h1` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h2-size` | Used for the font size that `Title order={2}` and `h2` render; the theme's heading scale sets it |
| `--gds-heading-h2-line-height` | Used for the line height that `Title order={2}` and `h2` render; the theme's heading scale sets it |
| `--gds-heading-h2-weight` | Used for the font weight that `Title order={2}` and `h2` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h3-size` | Used for the font size that `Title order={3}` and `h3` render; the theme's heading scale sets it |
| `--gds-heading-h3-line-height` | Used for the line height that `Title order={3}` and `h3` render; the theme's heading scale sets it |
| `--gds-heading-h3-weight` | Used for the font weight that `Title order={3}` and `h3` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h4-size` | Used for the font size that `Title order={4}` and `h4` render; the theme's heading scale sets it |
| `--gds-heading-h4-line-height` | Used for the line height that `Title order={4}` and `h4` render; the theme's heading scale sets it |
| `--gds-heading-h4-weight` | Used for the font weight that `Title order={4}` and `h4` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h5-size` | Used for the font size that `Title order={5}` and `h5` render; the theme's heading scale sets it |
| `--gds-heading-h5-line-height` | Used for the line height that `Title order={5}` and `h5` render; the theme's heading scale sets it |
| `--gds-heading-h5-weight` | Used for the font weight that `Title order={5}` and `h5` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h6-size` | Used for the font size that `Title order={6}` and `h6` render; the theme's heading scale sets it |
| `--gds-heading-h6-line-height` | Used for the line height that `Title order={6}` and `h6` render; the theme's heading scale sets it |
| `--gds-heading-h6-weight` | Used for the font weight that `Title order={6}` and `h6` render when the theme declares no heading weight; the theme's heading scale sets it |
| `--gds-heading-h1-title-line-height` | Used for the line height of `PageTitle`. A theme sets it only for a level with a `minSize`; without it the title keeps its own line height |
| `--gds-heading-h2-title-line-height` | Used for the line height of `SectionTitle`. A theme sets it only for a level with a `minSize`; without it the title keeps its own line height |
| `--gds-heading-h4-title-line-height` | Used for the line height of `CardTitle`. A theme sets it only for a level with a `minSize`; without it the title keeps its own line height |
| `--gds-line-height-xs` | Used for the line height that text renders at the `xs` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-sm` | Used for the line height that text renders at the `sm` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-md` | Used for the line height that text renders at the `md` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-lg` | Used for the line height that text renders at the `lg` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-xl` | Used for the line height that text renders at the `xl` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-2xl` | Used for the line height that text renders at the `2xl` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-3xl` | Used for the line height that text renders at the `3xl` size step; the theme's `lineHeights` sets it |
| `--gds-line-height-4xl` | Used for the line height that text renders at the `4xl` size step; the theme's `lineHeights` sets it |
| `--gds-tracking-code` | Used for letter spacing between the digits of `GdsOneTimeCodeInput`; the theme's `codeTracking` sets it |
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
| `--gds-type-button-weight` | Used for font weight applied to `Button` |
| `--gds-type-button-style` | Used for italic slant applied to the `Button` label |
| `--gds-type-overline-transform` | Used for letter casing applied to `data-gds-text-role="overline"` captions |
| `--gds-type-overline-tracking` | Used for letter spacing applied to overline captions |
| `--gds-type-overline-tracking-width` | Used for the same letter spacing as a length, `0em` for `normal`, in sizes calculated from the width of a line, such as the brand line of a drawn product pack |
| `--gds-type-overline-weight` | Used for font weight applied to overline captions |
| `--gds-type-overline-style` | Used for italic slant applied to overline captions |
| `--gds-layout-side-rail-width` | Used for width of the contents rail in `ArticleShell` and `DocsPageShell` |
| `--gds-layout-reading-max-width` | Used for maximum line length of the `ArticleShell` reading column |
| `--gds-layout-header-height-tall` | Used for the header height of a `tall` header style in `DiscoveryShell` and the default header height of `PublicShell` |
| `--gds-layout-rail-width` | Used for width of an icon-only `rail` sidebar in `DiscoveryShell` |
| `--gds-layout-sidebar-width` | Used for the width of the `DiscoveryShell` side bar with labels (280px). A theme sets it with the layout axis's `sidebarWidth` |
| `--gds-layout-footer-height` | Used for the height of a fixed shell footer (68px) in `DiscoveryShell`, `PublicShell` and `DocsShell` |
| `--gds-layout-bottom-bar-height` | Used for the height of a phone bottom bar (64px) without its safe area, and to lift a toast above that bar |
| `--gds-layout-content-bottom-padding` | Used for the room that `PublicShell` keeps under its content so that the bottom bar covers nothing: the bar height and one `xl` space |
| `--gds-layout-nav-item-height` | Used for the least height of an item in an adaptive navigation (44px) |
| `--gds-layout-list-rail-width` | Used for the width of the `GdsSidePanelLayout` panel and of the list that stands beside the map in a split `BrowseCanvas` (480px) |
| `--gds-layout-sheet-top-radius` | Used for the upper corners of a bottom `GdsSheet`, which slides from below; follows the `sheet` radius of the theme |
| `--gds-layout-lede-max-width` | Used for maximum width that keeps lines readable in the lede under a page title in `GdsPageTemplates` and the gds-admin `WorkspaceHeader`, and of the explanation beside a form in `GdsEntryLayout` |
| `--gds-accent-ink-share` | Used for the text of `AccentPanel variant="soft-outline"` in the light scheme: the share of the dark end of the tone, `100%` by default. `createBrandTheme` sets `0%` for a page that is dark there |
| `--gds-layout-form-max-width` | Used for the width that form fields share in the form column of `AuthShell` and `GdsEntryLayout` |
| `--gds-layout-sheet-height` | Offered for the `size` of a bottom sheet: 80% of the visible viewport, at most 37.5rem |
| `--gds-layout-notice-max-height` | Offered for the `mah` of a notice that scrolls: 40% of the visible viewport |
| `--gds-layout-menu-max-height` | Offered as the `mah` of a scrolling list or menu. Use it when the list opens over other content: the smaller of 15rem and 40% of the visible viewport |
| `--gds-layout-header-min-height` | Lowest the default header of `DiscoveryShell` and `PublicShell` may be (3.25rem) |
| `--gds-layout-pane-min-height` | Offered as the least height of a scrolling pane: 15rem, at most the visible viewport |
| `--gds-layout-pane-width` | Used for the width of the side panes of `GdsPaneLayout`, its list and its information: 26% of the layout, from 16rem (at most 40%) to 30rem. A theme sets this width with the layout axis's `paneWidth` |
| `--gds-layout-section-list-width` | Used for the section list of `GdsPaneLayout variant="sections"`: 20% of the layout, from 12rem (at most 40%) to 18rem. A theme sets it with the layout axis's `sectionListWidth` |
| `--gds-layout-card-min-width` | Used for `GdsGrid minColumnWidth="card"`: the least width of a card, 13.5rem. A theme sets it with the layout axis's `cardMinWidth` |
| `--gds-layout-container-width-xs` | Used for `Container` `size="xs"` (540px), and for content that must line up with that container |
| `--gds-layout-container-width-sm` | Used for `Container` `size="sm"` (720px), and for content that must line up with that container |
| `--gds-layout-container-width-md` | Used for `Container` `size="md"` (960px, the default), and for content that must line up with that container |
| `--gds-layout-container-width-lg` | Used for `Container` `size="lg"` (1140px), and for content that must line up with that container |
| `--gds-layout-container-width-xl` | Used for `Container` `size="xl"` (1320px), and for content that must line up with that container |
| `--gds-layout-logo-width` | Offered for the `w` of a wide logo in a header or footer: 10rem, at most the container. A theme sets it for its own logo with the layout axis's `logoWidth`, for example `logoWidth: '8rem'` |
| `--gds-layout-side-rail-width-compact` | Offered for a side rail between the phone and desktop layouts: 12.5rem, at most 30% of the viewport width |
| `--gds-opacity-inactive` | Used for the opacity of a dragged `KanbanBoard` card and a `GdsSortableList` move button at the end of the list (0.4) |
| `--gds-layout-wrap-basis` | Width below which text takes its own row beside other content: 12rem, at most the container. Used for `basis="wrap"` of the layout parts and by `GdsSwipeActions` |
| `--gds-layout-field-min-width` | Offered for the `miw` of a field in a row of fields: 9rem, at most the container |
| `--gds-layout-board-column-width-compact` | Column width of `KanbanBoard` with `columnWidth="compact"` (14rem) |
| `--gds-layout-board-column-width-min` | Used for the least readable column width of a `KanbanBoard` with `columnSizing="fit"` (10rem). A theme sets it with the layout axis's `boardColumnWidthMin` |
| `--gds-heading-max-size` | Size an enlarged heading stops growing at: 10% of the viewport width, at least the largest heading at 100% text |
| `--gds-stroke-width-accent` | Used for the `SemanticInset` accent stripe and the `GdsTaskRow` edge (3px) |
| `--gds-layout-grid-columns` | Used for the column count of `GdsColumnGrid` without a `columns` prop |
| `--gds-layout-content-width` | Used for the content column width of `PublicShell` and `ArticleShell`; `initial` (structure `contentWidth: auto`) keeps each shell's own width |
| `--gds-stroke-width` | Used for border width of bordered `Card` and `Paper`, default inputs, disclosure items and the card header rule |
| `--gds-stroke-width-control` | Used for border width of `Button` |
| `--gds-stroke-style` | Used for border style (solid, dashed or dotted) of the same surfaces as `--gds-stroke-width`, and of a contained `Accordion` |
| `--gds-stroke-style-control` | Used for border style of `Button` |
| `--gds-stroke-width-divider` | Used for thickness of `Divider` |
| `--gds-stroke-style-divider` | Used for line style of `Divider` |
| `--gds-surface-stripe-block-start` | Used for height of the accent stripe along the top edge of a `Card` |
| `--gds-surface-stripe-inline-start` | Used for width of the accent stripe along the start edge of a `Card` |
| `--gds-surface-header-fill` | Used for background of a `data-gds-card-header` section |
| `--gds-surface-header-rule-width` | Used for stroke under a `data-gds-card-header` section |
| `--gds-surface-header-inset` | Used for block padding of a `data-gds-card-header` element that is not a `Card.Section` |
| `--gds-surface-header-bleed` | Used for whether that element spans the card edge to edge (`1`) or not (`0`) |
| `--gds-primary-action-bg` | Used for the fill of a filled primary action |
| `--gds-primary-action-hover` | Used for the hover fill of a filled primary action |
| `--gds-primary-action-fg` | Used for the label colour of a filled primary action |
| `--gds-primary-action-border-color` | Used for the stroke colour of a filled primary action |
| `--gds-primary-action-border-width` | Used for the stroke width of a filled primary action |
| `--gds-primary-action-radius` | Used for the corner radius of a primary action |
| `--gds-primary-action-width` | Used for the inline size of a primary action |
| `--gds-disclosure-edge-width` | Used for outer border of a boxed or separated `Accordion` item |
| `--gds-disclosure-rule-width` | Used for rule under each `Accordion` item |
| `--gds-disclosure-joined-edge-width` | Used for top border of an `Accordion` item that follows another |
| `--gds-disclosure-gap` | Used for space between separated `Accordion` items |
| `--gds-disclosure-radius` | Used for corner radius of separated `Accordion` items |
| `--gds-poster-title-size` | Used for the largest size of a poster headline |
| `--gds-poster-title-line-height` | Used for the line height of a poster headline |
| `--gds-poster-title-tracking` | Used for the letter spacing of a poster headline |
| `--gds-poster-title-weight` | Used for the font weight of a poster headline |
| `--gds-product-pack-size` | Used for the largest width of a drawn product pack; the widths of a bottle and a bar, and the smallest width of a framed pack, are shares of it |
| `--gds-poster-badge-bg` | Used for the fill of the round badge on a poster hero. Without this value that badge takes `--gds-brand-accent` |
| `--gds-poster-badge-fg` | Used for the text and the edge of the poster badge. Unset, it takes `--gds-brand-accent-fg` |
| `--gds-product-art-bg` | Used for the ground of a framed `GdsProductArt`. Unset, it is a tint of `--gds-brand-accent` |
| `--gds-product-art-line` | Used for the outline of a pack on that ground. Unset, each pack keeps its own outline |
| `--gds-page-band-bg` | Used for the ground of a `PageBand`. Unset, it is a 10% tint of `--gds-bg-brand` on the page |
| `--gds-page-band-muted` | Used for the secondary text on that ground. Unset, it is `--gds-text-primary` at 80% on the ground |

## Variables a component sets on itself

A selector in `styles.css` sets these on the element that uses them. Set the role or axis token behind them
in the theme, not these variables: a value on `:root` has no effect where the component declares its own.

| Variable | Purpose |
|---|---|
| `--gds-poster-word` | Used for the number of letters in the longest word, which limits the size of a poster headline and of a product name |
| `--gds-band-bg` | Used for the fill of a poster or facts band: `--gds-bg-inverse` or `--gds-bg-brand` by `tone`; on a `PageBand`, `--gds-page-band-bg` |
| `--gds-band-fg` | Used for the text of that band |
| `--gds-band-muted` | Used for the secondary text of that band |
| `--gds-band-line` | Used for the rules between facts |
| `--gds-band-action` | Used for the fill of the first action on that band |
| `--gds-band-action-fg` | Used for the label of that action |
| `--gds-band-gutter` | Used for the side padding that lines band text up with the page content |
| `--gds-band-content-width` | Used for the content width a band lines up with; `PublicShell` sets it for its `hero` |
| `--gds-facts-columns` | Used for the column count of a wide facts band |
| `--gds-pack-fill` | Used for the body of a drawn pack, by the `tone` of `GdsProductArt` |
| `--gds-pack-ink` | Used for the text on the label of a pack |
| `--gds-pack-line` | Used for the outline of a pack |
| `--gds-pack-lid` | Used for the lid of a pack |
| `--gds-pack-ratio` | Used for the width to height ratio of a pack shape |
| `--gds-overlay-fill` | Used for the surface colour that dialogs and drawers share with their title row |
