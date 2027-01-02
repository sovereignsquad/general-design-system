# Components & Patterns

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-10-01

This document defines the canonical behavior for UI components, workflows, and responsive layouts. Adopting projects may not alter interaction meanings or bypass these required UX patterns.

Public reference site:

- overview: `https://sovereignsquad.github.io/general-design-system/`
- pattern catalog: `https://sovereignsquad.github.io/general-design-system/patterns`
- family pages:
- `.../patterns/foundations`
- `.../patterns/public`
- `.../patterns/operations`
- `.../patterns/data`
- `.../patterns/access`
- `.../patterns/feedback`

The website is the live visual reference for these contracts. This document remains the normative SSOT for policy and required behavior.

The official website must also consume these contracts directly. `apps/playground` is the reference consumer, not a carve-out for local docs-only wrappers.

## 1. Application Shell & Navigation

- **Stable Shell**: Every authenticated product needs a stable shell that makes current location and primary destinations obvious.
- **Primary Navigation**: Must contain top-level destinations (e.g., `Records`, `Settings`), not actions. Maintain visible indicators for the active route.
- **Mobile Navigation**: Must preserve access to primary destinations without forcing users to open a drawer for routine work (prefer bottom nav or visible top tabs). Secondary nav and preferences belong in a drawer or overflow menu.
- **Route tabs**: `GdsTabNav` moves between routes; `Tabs` switches panels within one page; `GdsSegmentedControl` or `PillBar` hold a choice in state. `GdsTabNav` requires `ariaLabel`, different for each navigation landmark on a page. The current tab is the one whose `href` equals `activeHref` exactly, so pass both in one form (no stray trailing slash, query or hash). Pass `next/link` or React Router `Link` as `linkComponent`.
- **Page Headers**: Must answer: *Where am I? What is this for? What can I do next?* Page-level primary actions belong here. Avoid massive marketing-style headers in operational UI.
- **Shell Contracts**: Each project must define one local shell contract per user area (for example learner, admin, public, article/docs). Pages may not invent their own navigation rhythm once a shell contract exists.
- **DiscoveryShell**: Sidebar-first authenticated discovery, explore, catalog, and dashboard products must use `DiscoveryShell` as the canonical shell contract unless an approved exception is documented. It owns header, sidebar, main, mobile collapse, and sticky-nav rhythm.
- **Responsive Localization Safety**: Shell headers, brand slots, navigation labels, selectors, and action groups must survive translated text, browser zoom, dynamic content, and mobile viewport changes without horizontal overflow, clipped controls, or overlapping regions. Long brand and route labels must truncate or wrap only in slots designed for wrapping; controls must keep accessible names and touch targets.
- **Accessibility mode**: place `GdsAccessibilityModeSwitch` in settings or the account panel of any app that locks zoom or runs installed. See [docs/PWA_VIEWPORT_POLICY.md](docs/PWA_VIEWPORT_POLICY.md#accessibility-mode).
- **Skip link and main landmark**: `PublicShell`, `DiscoveryShell`, `DocsShell`, `AuthShell`, `PartnerDiscoveryShell`, `AppShell` and `ReferenceSiteShell` render both. The translated "Skip to main content" link is the shell's first focusable element, shows on focus only, also with reduced motion and a safe area, and moves focus to the main content; render the shell before any other focusable content on the page. A nested shell adds neither. A `main` the application renders, inside or around the shell, takes the landmark over, and the shell's own region drops to `role="presentation"` after hydration; `GdsPageTemplate` components inside a shell default to `landmark="none"`. `skipLinks={[{ targetId, label }]}` adds more links after it, such as one to the message box of a chat; each moves focus to the element with that id. Set `skipLink={false}` only when the application renders its own skip link. `ArticleShell`, `DocsPageShell`, `DetailProfileShell` and `PublicFlowShell` are content layouts placed inside one of these frames and add neither.
- **Page without a header or navigation**: `GdsPageFrame` (sign-in, loading and error screens, an embedded view) has the theme's page background, is at least as tall as the viewport and keeps clear of the safe area on all four sides. It is the `main` landmark; with `component="div"` it leaves that to a shell or a `main` inside it.
- **DiscoveryShell State Governance**: Sidebar open/collapse behavior must use the shipped `useDiscoveryShellState` lane or the `DiscoveryShell` controlled props (`sidebarOpened`, `onSidebarOpenedChange`, `sidebarStorageKey`). Local ad-hoc state handling is not an approved replacement.
- **Adaptive navigation**: `DiscoveryShell navigation="adaptive"` places one navigation by [layout class](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md#layout-classes): at the bottom edge on `stack`, an icon rail (`--gds-layout-rail-width`) on `split`, a side bar (`--gds-layout-side-rail-width`, or `sidebarWidth`) on `full`. There is no drawer and no toggle, and the navigation comes before the content in reading and focus order in all three. `footer`, when set, takes its place in the bottom bar only. It clears all four safe areas unless `safeArea="vertical"`. The layout class, not the theme, chooses it: `structure.navigation` has no such value. The rail has no tooltips and cannot be collapsed or expanded (#921).
- **Counts on navigation items**: give a `SidebarNavItem` `count`, and `countLabel` to say what is counted (default "new"). The pill stands beside the label, and beside or below the icon where there is no room for that, never over them. It is capped at `countCap` (99), hidden at zero, and part of the accessible name.
- **Sidebar IA**: Sidebar information architecture must be composed through `SidebarNav`, `SidebarNavSection`, and `SidebarNavItem` so section labels, active states, icon spacing, and mobile collapse semantics stay aligned. Row height is not a component decision: `NavLink` resolves `min-height` from `--gds-control-height-md`, which the density axis clamps to the 44px touch-target floor under every density mode. Every item is a link with `href` or a `button`; see [Sidebar IA Composition](#sidebar-ia-composition) for the routed and state-driven item patterns, the shell navigation slots, `data-gds-nav-close`, and the side rail.
- **Counts on bottom tabs**: give a `BottomTabBar` item `count`, and `countLabel` to say what is counted ("unread messages"; default "new"). The badge is `GdsCountBadge` with `anchorFit="full"`, on the tab's icon: capped at `countCap` (99), hidden at zero, and read after the tab label. A change is read when the tab is next focused, not announced on its own. `PublicShell` passes `navItems` through, so counts reach its bottom bar. A `renderItem` item draws its own count.
- **Shell geometry is a `layout` axis, not a component default**: `DiscoveryShell`'s `sidebarWidth`/`headerHeight` props and its footer height, and `BottomTabBar`'s bar height, default to the `--gds-layout-*` tokens (`sidebar-width`, `header-height`, `footer-height`, `nav-item-height`, `content-max-width`, `list-rail-width`, `bottom-bar-height`, `content-bottom-padding`, `sheet-top-radius`) resolved from a theme's `axes.layout` declaration, not a hardcoded literal — a brand lane sets its shell geometry once, and every `DiscoveryShell`/`BottomTabBar` call site picks it up. An explicit prop still wins over the token default. Content stacked above a fixed `BottomTabBar` must read `--gds-layout-content-bottom-padding` (derived as bar height + `--gds-space-xl`, ~96px at defaults) for its bottom padding rather than inventing a literal, so nothing hides behind the bar.

### Sidebar IA Composition

`SidebarNavItem` is a polymorphic Mantine `NavLink` that renders an `<a>` by default. Choose its element by what the item does:

- **Routed item** (changes the URL): pass `href`, or `component={Link}` plus `href` for a router link component.
- **State-driven item** (switches an in-memory view without changing the URL): pass `component="button"` and `onClick`. It renders `<button type="button">`.
- When the view state is also held in the URL (a hash or query parameter), use `href` with the URL that restores that state.
- `active` sets `aria-current="page"` on both element types.
- An `<a>` without `href` is never valid navigation. A `SidebarNavItem`, Mantine `NavLink` or `Anchor` given only `onClick` renders an `<a>` with no `href`: it is not in the tab order and exposes no link or button role.

```tsx
import { SidebarNav, SidebarNavItem, SidebarNavSection } from '@sovereignsquad/gds-core/client';

// Routed
<SidebarNav ariaLabel="Workspace">
  <SidebarNavSection label="Records">
    <SidebarNavItem href="/records" label="All records" active={pathname === '/records'} />
    <SidebarNavItem href="/records/archived" label="Archived" active={pathname === '/records/archived'} />
  </SidebarNavSection>
</SidebarNav>

// State-driven
<SidebarNav ariaLabel="Views">
  <SidebarNavSection>
    {views.map((view) => (
      <SidebarNavItem
        key={view.id}
        component="button"
        label={view.label}
        active={activeView === view.id}
        onClick={() => setActiveView(view.id)}
      />
    ))}
  </SidebarNavSection>
</SidebarNav>
```

- **Parent items** (#955): a `SidebarNavItem` with children is a disclosure. It renders `<button type="button">` with `aria-expanded`, toggles on click, Enter and Space instead of navigating, and indents its children by `--gds-space-md` (`childrenOffset`). Control it with `opened`/`onChange` or start it with `defaultOpened`. Its children follow the same `href`/`button` rule.

```tsx
<SidebarNavItem label="Reports" defaultOpened>
  <SidebarNavItem href="/reports/weekly" label="Weekly" active={pathname === '/reports/weekly'} />
  <SidebarNavItem href="/reports/monthly" label="Monthly" />
</SidebarNavItem>
```

- **Active and hover paint** (#955): every `NavLink` (theme class `gds-navlink`) paints `--gds-nav-active-bg` with `--gds-nav-active-fg` and a `--gds-nav-active-indicator` bar when active (on the leading edge in a sidebar or drawer, an underline in a top or bottom bar), and `--gds-nav-hover-bg` on hover. The roles are derived per preset and scheme against `--gds-bg-sidebar`; the accessibility-floor rule `nav-states-legible` holds the active and hover labels at 4.5:1 and the indicator at 3:1 on the sidebar and on the active background. Under forced colours the active item paints `Highlight`.
- **`gds-admin` `AppShell` headings**: "Primary", "More" and "Account" are GDS messages (`gds.appShell.primaryHeading`, `gds.appShell.secondaryHeading`, `gds.appShell.accountHeading`) in every supported locale; `primaryHeading`, `secondaryHeading` and `accountHeading` override them.
- **Locked items**: `disabled` sets `data-disabled` only. The item is dimmed and ignores pointer input, but it stays focusable, Enter still activates it, and no `aria-disabled` is set. Keep a locked item focusable, explain the lock in `description`, and make its handler a no-op while locked.

Shell navigation slots:

- `primaryNavigation` and `secondaryNavigation` on `DocsShell` and on the `gds-admin` `AppShell` take a `SidebarNav` with sections and items. `navLinks` on `AppShell` is a legacy alias, used only when `primaryNavigation` is absent.
- Landmarks: `DiscoveryShell` renders its `sidebar` inside Mantine `AppShell.Navbar`, a `<nav>` with no accessible name. A `SidebarNav` inside it is a second, labelled `<nav>`. Its default label comes from the `gds.sidebarNav.ariaLabel` phrase. Pass `ariaLabel` when that label does not describe the region, and give each `SidebarNav` on a page a distinct label: a `SidebarNav` in `primaryNavigation` and another in `secondaryNavigation` otherwise share the default name. In `AppShell`, `accountPanel` also renders inside the unnamed `<nav>`.
- The `AppShell` sidebar headings ("Primary", "More", "Account") are fixed English strings in `packages/gds-admin/src/AppShell.tsx`. `DocsShell` reads its headings from the `gds.navigation.primary` and `gds.navigation.more` phrases.
- `GdsTableScrollContainer` wraps a table that may be wider than its container: it scrolls natively, and the region is focusable and named (`label`, default the translated "Table"). It is exported from the package root and `/client`.
- `DocsCodeDisclosure` is a collapsed code block. Pass `code`, or `loadCode` to fetch the code on first open; loading and failure are announced, and reopening after a failure retries. It is exported from the package root and `/client`.
- `GdsReleaseNotes` renders release notes from plain `GdsRelease` data (paragraphs, lists, code, tables; `#123` issue references link through `issueHref`). It is exported from the package root and `/client`.
- `DocsShell` is exported from the package root and `/client` only. `DocsPageShell` and `ArticleShell` are also exported from `/server`.
- `DocsShell` `compactBrand` (for example an acronym) replaces `brand` below the `sm` breakpoint. With it, the header actions may take 64% of the viewport width on a phone instead of 46%, enough for a language select to show its label.

Close on select (`data-gds-nav-close`):

- A click inside a shell's mobile navigation panel closes the panel when the click target, or an ancestor of it, matches `'a[href], button, [role="menuitem"], [data-gds-nav-close]'`. The selector is the module constant `navigationActivationSelector`, repeated in `DiscoveryShell.tsx`, `DocsShell.tsx` and `PublicShell.tsx`.
- It applies to the `DiscoveryShell` sidebar drawer below its collapse breakpoint, when `closeMobileNavigationOnItemSelect` is `true` (the default); to the `DocsShell` `inline-collapse` panel; and to the `PublicShell` `inline-collapse` and `drawer` panels. The `gds-admin` `AppShell` does not forward `closeMobileNavigationOnItemSelect`, so its drawer always closes on select.
- Escape closes an open mobile navigation panel (the `DiscoveryShell` drawer below its collapse breakpoint, and the `DocsShell` `inline-collapse` panel) and returns focus to its toggle. Each toggle carries `aria-expanded` and an `aria-controls` that points at the panel.
- `DiscoveryShell` sets `scroll-padding-top` on the document to its `headerHeight` plus `--gds-space-xs` while mounted and restores the previous value on unmount, so `#fragment` jumps and `scrollIntoView` stop below the fixed header.
- While its phone bottom bar or `footer` is shown, `DiscoveryShell` also sets `scroll-padding-bottom` to that bar's height (with the safe-area inset for the bottom bar) plus `--gds-space-xs`, so focused controls are not hidden under it (WCAG 2.4.11).
- `keyboardBehavior` on `DiscoveryShell` and `DocsShell` acts while a touch device's on-screen keyboard is open: `hide-bottom-bar` hides the bottom bar or `footer`; `fit` also keeps the header inside the visible area, scrolls the focused field into it, leaves room to scroll the end of the page above the keyboard and, on a sideways screen of the `short` height class, hides the header and top navigation. A part that holds the focused field stays. The default `none` changes nothing. See [`docs/PWA_VIEWPORT_POLICY.md`](docs/PWA_VIEWPORT_POLICY.md#on-screen-keyboard).
- `safeArea="all"` on `DiscoveryShell`, `PublicShell`, `AuthShell` and `PublicFlowShell` keeps controls out of the left and right safe-area insets; see [`docs/PWA_VIEWPORT_POLICY.md`](docs/PWA_VIEWPORT_POLICY.md#safe-areas-in-the-shells).
- In the phone bottom bar, `SidebarNavItem` and `NavLink` items stack the icon and right section over the label and share the width; the bar scrolls sideways only when they do not fit, and an item `description` is not shown. This needs `@sovereignsquad/gds-theme/styles.css`.
- A routed item (`a[href]`) and a state-driven item (`button`) already match. `data-gds-nav-close` is for a custom element that is neither a link with `href`, a `button`, nor a `role="menuitem"` element and should still close the panel. It is never a fix for an `<a>` without `href`: that element stays unreachable by keyboard whether or not the panel closes.

Page actions (`actions` on `DocsPageShell`): up to three `{ label, href }` links rendered as buttons under the meta row, through `CtaButtonGroup`. The first is the primary (filled) action; the others use the default variant. Use it for a page's next steps, such as Install on a product home page. In-content navigation belongs in the page body.

Page navigation (`pageNavigation` on `DocsPageShell`): adds `GdsPageContents`, a section list under the title block built from the article's section headings, the highest level below `h1` (skipping headings inside a `GdsExampleScope`; a heading without an id gets one; the list follows when a filter hides sections), shown as a collapsed disclosure under the title block below `lg` and as an open list at the top of the side rail from `lg` up, and `GdsBackToTop`, a fixed button shown after the first screen that scrolls to the top and focuses the page's `h1`. Use it on long pages. `GdsPageContents` also takes explicit `items`.

Examples of whole pages (`GdsExampleScope`): wrap a page shell rendered as an example inside another page. Every GDS heading inside the scope renders one level lower at its original size and weight (`h1` becomes `h2`, `h2` becomes `h3`, down to `h6`), so the host page keeps one `h1` and the example keeps its own outline beneath it. Package headings render through `GdsTitle`, whose level follows `useGdsHeadingOrder`; page titles (`DocsPageShell`, `PageHeader`, `ArticleShell`, `EditorialHero`, `BrowseSurface`, the `PartnerDiscovery` pages, `PageTitle` without an `order`, and the admin `PageHeader` and `WorkspaceHeader`) render through `GdsPageTitle`. The scope wraps its content in a `display: contents` element marked `data-gds-example-scope`, which `verify:rendering-runtime` treats as its own heading-consistency scope. `BoundedPreviewSurface` wraps its content in the scope. Inside the scope, `GdsDocumentTitle` does not change `document.title`, so the host page keeps its own tab title.

Chip groups (`PillBar`, `SoftChipGroup` and the others built on the shared scroller, including `GdsMapFilterRail`) scroll sideways when the chips do not fit. The edge with chips scrolled out of view fades over `--gds-space-xl`, following the writing direction, and the group carries `data-gds-overflow-start` or `data-gds-overflow-end`.

Maps: `getGdsMarkerBounds(markers)` (from `@sovereignsquad/gds-core/map`) returns the bounds of a set of markers for `GdsMap` `fitBounds`. `fitBounds` pads by the pin's size, so a pin on the edge of the bounds is drawn whole.

Side rail (`sideRail` on `DocsPageShell` and `ArticleShell`):

- The rail holds secondary, on-page content: a table of contents for the current page, related links, version or edit metadata.
- It renders after the main column in DOM order, in a plain stack with no landmark, and is hidden below the `lg` breakpoint (`visibleFrom="lg"`).
- Content in the rail must be non-essential, or repeated inline where it is visible at every width.
- Section and site navigation belongs in `DocsShell` `primaryNavigation` as a `SidebarNav`. It renders in the shell sidebar, which becomes the mobile drawer in the default `drawer` mode. With `mobileNavigationMode="inline-collapse"` and `mobileNavigation` set, the sidebar has no mobile toggle, so pass the section navigation as `mobileNavigation` too.
- `PublicShell` `navItems` carries top-level destinations. A section tree still goes in `DocsShell` `primaryNavigation`.

## 2. Common Workflows & Patterns

- **Dashboards**: Prioritize next actions, urgent states, and important exceptions over broad analytics. On mobile, operational priorities load first; charts move lower.
- **Invalid fields**: The border of a field with `error`, or with `aria-invalid` as `FormField` sets it, takes `--gds-state-danger` in every theme, at rest and in focus; in forced colours it takes `Highlight`. A switch and a native checkbox or radio take the same colour as an outline, which the focus ring replaces. `verify:invalid-field-border-runtime` checks every kind of field in every theme.
- **Forms**: Validate early but don't punish typing (prefer blur/submit validation for complex forms). Group related fields. Submit buttons must show a loading state to prevent double submission.
- **Admin & Editor Flows**: Favor dense, predictable information. Bulk actions must show selected counts and consequences. Drafts should survive recoverable failures.
- **Search, Filters, & Lists**: Place filters near the data they affect. Active filters must be visible and removable. Preserving filters during navigation is a feature, not a bug.
- **Destructive Actions**: Must be visually distinct (e.g., danger color) and require confirmation for irreversible impacts. High-impact deletions must restate the target by name.
- **Pattern Service Reuse**: Repeated cards, metrics, tables, filters, auth panels, article layouts, and state blocks must be implemented through local contracts derived from `PATTERN_SERVICE_MODEL.md`, not per-page composition.
- **Semantic Actions**: Repeated CTA rows and button stacks must use `ActionBar` plus semantic action IDs. Do not create local button-stack wrappers when the need is priority orchestration rather than bespoke business logic.
- **Detail Surfaces**: Drawer and page detail experiences should converge on `DetailProfileShell` so hero, sections, related content, and action placement remain consistent between contexts.
- **Embed Surfaces**: Third-party maps and iframe panels must use `MapPanel` or a documented exception. Freeform embeds are not an approved default.

## 3. Core Component Contracts

| Component | Policy / Behavior | Preferred Size |
|---|---|---|
| **Buttons** | `primary` (main action), `secondary` (lower-emphasis), `subtle` (utility), `danger` (destructive). Do not place multiple primaries side by side. `SemanticButton`'s `brandVariant` additionally supports `outline-accent` (transparent fill, accent stroke and label; issue 700) and `gradient` (the reserved Scout AI gradient fill over a solid primary fallback, issue 697/700, exclusively for AI-identity CTAs such as "Ask Scout AI") — both carry a full hover/pressed/disabled state axis and never combine with a destructive action. For an async action pass `onAction={() => save()}`: the button shows the action's pending motion and label while the promise runs, then its success or error feedback, ignores clicks meanwhile and keeps its width; `delete` asks for a second click first (see docs/MOTION_SYSTEM.md). Hover lifts and press sinks every button by the reaction tokens, and every action plays its own click motion (`motion.press` in the vocabulary). A long or translated label runs to more lines and the button grows; in a table row it stays on one line. `wrap` (`SemanticButton`) or `data-gds-button-wrap` (`Button`) also wraps there, and keeps the button at the medium control step or taller. Not for stacked content. | `md` |
| **Choice Chips** | Neutral chips for lightweight filter, scope, taxonomy, and mode selection. Use active state and shared tokens rather than ad hoc badge colors or CSS pills. | `sm` |
| **Icon Buttons** | Must have accessible labels. Keep sizes stable in clusters. | `md` |
| **Inputs (Text/Search/Password)** | Visible labels required. Field-level errors must appear nearby. Show/hide required for passwords. Debounce remote search. | `md` |
| **Date/Time Inputs** | Use `GdsDateInput`, `GdsDateTimeInput`, and `GdsDateRangeInput` (built on `@mantine/dates`) — never import `@mantine/dates` directly. `GdsSchemaForm`'s `date` field type renders `GdsDateInput` automatically, keeping its stored value as an ISO (`yyyy-mm-dd`) string for backward compatibility with existing `onSubmit` handlers. **Date-only strings are calendar days:** `value="2026-09-30"`, `minDate` and `maxDate` mean that day in every time zone, a date-only `maxDate` runs to the end of its day, and strings with `Z` or an offset keep their instant. `onChange` emits a `Date` in local time on every supported Mantine major; to store a date-only string, build it from `getFullYear()`, `getMonth() + 1` and `getDate()`, not `toISOString()`. **Styling is opt-in (#433):** these components require importing `@sovereignsquad/gds/dates.css` (in addition to `styles.css`) and having `@mantine/dates` + `dayjs` installed. Consumers that render no date component need neither the import nor those packages. | `md` |
| **One-Time Code** | Use `GdsOneTimeCodeInput` for a numeric code sent by e-mail, text message or an authenticator app. It is one field: numeric keyboard, `one-time-code` autofill, and paste with spaces or dashes. `length` defaults to 6; `onComplete` receives the finished code. The digit spacing is `--gds-tracking-code`. | `md` |
| **Divider** | Use `GdsDivider` between two groups; pass `label` for a short word on the line, such as "or" between two ways to sign in. `orientation="vertical"` draws the line between two items of a row, as tall as the row, and takes no `label`. | n/a |
| **Lists** | Use `GdsList` with `GdsListItem` for bulleted points, `ordered` for numbered steps (`start` sets the first number). A list goes inside an item to nest. For rows with actions use `GdsTaskRow` or `GdsSortableList`. | n/a |
| **Required Fields** | `FormField` and the gds-admin fields show a required marker when the control has `required`. Pass `required={false}` to `FormField` when the label already says so. | n/a |
| **Selects / Combobox** | Use `Select` for small sets, `Combobox` (searchable) for long lists. Canonical decision: do **not** wrap searchable selection yet; use governed Mantine composition for static and async search with shared labeling, empty, loading, and mobile ergonomics. Use `MultiSelect` only when truly needed. | `md` |
| **Checkboxes/Radios** | Checkbox = independent opt-in. Radio = mutually exclusive. Switch = immediate on/off action. | `md` |
| **Product Cards** | Fixed slots for media/icon, title, metadata, status/progress, primary action, and overflow actions. A `media-top` or `media-left` card without `media` shows a generated picture. Use the shared `size`, `density`, and `variant` card contract instead of local width/padding/title CSS. One visible primary action on mobile. | `md` |
| **Public Product Cards** | Media-first public cards must keep price, availability state, one clear mobile action, and localized helper/state messaging visible without consumer-local layout authority. Without `image` a generated picture, seeded by `mediaSeed`, stands there. Use the shared card contract for compact/dense/spacious presentation. `PublicProductCard` is for retail items only: a state or a completion that is not retail goes to `ListingCard` `status` and `progress`, never to `inventoryNote` or `pickupNote`; see [Component Selection Rules](#component-selection-rules). | `md` |
| **Accent Panels** | Accent and emphasis surfaces must remain readable in light, dark, and auto color schemes through the shared accent contract, not raw tone-0 backgrounds. `AccentPanel` `tone` is a decorative color family with no severity meaning; severity goes to `InlineAlert` or `BannerNotice` (see [Component Selection Rules](#component-selection-rules)). | `md` |
| **Metric Cards** | Prominent value, readable label, optional trend/status. Analytics may not outrank next action or urgent exceptions on mobile. A `MetricCard` value is one numeric KPI; see [Component Selection Rules](#component-selection-rules). | `md` |
| **Data Toolbars** | Search, filters, sort, reset, and create actions in predictable order. Active filters visible and removable. | `md` |
| **Listing State Contract** | Listing flows should use `ListingProvider` + `useListingState` with `SortMenu`, `ResultSummary`, `ActiveFilterChips`, and `BulkActionsBar` so search/sort/filter/page/selection stay in one governed runtime lane. | `md` |
| **Browse Selection Contract** | Browse split views (a listing card list beside a map) should use `useGdsBrowseSelection` (issue 701) instead of a per-consumer selection sync: one hook instance's `selectedId`/`isSelected`/`select`/`toggle`/`clear` drive both a `ListingCard`'s `selected` ring and a `GdsMapPinBadge`'s `state="selected"` from the same id. Controlled (`selectedId`/`onChange`) or uncontrolled (`defaultSelectedId`); a separate, complementary mechanism from `ListingProvider`'s multi-row bulk-action `selection`. | `md` |
| **Form Validation Contract** | Form-heavy flows should use `useGdsForm` plus `FormErrorSummary`/`ValidatedFieldMessage` so touched/dirty/async validation/submit states stay deterministic. `useGdsForm` handles no DOM events: wrap the fields in a `<form>` whose `onSubmit` calls `submit()`, and give the submit button `type="submit"`. See [AuthShell form composition](#authshell-form-composition) for the wiring. | `md` |
| **Form Field** | `FormField` takes one labelable control as its child and binds the label to it. With a composite child (a toggle plus a text area, two inputs, a slider) the field becomes a group named by the label, so give each control inside its own accessible name. Put the label on `FormField` only, and pass badges, help and actions outside the field when the control should stay the single child. A label longer than its line breaks inside the word, as do fieldset legends. In accessibility mode flex and grid items in the main region may shrink below their longest word, so it wraps. | `md` |
| **Rich Text Editor** | Content-editing surfaces (e.g. inside `ContentOpsEditor`) should use `GdsRichTextEditor` (Tiptap-backed) for the actual text-editing region — never a hand-rolled `contentEditable`. Import it from the dedicated `@sovereignsquad/gds-core/rich-text-editor` subpath, not the main package entry, so its larger Content-engine dependency stays opt-in for consumers who don't use it. | `md` |
| **Reporting Contracts** | Reporting-heavy workflows must use governed period controls, evidence/source panels, chart-token wrappers, text summaries, and table fallbacks. | `lg` |
| **State Blocks** | Loading, empty, error, permission, disabled, and success states must explain the state and provide the next action where possible. | `md` |
| **Row Action Menu** | `density="compact"` draws a small grey trigger for dense cards where the pointer is fine, and keeps 44px on touch; an action's `content` replaces its `label` with rich row content. `GdsActionMenu` puts the actions of one list row, card or message behind a single button. `label` names the button and should name the row. Each action has a label, an optional decorative icon, and `destructive`/`disabled` states; a destructive action says so in its label too, since colour is not the only cue. `growWithText` makes the button and the rows follow the reader's text size. Opening focuses the first action; arrows, Home, End, Enter and Escape work and focus returns to the button. A menu longer than the room beside the button scrolls. Page-level actions stay in `ActionBar` or `PageHeader`. | `md` |
| **Decision Card** | `GdsDecisionCard` asks one question with its reasoning and options. An option can be marked `recommended` and can require a note; submitting is disabled until the choice and its note are there, and Ctrl/Cmd+Enter submits. `submitOnSelect` turns the options into buttons that submit on one press (buttons, so moving between them with the keyboard chooses nothing); an option that requires a note opens it first. `size="compact"` reduces padding and title size, and `titleOrder` sets the heading level. `state` is `pending`, `decided` or `expired`; `readOnly` shows a pending decision without controls. The product stores the outcome and passes it back as `decision`. Use `ConfirmDialog` to confirm an action the user just asked for. The card holds the choice and the note until they are submitted; with `draft` and `onDraftChange` the application holds them, so a card that moves to another place on the page keeps them. | `md` |
| **Async Surface** | Async data surfaces should use `AsyncSurface` to enforce deterministic loading/empty/error/refreshing/success behavior with governed retry affordances. With `onRetry`, the retry button takes the theme's medium control height, takes its label from `retryLabel` (translated "Retry" by default), and is disabled while a promise returned by `onRetry` is pending. | `md` |
| **List and Card Skeletons** | `GdsSkeleton` holds the place of a list or card collection while it loads: `shape="list"` draws rows with an avatar and two text lines, `shape="card"` draws cards with media, text and an action (`columns` per row from `sm`). The shapes are hidden from assistive technology, `label` (default: the translated "Loading") is announced once through a status region, and the shimmer stops under reduced motion. Use `StateBlock variant="loading"` when there is no list or card shape to mirror. | `md` |
| **Notification Contracts** | Transient and persistent feedback must use `GdsNotificationProvider`, `NotificationCenter`, `InlineAlert`, and `BannerNotice` with explicit severity and action semantics. `InlineAlert` and both `BannerNotice` variants are live regions: `role="alert"` (assertive) for `error`, `role="status"` otherwise. Use `BannerNotice` for a page- or service-level error and `InlineAlert` for one inside a section. `InlineAlert` takes `focusable` and a `ref` so a form can move focus to it after a failed submit, and `onClose` for a dismissible notice. Use `GdsNotificationBell` (see Core Component Contracts below) for the header/topbar trigger — never a page-local bell icon with a hand-rolled unread dot. | `md` |
| **UI Telemetry Contract** | Cross-primitive diagnostics should use `GdsTelemetryProvider`, `useGdsTelemetry`, `emitGdsEvent`, `createGdsTelemetryAdapter`, `gdsOperationalEventTypes`, and `gdsUxFailureReasons` for privacy-safe payload policy, sampled dispatch, adapter-unavailable states, bounded retry/timeout behavior, and non-blocking analytics failures. | `md` |
| **Surface Presentation** | Shared bounded layout contract for canonical state and panel surfaces using `inline`, `centered`, and `fill` modes with controlled min-height and alignment. | `md` |
| **Discovery Shell** | Canonical sidebar-first shell with header, sidebar, main, mobile drawer collapse, optional footer nav, and sticky navigation behavior. | `xl` |
| **Sidebar Navigation** | Sectioned sidebar IA with labels, active-route signaling, semantic icons/labels, and consistent row spacing. | `md` |
| **Breadcrumbs** | Use `GdsBreadcrumbs` — a standalone, independently reusable breadcrumb trail (labeled `nav` landmark; the last item always renders as the non-link current page, even if it carries an `href`). `DocsPageShell` uses it internally; use it directly anywhere else a breadcrumb trail is needed instead of importing `@mantine/core`'s `Breadcrumbs` directly. | `md` |
| **Action Bar** | Semantic action orchestration for primary, secondary, tertiary, and icon-only actions with governed responsive wrapping. | `md` |
| **Listing Card** | Unified discovery/listing card for events, venues, communities, and similar public objects with media, metadata, disclosure, and save/share affordances. Use `size`, `density`, and `variant` for governed layouts; do not create event/venue/community-specific card wrappers. `featured`/`selected` render an identical ring surface treatment (1px accent border, featured ring, elevated shadow) — never a hover-lift; the governed `pickBadge` prop overlays a star-plus-label pill on a dark scrim inside the media tile; the `media-left` variant now renders a fixed 96×96 `thumbnail`-radius row tile (issue 701). `eyebrow`, `highlight`, `status` and `progress` carry an offer's company and headline, or a course's state and completion: see [Listing Card Content](#listing-card-content). | `md` |
| **Share Button Group** | Governed public sharing contract with native share, copy-link, and channel buttons instead of product-local share wrappers. | `md` |
| **Public Food Card** | Food/menu card for dishes, bundles, bakery drops, and FMCG seasonal sets with governed freshness, pickup, scarcity, and action semantics. Card size and density must come from the shared card contract. | `md` |
| **Food Menu Section** | Grouped weekly or category-based food/menu composition built on the canonical food-card contract. | `lg` |
| **Map Panel** | Sanctioned map/embed panel with shared header chrome, semantic actions, and built-in loading/empty/error states. | `lg` |
| **Detail Profile Shell** | Shared detail composition for page and drawer modes with hero, section stack, action placement, and related content. | `xl` |
| **Public Flow Shell** | Staged public-flow shell for consent, review, share, and recovery states around bounded hardware-adjacent or upload-driven experiences. | `xl` |
| **Playback Surface** | Fullscreen, embedded, or kiosk playback framing for timed or media-first presentation with governed error and degraded states. | `xl` |
| **Reference Section** | Canonical docs/reference content section with governed title, summary, density, and action rhythm for the official site and future reference surfaces. | `lg` |
| **Reference Link Grid** | Canonical docs/reference card grid for install, governance, demo, and pattern-navigation links with consistent CTA structure. | `lg` |
| **Reference Locale Notice** | Canonical disclosure surface for partial or in-progress localized reference-site coverage so language claims stay honest. | `md` |
| **Reference Theme Explorer** | Canonical shipped-theme explorer with preset switching, color-scheme preview, bounded creator-authored controls, and live proof surfaces. | `xl` |
| **Reference Site Shell** | Canonical public reference-site shell for the official website and future docs/reference properties using governed navigation, route context, and footer rhythm. | `xl` |
| **Docs Shell** | Canonical docs/reference shell for public documentation surfaces with full-width content, governed sidebar/header contracts, bounded brand/action slots, and localization-safe header overflow behavior. Use `DocsHeaderActionSelect` for language or compact header selection controls. `pageFooter` renders a site footer after the content on every page; `footer` is a fixed bottom bar for mobile tab bars. `primaryNavigation` and `secondaryNavigation` take a `SidebarNav`; section and site navigation goes there, not in a page's side rail (see [Sidebar IA Composition](#sidebar-ia-composition)). | `xl` |
| **Site Search** | Header search for docs and product sites: `GdsSearchButton` (44px, Ctrl+K / Cmd+K unless `shortcut={false}`) opens `GdsSiteSearch`, a dialog that ranks `GdsSearchItem`s by title, then synonyms, then description (`rankGdsSearchItems`), grouped, with arrow-key navigation and Enter to open. The index can load lazily: `items` is `undefined` while it loads. `GdsSearchField` is the same search as a combobox field in the page, for example on a settings page: ranked results below the field (`limit`, default 8), no-results message, announced result count. See [docs/SITE_NAVIGATION.md](docs/SITE_NAVIGATION.md). | `lg` |
| **Usage Guidance** | `GdsUsageGuidance` renders when to use a component (and when not to), its variants and states, and do's and don'ts, under headings at `headingOrder`; sections without content are left out. | `lg` |
| **Page Templates** | Whole-page layouts with loading, empty, error and permission states built in: `GdsAdminDashboardTemplate`, `GdsSettingsTemplate`, `GdsResourceManagerTemplate`, `GdsCrudEditorTemplate`, `GdsPublicEventTemplate`, `GdsErrorPageTemplate` and `GdsEmptyStateTemplate`. Each takes a `title` and a `state`; `GdsPageTemplateCatalog` lists their contracts. | `xl` |
| **Context Switcher** | Use `GdsContextSwitcher` to move between workspaces or spaces: `presentation="rail"` in the shell sidebar and `presentation="button"` in the header, which opens a bottom sheet on phones. Entries take a second line, an unread mark and a `count` with a `countLabel`. The button adds up the `count` of the other unread entries, or shows a dot when they have none, and keeps a long name on one line. `footer` holds what belongs under the entries; as a function it receives `close` for the sheet. `prefix` puts text before the current entry on the button, and is shortened before the entry is; a shell header in accessibility mode leaves it out, and the name of the button keeps it. `breakpoint="none"` shows either presentation at every width. | Implemented |
| **Public Shells** | Public marketing/discovery/docs shells must define brand slot, navigation rhythm, readability width, CTA hierarchy, footer slot, and mobile nav behavior, including branded header variants and non-hook mobile nav patterns. `contentVerticalAlign="center"` fills the area below the header and centres the content, with the footer at the bottom; `contentFill="container"` fills a sized parent instead of the viewport. | `md` |
| **Browse Canvas** | Use `GdsBrowseCanvas` for a result list beside a map: it fills the viewport or its container (`fill`), keeps both panes mounted across list, split and map modes, and shares one selection. Contract under Browse Canvas Rules. Use `useGdsViewportFill` for other regions that must follow the on-screen keyboard. | `md` |
| **Public Nav** | Primary public navigation uses explicit nav items, an explicit active item, and semantic `aria-current` handling. | `md` |
| **Auth Shells** | Auth entry surfaces must define intent, inline error/helper placement, guest/support lanes, provider-brand exception handling, safe action hierarchy, and canonical social-auth placement. | `md` |
| **Social Auth Buttons** | Provider-button cluster for Google, Apple, GitHub, and similar identity lanes with governed wording, spacing, loading/error/tenant-disabled states, and provider-brand treatment. Use `ProviderIdentityButton` / `ProviderIdentityButtonGroup`; `SocialAuthButtons` is a compatibility façade. The default label of a provider button follows the locale (`gds.providerIdentity.continueWith`). | `md` |
| **Article Shells** | Docs/news/legal/editorial surfaces must define width, heading rhythm, metadata, side-rail content, and mobile behavior. `sideRail` holds secondary, on-page content only: it renders after the main column, has no landmark, and is hidden below `lg` (see [Sidebar IA Composition](#sidebar-ia-composition)). | `md` |
| **Docs Page Shell** | Docs shells may add breadcrumbs, next-step affordances, a section list and back-to-top button (`pageNavigation`), a side rail, and shared code-block treatment without redefining article readability rules. The `sideRail` rules in Article Shells apply; section navigation goes in `DocsShell` `primaryNavigation`. | `md` |
| **Editorial Hero** | Public/editorial hero sections must use a shared split text/media contract with one clear primary CTA, deterministic mobile collapse, and background-safe media fade behavior. Without `media` a generated picture, seeded by `mediaSeed`, stands there. | `xl` |
| **Feature Band** | Hero-adjacent trust/service/value strips must use a shared multi-column contract with honest loading and empty states. | `md` |
| **Browse Surface** | Catalog/discovery surfaces must use one governed result header + toolbar + filter + scope rhythm instead of page-local list chrome. | `lg` |
| **Editorial Cards** | Guide, promo, collection, and discovery cards must share one canonical media/title/meta/CTA contract. Existing `standard`, `featured`, and compact behavior is now backed by the shared card size/density resolver. | `md` |
| **Consumer Sections** | Consumer account and member dashboard clusters must use a shared section shell with title, description, action, and governed content area. | `lg` |
| **Consumer Dashboard Grid** | Metric/progress/account-summary cards should use a shared responsive grid rhythm before introducing page-local dashboard layout CSS. | `lg` |
| **Media Fields** | Media editing must unify upload, URL entry, preview, typed status, retry/replace/reset/remove actions, accepted-type/size guidance, and policy messaging in one shared contract. | `lg` |
| **Content Operations Editor** | Admin content/settings editors must use a shared scaffold for multi-section editing, preview rails, and sticky or repeated save bars. | `xl` |
| **Section Panels** | Operational dashboards, detail pages, and settings surfaces must reuse `SectionPanel`, the shared section/panel framing contract, instead of local `SectionCard` wrappers. Body layout now includes the same shared presentation contract (`inline`, `centered`, `fill`). `SectionPanel` is the default titled panel for forms, lists, settings, and status; see [Component Selection Rules](#component-selection-rules). | `lg` |
| **Public Brand Footer** | Narrative/media/quote public footers must use a shared footer composition contract with documented layout variants and slot hooks instead of repo-local layout systems. | `lg` |
| **Filter Drawer** | Mobile/operational filters must use the shared drawer/bottom-sheet contract with explicit apply/reset/close behavior. | `md` |
| **Overlay Manager** | Dialog/drawer/popover stacks should use `OverlayManagerProvider` + `useOverlayManager` for top-most close policy and deterministic stack behavior. | `md` |
| **Command Palette** | Keyboard-first quick actions should use `CommandRegistryProvider` and `useCommandLauncher` with stable IDs, search keywords, and governed discovery behavior. | `md` |
| **Docs Code Blocks** | Install/reference code blocks must use a shared wrapper with accessible copy affordance and neutral styling. | `md` |
| **CTA Button Groups** | Public CTA groups must preserve one obvious primary action, stack safely on small screens, and avoid ornamental motion or hierarchy chrome. | `md` |
| **Upload Surfaces** | Upload/drop surfaces must define drag state, selection, pending/error/readonly states, a11y labels, accepted-type/size guidance, policy messaging, and retry/remove behavior. | `md` |
| **Admin CRUD Field Kit** | Admin create/edit/delete pages must use package-native admin fields instead of direct consumer Mantine controls. Use `AdminTextInput`, `AdminTextarea`, `AdminCheckbox`, `AdminSelect`, `AdminFileUpload`, `AdminFormSection`, `AdminFormStatus`, `AdminFormActions`, and `AdminCrudForm` for routine CRUD flows. Pass `onSubmit` to `AdminCrudForm` so it is a native `<form>` with a submit button; its "Saving" / "Unsaved changes" / "Ready" state text comes from the message pack (`gds.adminForm.*`). | `md` |
| **Admin Data Tables** | Admin CRUD and analytics tables must use `AdminDataTable` or `AdminAnalyticsTable` for sortable columns, captions, numeric alignment, row headers, loading/empty/error/permission states, and responsive overflow/card fallback behavior. | `lg` |
| **Admin Resource Managers** | Repeated resource-management workflows must use `AdminResourceManager`, `AdminResourceGrid`, and `AdminResourceCard` for list/create/edit/delete/preview/copy/toggle flows before introducing local manager wrappers. Each action's `label` is the visible text of primary, secondary and danger buttons and the accessible name of every action; `semanticAction` picks the icon (default by `kind`: `delete` for danger, `edit` for primary and secondary, `settings` for icon) and `id` is emitted as `data-gds-action-id`. Pass `vocabularyPacks` to resolve pack action ids. `AdminResourceRecord.statusTone` and `statusWrapper` are forwarded to the card. | `xl` |
| **Admin Overlays** | Admin review, audit, media-preview, and detail flows must use `AdminModal` or `AdminDetailDrawer` so focus return, mobile full-screen behavior, state rendering, and action footers stay governed. | `lg` |
| **Admin GDS-only Wrapper Boundary** | Strict admin consumers may not keep local layout, text, card, badge, action, breadcrumb, anchor, form-field, radio, upload, paper/box, image, or unstyled-button shims as UI authority. Enable `approvedAdminPrimitives` in `gds-adoption.json` and replace those shims with the package-native admin/core contracts. | `xl` |
| **Confirmation And Toast Runtime** | Destructive actions and transient completion/failure feedback must use `GdsConfirmProvider`, `useGdsConfirm`, `GdsToastProvider`, and `useGdsToasts` (its `dismissAll()` closes every toast) instead of `alert()`, `window.confirm()`, `window.prompt()`, or local notification wrappers. `GdsToastProvider` shows toasts in a `GdsToastViewport` by default (`viewport={false}` when the app shows them only in a `NotificationCenter`). `useGdsConfirm().prompt` (`multiline` for several lines, `onChange` for a draft) replaces `window.prompt()` for one line of text, and `requireTypedTarget` makes the user type the target name before an irreversible action. | `md` |
| **Semantic Icon Registry** | Consumer code must use `GdsIcon`, `GdsIconKey`, semantic actions, or package-owned `GdsIcons` compatibility exports instead of importing `@tabler/icons-react` directly. | `sm` |
| **Pictograms** | A domain-object visual identity (issue 708) must use `GdsPictogram` from a validated shipped family: `gdsActivityPictograms` for sport (soccer, baseball, basketball, swimming, tennis, flag football, martial arts, camps, lacrosse, athletics, hockey; the default) or `gdsNeutralPictograms` for general subjects (reading, music, art, cooking, photography, gardening, workshops, science, languages, theatre, camps; passed as `family`), instead of a page-local SVG — never `GdsIcons`, a different, UI-chrome-only family. Every drawing is a single path on a 24×24 grid — the real, unmodified data of a published icon-library glyph (default `@tabler/icons-react`, falling back to the wider Iconify catalogue), never hand-drawn or redrawn; most render `stroke`, matching Tabler's line grammar, and a glyph that exists only as a filled icon renders `fill` instead (`GdsPictogramDefinition.fillMode`) rather than being forced into a stroke it was never drawn as. Treatment/scale never swap geometry, only size, stroke, and (for `hero`) a fixed scale/opacity layer recipe. Four contextual treatments each default to their own scale — `list`/`pin` → 16px, `detail` → 32px, `hero` → 72px (`GDS_PICTOGRAM_TREATMENT_SCALE`) — and four interaction states resolve through existing tokens only: `selected` reads the semantic `--gds-accent` role, `disabled` applies the shared reduced-opacity convention, `hover` changes no drawing color (that's the host surface's job). A consumer family enters through `createGdsPictogramFamily`, which validates kebab-case keys, non-empty labels, and rejects path data that is not well-formed SVG path syntax. An unresolvable key renders the family's `fallbackKey` or a layout-stable empty slot, never a throw. `gdsPictogramUsageRules` ships the source guidelines' constraints as data: one pictogram per card, never paired with a stock photo, no labels inside a pictogram pin, hero depth from scale/opacity only. See the Pictograms reference page for a live proof of every treatment/scale/state combination. | `sm` |
| **Media Preview Cards** | Asset preview cards must use `MediaPreviewCard` for source/thumbnail URLs, alt/caption behavior, contain/cover modes, metadata, actions, and missing/error/loading states. Without media it shows a generated picture with a visible "No media" line. `statusTone` (`success`, `warning`, `danger`, `info`, `neutral`) renders the status through `StatusBadge`; `statusWrapper="none"` renders a caller-built `StatusBadge` or `LabelTag` without a second badge. Keep the status text visible: tone alone carries no meaning. | `md` |
| **Public Capture Flow** | Public identity, consent, capture, accept, CTA, restart, and share flows should use `PublicCaptureFlow` and its stage helpers around bounded hardware slots. Hardware/device runtime remains consumer-owned under approved exceptions. For the `consent` stage, pass `PublicConsentStep` as `body`: it renders `consentText` (inside a paragraph, so phrasing content only) above a consumer-supplied `control`, such as a labelled `Checkbox`. It is layout only. GDS ships no cookie-consent banner, no accept-state persistence and no CTA gating; those stay product-owned. | `xl` |
| **Playback Controls** | Fullscreen, kiosk, slideshow, and timed playback surfaces should use `PlaybackControls`, `PlaybackOverlayControls`, and `usePlaybackKeyboardControls` around consumer-owned media engines. | `lg` |
| **Creator Theme Boundary** | Creator-authored CSS must enter through `CreatorThemeBoundary`, `validateCreatorCss`, and `CreatorThemeDiagnostics`. `CreatorThemeBoundary` wraps its children in a `data-gds-creator-theme` scope and validates the CSS against that scope prefix and the policy: oversized CSS, `javascript:`/`expression()`/`@import`, selectors outside the scope, blocked selector patterns, and blocked properties are errors; raw colors are warnings. It injects the CSS only when no error is found, renders `CreatorThemeDiagnostics` in its place otherwise, and always renders its children. The default policy is defined in `packages/gds-core/src/CreatorTheme.tsx`. The validator does not evaluate `requiredVisibleSelectors` and runs no contrast check, so the boundary does not keep consent, legal, or recovery controls visible; [`THEME_GOVERNANCE.md`](THEME_GOVERNANCE.md) (creator-authored experience theming) holds the full contract and its limits. | `lg` |
| **Access Summaries** | Role, scope, owner, blocked/forbidden/expired/permission-limited, and recovery cues must be explicit and may not rely on color only. | `md` |
| **Access Recovery Panels** | Protected-content, expired-session, timeout, unavailable, forbidden, and not-found failures must use one canonical recovery surface with clear state meaning and one obvious mobile recovery action. | `md` |
| **Placeholder Panels** | Placeholder and coming-soon surfaces must be honest, visibly non-live, and must not imply fabricated data. | `md` |
| **Simple Data Tables** | Public/product summary tables must support loading, empty, error, and threshold-safe states without importing admin CRUD semantics. | `md` |
| **Advanced Data Table** | Enterprise/operator tables should use `AdvancedDataTable` for governed sorting, row selection, density modes, sticky headers, and responsive card fallback behavior. | `lg` |
| **Theme Preset Registry** | Theme choice should use the shipped multi-preset registry (`getGdsThemePresets` + `resolveGdsThemePreset`) instead of product-local theme catalogs. The registry must include expressive colorful lanes, not only neutral light/dark presentation. | `md` |
| **CSS VibeTheme Registry** | Full-color app themes must use `getGdsVibeThemes`, `resolveGdsVibeTheme`, and the `--gds-vibe-*` CSS variables for canvas, shell, surfaces, controls, focus, and hero treatment instead of image backgrounds or one-off app gradients. | `md` |
| **Theme Runtime State** | Runtime preset switching must use `useGdsThemePresetState` for validation, persistence, root runtime attributes, and full-shell application instead of route-local theme state. | `md` |
| **Long-form Content** | `GdsProse` renders `children` or a `trustedHtml` string with headings, paragraphs, lists (nested and checkbox items), tables, code, quotes, links, rules and media styled from tokens. It never sanitises: `trustedHtml` is inserted as given and event-handler attributes run, so the product sanitises first. Set `lang`/`dir` when the content language differs from the page, `size="sm"` for a compact step or `size="lg"` for a larger one, `inheritColor` on a tinted background, and `component="article"` with an `aria-label` for a named region. It sets no line length and does not renumber headings; `ArticleShell` owns the page column, the typography roles single text runs. Rules live in `@sovereignsquad/gds-theme/styles.css`; there is no framework-free stylesheet yet. | `lg` |
| **Read-only Markdown** | `GdsMarkdown` renders a Markdown `value` (chat messages, task descriptions, notes, release notes) inside `GdsProse`: paragraphs, headings, nested and task lists, emphasis, quotes, code, rules and links. Tables and reference-style links are shown as text. Raw HTML stays text; only `http`, `https`, `mailto`, `tel` and relative addresses become links, with `rel="noopener noreferrer nofollow ugc"`; images become links, so reading loads nothing remote. Bare URLs and common-suffix domains are linked, and an address over 48 characters is cut on screen while its link name keeps all of it. `tokens` renders mentions and similar as React nodes; `lineBreaks` keeps single newlines. `linkDomainEndings={['.studio', '.co.nz']}` also links bare domains with those endings. Use `GdsProse` for HTML the product has already sanitised. | `lg` |
| **Font Lane Registry** | Typography switching should use approved font lanes (`getGdsFontLanes`, `resolveGdsFontLane`, `isGdsFontLaneId`, `applyGdsFontLane` and `createGdsFontStack`), all Google fonts served from the app, with governed source metadata, `font-display: swap`, locale coverage, and fallback stacks. | `md` |
| **Interactive Card Modes** | Card interactivity should use shared `interactiveMode` semantics (`surface-link`, `surface-button`, `flip`) with keyboard-safe behavior, nested-action isolation, and `aria-expanded` for reveal surfaces. | `md` |
| **GDS Chart Contract** | Chart-heavy surfaces should use `GdsChart` typed lanes (`line`, `area`, `bar`, `stacked-bar`, `pie`, `donut`, `radar`, `scatter`, `bubble`, `heatmap`, `funnel`, `treemap`, `candlestick`, `sankey`) with package-owned Set A / Set B / Set C registries, validation, rendering-budget guardrails, adapter hook, fallback tables, and state wrappers. | `lg` |
| **Block Layout Schema** | Page assembly should use `renderGdsLayout`, `validateGdsLayout`, `renderGdsLayoutWithDiagnostics`, `getGdsLayoutTemplates`, `getGdsLayoutTemplate`, `GdsLayoutTemplatePreview`, and schema-driven blocks for repeatable developer composition. Default governed blocks are `hero`, `stats`, `cards-grid`, `table`, `chart`, `filter`, `cta`, and `footer`; product-authored blocks must enter through `registerGdsBlock`. | `lg` |
| **Stats Sections** | Repeated lightweight reporting sections must explicitly define loading, below-threshold, error, and live states. | `md` |
| **Design Rule Profile Panel** | `GdsDesignRuleProfilePanel` renders a preset's declared color-proportion classification (`GdsChart` donut) beside its measured rendered reality, plus type-scale and color-harmony badges — every number read live from the real resolvers/generated artifact, never hardcoded. Wired into the Theme Lab (`/themes`) via `ReferenceThemeExplorer`. | `md` |
| **Hero Search Panel** | `HeroSearchPanel` (issue 710) is a card-shaped `<form role="search">` for homepage intent capture: a consumer-defined, flex-wrapping row of `HeroSearchFieldConfig` text fields (`GDS_HERO_SEARCH_FIELD_FLEX_BASIS_PX`/`GDS_HERO_SEARCH_FIELD_MIN_WIDTH_PX` govern the wrap geometry), a primary CTA (the governed `search` vocabulary action by default, overridable via `primaryActionLabel`) plus an optional secondary CTA (renders only when both `secondaryActionLabel` and `onSecondaryAction` are supplied), and an optional `trustLine` slot in metadata typography. Supports controlled (`values`/`onChange`) and uncontrolled (`defaultValues`) value modes; `onSubmit` receives the current record verbatim on the primary CTA or Enter in any field, with no trimming, coercion, or validation. Card surface, radius, and elevation bind to `--gds-bg-card`/`--gds-border-card`/`--gds-radius-card`/`--gds-elevation-card`; fields bind to `--gds-radius-input` and the `GDS_MIN_TARGET_PX` 44px floor. Ships client-side (`'use client'`) because it holds field-value state. Renders no fetched data, so the loading/empty/error/success states contract does not apply internally — a consumer wraps post-submit lifecycle in `AsyncSurface`/`StateBlock`. | `lg` |
| **Quick Start Card** | `QuickStartCard` (issue 710) is a single native `<button>` scenario card for homepage quick-start grids: an icon square (`GDS_QUICK_START_ICON_BOX_PX`, `--gds-radius-md`, `--gds-bg-page` tint, icon in `--gds-brand-primary`), a bold label, and an optional one-line description, both in governed typography (`CardTitle`/`MetadataText`). Click, Enter, and Space all activate it through native button semantics — no custom key handling. Hover raises the card via the `.gds-quick-start-card` class in `packages/gds-theme/styles.css` (resting `--gds-elevation-card` to hovered `--gds-elevation-panel`, `translateY(-2px)`), bound exclusively to `--gds-motion-duration-base`/`--gds-motion-ease-standard` so the lift disappears under reduced motion with no separate override. Server-safe (no hooks); renders no fetched data, so the states contract does not apply internally. | `md` |
| **Person Avatar** | `GdsGeneratedAvatar`: a photo from `src` with an initials fallback, named by `name`, at set sizes `2xs`-`2xl` (`--gds-avatar-size-*`, not Mantine `Avatar` sizes) or any CSS length; a clickable avatar under 44px needs a 44px target ([docs/GENERATED_IMAGERY.md](docs/GENERATED_IMAGERY.md), "Person avatar"). |
| **Logo Lockup** | `GdsLogoLockup` (issue 713) is the real-asset counterpart to the generated-imagery system: GDS's identity art (`GdsGeneratedMark`/`GdsGeneratedAvatar`/`GdsGeneratedThumbnail`/`GdsGeneratedHero`) is generated-only, so a consumer bringing an actual logo file had no governed component. Composes a consumer-supplied mark (`src` + required `alt`, or an arbitrary `mark` node — the two are mutually exclusive, and `src` without `alt` throws in development, mirroring `GdsSavedIndicator`'s required-label stance) plus an optional `wordmark` and `badge` pill (the badge renders only when `wordmark` renders — `badge` alone is suppressed). `onInverse` swaps wordmark/pill colors for a dark ground (`--gds-text-on-inverse`; the pill's inverse background derives from that same token via `color-mix()`, never a raw `rgba()`). `framed` renders the brand-guidelines-mandated light contrasting badge — `--gds-bg-card` + `--gds-border-card` + `gdsRadius('card')` + `gdsElevation('card')` — and is the **mandatory** presentation whenever the mark sits on a non-light ground; `onInverse` alone is legible but off-guideline without it. A broken/slow `src` keeps the lockup's layout (the `img` element's native behavior) and exposes `alt` — the wordmark never depends on the mark having loaded. Server-safe (no hooks); slots into `PublicShell`'s `brand` prop or `DiscoveryShell`'s `header` with no shell changes. | `sm` |
| **Notification Bell** | `GdsNotificationBell` (issue 713) is the header/topbar trigger affordance the Notifications family (`GdsNotificationProvider`/`NotificationCenter`/`InlineAlert`/`BannerNotice`) had no governed entry point for — the bell is the trigger only, never a dropdown panel of its own. A circular button at `--gds-control-height-md` (the `GDS_MIN_TARGET_PX` 44px floor) with `GdsIcon icon="Notifications"`, plus an optional unread dot rendered as a `GdsBadgeShapeCircle` (a filled `currentColor` SVG, which survives forced-colors mode — a `background-color`-painted span would not) colored `var(--gds-badge-attention)`, with a decorative `var(--gds-bg-card)` separation ring. State is carried by the accessible-name swap ("Notifications" ↔ "Notifications (unread)"), never by the dot alone — the dot is `aria-hidden`. Compose it with `useGdsNotifications()`: `<GdsNotificationBell unread={notifications.length > 0} onClick={openPanel} />`. Server-safe (no hooks beyond `useGdsTranslation`, which does not force a client boundary in this codebase — see `Notifications.tsx`/`ActionBar.tsx` for the same pattern). | `sm` |
| **Compare Button** | `GdsCompareButton` (issue 713) is a fully controlled `aria-pressed` toggle for compare-before-decide flows — off/added states with an icon+label swap (`Compare`/`Added to compare` by default, the `Compare` icon key mapping to `IconArrowsLeftRight`; off binds `--gds-border-card`/`--gds-bg-card`/`--gds-text-primary`, added binds `--gds-brand-primary` border+text on `--gds-bg-canvas`). Distinct semantics from `GdsSavedIndicator` — see the Badges entry below for the boundary. Deliberately holds **no internal state mirroring `added`**: a known upstream bundle rendered this exact control by mirroring its `added` prop into `useState`, so an externally driven state change was silently ignored; `GdsCompareButton` re-derives its render from the `added` prop on every call, so a controlled parent's state change always re-renders correctly. `onAddedChange` is called with the next value on activation — the caller does not need to invert it. | `sm` |
| **Detail Facts Table** | `DetailFactsTable` (issue 711) renders a listing detail page's key-facts block with real `<dl>`/`<dt>`/`<dd>` semantics — never `div`s styled to look like a table — for the fixed nine-fact default schema (`GDS_DETAIL_FACT_IDS`: `ageRange`, `activityType`, `format`, `location`, `setting`, `price`, `booking`, `source`, `lastChecked`). **All nine rows always render.** A row's value comes from the `values` map keyed by fact id; when a value is `undefined`, `null`, or an empty/whitespace-only string, the row renders the localized `gds.detailFacts.unknown` phrase instead — never a blank cell, and the row is never omitted. A `facts` prop replaces the schema entirely with a consumer-defined list (same unknown-phrase substitution, no dedup, an empty array renders the bordered card with zero rows). On a listing detail page, keep the default schema: replacing it forfeits the source/last-checked guarantee. Outside listing detail pages, a custom `facts` schema is the governed label/value list for non-metric text such as identifiers, addresses, and selections (see [Component Selection Rules](#component-selection-rules)); the unknown phrase is worded for listings, so omit a row that has no value rather than passing a blank one. The label column is a fixed `GDS_DETAIL_FACTS_LABEL_COLUMN_PX` (130px) exported constant, never a literal restated in prose. Card surface, border, and radius bind to `--gds-bg-card`/`--gds-border-card`/`--gds-radius-card`/`--gds-elevation-card`; a known value renders in `--gds-text-primary` at weight 500, an unknown value in `--gds-text-secondary`. Server-safe (no client-only behavior); composes as a `DetailProfileShell` section. | `md` |
| **Provider CTA** | `ProviderCTA` (issue 711) is the calm, factual "are you the provider?" claim-prompt panel for listing detail pages: a headline, body copy, and a primary + optional ghost action pair, each defaulting to localized copy (`gds.providerCta.headline`/`.body`/`.action`) overridable per instance. Both actions render through the governed button lane — `SemanticButton` inside `CtaButtonGroup` — rather than a reimplemented button, with the ghost action using Mantine's own `variant="subtle"` lane on that same governed button (never a bespoke ghost style). The ghost button renders only when `secondaryLabel` is supplied; `onAction`/`onSecondary` are plain `() => void` callbacks the component only forwards — it fires no navigation, fetch, or mutation of its own, and ships no claim workflow (that lane is entirely consumer-owned). The soft-tinted surface binds to the existing `--gds-bg-info-tag`/`--gds-bg-info-tag-fg` contrast-verified pair (no new token role), with `--gds-border-card`/`--gds-radius-card` for the frame. Ships client-side (`'use client'`) because `SemanticButton` needs interactivity; composes as a `DetailProfileShell` section beside `DetailFactsTable`. | `sm` |
| **Trust Layer** | Six components (issue 709) state listing data uncertainty instead of hiding it, ported from the Your Field product's reference handoff into governed, token-driven, localized exports. `TrustBadge` renders a **closed eight-label vocabulary** — `official_source`, `public_source`, `provider_claimed`, `recently_checked`, `price_estimate`, `schedule_estimate`, `age_not_confirmed`, `reported_outdated` — through the exported `TRUST_BADGE_DEFINITIONS` tone/icon/message-id mapping (Rule 14: this table is the source, never retyped); an unrecognized runtime value falls back to `public_source`. `PriceEstimateLabel` states price certainty — free / unknown / provider-confirmed / estimated — formatted through `formatGdsCurrency` (no hardcoded `$`); an explicit `0` always renders "Free" even when `status` is `'unknown'` (branch order is contract). `LastCheckedLabel` states when data was last checked, or a stale caution the consumer sets explicitly — GDS never computes a freshness window. `ReportOutdatedLink` is a real `<button>` with a one-way idle-to-sent transition, announced through an always-present polite live region, firing the consumer-owned `onReport` exactly once even under two activations in the same tick. `SourceBlock` is a detail-page information-source card whose four rows are **never omitted** — an absent value states `gds.trust.source.unknownValue` rather than dropping the row — plus a standing confirm-with-provider line and the embedded `ReportOutdatedLink` when `onReport` is set; its source-type link uses `GdsInlineLink`, which already applies the safe external `rel`. `ConfirmChecklist` is an amber check-before-booking card painted from the derived warning-tint pair (`--gds-badge-soft-warning` background, `--gds-state-warning` border, `--gds-badge-soft-warning-fg` text) with six default items; checking one applies a line-through and reduced emphasis while remaining a real, labelled, checked checkbox, and an explicit empty `items` array renders nothing. No rendered default string in the family contains "verified", "safe", "guaranteed", "best", or "perfect" (test-enforced). Every interactive target meets the `GDS_MIN_TARGET_PX` 44px floor. Stateless (`TrustBadge`/`PriceEstimateLabel`/`LastCheckedLabel`) and stateful (`ReportOutdatedLink`/`SourceBlock`/`ConfirmChecklist`) halves split across `TrustLayer.tsx`/`TrustLayer.client.tsx`. Seven new `GdsIcons` registry entries (`Confirmed`, `Freshness`, `Stale`, `Price`, `Schedule`, `Checklist`, `SourceInfo`) back the family; the `gds.trust.*` copy contract ships across all 12 locale packs. | `lg` |

## 4. Feedback & Messaging

- **Alerts**: Scoped, meaningful state messaging. Must explain what the user can do next. Not for permanent page decoration.
- **Loaders & Skeletons**: Use skeletons when the layout shape is known. Use loaders for actions. Long operations need text status, not just a spinner.
- **Pull to refresh**: `GdsPullToRefresh` wraps a list that can reload. `onRefresh` returns a promise; the indicator stays until it settles, one refresh runs at a time, and the start, end or failure is announced. A pull starts on the `header`, or on a list whose scroll containers are all at their top; with `maxBodyHeight` the list is the scroll container and the page's own scroll is not counted. It never starts while a text field has focus, or on a form, field, editable region, dialog, menu, listbox, combobox, slider, map, chat composer or `data-gds-pull-ignore` element, or while the page is pinch-zoomed. A mounted child calls `useGdsRefreshReload(reload)` to have its own reload run and awaited with `onRefresh`, which is then optional. A first movement that is sideways or upward ends the gesture, as do a second finger and a move another handler has already cancelled. Release at or past `GDS_PULL_THRESHOLD` of indicator travel (half the finger distance) refreshes. The refresh button is always rendered for keyboard, mouse and screen-reader users; on touch-only pointers it is visually hidden until it is focused from a keyboard. Under reduced motion the content does not follow the finger and nothing spins. Inside the content, `var(--gds-pull-to-refresh-offset, 0px)` is the height of the header row and a failure message above it: subtract it in a page that fills the screen. With a mouse the button stands beside the header, or on a row of its own without one; `refreshControl="focus"` hides it until the keyboard reaches it, for a screen with its own refresh button.
- **Sortable list**: `GdsSortableList` is one ordered list the reader rearranges by dragging the handle, with the Move up and Move down buttons on each row, or from the keyboard (Space or Enter picks up, arrows move, Space or Enter drops, Escape cancels). Every move is announced, and dragging near the edge of a scrolling container scrolls it. `onMove` reports `from`, `to`, `previousId`, `nextId` and the new `order`; the list is controlled, so reorder `items` there. The move buttons stay focusable at the ends of the list. The page does not scroll from the handle. In accessibility mode two fingers zoom the page also when the first one is on the handle, and the row goes back. `moveControls="menu"` leaves the two buttons out and opens them as a menu when the handle is tapped or clicked. Return a promise from `onMove` to save first: the list shows the new order meanwhile, announces the move only when the promise resolves, and otherwise puts the row back, shows and announces that it was not saved, and calls `onMoveError`. Reorder `items` before the promise resolves. `onDragStart`, `onDragCancel` and `onDragEnd` report a row that is picked up, put back or dropped, for example to hold back a refresh. `rowProps` sets a row's surface (padding, radius, border, background, `style`, `data-*`), for all rows or by item and state. For moving items between columns, use `KanbanBoard`.
- **Multiple and colour choice**: `GdsChipMultiSelect` is a group of chips where any number can be selected; each chip is a checkbox with a check mark when selected. `GdsColorSwatchGroup` is a radio group of colour swatches, each with its name shown and a check mark on the selected one; arrow keys, Home and End move and select, mirrored under right-to-left. For exactly one of a few options use `PillBar`, `SoftChipGroup`, `FilterChipGroup` or, for a status, `GdsSegmentedControl`, whose segments are at least the medium control height.
- **Picture choice**: `GdsPictureChoiceGroup` shows tiles with a picture and a name. By default it is a native radio group, moved through with the arrow keys; with `multiple` each tile is a checkbox and `value` is a list, reported in option order. The `label` of an option names the tile and its `media` is hidden from assistive technology. A selected tile has a check mark as well as a thicker border. `mediaFit="contain"` shows the whole picture instead of cropping it. `tileWidth` takes a layout size; the default `tile` is 9rem.
- **Colour field**: `GdsColorField` takes any colour as a hex code. `value` is a lowercase `#rrggbb` or `null`. A code of 3 or 6 digits is accepted with or without `#`; a wrong one is reported when the field is left, and `value` keeps the last valid colour. The sample in the field opens the device's colour picker. `swatches` defaults to the brand, accent and dark colour of the active theme; pass `[]` for none. Only a `clearable` field can be empty. The field does not check contrast: do that where the colour is used, for example with `GdsBrandScope`.
- **Wizard optional steps**: `GdsWizardStepper` shows Skip on a step marked `optional`. Skip calls `onSkip` with the step index, or moves to the next step through `onStepChange` when `onSkip` is not given (nothing is shown on the last step then). It never calls `onSaveNext`. Required steps show no Skip. Back and Save & Next move through `onStepChange` in the same way when `onBack` or `onSaveNext` is not given; the last step needs `onSaveNext` to finish.
- **Unsaved changes**: `useGdsUnsavedChangesGuard({ when, adapter })` with `GdsUnsavedChangesDialog` warns before unsaved changes are lost. While `when` is true the browser asks on reload, close and leaving the site, and in-app navigation passed to the guard is held until the reader chooses Stay or Leave; Stay takes focus and Escape stays. Nothing is asked while `when` is false. Connect a router in one of two ways. Any router: `adapter={createGdsLinkNavigationAdapter((href) => router.push(href))}` (memoize it) holds clicks on same-origin links; `href` includes the app's base path, and the back and forward buttons and navigation from code are not seen. A router that can block, such as a React Router data router: call `useBlocker(isDirty)` and forward it with `guard.request(blocker.proceed, blocker.reset)` when `blocker.state` is `'blocked'`, which also covers back and forward. For navigation from code, call `guard.request(() => go())`. A custom adapter is a function that receives `request` and returns its own release function.
- **Poster hero and facts**: `EditorialHero layout="poster"` is a full-width band with a very large headline and a media side with a diagonal split. `tone` puts the headline on the theme's dark band (`inverse`) or its brand colour (`brand`); the media side takes the other one. `badge` is the round mark in the accent colour, or in the brand role `posterBadge`, without its ring with `outline: false`, `mediaFit="fill"` crops a picture to the whole side, and a poster without `media`, `badge` or `error` has no media side. The headline shrinks until its longest word fits, and follows the height of a phone held sideways. `FeatureBand variant="facts"` with the same `tone` is the band of short facts below it; `ariaLabel` names it for assistive technology, in every variant. Put both in `PublicShell hero`, which spans the whole width and lines the text up with the page content. Square or uppercase actions are a theme choice: `axes.shape.roles.button` and `axes.type.treatments.button`.
- **Product art**: `GdsProductArt` draws a `box`, `jar`, `tin`, `pouch`, `bottle` or `bar` with the product's `name`, an `eyebrow` and a `detail` on the label, for a product without a photo. `tone` picks a theme colour; without `shape` or `tone` the name decides, always the same way; it picks no `bottle` and no `bar`, so name those shapes. `framed` centres it on a quiet 4:3 ground for a card, a tint of the accent unless the brand role `productArtGround` sets it. It is one picture named by the product; use `decorative` where the name is written beside it. `GdsProductArtGroup` draws up to four packs side by side, such as for a poster hero. The `eyebrow` and the `detail` shrink to fit between the edges of each shape, and take a second row when they are long.
- **Product card in a shop**: `ProductCard` takes an `eyebrow` such as the category. `mediaFit="edge"` lets the media reach the edges of the card. The `primaryAction` and the `footer` stand at the bottom, so the buttons of a row are level in a `GdsGrid`, a `SimpleGrid`, or alone in a `Grid.Col` or list item.
- **Page band**: `PageBand` is a section on a ground of its own that reaches both sides of the window: a light tint of the brand colour, or the theme's [`pageBand`](THEME_GOVERNANCE.md#page-band-ground-1360) colour. Its `title`, `description` and content stay in line with the page. Use it in the content or the `hero` of `PublicShell`, once or twice on a page. Do not put it beside another column. Its `title` names it; without one pass `ariaLabel`. Links on it take its text colour.
- **Dark footer**: `PublicSiteFooter tone="inverse"` in `PublicShell footer` fills the width with the theme's dark band and reaches the bottom of a short page. Its text and links take the colour of that band.
- **Consent banner**: `GdsConsentBanner` asks with two buttons of the same look and size, side by side, or one above the other when a word of either label does not fit. It stores nothing: keep the answer from `onAccept` or `onReject`, and remove the banner. `details` holds purposes and links, folded away. It stands where it is rendered and never covers the page: put it first in the page content, or in the bottom block of a `GdsAnchoredLayout` where it has to stay in view. Offer a way to change the answer later.
- **Task row**: `GdsTaskRow` is a row for a task, a ticket or an order. `onDoneChange` shows a checkbox named by the `title`; `done` strikes the title through. `accent` colours the edge at the start and carries no meaning for assistive technology, so state it in `meta` as well. `onOpen` makes the title a button, `expanded` reports whether the details in `children` are open, and `current` outlines the row with `aria-current`. The row lays itself out by its own width: up to 18rem the text takes its own line under the checkbox and the `actions`. Inside another surface, such as a `GdsSortableList` row, use `surface="plain"`.
- **Swipe actions**: `GdsSwipeActions` wraps a list row. A `GdsActionMenu` with the `actions` is always visible, for keyboard, mouse and screen-reader users. On a touch screen a swipe toward the start of the line shows the same actions as buttons and the other way hides them (mirrored under right-to-left); a swipe never runs an action. The row has `touch-action: pan-y pinch-zoom`, so a sideways swipe neither scrolls nor starts a pull to refresh while pinch zoom keeps working, and the tap that follows a swipe is dropped. On a pinch zoomed page the row takes no gesture, so the page pans in every direction. A second finger cancels the swipe, and a swipe that starts on a text field, a slider or a sideways scroll area belongs to that control. Escape hides the buttons. Rows with the same `group` show the buttons of one row at a time, and `onOpenChange` reports a row that opens or closes. The menu button and the buttons grow with the reader's text size. Under reduced motion the row does not follow the finger.
- **Notifications**: Transient, cross-surface feedback. Do not use as the *only* place a critical error appears.
- **Badges**: New work uses the unified badge system ([`docs/BADGE_SYSTEM.md`](docs/BADGE_SYSTEM.md)): `GdsBadge` for static status/meaning labels (closed two-axis color — semantic `tone` or curated `accent`, never a free color string; `wrap` breaks a long label onto more lines, as every badge does in accessibility mode), `GdsCountBadge` for numeric/dot counts (always-mounted live region, "{count} {label}" announcement order, corner-anchorable), `GdsRemovableTag` for removable filter tokens (whole chip is a keyboard-operable button with a consumer-localized `removeLabel`), and `GdsBadgeStack`/`GdsBadgeStackLayer` for composed shape+icon marks. `GdsCountBadge anchorFit="full"` puts the count on a full-size control, which names it. For an action coloured by meaning use `GdsButton`, `GdsActionIcon` or `SemanticButton` with `tone`, never a colour name. Legacy `StatusBadge`/`CountBadge`/`LabelTag` remain supported for state/counters/taxonomy. `GdsSavedIndicator` is the governed save/unsave toggle shared by the map pin's corner and a preview card's action row (issue 546) — one primitive rather than two that drift: it is a labelled `button` with `aria-pressed`, never a decorative heart, its `saveLabel`/`unsaveLabel` are consumer-supplied like every other GDS label (GDS ships no English default, because a default is the string that survives into a localized product), and its size comes from the `--gds-control-height-*` scale so it moves with the density axis instead of pinning a literal tap target. The accessible name states the ACTION available while `aria-pressed` carries the state, so neither is announced twice.

**Saved vs. compare (issue 713):** `GdsSavedIndicator` and `GdsCompareButton` (see Core Component Contracts above) are two different toggles, not interchangeable presentations of the same idea. `GdsSavedIndicator` favorites — a single item's own persistent state, icon-only, corner or button geometry, consumer-supplied labels naming the action. `GdsCompareButton` adds-to-a-comparison-set — always a labelled pill with an icon+label swap between off/added, fully controlled by the consumer's `added` prop with no default English copy shipped either. Use `GdsSavedIndicator` for "keep this for later"; use `GdsCompareButton` for "put this beside others to decide" (activity/program comparison shortlists). Never build a third bespoke toggle for either job. Color must not be the only signal (use distinct text). Prefer `sm` size. `StatusBadge`/`MeaningBadge`/`GdsBadge`'s own `icon` prop comes from the governed `GdsIcons` dictionary, resolved through `GdsIcon`, never ad hoc SVG: `StatusBadge` renders its canonical status icon with `withIcon` (`neutral` has none), and `MeaningBadge`'s `icon` prop takes a canonical `GdsIcons` key (a custom `ReactNode` remains possible but is the exception, not the norm). This closed-vocabulary rule is specific to that `icon` prop — `GdsBadgeStackLayer`'s `children` is a separate, intentionally open `ReactNode` composition surface for icons `GdsIcons` has no entry for (external sourcing is a documented `package-coverage-gap` exception, not a compliance gap), see [`docs/BADGE_SYSTEM.md`](docs/BADGE_SYSTEM.md)'s "Composing icons `GdsIcons` doesn't have". Badge silhouettes come from the `GdsBadgeShapes` vocabulary (circle, squircle, hexagon, shield, rosette, pin — Tabler-geometry components, see [`docs/ICON_REGISTRY.md`](docs/ICON_REGISTRY.md)); suggested pairing: circle=interest/count, squircle=persona, hexagon=activity, shield=verification, rosette=certification, pin=location — a documented default, not an enforced rule.
- **Field groups**: `Fieldset` groups related fields under one `legend`; `disabled` disables them together.
- **Modals**: Used for confirmation, focused edits, or blocking decisions. Trap focus inside. Do not stack modals. Mobile: near-full width. Desktop: centered, content-fit.
- **Drawers**: Used for filters or secondary panels. Must define clear mobile vs desktop width behavior.

## 5. Responsive Behavior & Touch Ergonomics

- **Small-Screen Priority**: 1. Next action -> 2. Urgent exception -> 3. Recent work -> 4. Analytics.
- **Table Responsive Strategies**: "Desktop table compressed onto mobile" is unacceptable. Must choose: horizontal scroll, list/card view, priority columns, or stacked rows.
- **Mobile Action Density**: List cards should have *one* visible primary action (others in overflow). Avoid adjacent icon-only clusters to prevent accidental taps. Touch targets must remain comfortable.
- **No composition may depend on a fixed count** (issue 541): anything built around six category tiles, five nav items, or a four-up grid is wrong for a real operator on a real day. Every grid, rail, and sentence must hold at full count, at half, and at one — and say something true at zero. New patterns demonstrate and test the zero/one/full counts (see `CONTRIBUTING.md`, "Adding a Component or Pattern", step 7); the row-of-unknown-items layout rules live in `docs/LAYOUT_PRIMITIVES.md` ("A row of *n* items that must never break").
- **The states contract** (issue 542): every data-rendering pattern defines loading, empty, error, and success explicitly — through the governed `AsyncSurface`/`StateBlock` vocabulary — and states when *unavailable* (operator-toggled-off) does not apply and why. An empty state says what happened and what to do next; an error state names a human cause and offers a retry. See `CONTRIBUTING.md` step 7 for the shipping requirement.

## 6. Required Reusable Pattern Families

The following families are mandatory local contracts when a project has the corresponding surface:

| Family | Required When | Must Define |
|---|---|---|
| **App Shell** | Product has authenticated, public, admin, or docs areas | navigation model, account controls, active route, mobile behavior |
| **DiscoveryShell** | Product has sidebar-first explore, catalog, directory, dashboard, or workspace surfaces | header/sidebar/main contract, mobile collapse, sticky sidebar, chrome spacing |
| **Page Header** | Product has more than one page | title, purpose text, primary action, secondary action placement |
| **Product Card** | Product lists courses, providers, children, records, articles, accounts, or other repeated objects | content slots, action slots, mobile order, loading/empty behavior |
| **Listing Card** | Product lists public discovery objects such as events, venues, communities, clubs, or offers | media ratio, disclosure, metadata rows, eyebrow, highlight, status, progress, save/share/cta affordances, featured/selected ring, pick badge |
| **Public Food Card** | Product lists dishes, prepared meals, bakery drops, bundles, or seasonal food sets | food-oriented price hierarchy, freshness/pickup/scarcity helper text, menu-specific states |
| **Food Menu Section** | Product presents grouped weekly menus, category menus, or preorder collections | grouped headings, section notes, category helper notes, governed item grids, empty menu handling |
| **Public Product Card** | Product has media-first menu, catalog, offer, or discovery cards | image treatment, price/helper hierarchy, availability states, localized helper labels, one mobile primary action, missing-image/loading behavior |
| **Metric / Progress Card** | Product shows repeated stats or progress | value hierarchy, label rules, trend/status rules, mobile priority; numeric KPIs only in `MetricCard`, static measurements in `GdsMeter` (`tone` for a token colour whose meaning `label` or `valueText` states), in-flight operations in `ProgressCard` ([Component Selection Rules](#component-selection-rules)) |
| **Reporting Section** | Product has analytics, evidence, dashboard, KPI, or period-scoped reporting surfaces | period/scope control, metrics, evidence, chart summary, table fallback, partial/stale/permission-limited states |
| **Period Selector** | Product lets users change reporting period, scope, or freshness windows | timezone disclosure, selected period description, filtered/stale state, disabled/error handling |
| **Evidence Panel** | Product shows proof behind metrics, claims, reports, or moderation/audit decisions | source, freshness, confidence, evidence count, permission disclosure, retry action |
| **Chart Token Panel** | Product renders charts or sanctioned third-party visualization surfaces | text summary, non-color-only legend, GDS token mapping, empty/error/below-threshold states, accessible table fallback |
| **Data Toolbar / Responsive Data View** | Product has admin/editor/search/list workflows | search, filters, sort, reset, create, desktop table strategy, mobile fallback |
| **ActionBar** | Product has repeated action rows, save bars, CTA clusters, or semantic button stacks | primary/secondary/tertiary priority, icon-only lane, mobile wrapping, loading/disabled states, per-action `label` override and `id` (emitted as `data-gds-action-id`) |
| **Auth Shell** | Product has login, signup, account linking, consent, or guest entry | auth intent, inline errors, provider branding, anonymous/guest behavior, support fallback |
| **Social Auth Buttons** | Product has provider-based login, signup, SSO, or account-linking entry | provider ordering, brand treatment, divider usage, loading/error/tenant-disabled states. Prefer `ProviderIdentityButton` / `ProviderIdentityButtonGroup`; `SocialAuthButtons` is compatibility-only. |
| **Article / Docs Shell** | Product has release notes, docs, news, or blog content | article width, side rail content (secondary and on-page only; hidden below `lg`), section navigation in `DocsShell` `primaryNavigation`, metadata, typography, mobile behavior |
| **State Block** | Always | loading, empty, error, permission, disabled, success, not-enough-data states |
| **Surface Presentation Contract** | Shared surfaces that need bounded framing | `inline`, `centered`, and `fill` body behavior for state and panel surfaces |
| **Section Panel** | Operational dashboards and detail surfaces | Shared framed section surfaces (`SectionPanel`) with bounded panel body presentation |
| **Public Shell** | Product has public marketing, docs, listing, profile, or auth-adjacent surfaces | brand slot, nav model, readability width, CTA hierarchy, footer, mobile nav, branded header density |
| **Accent Surface** | Product needs a repeated highlighted guidance, support, rollout, or emphasis panel | readable light/dark tones, color-mode-safe border/background/foreground (tone is decorative and carries no severity), nested focus visibility |
| **Editorial Hero** | Product has split text/media public landing sections | CTA hierarchy, media fade, mobile collapse, loading/error behavior |
| **Feature Band** | Product has repeated public trust/service/location bands | icon/media slot, title rhythm, loading/empty behavior, mobile stacking |
| **Browse Surface** | Product has searchable discovery, marketplace, catalog, or finder pages | result summary, filters, scope control, mobile filter entry, empty/error/loading states |
| **Editorial Card** | Product has repeated public guides, promos, collections, or editorial discovery cards | media slot, badge/meta rhythm, CTA treatment, hover/focus behavior |
| **Consumer Dashboard Section** | Product has member/account/dashboard areas | section chrome, summaries, partial-data handling, action placement |
| **Media Field** | Product allows media upload, URL entry, preview, replace, or remove | selection, preview, typed status, accepted-type/size guidance, progress, retry/replace/reset/remove, error/help/policy states |
| **Content Operations Editor** | Product has CMS-like settings, content, or site-operations screens | section grouping, preview/settings rails, action bar, validation/recovery rhythm |
| **Kanban Board** | Product tracks records through named stages/columns (leads, tickets, tasks, review pipelines) | governed portrait-mobile-stacked vs. landscape/tablet/desktop-multi-column responsive rule, keyboard-accessible move-to-column action, empty-column state |
| **DetailProfileShell** | Product has repeated page/drawer detail surfaces for profiles, items, or entities | hero/meta, sections, related content, action placement, divider rhythm |
| **MapPanel** | Product embeds maps or other sanctioned third-party iframe surfaces | title/description/actions, loading/empty/error states, embed accessibility and sizing |
| **Public Flow Shell** | Product has staged public capture, upload, consent, review, share, or recovery journeys | stage header, state semantics, action ordering, bounded runtime/hardware slot |
| **Share Button Group** | Product exposes public sharing, referrals, invites, or copy-link flows | native share fallback, copy feedback, external channel labeling, compact/icon-only behavior |
| **Playback Surface** | Product has fullscreen, kiosk, slideshow, or timed media presentation | playback framing, degraded/error/empty states, lightweight control lane, mode semantics |
| **Searchable Selection** | Product has repeated searchable selects or comboboxes | use the documented Mantine recipe path first; do not invent local wrappers unless GDS promotes a new canonical export |
| **Public Brand Footer** | Product uses branded footer storytelling beyond a plain link list | narrative, actions, secondary quote/media slot, legal row, mobile collapse, layout variant choice |
| **Reference Site Shell** | Product or property is the official docs/reference site for a governed system | public nav model, route grouping, live-proof disclosure, footer rhythm, locale notice placement |
| **Reference Theme Explorer** | Product or property needs a governed public theme-inspection surface | shipped preset list, preview scheme control, creator-authored guardrails, preview reset, live proof surfaces |
| **Upload / Media Surface** | Product allows image/file selection, drop, preview, replace, or remove | drag states, selection, pending/error/readonly states, accepted-type/size guidance, policy copy, retry/remove slots |
| **Access Summary** | Product has scoped roles or blocked/forbidden/expired/permission-limited states | role badges, scope labels, owner labels, recovery hints, non-color-only state labels |
| **Access Recovery** | Product has protected routes, scope failures, expired sessions, timeouts, or recoverable not-found/unavailable states | sign-in, back, retry, support fallback, action priority, mobile recovery hierarchy |
| **Brand Badge / Favicon** | Product ships a browser favicon or web-app-manifest icons | generated-default vs. real-asset decision, `maskable` variant usage where installable, the replacement path when real brand artwork exists (see `docs/GENERATED_IMAGERY.md`) |

Mantine UI examples may be used to inform these contracts only after the project confirms the GDS behavior, responsive rules, and token boundaries remain unchanged.

### Component Selection Rules

One row per export, keyed by export name.

| Export | Use when | Do not use when | Use instead |
|---|---|---|---|
| `SectionPanel` | A titled panel groups related content on a dashboard, detail page, or settings surface: a form, a list, a settings group, a status summary. | The panel shows report data with reporting states. `tone="warning"` or `tone="critical"` is the only severity signal: tone sets the background only (`default` takes the preset card surface, and `warning` and `critical` tint it on every preset; see THEME_GOVERNANCE.md, "Component surface tints") and the panel has no `role`, so the title must state the severity. | `ReportingSection` for reports. `GdsSettingsTemplate` for a settings page; it renders each group as a `SectionPanel`. `SectionPanel` has no `state` prop: put `StateBlock` or `AsyncSurface` inside it for loading, empty, and error states. `InlineAlert` or `BannerNotice` for a severity message. |
| `ReportingSection` | The surface shows report data through at least one of `periodControl`, `metrics`, `chart`, `table`, or `evidence`, and the reporting states (`below-threshold`, `partial`, `stale`, `filtered`, `permission-limited`) apply. | Use `SectionPanel`, not `ReportingSection`, when there are no period controls, metrics, charting, table fallback or evidence. The state titles are fixed report wording in `ReportingSection.tsx`; `stateMessage` replaces only the description. | `SectionPanel` with `StateBlock` or `AsyncSurface` for forms, lists, settings, and status panels. `GdsSettingsTemplate` for settings pages. |
| `AccentPanel` | A highlighted guidance, support, rollout, or related-links panel whose color is decorative. | The color is meant to signal severity ("Important", "Warning", "Security warning"). `tone` is a color family with no severity meaning, and the panel sets no `role`, so a severity carried by tone reaches no assistive technology. | `InlineAlert` with `severity` (`role="alert"` for `error`, `role="status"` otherwise), or `BannerNotice` with `severity`, with the severity word in the title. Reserve `severity="error"` for real errors. The `BannerNotice` `panel` badge label comes from `severityToStateVariant` in `Notifications.tsx` and is not the severity word for every severity. Related-links and next-steps panels: `AccentPanel tone="gray"` or `SectionPanel`. |
| `PublicProductCard` | A retail item with a real availability state, a price, and pickup or inventory detail. | The object is not sold with an availability state: a course, enrolment, membership, or other progress-bearing object. The card always renders an availability badge (`state` defaults to `'available'` and no state omits the badge) and labels its `pickupNote` and `inventoryNote` rows with fixed retail labels. | `ListingCard`. `ListingCard` has no progress slot; a progress value goes in a `metadata` row. |
| `MetricCard` | One numeric KPI (a count, amount, ratio, or duration, with an optional unit) and its trend. | The value is an identifier, an address, a selection, a categorical or ordinal label ("Level 3"), or a placeholder such as `-`. `value` accepts any node and renders as non-heading content. | `DetailFactsTable` with a `facts` schema for label/value text. `GdsBadge` for a categorical label. When there is no value, omit the card; `MetricCard` has no empty or loading state. |
| `ProgressCard` | An operation in flight whose completion changes while the user watches: an upload, an import, a step-through flow. | The value is a static measurement within a known range: a score, XP, a stored completion percentage, a survey share, quota usage. `ProgressCard` renders Mantine `Progress` (`role="progressbar"`). | `GdsMeter`. |
| `GdsMeter` | A static measurement within a known range: a score, XP, a stored completion percentage, a survey share, quota usage. It renders `role="meter"`. It first shipped in gds-core 6.2.0 (`CHANGELOG.md`). | An operation is in flight. | `ProgressCard`, or `Progress` without the card. |

### Typography Runtime Rules

GDS typography is governed by the font lane registry. Use it when products need brand expression without a local font system.

- use `getGdsFontLanes()` to present approved lanes only
- use `resolveGdsFontLane(id)` and `isGdsFontLaneId(id)` for stored or user-provided values
- import `fonts/zh.css`, `fonts/ja.css` or `fonts/ko.css` for Chinese, Japanese or Korean; `styles.css` serves every other font
- use `createGdsFontStack(name)` for a Google font that is no lane
- use `applyGdsFontLane(theme, laneId)` to bind typography into the provider theme
- keep `font-display: swap`, fallback stacks, and locale coverage from the registry intact
- do not add route-local `@font-face`, Google Fonts URLs, or product-owned font catalogs

### Interactive Card Rules

Use `interactiveMode` on the governed card family instead of wrapping cards in local anchors/buttons.

- `surface-link` is for full-surface navigation cues when the card has an `href`
- `surface-button` is for command-style card activation through `onSurfaceActivate`
- `flip` is for a reveal surface with `revealContent`; it must expose `aria-expanded` and keyboard activation
- nested save/share/CTA controls must not double-fire the parent card surface action
- do not build 3D novelty flips, hover-only reveals, or cards that require pointer interaction to access hidden content

### Listing Card Content

What a listing carries, so cards of different products read as one family:

| Tier | Slots |
|---|---|
| Required | `title`, `primaryAction` (or `actions`). Without them a listing cannot be recognised or acted on. |
| Expected | A photo, one location row in `metadata`, `description`, `saveAction`. Leave one out by decision, not by default. |
| Optional | `price`, `rating`, `mediaOverlay` (the category), `featured`, more `metadata` rows, `eyebrow`, `highlight`, `status`, `progress`, `score`, `reason`, `shareAction` |

What happens without a slot:

| Absent | The card |
|---|---|
| Photo | Shows a generated picture, the same one for the same `mediaSeed`. The overlay and the save control stay. |
| `description`, `metadata`, `eyebrow`, `highlight`, `status`, `progress` | Has no element and no gap there |
| `price` and `rating` | Gives the primary action the width of the footer. A price of `0` or a word such as "Free" is a price. |
| `saveAction` | Has no save control and keeps no space for it |
| Everything in the footer | Ends after its content |

```tsx
<ListingCard
  title="Riverside Padel Club"
  href="/venues/riverside"
  image={<img src={venue.photo} alt="" />}
  mediaOverlay="Outdoor"
  metadata={[{ id: 'location', label: 'Budapest', icon: <GdsIcons.Location size="1rem" stroke={1.75} /> }]}
  description="Six courts by the water."
  saveAction={{ action: 'save', onClick: toggleSaved }}
  saved={saved}
  price="€24"
  rating="4.8"
  primaryAction={<SemanticButton action="confirm" label="Book" />}
/>
```

- `saveAction` stands in the footer by default, beside the action. `mediaAffordance` with `action: 'save'` puts it on the picture, and `presentation: 'outline-on-media'` shows it without a disc. With both, the one on the picture shows. `saved` sets either.
- A save or share control is named after the listing, "Save Riverside Padel Club", in the reader's language; `ariaLabel` replaces that. A save button states whether it is pressed.
- The overlay and the control on the picture follow the reading direction.
- The saved state and its storage belong to the product, as does the loading state of a grid of cards.

Slots between the header and the footer are elements of their own:

| Slot | Shows | Place | Limit |
|---|---|---|---|
| `eyebrow` | Context, such as the company that makes an offer | Before the title, and no heading | 1 line |
| `highlight` | One emphasised statement | Between title and description | 2 lines |
| `description` | The description alone | After the highlight | 2 to 4 lines, by size and density |
| `status` | `{ label, tone, icon }` as a `GdsBadge`, `neutral` unless a tone is given | Header row, after the featured badge, with the disclosure at the end | Wraps |
| `progress` | `{ value, max, label, valueText, detail }` as a labelled `GdsMeter` | After the metadata, before the reason | `detail` is left out in compact density |

- The highlight is painted with `--gds-listing-highlight`, the brand accent at 4.5:1 or more on the card. The accessibility report fails a preset that misses it.
- `progress` holds `value` between `0` and `max`. Without `max` the value is a percentage in the reader's locale; with it, "3 of 10" from `gds.listingCard.progressValue`.
- In `surface-link`, `surface-button` and `flip` mode the card keeps its title as its name, and `aria-describedby` points at these slots.

### Block Layout Schema Rules

`renderGdsLayout` is the canonical schema renderer for JSON-serializable page assembly. Use it when a product needs repeatable landing pages, docs sections, dashboards, catalog pages, or onboarding surfaces without local layout glue.

- schemas must use `version: "1"` and include at least one block
- default blocks are `hero`, `stats`, `cards-grid`, `table`, `chart`, `filter`, `cta`, and `footer`
- call `validateGdsLayout` before persisting or previewing authored schemas
- use `renderGdsLayoutWithDiagnostics` when editors or docs previews need visible diagnostics
- use `getGdsLayoutTemplates()` and `getGdsLayoutTemplate(id)` for package-owned starter schemas instead of copying app-local examples
- use `GdsLayoutTemplatePreview` for interactive docs/developer cookbook routes that need template selection, JSON editing, copy behavior, diagnostics, and rendered output
- use `registerGdsBlock(type, renderer)` only for reusable product-authored blocks; do not register page-local one-offs
- unsupported block types, malformed props, empty schemas, and unsafe script/javascript strings must surface as GDS diagnostics instead of throwing blank screens
- block rendering must stay pure GDS primitives; schemas must not execute arbitrary code or raw HTML

### Media/Upload State Matrix

`MediaField` is the canonical field-level contract for assets that can be uploaded, linked by URL, previewed, replaced, reset, removed, or locked. It owns visible state, field chrome, help/error/policy placement, accepted-type and size guidance, progress presentation, and action-slot ordering. It does not upload files or call storage APIs.

Supported `MediaField` states:

| State | Meaning | Required UX |
|---|---|---|
| `empty` | No asset is selected | Show upload or URL entry plus helper/policy copy |
| `drag-active` | A file is being dragged into a supported region | Show a visible drop affordance without relying on color only |
| `selected` | An asset is selected but not necessarily persisted | Show preview/value and available replace/reset/remove actions |
| `preview-loading` | Preview is resolving | Show preview status and keep recovery actions stable |
| `uploading` | Consumer upload is in progress | Show bounded progress when supplied and do not imply hidden retries |
| `upload-failed` | Consumer upload failed | Show inline error/policy and a visible retry slot |
| `unsupported-type` | File type violates the consumer policy | Show accepted type guidance and a recovery action |
| `too-large` | File size violates the consumer policy | Show max-size guidance and a recovery action |
| `removed` | Asset was removed from the field | Show the removed state and keep reset/reselect path available when applicable |
| `saved` | Asset is persisted or confirmed by the consumer | Show preview/value and governed edit actions |
| `invalid` | Field validation failed outside upload policy | Show inline error and described recovery |
| `readonly` | Asset is visible but not editable | Suppress edit controls and keep preview/value/policy visible |

`UploadDropzone` is the canonical selection/drop surface. It owns keyboard file selection, drag state, selected-file summary, error/status/policy presentation (no state badge while idle), accepted-type and max-size guidance, retry/remove action slots, and readonly/disabled presentation. It must never own network transport, storage mutation, hidden retries, or timeouts. Consumers pass structured state (`upload-pending`, `upload-failed`, `unsupported-type`, `too-large`, `readonly`) from their runtime and wire retry/timeout behavior through explicit action slots.

`GdsFileButton` is a button that opens the file dialog, for a place with no room for a drop area. It takes the `GdsButton` props with `accept`, `multiple` and `onFiles(files)`. The consumer shows the chosen files and any error, in a `role="status"` region, and checks each file's type and size, because `accept` is only a filter in the dialog.

`MediaPreviewCard` (and `AdminResourceCard`/`AdminResourceGrid`/`AdminResourceManager`, which compose it) never throw or render a broken image when `src`/`thumbnailSrc` are absent — the default is a generated picture with a visible, localised "No media" line inside the same aspect-ratio frame, so record grids stay visually aligned. Records that structurally have no media (e.g. lead/contact rows with no asset) should instead pass `hideWhenNoMedia`, which omits the media frame entirely and renders title/metadata/actions only. `hideWhenNoMedia` has no effect on `loading`/`error` states, which always need a visible surface. This is opt-in per grid/manager, not a default, because mixed record types (some with media, some without) usually want the aligned placeholder instead of jagged card heights.

### Pane Layout Rules

`GdsPaneLayout` is a list, its content and information about it, for a screen that fills the display: one pane on `stack`, two on `split`, three on `full`. `list` and `info` are optional, each a `{ label, content }`; the content is the children, named by `label`. `view` (`list`, `content` or `info`, controlled or from `defaultView`) is the pane the reader is in, and decides what shows while not all fit. It needs a parent of definite height, such as `DiscoveryShell contentLayout="anchored"` with `shellPadding={0}`. A pane may hold a `GdsAnchoredLayout`, which then scrolls in its place. Go between panes with `GdsPaneButton`, never with a button of your own that stays visible beside the list. For a page of sections of cards, such as settings or help, set `variant="sections"`, a `GdsTabNav` as the list, `contentKey` to the id of the section, and a `GdsGrid columns="auto-fit" minColumnWidth="card"` as the content. Use `GdsSidePanelLayout` for a panel that the reader opens over or beside one page. [Layouts by kind of page](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md#screens-use-the-whole-display).

### Side Panel Layout Rules

`GdsSidePanelLayout` is main content with one supporting panel (task details, information about a conversation). From `dockFrom` (default `'xxl'`, 100em) up, the panel is a labelled region beside the content, which narrows to make room; below it, the panel is a `GdsSidePanel` over the content with its focus trap and escape handling. The consumer owns `opened` and `onClose`, and passes `invokerId` so focus returns to the control that opened the panel. The content keeps its state while the panel opens, closes or changes presentation; the panel body is remounted when the viewport crosses `dockFrom`. The width is `panelWidth`, defaulting to the `--gds-layout-list-rail-width` token. With `fillHeight`, content and panel scroll separately, also in accessibility mode, where a docked panel takes at most half the width on a phone.

### Kanban Board Rules

`KanbanBoard` (`KanbanColumn`/`KanbanCard` sub-parts, `useGdsKanbanOrientation` hook) is the canonical contract for stage/column tracking surfaces (leads, tickets, tasks, review pipelines). It owns the responsive layout rule so consumers never write local breakpoint CSS:

- **Portrait mobile** (`useGdsKanbanOrientation`'s default `xs`/36em breakpoint, combined with `(orientation: portrait)`): columns render as a single stacked vertical list, one full-width column per section.
- **Landscape phones, tablets (including portrait tablets), and desktop**: columns render multi-column with horizontal scroll (`ScrollArea`), a minimum per-column width (`columnWidth`, default `17.5rem`; `"compact"` is `--gds-layout-board-column-width-compact`, 14rem, for a board with many columns), and no wrapping.
- Consumers may force `orientation="stacked"` / `"columns"` for a fixed-layout route, but `orientation="auto"` (the default) is the governed behavior and should be preferred.

**No native HTML5 drag-and-drop.** Native `draggable`/`dragstart` reordering cannot be operated by keyboard or screen-reader users and remains prohibited for this contract per the accessibility release gate (`FOUNDATION.md` §1.5). Every `KanbanCard` exposes a "Move" action opening a keyboard-operable menu listing the other columns (and, with `reorderable`, the moves within its column); selecting one calls the consumer-supplied `onMoveItem(itemId, fromColumnId, toColumnId, toIndex?)`. Boards without `onMoveItem` render read-only (no move control, no drag handle). The opt-in `enableDrag` prop (default `false`) additionally renders a pointer/touch/keyboard drag handle per card, built on `@dnd-kit`'s accessible sensors — not native HTML5 drag-and-drop — with its own keyboard-operable pickup/move/drop path and localized screen-reader announcements. The Move menu is never hidden or replaced when `enableDrag` is on; it stays the guaranteed accessible-equivalent fallback in both modes.

**Move-menu icon vs. drag-handle icon.** The move-menu trigger is a *tap-to-open destination picker*, so it defaults to a non-drag `More` (vertical-dots) glyph — never a drag-implying arrows glyph — and keeps that icon whether `enableDrag` is on or off. Only the separate drag handle (rendered when `enableDrag` is on) uses a grip glyph that signals physical dragging. This preserves the affordance rule that no control may visually imply a capability it lacks in its current state (a 4-way "move" glyph on a tap-only menu invites a drag that never happens on touch). Consumers may override the trigger with `moveMenuIcon` (any non-drag `ReactNode`) and its accessible verb with `moveMenuLabel`, without losing the governed menu behavior.

Empty columns show a governed "No items" state (`emptyColumnLabel` overridable) instead of a blank gap, so column boundaries stay legible at any card count.

**Server-paginated column counts.** The header count badge renders `column.totalCount` when set, falling back to `column.items.length`. For a column whose `items` hold only the currently-loaded page, set `totalCount` to the real total so the badge reads e.g. `137`, not the loaded-page count. Omitting `totalCount` is unchanged behavior.

**Rich column headings.** `KanbanColumnData.title` accepts a `ReactNode` (icon + label, a colored dot, a custom count pill), not just a string. When `title` is not a plain string, set `ariaLabel` on the column so move-menu targets ("Move to …") and drag announcements still have a meaningful accessible name; a string `title` needs no `ariaLabel`.

**Column footers.** `KanbanColumn` accepts a `footer` (static `ReactNode`) or `renderFooter(column)` rendered below the card list, inside the column — the place for a "Load more" / pagination control (pairs with `totalCount`), a per-column summary, or an add-card button. From the board, `renderColumnFooter(column)` applies one footer to every column. Footers are outside the drag `SortableContext`.

**Collapsible columns.** Opt in with `collapsible` (off by default). Each column then renders a header disclosure toggle — a real `button` with `aria-expanded` and `aria-controls` pointing at the column body — that folds the body (cards + footer) down to just the title and count badge (the badge stays visible). A collapsed column is not a drag drop target unless the board sets `dropOnCollapsed`. Collapsed state is uncontrolled by default; control it board-wide with `collapsedColumnIds` + `onCollapsedChange(columnId, collapsed)`, or per-column with `collapsed` + `onCollapsedChange(collapsed)`. The disclosure chevron's motion respects `prefers-reduced-motion` via the GDS motion tokens.

**Reordering (`reorderable`).** Off by default. Adds Move up, Move down, Move to top and Move to bottom to each card menu, leaving out the ones the card cannot take. They call `onMoveItem(itemId, columnId, columnId, toIndex)`, where `toIndex` is the card's new position counting the cards in `column.items`, so the handler must reorder within a column before this is switched on. Drop rules do not apply within a column.

**Opening a card (`onOpenItem`).** `onOpenItem(itemId, columnId)` makes the title of every card a button that covers the title; links inside the title stay links of their own. With `renderItem`, put `KanbanItemTitle` around the title in the card, and give it an `id` when a panel returns focus to it. Set `opensDialog` on it when the card opens in a dialog: the button then has `aria-haspopup="dialog"`. `openItemId` names the open card and sets `aria-expanded` on the buttons; `null` means that none is open. Do not put `role="button"` or a click handler on the card.

**Dropping on a folded column (`dropOnCollapsed`).** Off by default. A collapsed column then accepts a dragged card, by pointer, touch or keyboard, and `onMoveItem` receives the end of that column. It stays collapsed, focus moves to its toggle, and drop rules still apply.

**Keyboard drag.** Space or Enter on the drag handle picks a card up. Each arrow press moves it one place up or down, or one column left or right; a stacked board runs from one column into the next with up and down. Space or Enter drops it and Escape cancels.

**Drag callbacks.** `onDragStart(itemId, fromColumnId)` and `onDragEnd({ itemId, fromColumnId, toColumnId, cancelled })` mark the span of a drag, for example to pause data refreshing. `onDragEnd` runs after `onMoveItem`, once for every drag that started; `toColumnId` is `null` and `cancelled` is `true` when the card returned to its place. That includes a card removed by a data update before the release (reported at the release), and drag being turned off or the board unmounting mid-drag.

**Touch targets.** On a touch screen the drag, menu and fold buttons are 44px (`--gds-control-height-md`). With a mouse they stay compact.

**Wheel-scroll routing (`columnPanZone`).** In multi-column layout the columns live in a horizontal `ScrollArea`, and a desktop trackpad "natural scroll" gesture almost never has a perfectly-zero horizontal delta — so a gesture the user means as "scroll the page" can land inside that horizontal scroll region and fail to reach the page (reported live: "hovering a card, natural trackpad scroll doesn't work"). `columnPanZone` (default `'none'`, fully backward compatible) opts into **Linear-style zone routing**: with `'header'`, a wheel gesture over a column **header** pans the columns horizontally regardless of gesture shape, while a gesture over a card or empty space is never captured and scrolls the page normally. It is fine-pointer (desktop) only, inert in stacked orientation, and RTL-aware. Regardless of the prop, every header exposes a stable `data-gds-kanban-column-header="<columnId>"` hit region so a consumer can build their own routing if they need a different policy. The routing *decision* is unit-tested (which zone captures the gesture); the physical trackpad scroll is a manual/real-browser verification, as headless synthetic wheel events don't reproduce trackpad-driver behavior (issue #464).

**Filling the container (`fillHeight`).** By default the board is as tall as its tallest column, so on a sparse board the horizontal scrollbar sits wherever the cards end. `fillHeight` (off by default) makes the board take its container's height: columns stretch to one height and the scrollbar stays at the bottom, and columns taller than the board scroll inside it. The container needs a definite height or must be a flex column. It has no effect in stacked orientation.

**Sticky column headers (`stickyColumnHeaders`).** Off by default. With `fillHeight` in side-by-side layout, each column header stays in view while the cards scroll under it, and a focused card is scrolled clear of it. It has no effect without `fillHeight` or in stacked orientation.

**Card accent (`item.accent`, `item.accentLabel`).** `accent` is one of the named GDS accents (`GdsAccentName`), drawn as a `--gds-stroke-width-accent` stripe on the card's leading edge. `accentLabel` says what it means and is shown on the card; without it no stripe is drawn.

**Per-column folding.** `column.collapsible` overrides the board's `collapsible` for that column.

**Equal columns (`columnSizing`).** `columnSizing="equal"` (default `'content'`) gives every expanded column the same share of the board width, never narrower than `columnWidth`; below that the board scrolls sideways. A collapsed column takes only the width of its toggle and count badge and shows its title vertically. No effect in stacked orientation.

**Whole columns (`columnSizing="fit"`).** Shares the width like `"equal"`, and never cuts a column off. Columns shrink to `columnWidth`, which defaults here to the least readable width, `--gds-layout-board-column-width-min` (10rem), so three columns fit on a phone held sideways and beside a details pane on a tablet. Where not all columns fit at that width, as many whole columns as do fill the board, and scrolling stops where whole columns fill it. In a narrow column the drag handle and the menu of a card sit under its text, and a header with a fold button puts its title below. Enlarged text gets fewer, wider columns. Add `fillHeight`, so the scrollbar that leads to the other columns is always on screen. A folded column shares a view with its neighbours, which leave it room, so wherever scrolling stops only whole columns show. On a board too narrow for a folded column beside one of the least width, as with enlarged text on a small phone, that one gets narrower. `"content"` and `"equal"` are unchanged.

**Drop rules (`canMoveItem`).** `canMoveItem(item, fromColumn, toColumn)` limits moves between columns: disallowed targets are left out of the move menu (the menu is omitted when none is left), and a card dragged onto a disallowed column returns to where it was, with that column marked and announced while the card is over it. Reordering within a column is not affected. The rule shapes the screen only; enforce permissions on the server.

**Docked detail beside a board.** Compose the board inside `GdsSidePanelLayout` (below) to show a card's details.

**Typed item/column extension.** `KanbanBoard`, `KanbanColumn`, and `KanbanCard` (and their prop interfaces) are generic over the item and column shape — `KanbanBoard<TItem extends KanbanItem, TColumn extends KanbanColumnData<TItem>>` — both parameters defaulting to the base `KanbanItem` / `KanbanColumnData`. Consumers who attach app-specific fields to a record extend those base contracts and receive them **fully typed inside `renderItem`, with no cast**:

```tsx
interface LeadItem extends KanbanItem {
  lead: Lead; // app-specific required field
}
interface LeadColumn extends KanbanColumnData<LeadItem> {
  stageOwner: string;
}

<KanbanBoard<LeadItem, LeadColumn>
  columns={columns} // LeadColumn[]
  onMoveItem={handleMove}
  renderItem={(item, column) => (
    // `item` is LeadItem (has `lead`); `column` is LeadColumn (has `stageOwner`)
    <LeadCard lead={item.lead} owner={column.stageOwner} />
  )}
/>;
```

The type parameters are inferred from `columns` + `renderItem`, so the explicit `<LeadItem, LeadColumn>` arguments are optional. Because both default to the base contracts, existing non-generic usages compile unchanged, and `onMoveItem` keeps its string-id signature (`(itemId, fromColumnId, toColumnId, toIndex?)`) — no vendor drag-engine types are exposed on the public surface.

### Browse Canvas Rules (#707, #1198)

- **Height.** `fill="viewport"` is `calc(var(--gds-viewport-height, 100dvh) - topOffset - bottomOffset)` with a floor of `--gds-layout-browse-canvas-min-height` (360px). While the on-screen keyboard covers the viewport it shrinks to the visible height. `fill="container"` fills a parent of definite height; use it inside `GdsViewportFrame` and panels, because a viewport unit measures the window.
- **No maximum height.** Do not cap the canvas with `max-height` or a `clamp()` upper bound: a cap leaves dead space on tall screens.
- **Offsets.** Below a `DiscoveryShell` header: `topOffset="var(--gds-layout-header-height, 60px)"`. Above a `BottomTabBar`: `bottomOffset="calc(var(--gds-layout-bottom-bar-height, 64px) + var(--gds-safe-area-inset-bottom, 0px))"`.
- **Panes.** In split mode the list is `--gds-layout-list-rail-width` (480px) wide and scrolls on its own; the map pane never scrolls. Below `md`, split shows as list and returns when the viewport widens. Hidden panes stay mounted with `display: none`.
- **Map adapter.** The pane has a definite height, so size the map to it (`GdsMap` with `height="100%"`). The adapter receives `selectedId`, `onSelect` and `renderedMode`. A map engine must re-measure when its container is resized; `GdsMap` does, and another engine needs its own resize observer. Without an adapter the switcher offers the list only and the map pane says so.
- **Selection.** Mark the selected result's element with `data-gds-browse-selected`. When the selection changes, the list scrolls that element into view, without animation under reduced motion. Control it with `useGdsBrowseCanvasState`, or `selectedId` and `onSelectedIdChange`.
- **Switcher and names.** `showModeSwitcher={false}` leaves the mode to the application. `listLabel` and `mapLabel` name the two regions.
- **States.** Loading, empty and error states belong to the list content, for example through `AsyncSurface`.

### Tree, Bulk Action and View Toggle Rules (#956)

- **`GdsTreeView`** renders hierarchies with the WAI-ARIA tree pattern: `role="tree"`/`treeitem`/`group`, `aria-level`, `aria-expanded`, `aria-selected`, one tab stop (roving tabindex), Up/Down, Left/Right (collapse or go to parent, expand or go to first child), Home/End, Enter/Space to select, and first-character type-ahead. `expandedIds`/`onExpandedChange` and `selectedId`/`onSelect` control it. A node with `hasChildren` and no `children` is loaded through `loadChildren` on first expand, with a localized loading row and an error row with Retry. Levels indent by `--gds-space-md`; the selected item paints the navigation active roles; the frame uses `--gds-border-subtle`.
- **`GdsBulkActionBar`** appears when `selectedCount` is above zero, states the count (`gds.bulkActions.selectedCount`), offers semantic `action` items and a clear-selection control, and announces count changes in a polite live region that stays mounted so clearing is announced too. It paints `--gds-bg-raised` inside a `--gds-border-strong` boundary.
- **`ResponsiveDataView`** takes `showViewToggle` for a labelled table/grid `SegmentedControl` on wide viewports, and `view`/`defaultView`/`onViewChange`. Narrow viewports always show the card list.

```tsx
<GdsTreeView ariaLabel="Folders" nodes={folders} loadChildren={fetchFolder} onSelect={openFolder} />
<GdsBulkActionBar selectedCount={selected.length} actions={[{ action: 'delete', onClick: removeSelected }]} onClearSelection={clear} />
<ResponsiveDataView data={rows} columns={columns} renderCard={renderCard} showViewToggle />
```

### Heading levels in panels and state blocks

`SectionPanel` and `StateBlock` take `titleOrder` (2 to 6) so their title fits the page outline; the defaults are unchanged (`SectionPanel` 3, `StateBlock` 3, or 4 when `compact`). `AsyncSurface` takes `titleOrder` for its state blocks, and `SimpleDataTable` and `GdsThreadList` take `stateTitleOrder` for their loading, error and empty titles (default 4). Page templates use 2 under the page title and 3 inside their sections, and are tested with axe in every state they declare. `AuthShell` takes `titleOrder` (1 to 6, default 1) and `EmptyState` takes `titleOrder` (2 to 6, default 3); the title size does not change with the level. The `AppShell` logo is not a heading, so each route supplies its `h1` with `PageHeader` or `PageTitle`. The heading level of every component is listed in docs/ACCESSIBILITY_PER_COMPONENT.md, "Heading levels".

### Statistics without headings

A statistic is data, not a section, so GDS never makes its value a heading. Use `MetricCard` for a metric in a card, `ProgressCard` for a value with progress and `GdsStatFigure` for a figure without a card. Each is a group named by the label; `labelOrder` (2 to 6) makes the label a heading when the figure opens a section.

```tsx
<GdsStatFigure label="Countries" value="12" size="h2" />
<GdsStatFigure label="Change" value="+2%" tone="positive" />
<MetricCard label="Orders" value="1,240" labelOrder={3} />
```

`GdsStatFigure` takes `size` (`h1` to `h4`, default `h3`, from the typography scale) and `tone` (`positive`, `negative` or `neutral`, painted with the soft badge tokens). The `stats` block of `renderGdsLayout` renders its items the same way.

### Thread List and Message Thread Rules (#957)

- **`GdsThreadList`** lists conversations as buttons in a labelled list. The open thread carries `aria-current="true"` and the navigation active paint. An unread thread is bold, shows a dot and includes a visually hidden "Unread" label, so the state does not rely on colour. Timestamps use `formatGdsDate` for the active locale (time for today, date otherwise). Built-in loading, empty, error (with `onRetry`) and `hasMore`/`onLoadMore` states. A date-only `timestamp` (`yyyy-mm-dd`) shows that day in every time zone.
- **`GdsMessageThread`** renders a conversation between people as a labelled `role="log"`. Messages from `selfId` sit at the end on `--gds-message-self-bg`; others sit at the start on `--gds-message-other-bg` (the raised surface, with a `--gds-border-subtle` edge) under the sender's name and avatar. Consecutive messages from one sender share one header, each day starts with a date separator, and every message carries its sender and time in visually hidden text. A message's `tone` (`self`, `other`, `info`, `success`, `warning`, `danger`) picks another contrast-checked bubble pair, and `senderAccent` the colour of the name; Markdown and links in a tinted bubble take its text colour. `bubbleWidth` widens bubbles, `actionsPlacement="below"` moves the action button under the bubble, `showSelfAvatar` adds the current user's avatar, and `systemVariant="compact"` draws system messages as one muted line. `swipeActions` (off by default) lets a touch swipe toward the start of the line open a message's action menu, with the same gesture rules as `GdsSwipeActions` (mirrored under right-to-left, no movement under reduced motion); it never runs an action, and the action button does the same for keyboard and screen-reader users. `GdsMention` highlights an `@name` in message content. `ChatThread`/`ChatMessage` keep their `user`/`assistant` roles for assistant chat. A date-only `createdAt` (`yyyy-mm-dd`) is that day in every time zone and shows no time.
- **Message actions and reading position.** `actions` sit behind one button per message, together with the thread's `reactionOptions`; existing `reactions` are toggle buttons with a name and count. `system` marks a centred notice outside grouping. `collapsible` clips a long report behind "Show more" and returns the reader to the same place on "Show less". With `height` the thread is its own scroll area: it follows new messages only while the reader is at the end, goes to the end when a new message is the reader's own, holds the first visible message in place when content changes or older messages arrive (`hasOlder`, `onLoadOlder`), and offers "Jump to latest". `restoreKey` remembers the position while the application is loaded. A `ref` gives `scrollToMessage(id)`, for a quoted or linked message: it shows the message, focuses it unless a text field has the focus, and returns `false` when the message is not loaded.
- **Dates of a thread.** `formatTime` and `formatDay` write the time of a message and the text of a day separator, such as "Today" or a 24-hour clock, also in the hidden text and the names of the action buttons. A separator starts where the `formatDay` text changes. Without them both follow the GDS locale.
- **`GdsAnchoredLayout`** is a scrolling part above a `bottom` block, placed by layout: no height is measured. It fills a parent of definite height or a flex column; `DiscoveryShell contentLayout="anchored"` is that parent for a whole screen. Put a `GdsMessageThread` with `height="100%"` in it, or set `followLatest` for other content that grows at the end (`ChatThread` does). `followKey` goes to the end again when it changes, and `label` names the scrolling part. The way back to the latest message takes its own row, so it never covers text.
- **`GdsChatComposer`** is the field below a conversation. It is controlled (`value`, `onChange`, and `attachments`, `onAttachmentsChange` to offer attaching); the product clears it after `onSend` and owns upload. With a fine pointer Enter sends and Shift+Enter breaks the line; with a coarse pointer (touch) Return breaks the line and the send button sends. `ChatInput` does the same. Nothing sends while an input method composes. `mentions` suggests after `@` (`onMentionQuery` loads them); the field stays a multi-line textbox that controls a listbox, with arrows, Enter, Tab, Escape and pointer. It needs no form element, turns browser autofill off (`autocomplete="off"`), keeps focus after sending, sizes the suggestion list to the whole rows that fit the visible viewport (fewer with `mentionListMaxRows` or `--gds-chat-mention-list-max-height`), scrolls itself back into view when the visual viewport shrinks, and shows a counter with `maxLength`. `controlSize="md"` makes the field and buttons the medium control height; an empty field stays one line. `inputProps` passes attributes, handlers and a `ref` to the field; handlers run before the composer's own, and `preventDefault()` in `onKeyDown` or `onPaste` skips the composer's. `ChatInput` remains the composer of `ChatThread`.
- The message roles (`--gds-message-self-bg`/`-fg`, `--gds-message-other-bg`/`-fg`) are derived per preset and scheme; the accessibility-floor rule `message-bubbles-legible` holds both at 4.5:1.

### Reporting, Evidence, and Chart Rules

Reporting surfaces must not present charts or KPIs without proof context. Use `ReportingSection` as the top-level composition when a page combines period controls, metrics, charting, evidence, and fallback data; a panel without any of these is a `SectionPanel` (see [Component Selection Rules](#component-selection-rules)). Use `PeriodSelector` for period/scope changes, `EvidencePanel` for source/freshness/confidence disclosure, and `ChartTokenPanel` for chart containment.

Required reporting states:

| State | Meaning | Required UX |
|---|---|---|
| `loading` | Report data is synchronizing | Show explicit loading text; do not leave blank charts |
| `below-threshold` | Privacy or quality threshold is not met | Hide sensitive aggregates and explain threshold behavior |
| `partial` | Some sources are missing | Keep the report visible only with a partial-data disclosure |
| `empty` | No records match the scope | Explain the empty scope and offer a next action where possible |
| `error` | Report preparation failed | Show retry action slot; GDS does not fetch or retry |
| `stale` | Data exists but is outside freshness expectations | Show freshness disclosure and refresh affordance where available |
| `filtered` | User or policy filters affect the result | Keep active scope/filter context visible |
| `permission-limited` | Access rules hide some evidence or rows | Explain what is hidden without leaking private data |

Chart rules:

- chart types must resolve through `gdsChartTypeRegistry`; do not create route-local chart type strings
- Set A primitives (`line`, `area`, `bar`, `stacked-bar`, `pie`, `donut`, `radar`, `scatter`) must resolve through `gdsChartSetATypeRegistry` and keep their type-specific validation enabled
- Set B primitives (`bubble`, `heatmap`, `funnel`, `treemap`) must resolve through `gdsChartSetBTypeRegistry` and keep their advanced-data validation enabled
- Set C (specialized) primitives (`candlestick`, `sankey`) must resolve through `gdsChartSetCTypeRegistry` and keep their advanced-data validation enabled
- line/area sparse points require `connectNulls: true`; otherwise missing values become governed chart errors
- pie/donut data must produce a positive total and may not include negative slice values
- radar data may not include negative axis values
- scatter data must provide numeric `secondaryValue` values unless the consumer explicitly opts out through config for a documented compatibility lane
- bubble data must provide positive numeric `secondaryValue` values for bubble size
- heatmap data must provide a `group` value for each matrix row
- funnel data must be non-negative and descending unless `enforceDescending: false` is explicitly documented
- treemap data must provide positive node area values
- candlestick data must provide numeric `open`/`high`/`low`/`close` per point, with `high`/`low` containing the `open`/`close` range
- sankey data must provide both a `source` and `target` node per flow, with a non-negative `value` as the flow magnitude
- without a `renderer`, `GdsChart` draws `line`, `area`, `bar`, `stacked-bar`, `radar` and `heatmap` with the package's own primitives. The other types (`pie`, `donut`, `scatter`, `bubble`, `funnel`, `treemap`, `candlestick`, `sankey`) have no default drawing: they show a metadata card and the data-table fallback until an adapter `renderer` draws them
- the only optional data-table columns, Secondary value and Group, appear when some row has a value for them
- adapters may render with any approved charting library, but must enter through the `GdsChart` `renderer` contract so GDS keeps state, summary, legend, fallback, and a11y ownership
- datasets must pass `validateGdsChartData` before rendering; invalid values, missing grouped data, empty data, below-threshold data, and over-budget datasets must become governed states
- charts must include a text summary that communicates the main result without requiring visual interpretation
- legends must use labels plus token names or semantic descriptions; color alone is not enough
- charts must provide a table fallback for the underlying summarized data when the data is meaningful to inspect
- GDS owns chart wrapper, state, legend, summary, fallback placement, schema validation, and rendering budget disclosure; consumers own chart library choice, data fetching, retries, timeouts, and timezone math
- external chart embeds remain exception surfaces unless wrapped in `ChartTokenPanel` or another sanctioned GDS chart wrapper

### Access, Auth, and Identity Rules

Auth and protected-content surfaces must use `AuthShell`, `ProviderIdentityButton`, `ProviderIdentityButtonGroup`, `SocialAuthButtons`, `AccessSummary`, and `AccessRecoveryPanel` before creating local wrappers.

Auth shell states and lanes:

- `sign-in`, `sign-up`, `account-linking`, and `guest-entry` intent must be visible through the badge or the `title`; choose `intent` by flow from [AuthShell intent by flow](#authshell-intent-by-flow)
- provider errors must be inline and announced through accessible alert semantics
- guest and support fallback actions must be explicit slots, not hidden links in product copy
- GDS owns provider button presentation, label rhythm, disabled/loading/error/tenant-policy states, touch target, and focus visibility
- consumers own OAuth/OIDC redirects, session mutation, provider telemetry, retries, and timeout logic

Provider-brand governance:

- approved providers are declared in `compliance.identityProviderBranding.approvedProviders`
- visual variants are bounded by `allowedVariants`
- forbidden local customizations are declared in `forbiddenCustomizations`
- `getSupportedProviderIdentityIds()` exposes the shipped provider lane list
- `getProviderIdentityPolicy(provider)` exposes the runtime policy metadata consumers can log or compare
- unsupported providers must use explicit labels and remain governed by the neutral fallback style unless approved by policy

Access and recovery states:

| State | Required UX |
|---|---|
| `unauthenticated` | Sign-in action first, safe back action second |
| `expired-session` | Sign-in or retry without losing recovery context |
| `timeout` | Retry action first, back/support fallback visible |
| `forbidden` | Scope meaning explained without leaking private data |
| `missing` | Not-found meaning separated from permission failure |
| `unavailable` | Retry/back/support hierarchy visible |
| `permission-limited` | Access summaries disclose limited scope and owner/recovery path |

#### AuthShell intent by flow

`intent` defaults to `'sign-in'` and selects the badge above the title. `intentBadge={false}` hides it. Its color follows `intent`, and its text is a package message (`gds.authShell.intent.*`) in every GDS locale. The `title` must name the flow, so the badge is never the only cue for which flow is shown.

`contentVerticalAlign="center"` centres the card in the height of the page, and `maxContentWidth` sets its width: a layout size (`xs` to `lg`) or a number of pixels.

| Flow | `intent` |
|---|---|
| Sign in to an existing account | `sign-in` (default) |
| Create an account | `sign-up` |
| Link another identity provider to an existing account | `account-linking` |
| Continue without an account | `guest-entry` |
| Password recovery or reset | No intent names this flow: set `intentBadge={false}` and name the flow in `title`. |
| Sign-out in progress | No intent names this flow: set `intentBadge={false}` and name the flow in `title`. |
| Email or identity verification | No intent names this flow: set `intentBadge={false}` and name the flow in `title`. |
| Access denied | Not an `AuthShell` flow: use `AccessRecoveryPanel` with `state="forbidden"`. |
| Expired session | Not an `AuthShell` flow: use `AccessRecoveryPanel` with `state="expired-session"`. |

#### AuthShell with an explanation

`explanation` makes the page two columns that fill the screen: brand, title, description and explanation on one side, form and footer on the other. An upright phone shows them one above the other. There is no card, the badge is off by default, and `contentVerticalAlign` defaults to `center`. A multi-step flow, such as onboarding or a questionnaire, uses `GdsEntryLayout` with a `GdsWizardStepper`. [Examples](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md#explanation-and-form).

#### AuthShell slot content model

- `description`, `helper`, and `footer` are each rendered inside a Mantine `Text`, which is a `<p>`. They accept phrasing content only: text, inline formatting, an `Anchor` with `href`, a `Button`. They must not receive `Title`, `Stack`, `Group`, a default `Text` (itself a `<p>`), or any other `<p>` or `<div>`.
- `title` is a string rendered as the card heading (`<h2>`).
- `children`, `explanation`, `error`, `socialAuth`, `guestAction`, `supportAction`, `brand`, and `headerActions` render inside block containers and accept any content.
- `AuthShell` renders no `<form>`. The form belongs in `children`.

#### AuthShell form composition

- Nest `AuthShell` > `<form noValidate onSubmit>` > `GdsFormProvider` > `FormErrorSummary`, the fields, and a `SemanticButton type="submit"` with `action="login"` or `action="register"`.
- `useGdsForm` handles no DOM events. The form's `onSubmit` calls `event.preventDefault()` and then the controller's `submit()`.
- `SemanticButton` and Mantine `Button` default to `type="button"`. Such a button inside a `<form>` submits it only with `type="submit"`, and Enter in a text field submits through that button.
- Each field's `id` equals its `useGdsForm` field name, because `FormErrorSummary` links each blocking issue to `#<field>`. Given `id` and `error`, Mantine `TextInput` sets `aria-invalid` and points `aria-describedby` at `<id>-error`. Mantine `PasswordInput` sets `aria-describedby` but not `aria-invalid`, so the example passes `aria-invalid` itself.
- `autoComplete` values (`username`, `current-password`, `new-password`) let browsers and password managers fill and save credentials from a real `<form>`.
- Set `loading` on the submit button while `submitState` is `validating` or `submitting`. A loading Mantine `Button` is disabled, and Enter does not submit a form whose submit button is disabled, so Enter starts no second submit while the button shows its loading state.
- The sign-in/sign-up switch is a `Button` with `type="button"` in `footer`, which renders in a `div`, as do `helper` and `description`. Never use an `Anchor` without `href` for it. Keep the default button size (no `xs` or `compact-*` size), per the target-size floor in [`docs/ACCESSIBILITY_FLOOR.md`](docs/ACCESSIBILITY_FLOOR.md).
- The form is keyed by `mode`. `useGdsForm` keeps the `validate` and `onSubmit` callbacks from the render in which the form snapshot last changed, so a value those callbacks read must remount the form when it changes. `useGdsFormOrchestration` reads the current callbacks.

```tsx
'use client';

import { useState } from 'react';
import {
  AuthShell,
  Button,
  FormErrorSummary,
  GdsFormProvider,
  PasswordInput,
  SemanticButton,
  Stack,
  TextInput,
  useGdsForm,
  type ValidationIssue,
} from '@sovereignsquad/gds-core/client';

type AuthMode = 'sign-in' | 'sign-up';
type Credentials = { identity: string; password: string };

export function AuthEntry({ onSubmit }: { onSubmit: (mode: AuthMode, values: Credentials) => Promise<void> }) {
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const signingIn = mode === 'sign-in';

  return (
    <AuthShell
      intent={mode}
      title={signingIn ? 'Sign in' : 'Create your account'}
      footer={(
        <>
          {signingIn ? 'New here? ' : 'Already have an account? '}
          <Button variant="subtle" type="button" onClick={() => setMode(signingIn ? 'sign-up' : 'sign-in')}>
            {signingIn ? 'Create an account' : 'Sign in'}
          </Button>
        </>
      )}
    >
      <CredentialsForm key={mode} mode={mode} onSubmit={(values) => onSubmit(mode, values)} />
    </AuthShell>
  );
}

function CredentialsForm({ mode, onSubmit }: { mode: AuthMode; onSubmit: (values: Credentials) => Promise<void> }) {
  const form = useGdsForm<Credentials>({
    initialValues: { identity: '', password: '' },
    validate: (snapshot) => {
      const issues: ValidationIssue[] = [];
      if (!String(snapshot.fields.identity?.value ?? '').trim()) {
        issues.push({ field: 'identity', message: 'Enter your email or username.', severity: 'blocking' });
      }
      if (!String(snapshot.fields.password?.value ?? '')) {
        issues.push({ field: 'password', message: 'Enter your password.', severity: 'blocking' });
      }
      return issues;
    },
    onSubmit,
  });
  const { snapshot } = form;
  const busy = snapshot.submitState === 'validating' || snapshot.submitState === 'submitting';
  const errorFor = (field: keyof Credentials) =>
    snapshot.issues.find((issue) => issue.field === field && issue.severity === 'blocking')?.message;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <GdsFormProvider snapshot={snapshot}>
        <Stack gap="md">
          <FormErrorSummary />
          <TextInput
            id="identity"
            label="Email or username"
            autoComplete="username"
            value={String(snapshot.fields.identity?.value ?? '')}
            onChange={(event) => form.setFieldValue('identity', event.currentTarget.value)}
            onBlur={() => form.touchField('identity')}
            error={errorFor('identity')}
          />
          <PasswordInput
            id="password"
            label="Password"
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            value={String(snapshot.fields.password?.value ?? '')}
            onChange={(event) => form.setFieldValue('password', event.currentTarget.value)}
            onBlur={() => form.touchField('password')}
            error={errorFor('password')}
            aria-invalid={errorFor('password') ? true : undefined}
          />
          <SemanticButton type="submit" action={mode === 'sign-in' ? 'login' : 'register'} loading={busy} />
        </Stack>
      </GdsFormProvider>
    </form>
  );
}
```

- `FormErrorSummary` and `ValidatedFieldMessage` throw outside `GdsFormProvider`.
- Show a failed sign-in through `AuthShell` `error`, with copy written for the user. `snapshot.submitError` holds the thrown `Error.message`, or a fixed English string when validation blocks the submit or the thrown value is not an `Error`, so it is not display copy.
- Social-only sign-in needs no `<form>`: the provider buttons go in `socialAuth`.
- A multi-step flow (sign-up, then a second credential step) uses one `<form>` per step, each with its own `type="submit"` button.
- A `<form action>` (a native POST or a server action) submits on Enter the same way; its submit button also needs `type="submit"`.
- `GdsSchemaForm` renders no `<form>` and its submit button is `type="button"`, so Enter in a generated field does not submit it.

### Guided Onboarding Tour Rules

Product onboarding uses the governed guided-tour module (`GdsTourProvider` +
`useGdsTour` / `GdsGuidedTour`), never a bespoke coach-mark. The full contract
lives in [`docs/GUIDED_TOUR.md`](docs/GUIDED_TOUR.md).

- Mount `GdsTourProvider` once, inside `GdsProvider`. Spotlight targets are
  referenced by a stable `data-gds-tour-target` id (or a React ref) — never a
  brittle CSS selector.
- The dim is the governed `--gds-overlay-scrim` token — no raw `rgba()` in
  product code. The spotlight degrades to a target outline under forced-colors
  and drops travel animation under `prefers-reduced-motion`.
- Each step card is a focus-trapped `role="dialog"`; focus enters the card and
  returns to the invoker on exit; `Esc`/arrows/`Enter`/`Tab` are handled; a live
  region announces "Step _n_ of _m_"; controls read the `gds.tour.*` locale keys.
- A missing target skips the step with a dev warning rather than crashing.
  Persist with `persist: 'localStorage'` so an auto-start tour runs once.

## 7. Semantic Vocabulary Extension Lane

When a product needs a governed semantic action that does not exist in the core vocabulary, extend it through `createGdsVocabularyPack(namespace, actions)` and pass the resulting pack into `SemanticButton`, `ActionBar`, or `SidebarNavItem`.

Rules:

- use a stable product namespace such as `camera`
- keep extension labels semantic and reusable, not page-specific copy
- do not bypass the system with raw labels/icons in shared action primitives
- upstream the action into core when the need repeats across products
