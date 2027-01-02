# Per-Component Accessibility Reference

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-10-01

Every leading design system (Carbon, Primer, Fluent, Adobe React Aria) ships a per-component **Accessibility** section: a keyboard-interaction table, focus behavior, screen-reader expectations, and an explicit "what the system provides vs. what you must do" split. This is that reference for GDS (issue #448). It is generated against the same package-owned accessibility-evidence registry that gates every release (`apps/playground/src/accessibility-evidence-registry.ts`, enforced by `npm run verify:accessibility-evidence`), so it cannot silently drift from what the components actually do.

For the formal conformance mapping, see the [Accessibility Conformance Report (VPAT / WCAG 2.2 AA)](../VPAT_CONFORMANCE.md). For the reusable CI helpers your own app can adopt, see [`A11Y_CI_PACKAGE.md`](../A11Y_CI_PACKAGE.md).

Scope: per-component keyboard, focus and screen-reader behaviour. The evidence each pattern record publishes is in [ACCESSIBILITY_EVIDENCE.md](../ACCESSIBILITY_EVIDENCE.md); the theme-level floor is in [ACCESSIBILITY_FLOOR.md](ACCESSIBILITY_FLOOR.md).

## How to read this — the provider / consumer split

GDS is a component library, so accessibility is a shared contract:

- **GDS provides (the "system"):** semantic roles, keyboard operability, focus management, visible focus (light/dark/forced-colors), state exposure (name/role/value), localized status announcements, and the CI gates that keep them from regressing.
- **You provide (the "consumer"):** the real content and text alternatives, meaningful labels and link text, page structure (headings, `lang`, page title; landmarks and a skip link on pages built without a GDS page shell), and running the `@sovereignsquad/gds-a11y` gate on your assembled routes.

Part of the system half ships in `@sovereignsquad/gds-theme/styles.css`, not in `GdsProvider`: the stylesheet's global `:focus-visible` rules, its `forced-colors` and `prefers-reduced-motion` overrides, and the overlay surface and scrim tokens load only with it. Importing it once is part of the consumer half ([INSTALLATION_GUIDE.md](../INSTALLATION_GUIDE.md), section 3).

The consumer duties and the route gate also apply to pages rendered outside `GdsProvider`, including pages a non-React server renders ([INSTALLATION_GUIDE.md](../INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider").

Each section below is explicit about which half is which.

## Baseline that every stable GDS pattern guarantees

These hold for every stable pattern regardless of family (mandatory registry fields, release-gated):

- **Keyboard:** all documented interactions are reachable and operable from the keyboard; `Tab`/`Shift+Tab` follow a deterministic order; `Enter`/`Space` activate the focused control; `Escape` closes governed transient surfaces (menus, drawers, overlays) where present.
- **Focus:** visible focus is preserved in light, dark, **and** forced-colors modes and never depends on hover-only reveal or color-only state.
- **Screen reader:** documented semantics are exposed through semantic HTML or governed roles; state copy stays visible in the DOM (not color-only).
- **WCAG baseline mapping:** `1.3.1` Info & Relationships, `1.4.3` Contrast (Minimum), `2.1.1` Keyboard, `2.4.7` Focus Visible, `4.1.2` Name, Role, Value.
- **AT/browser evidence:** rows for VoiceOver + Safari (iOS, macOS) and NVDA + Chrome (Windows). None has been tested yet; every row is `not-tested`.

## Per-family reference

The registry scopes keyboard/screen-reader/recovery evidence by pattern family. Every component in a family inherits its family row; the [component callouts](#high-traffic-component-callouts) below add component-specific detail.

### Foundations (shells, navigation, controls, cards)

| Aspect | Behavior |
|---|---|
| Tab sequence | `Tab`/`Shift+Tab` move between shell actions, governed controls, and visible navigation targets in a deterministic order. |
| Activation | `Enter` and `Space` trigger the focused control without a pointer-only affordance. |
| Escape | `Escape` closes governed drawers, menus, and temporary shells when present. |
| Other keys | Arrow keys move inside roving/grouped controls where exposed; `Home`/`End` keep native behavior. |
| Screen reader | header / navigation / main landmarks, a skip link in the page shells, named buttons and links; active route and expanded/collapsed nav state stay programmatic. |
| Consumer recovery | If shell behavior regresses, pin the previous package version and keep route-local wrappers deleted until the contract is corrected. |

### Public, editorial & docs

| Aspect | Behavior |
|---|---|
| Tab sequence | Moves through discovery actions, navigation, share controls, and visible CTAs without dead ends. |
| Activation | `Enter`/`Space` activate the focused control and preserve link semantics where navigation is expected. |
| Escape | Dismisses temporary overlays, share layers, and media affordances when present. |
| Screen reader | article/section/list semantics, named links/buttons, media alt/fallback content where relevant; empty/unavailable content uses explicit fallback copy. |
| Consumer recovery | If a public surface exposes an AT regression, remove the affected affordance and fall back to the shipped simpler surface. |

### Operations (dashboards, editing, workflows)

| Aspect | Behavior |
|---|---|
| Tab sequence | Moves through headers, state messaging, inputs, metrics, and mutation actions in task order. |
| Activation | `Enter`/`Space` submit or trigger the governed action; destructive actions keep explicit confirmation. |
| Escape | Exits transient panels and search/drawer affordances without losing page context. |
| Screen reader | form labels/descriptions, status/alert roles where relevant, table/summary semantics; loading/success/error/disabled states stay explicit in copy. |
| Consumer recovery | If an operational pattern regresses, keep mutation paths on the previous package version and use the documented error/empty contract until the patch lands. |

### Data & search

| Aspect | Behavior |
|---|---|
| Tab sequence | Moves through filters, table chrome, bulk actions, and row-level affordances without trapping focus. |
| Activation | `Enter`/`Space` apply the focused filter/action and preserve native table/link semantics. |
| Escape | Closes filter drawers, popovers, and temporary picker surfaces when present. |
| Screen reader | table headers, listbox/menu semantics, filter labels, count/scope summaries, bulk-selection state; fallback tables preserve non-chart access paths. |
| Consumer recovery | If keyboard/semantic data behavior regresses, fall back to the shipped simple table or filter lane before adding local wrappers. |

### Access & recovery

| Aspect | Behavior |
|---|---|
| Tab sequence | Moves through permission summaries, identity controls, and recovery actions in visible order. |
| Activation | `Enter`/`Space` trigger the focused identity/recovery action without relying on color cues alone. |
| Escape | Closes overlays or supporting dialogs when the access pattern renders them. |
| Screen reader | permission/identity summaries, named provider actions, recovery guidance text; blocked/expired/limited states stay explicit. |
| Consumer recovery | If identity/permission evidence becomes stale, keep the previous stable access lane and publish the limitation before rollout. |

### Feedback & messaging

| Aspect | Behavior |
|---|---|
| Tab sequence | Moves through alerts, retry actions, modals, drawers, and resolution actions in current task priority. |
| Activation | `Enter`/`Space` trigger retry/confirm/dismiss/continue from the focused control. |
| Escape | Dismisses temporary feedback surfaces when dismissal is allowed; modal/drawer focus is intentionally bounded while open. |
| Screen reader | alert/dialog/drawer/status content, named confirm/retry controls, state headings; errors/retries stay visible without hover-only disclosure. |
| Consumer recovery | If feedback semantics regress, pin the previous package version and keep recovery states visible through the prior shipped surface. |

## High-traffic component callouts

### KanbanBoard (`@sovereignsquad/gds-core`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| Move a card to another column | Each card exposes a **"Move to column" menu** trigger (a labeled button, `"Move: {item}"`); `Enter`/`Space` opens it, arrow keys + `Enter` pick the target column. This is the guaranteed keyboard/SR path and is **always present**. | GDS |
| Optional pointer/keyboard drag (`enableDrag`) | Adds a separate, labeled, keyboard-focusable drag handle built on `@dnd-kit` keyboard/pointer sensors (no native HTML5 drag). Space or Enter picks up and drops, each arrow press moves one place or one column, Escape cancels. It never replaces the move menu. Verified by `verify:kanban-drag-accessibility-runtime`. | GDS |
| Collapse / expand a column (`collapsible`) | The disclosure toggle is a `button` with `aria-expanded` + `aria-controls`; `Enter`/`Space` folds the column to its title + count. A collapsed column is a drop target only with `dropOnCollapsed`; focus then moves to its toggle. | GDS |
| Reorder (`reorderable`) | The card menu gains Move up, Move down, Move to top and Move to bottom. Focus stays with the card and the new position is announced. | GDS |
| Open a card (`onOpenItem`) | The title is a `button` named by the title; `Enter`/`Space` opens. A link in the title is a separate tab stop. `openItemId` sets `aria-expanded`. | GDS |
| Target size | Drag, menu and fold buttons are 44px on touch screens. | GDS |
| Card accent | The stripe, `--gds-stroke-width-accent` wide, is used for marking a card's category and is always paired with the visible `accentLabel`, so colour is not the only signal. | GDS + consumer (label text) |
| Sticky headers (`stickyColumnHeaders`) | A focused card is scrolled clear of the header. | GDS |
| Column footer (`renderColumnFooter`) | Renders below the card list, outside the drag context, and stays keyboard-reachable (e.g. a "Load more" button). | GDS |
| Equal columns (`columnSizing="equal"` and `"fit"`) | A collapsed column keeps its toggle, count and heading; the heading is set vertically. | GDS |
| Whole columns (`columnSizing="fit"`) | Text enlarged to 200% gets fewer, wider columns, and each fits the screen. In a narrow column the drag handle comes before the title in the focus order and sits under it. Verified by `verify:adaptive-layout-runtime`. | GDS |
| Drop rules (`canMoveItem`) | Disallowed columns are absent from the move menu. A drag over one is announced as not allowed and the card returns on release. | GDS |
| Column count / title | `totalCount` badge and a `ReactNode` `title` (set `ariaLabel` when the title is not plain text so move-menu targets keep a meaningful accessible name). | GDS + consumer (`ariaLabel` value) |

### GdsSidePanelLayout (`@sovereignsquad/gds-core`)

- Docked, the panel is a non-modal region named by its title: focus is not moved or trapped, and Escape does not close it. Its close button returns focus to `invokerId`.
- Below `dockFrom` it is a `GdsSidePanel` dialog with focus trap and Escape.

### GdsPaneLayout (`@sovereignsquad/gds-core`)

- Each pane is a named, focusable region, so it scrolls from the keyboard. Reading and focus order is list, content, information, also right to left.
- A pane that is not on screen is `visibility: hidden`: out of the tab order and the accessibility tree.
- When the pane that holds the focus leaves the screen, by `view` or because the device turned, focus moves to the pane that shows. Focus outside the panes, or in a pane that stays, does not move.
- `GdsPaneButton` is hidden while its pane is on screen. Its arrow points the other way right to left.
- With `variant="sections"` the section list is on screen in every arrangement, before the cards in reading and focus order. Choosing a section leaves the focus on it. The sections are links, and the current one has `aria-current="page"`.

### GdsEntryLayout and AuthShell explanation (`@sovereignsquad/gds-core`)

- Reading and focus order is the explanation, then the form, side by side and one above the other, also right to left.
- In `AuthShell` the `h1` opens the explanation. In `GdsEntryLayout` you render the heading there; give a wizard step the level below it (`titleOrder`).
- `GdsEntryLayout component="main"` is the main landmark of a page without a shell, and renders no skip link. `AuthShell` renders both.

### GdsAnchoredLayout (`@sovereignsquad/gds-core`)

- The scrolling part is focusable and scrolls with the keyboard; with `label` it is a named region. The bottom block follows it in reading and focus order.
- Jump to latest is a button between the two, never over text. Pressing it keeps a focused text field focused; otherwise focus moves to the scrolling part.

### ListingCard (`@sovereignsquad/gds-core`)

- The title is the card's only heading. `eyebrow`, `highlight` and `status` are text, and the metadata icons are hidden.
- A save or share button is named after the listing ("Save Riverside Padel Club"); a save button has `aria-pressed`. It stays its own tab stop on a card that is a link or a button, and pressing it does not activate the card.
- A card that is a link, a button or a flip card is named by its title and described by eyebrow, highlight, status and progress.
- `progress` is one `role="meter"`, named by its visible label, with the value in the reader's language.
- The overlay text stands on its own dark pill, and the control on the picture has a dark edge, so both read on a white photo. Both follow the reading direction.

### GdsMapPanel (`@sovereignsquad/gds-core/map`)

- The panel is a region named by its heading; the map inside is a region named "<title>, map", and the place list "<title> — list view".
- Reset is a button that is `aria-disabled`, and stays focusable, while the map shows its first view. Zoom in and Zoom out are buttons, so zooming needs no gesture.
- "No places in this view", "Map imagery could not be loaded" and the way back are announced politely, once per change.
- Nothing traps the focus: the order is reset, map and pins, zoom buttons, list. With reduced motion the map jumps instead of flying.

### GdsTabNav (`@sovereignsquad/gds-core`)

- A named `<nav>` with a list of links; the current one has `aria-current="page"` and is marked by an indicator and weight, not colour alone.
- These are links, not a `tablist`: Tab moves between them, Enter follows, and there are no arrow-key handlers, because no panel on the page changes.
- Give each navigation landmark on the page its own `ariaLabel`.
- `overflow="fit"` keeps every destination visible without sideways scrolling: labels break onto a second line inside their tab and are never cut off. Tabs move to another row only when their longest words do not fit side by side, as with long single-word labels or 200% text on a phone.

### FormField (`@sovereignsquad/gds-core`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| Single labelable control | A `<label>` holding only the label text is bound to the control by `htmlFor`/`id`; clicking it focuses the control, and the accessible name is the label alone. | GDS |
| Composite, several controls, or a control without a labelable `id` | The field is a `role="group"` named by the label. | GDS |
| Description and error | The control's `aria-describedby` lists them after any ids it already has, and the control is `aria-invalid="true"` while `error` is set. Neither is part of the accessible name. In a group, the group carries the description, and so does its input, select or textarea when there is exactly one. | GDS |
| Control changes | When the described control changes or goes away, the description ids and `aria-invalid` value `FormField` added are removed; ids and values the control already had stay. | GDS |
| Server markup | Native controls, and controls that pass `aria-*` through, are described in the server render; Mantine inputs gain `aria-describedby` and `aria-invalid` on hydration. | GDS |
| Names inside a group | Each control needs its own accessible name. | consumer |

### GdsSchemaForm (`@sovereignsquad/gds-core`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| Field navigation & submit | Fields follow DOM order under `Tab`; submit is explicit (no on-input context change). Field labels, descriptions, and required markers are associated to controls. | GDS + consumer (label/description copy) |
| `checkbox-group` (grouped multi-select) | Rendered as a `fieldset` with a visually-hidden `legend`; each option is a themed Mantine `Checkbox` (with `aria-label`) toggled by `Space`. Inherits GDS theme + forced-colors treatment. | GDS |
| `repeatable` (add-another-row) | Governed **Add**/**Remove** buttons (`Enter`/`Space`), `minRows`/`maxRows` bounds, focus management on add/remove, and an `aria-live="polite"` row-count announcement ("Row added/removed, N rows.") — localized across 12 locales and test-asserted. | GDS |
| Validation errors | Surfaced in text below the field through `FormField`, associated to the control (`aria-describedby`, `aria-invalid`), localized and specific (required, min/max rows, selection-required). | GDS |

### Overlays — modal / drawer / sheet / command (`@sovereignsquad/gds-core`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| Open / close | `Escape` closes when dismissal is allowed; close returns focus to the trigger. | GDS |
| Focus containment | Focus is intentionally bounded inside the open surface (not trapped — it is escapable). Verify in your CI with `expectGdsFocusTrap`. | GDS + consumer (CI assertion) |
| Reading order | Modal state changes preserve a predictable reading order; non-modal feedback does not steal focus. | GDS |

Context switcher (`GdsContextSwitcher`):

- The entries are buttons in a labelled navigation landmark; the current one has `aria-current`. The list is one tab stop and `ArrowUp`, `ArrowDown`, `Home` and `End` move between entries.
- The unread mark carries the text "Unread"; the phone button is described as unread when another context is, with the total of their counts, for example "Unread: 12 new messages". The total is named only when every counted entry has the same `countLabel`.
- A `count` is read with its `countLabel`, for example "4 new messages". The `prefix` is part of the phone button's name.
- The `footer` is outside the navigation landmark and has its own tab stops.

Confirmation and prompt dialogs:

- The text field is labelled; a typed-target label contains the target name, isolated with `<bdi>`, and its description says the button is enabled when the text matches.
- Focus starts in the field, Enter submits only while the button is enabled and not during input-method composition, and focus returns to the invoking control.
- In a `multiline` prompt Enter starts a new line; Ctrl or Command with Enter submits. The Save button does the same without a shortcut.
- A validation message is tied to the field with `aria-invalid` and `aria-describedby`.

Browse canvas (`GdsBrowseCanvas`):

- The panes are labelled regions and the mode switcher is a labelled radio group. A hidden pane is removed with `display: none`, and focus held in it moves to the switcher.

### AdminResourceCard actions (`@sovereignsquad/gds-admin`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| Primary, secondary and danger buttons | The action `label` is both the visible text and the accessible name (WCAG 2.5.3 label in name); a `danger` action is announced by its label. | GDS + consumer (label copy) |
| Icon-only actions | The accessible name is the action `label`, or the vocabulary label when `label` is empty; the glyph from `semanticAction` is decorative. | GDS + consumer (label copy) |
| Status badge | The status text stays visible; `statusTone` adds colour only. | GDS + consumer (status text) |

## Adopting the accessibility CI helpers (consumer tooling)

`@sovereignsquad/gds-a11y` turns GDS's internal a11y gates into tooling you run on **your** assembled routes (see [`A11Y_CI_PACKAGE.md`](../A11Y_CI_PACKAGE.md)):

- `createGdsA11yTest(page, config)` — one route → axe scan + optional keyboard-order assertions + contrast gate → one deterministic report.
- `expectGdsTabOrder(page, selectors, config)` — assert expected keyboard stops are focusable in order.
- `expectGdsFocusTrap(page, containerSelector, config)` — assert overlay/modal focus stays bounded.
- `runGdsContrastGate(page, config)` — measure the contrast of visible governed controls against what is painted behind them (4.5:1, large text 3:1). Elements over a gradient or an image are counted as `unmeasured`.
- `runGdsScreenFitGate(page, config)` — report the parts of a phone, tablet or desktop screen that your pages leave unused ([Screen fit](../A11Y_CI_PACKAGE.md#screen-fit)).

Suppressions require explicit metadata (`reason`, `owner`, `expiresAt`, `replacementPath`); expired suppressions return as active findings, and a suppression may never hide a missing GDS primitive, an unlabeled control, a broken keyboard path, an invisible focus trap, or an avoidable contrast failure.

## Known limitations

Carried from the accessibility-evidence registry (limitations stay visible with an owner and recovery path):

- **Third-party embed surfaces** (e.g. `MapPanel`): the GDS containment shell is governed, but iframe/vendor internals may not expose the same semantics. Recovery: prefer package-owned fallback states/text summaries; track any suppression with an expiry.
- **Searchable selection (recipe lane):** keyboard and naming are governed, but the interaction still depends on a documented Mantine recipe path rather than a promoted dedicated GDS export. Recovery: promote the package-native contract before broadening adoption.

## Template — documenting a new component's accessibility

When a component graduates to a stable pattern, add its accessibility record to `accessibility-evidence-registry.ts` (which the release gate enforces) and, if it introduces component-specific interactions beyond its family row, add a callout here using this shape:

```md
### ComponentName (`@sovereignsquad/gds-<package>`)

| Interaction | Keys / behavior | Provided by |
|---|---|---|
| <interaction> | <keys + expected behavior + any aria-* state> | GDS / consumer |

Screen reader: <roles, names, live-region announcements>
Known limitations: <title, impact, owner, recovery path> (or "none")
```

Keep every row grounded in shipped behavior — an interaction listed here must be operable exactly as written, or the component's evidence record (and this table) is wrong and must be fixed, not the other way around.

## Heading levels

Every route has one `h1`, from `PageHeader`, `PageTitle` or a page-level component in this table, or from `AuthShell` at its default. `AppShell` provides none. A heading marks a section: a statistic is shown with `MetricCard`, `ProgressCard` or `GdsStatFigure`, which add no heading unless `labelOrder` is set.

The table lists each public component whose own source file writes its heading, directly or through a component declared there, the elements it renders with default props, and the prop that changes the level. Components built from these (for example `AsyncSurface`, `ReferenceSection`, the `hero` block of `renderGdsLayout`) emit the headings of what they compose. Inside `GdsExampleScope`, `GdsTitle` based headings render one level lower. `heading-outline.test.tsx` renders every row and fails when it disagrees with the components or when such an export or source file is missing.

| Component | Source | Element | Level prop | Notes |
|---|---|---|---|---|
| `GdsTitle` | `gds-core/src/GdsExampleScope.client.tsx` | `h1` | `order` | `GdsHeadingOrder`, `h1` to `h6` |
| `GdsPageTitle` | `gds-core/src/GdsExampleScope.client.tsx` | `h1` | `-` | Page heading |
| `PageTitle` | `gds-core/src/Typography.tsx` | `h1` | `order` | Page heading |
| `SectionTitle` | `gds-core/src/Typography.tsx` | `h2` | `order` |  |
| `CardTitle` | `gds-core/src/Typography.tsx` | `h3` | `order` |  |
| `PageHeader` | `gds-core/src/PageHeader.tsx` | `h1` | `-` | Page heading |
| `PageHeader (gds-admin)` | `gds-admin/src/PageHeader.tsx` | `h1` | `-` | Page heading |
| `WorkspaceHeader` | `gds-admin/src/WorkspaceHeader.tsx` | `h1` | `-` | Page heading |
| `ArticleShell` | `gds-core/src/ArticleShell.tsx` | `h1` | `-` | Page heading |
| `DocsPageShell` | `gds-core/src/DocsPageShell.tsx` | `h1` | `-` | Page heading |
| `BrowseSurface` | `gds-core/src/BrowseSurface.tsx` | `h1` | `-` | Page heading |
| `EditorialHero` | `gds-core/src/EditorialHero.tsx` | `h1` | `-` | Page heading |
| `EditorialHero layout="poster"` | `gds-core/src/EditorialHeroPoster.tsx` | `h1` | `-` | Page heading |
| `GdsConsentBanner` | `gds-core/src/GdsConsentBanner.tsx` | `h2` | `-` | Names the banner |
| `PageBand` | `gds-core/src/PageBand.tsx` | `h2` | `titleOrder` | Names the section; without a title pass `ariaLabel` |
| `AuthShell` | `gds-core/src/AuthShell.tsx` | `h1` | `titleOrder` | 1 to 6, one visual size |
| `AppShell` | `gds-admin/src/AppShell.tsx` | `none` | `-` | Logo text is not a heading |
| `EmptyState` | `gds-core/src/EmptyState.tsx` | `h3` | `titleOrder` | 2 to 6, one visual size |
| `StateBlock` | `gds-core/src/StateBlock.tsx` | `h3` | `titleOrder` | `h4` when `compact` |
| `SectionPanel` | `gds-core/src/SectionPanel.tsx` | `h3` | `titleOrder` | 2 to 6 |
| `MetricCard` | `gds-core/src/GdsStatFigureContent.client.tsx` | `none` | `labelOrder` | Label heading at 2 to 6; the value is never a heading |
| `GdsStatFigure` | `gds-core/src/GdsStatFigureContent.client.tsx` | `none` | `labelOrder` | Label heading at 2 to 6; the value is never a heading |
| `ProgressCard` | `gds-core/src/GdsStatFigureContent.client.tsx` | `none` | `labelOrder` | Label heading at 2 to 6; the value is never a heading |
| `GdsTypographySystemReference` | `gds-core/src/GdsTypographySystemReference.tsx` | `h4` | `-` | The long-form specimen's own heading |
| `GdsDecisionCard` | `gds-core/src/GdsDecisionCard.client.tsx` | `h3` | `-` | The question |
| `AccentPanel` | `gds-core/src/AccentPanel.tsx` | `h4` | `-` |  |
| `AccessSummary` | `gds-core/src/AccessSummary.tsx` | `h4` | `-` |  |
| `AdminModal` | `gds-admin/src/AdminOverlays.tsx` | `h3` | `-` | String `title` |
| `AdminDetailDrawer` | `gds-admin/src/AdminOverlays.tsx` | `h3` | `-` | String `title` |
| `AdminResourceToolbar` | `gds-admin/src/AdminResourceManager.tsx` | `h3` | `-` | String `title` |
| `AdminResourceEmptyState` | `gds-admin/src/AdminResourceManager.tsx` | `h3` | `-` |  |
| `FormSection` | `gds-admin/src/FormSection.tsx` | `h4` | `-` |  |
| `ChartTokenPanel` | `gds-core/src/ChartTokenPanel.tsx` | `h4` | `-` |  |
| `CommandPalette` | `gds-core/src/CommandPalette.client.tsx` | `h2` | `-` | Dialog title |
| `ConfirmDialog` | `gds-core/src/ConfirmDialog.tsx` | `h2` | `-` | Dialog title |
| `GdsUnsavedChangesDialog` | `gds-core/src/GdsUnsavedChanges.client.tsx` | `h2` | `-` | Dialog title |
| `FilterDrawer` | `gds-core/src/FilterDrawer.tsx` | `h2` | `-` | Dialog title |
| `GdsSiteSearch` | `gds-core/src/GdsSiteSearch.client.tsx` | `h2` | `-` | Dialog title |
| `GdsModal` | `gds-core/src/OverlayManager.client.tsx` | `h2` | `-` | Dialog title |
| `GdsDialog` | `gds-core/src/OverlayManager.client.tsx` | `h2` | `-` | Dialog title |
| `GdsDrawer` | `gds-core/src/OverlayManager.client.tsx` | `h2` | `-` | Dialog title |
| `GdsSheet` | `gds-core/src/OverlayManager.client.tsx` | `h2` | `-` | Dialog title |
| `GdsSidePanel` | `gds-core/src/OverlayManager.client.tsx` | `h2` | `-` | Dialog title |
| `GdsSidePanelLayout` | `gds-core/src/GdsSidePanelLayout.client.tsx` | `h2` | `-` | Panel title, docked or sliding over |
| `EditorialCard` | `gds-core/src/EditorialCard.tsx` | `h4` | `size` | Card title contract: `xs` `h6`, `sm` `h5`, `md` and `lg` `h4`, `xl` `h3` |
| `ListingCard` | `gds-core/src/ListingCard.tsx` | `h4` | `size` | Card title contract |
| `MediaCard` | `gds-core/src/MediaCard.tsx` | `h4` | `size` | Card title contract |
| `ProductCard` | `gds-core/src/ProductCard.tsx` | `h4` | `size` | Card title contract |
| `PublicFoodCard` | `gds-core/src/PublicFoodCard.tsx` | `h4` | `size` | Card title contract |
| `PublicProductCard` | `gds-core/src/PublicProductCard.tsx` | `h4` | `size` | Card title contract |
| `MediaPreviewCard` | `gds-core/src/MediaPreviewCard.tsx` | `h4` | `-` | String `title` |
| `EvidencePanel` | `gds-core/src/EvidencePanel.tsx` | `h4` | `-` |  |
| `FeatureBand` | `gds-core/src/FeatureBand.tsx` | `h4` | `-` | Item titles |
| `FoodMenuSection` | `gds-core/src/FoodMenuSection.tsx` | `h2, h3` | `-` | Section and category titles |
| `GdsAccessGate` | `gds-core/src/GdsAccessGate.tsx` | `h3, h4` | `-` | The `h4` is its state block |
| `GdsContentPatternCatalog` | `gds-core/src/GdsContentDesign.tsx` | `h3` | `-` |  |
| `GdsDesignHandoffCatalog` | `gds-core/src/GdsDesignHandoff.tsx` | `h3` | `-` |  |
| `GdsEmptyStateTemplate` | `gds-core/src/GdsPageTemplates.tsx` | `h1, h2` | `-` | Page and state titles |
| `GdsPageTemplateCatalog` | `gds-core/src/GdsPageTemplates.tsx` | `h3` | `-` |  |
| `GdsWorkspaceInboxTemplate` | `gds-core/src/GdsPageTemplates.client.tsx` | `h1, h2` | `-` | Page and detail titles |
| `GdsMapPinPreviewCard` | `gds-core/src/GdsMapPinPreviewCard.tsx` | `h3` | `-` |  |
| `GdsReleaseNotes` | `gds-core/src/GdsReleaseNotes.client.tsx` | `h2, h3` | `headingLevel` | Release at 2 or 3, sections one below |
| `GdsSchemaForm` | `gds-core/src/GdsSchemaForm.client.tsx` | `h4` | `-` | `schema.title` |
| `GdsThemeCardWall` | `gds-core/src/GdsThemeCardWall.client.tsx` | `h3` | `-` | Theme names |
| `GdsThemeGeometryReference` | `gds-core/src/GdsThemeGeometryReference.tsx` | `h3` | `-` | Display samples |
| `GdsTourProvider` | `gds-core/src/GdsTour.client.tsx` | `h2` | `-` | Step title while a tour runs |
| `GdsUsageGuidance` | `gds-core/src/GdsUsageGuidance.tsx` | `h4` | `headingOrder` | 3 to 6 |
| `GdsWizardStepper` | `gds-core/src/GdsFormControls.tsx` | `h4` | `titleOrder` | 2 to 6; current step title |
| `KanbanBoard` | `gds-core/src/KanbanBoard.client.tsx` | `h3, h4` | `-` | Board and column titles |
| `GdsMapPanel` | `gds-core/src/GdsMapPanel.client.tsx` | `h3, h4` | `titleOrder` | 2 to 6; the `h4` is its state block |
| `MapPanel` | `gds-core/src/MapPanel.tsx` | `h3, h4` | `-` | The `h4` is its state block |
| `BannerNotice` | `gds-core/src/Notifications.tsx` | `h4` | `-` |  |
| `NotificationCenterView` | `gds-core/src/Notifications.tsx` | `h4` | `-` |  |
| `PartnerAboutPageSections` | `gds-core/src/PartnerDiscovery.tsx` | `h1, h2` | `-` | Page and section titles |
| `PartnerContactBlock` | `gds-core/src/PartnerDiscovery.tsx` | `h2` | `-` |  |
| `PartnerDiscoveryFilters` | `gds-core/src/PartnerDiscovery.tsx` | `h2, h4` | `-` | Dialog title when `opened` |
| `PartnerFaqList` | `gds-core/src/PartnerDiscovery.tsx` | `h3` | `-` | Questions |
| `PartnerListIndex` | `gds-core/src/PartnerDiscovery.tsx` | `h1, h4` | `-` | Page heading and empty state |
| `PartnerNewsletterCapture` | `gds-core/src/PartnerDiscovery.tsx` | `h2` | `-` | Dialog title |
| `PartnerPlaceDetailTemplate` | `gds-core/src/PartnerDiscovery.tsx` | `h1, h4` | `-` | Page heading |
| `PartnerSubmissionEntry` | `gds-core/src/PartnerDiscovery.tsx` | `h1` | `-` | Page heading |
| `PlaceholderPanel` | `gds-core/src/PlaceholderPanel.tsx` | `h4` | `-` |  |
| `PlaybackSurface` | `gds-core/src/PlaybackSurface.tsx` | `h3` | `-` |  |
| `PublicBrandFooter` | `gds-core/src/PublicBrandFooter.tsx` | `h4` | `-` | `brandTitle` |
| `PublicFlowShell` | `gds-core/src/PublicFlowShell.tsx` | `h2, h3` | `-` | Stage title and state block |
| `ReferenceLinkGrid` | `gds-core/src/ReferenceLinkGrid.tsx` | `h4` | `-` |  |
| `ReferenceThemeExplorer` | `gds-core/src/ReferenceThemeExplorer.tsx` | `h3, h4` | `-` |  |
| `ReportingSection` | `gds-core/src/ReportingSection.tsx` | `h3` | `-` |  |
| `KanbanColumn` | `gds-core/src/KanbanBoard.client.tsx` | `h4` | `-` | Column title |
| `CommandRegistryProvider` | `gds-core/src/CommandPalette.client.tsx` | `h2` | `-` | Palette dialog title when open |
| `MissingDataPrompt` | `gds-core/src/StateBlock.tsx` | `h4` | `titleOrder` | `h3` when not `compact` |
| `AdminResourceManager` | `gds-admin/src/AdminResourceManager.tsx` | `h3` | `-` | Toolbar and state titles |
| `StatsSection` | `gds-core/src/StatsSection.tsx` | `h3` | `-` |  |
