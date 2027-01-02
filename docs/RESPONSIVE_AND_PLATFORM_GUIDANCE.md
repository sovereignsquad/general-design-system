# Responsive & Platform Guidance — Size Classes, Multi-Screen, PWA

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-08-08

This is GDS's answer to three questions the audit surfaced (issue #455): *what does GDS guarantee across screen sizes and device types, does it support multi-screen / PWA, and what are the per-screen best practices?* It also records the **explicit scope decisions** — build vs. documented non-goal — for the areas that need one, so consumers can plan around a stated position rather than an implicit gap.

Companion docs: [`docs/LAYOUT_PRIMITIVES.md`](LAYOUT_PRIMITIVES.md) (the responsive layout APIs), [`docs/PWA_VIEWPORT_POLICY.md`](PWA_VIEWPORT_POLICY.md) (viewport/zoom + manifest relationship), and [`docs/SAFE_STYLING.md`](SAFE_STYLING.md) (token-backed responsive style contracts).

## Named size classes

GDS adopts a small, named **size-class vocabulary** so guidance and code talk about the same buckets instead of ad-hoc pixel widths. These map onto Mantine's breakpoint aliases (the values GDS primitives already use via `useMediaQuery`):

| Size class | Mantine alias | Nominal min width | Typical device |
|---|---|---|---|
| `compact` | `< sm` | 0 | phones (portrait), small windows |
| `medium` | `sm` | 48em (~768px) | phones (landscape), small tablets |
| `expanded` | `md` | 62em (~992px) | tablets, split-screen desktop |
| `large` | `lg` | 75em (~1200px) | laptops, desktops |
| `xlarge` | `xl` | 88em (~1408px) | large desktops, TV/kiosk |
| `wide` | `xxl` (GDS only) | 100em (~1600px) | wide desktop monitors |

**Rule:** reach for a size class, not a raw media query. GDS primitives resolve these internally (e.g. `useGdsKanbanOrientation` stacks columns at `compact` portrait and goes multi-column otherwise; `DiscoveryShell` collapses its rail at a chosen breakpoint). Consumers should compose GDS responsive primitives and the layout components in [`LAYOUT_PRIMITIVES.md`](LAYOUT_PRIMITIVES.md) rather than hand-rolling breakpoints.

> **Single source of truth:** the alias→width map above is exported as **`gdsBreakpointByAlias`** from `@sovereignsquad/gds-core` (the one map `KanbanBoard`/`useGdsKanbanOrientation` and `DiscoveryShell` resolve against). Consumers building custom responsive chrome should import it rather than hard-coding pixel breakpoints. In a client component, `useGdsBreakpoint(alias)` answers whether the viewport reaches `theme.breakpoints[alias]`, so it follows a theme that moves a breakpoint.

### Height classes

| Height class | Viewport height | Typical case |
|---|---|---|
| `short` | at most 31.25em (~500px) | a phone held sideways, a window squeezed by the keyboard |
| `regular` | between | most screens |
| `tall` | at least 50em (~800px) | tablets and desktop windows |

`useGdsViewportHeight()` returns the class in a client component; the server render and the first client render return `regular`. The two boundaries are exported as `gdsHeightBreakpointByAlias`. CSS media queries cannot read custom properties, so a stylesheet writes the value: `@media (max-height: 31.25em)`.

The class follows the page's height, so it can change while the phone keyboard is open. To react to the keyboard itself, use `useGdsKeyboard()` ([policy](PWA_VIEWPORT_POLICY.md#on-screen-keyboard)).

### Layout classes

Width and height classes describe one side of the screen. A layout class answers how much fits side by side.

| Layout class | Matches | Typical device |
|---|---|---|
| `stack` | neither of the others | a phone held upright |
| `split` | 36em (`xs`) wide, or 30em wide in landscape | a phone held sideways, a tablet held upright |
| `full` | 75em (`lg`) wide, or 62em (`md`) wide in landscape and not `short` | a tablet held sideways, a desktop |

- 30em lies between phones: every phone held upright is narrower, also when its keyboard makes the page wider than high, and every phone held sideways is wider.
- A `short` screen stays `split` up to `lg`, so a large phone held sideways gets no side bar.
- The widths are in em. A larger font in the browser settings moves a screen to a smaller class.
- A theme that moves a breakpoint does not move them, because a stylesheet cannot read the theme.

`useGdsLayoutClass()` returns the class for behaviour; the server render and hydration return `stack`. To place parts of a page use the components below, which the stylesheet arranges from the first paint. `gdsLayoutClassQuery` holds the two media queries for a stylesheet of your own.

### Pointer and orientation

| Hook | Returns | On the server and the first client render |
|---|---|---|
| `useGdsPointer()` | `coarse` (finger) or `fine` (mouse, trackpad, pen) | `fine` |
| `useGdsOrientation()` | `portrait` or `landscape` | `portrait` |

A device with a touch screen and a mouse can report `fine`: keep tap targets at full size either way. An on-screen keyboard can turn `portrait` into `landscape`; for a phone held sideways check the height class too.

### Rows, fields and panes

Three least sizes and a side rail width have a token. Use it when a row or pane must stay readable on a small screen or with large text.

| Need | Use |
|---|---|
| Text beside buttons that takes its own row when it gets narrow | `<Text flex={1} miw="var(--gds-layout-wrap-basis)">` in a `Group` that wraps |
| A block that grows from a minimum width in a wrapping row, for the text of a note beside its buttons | `<GdsStack grow basis="wrap">` in a `GdsInline` or `GdsCluster` |
| A side rail on an upright tablet that leaves room for the content | `w="var(--gds-layout-side-rail-width-compact)"`; from `lg` up use `--gds-layout-side-rail-width` |
| Fields in a row that wrap before they are too narrow to read | `flex={1} miw="var(--gds-layout-field-min-width)"` on each field, in a `Group` that wraps |
| A scrolling pane that fills the screen and stays usable on a short one | `useGdsViewportFill({ minHeight: 'var(--gds-layout-pane-min-height)' })`, with the returned `style` on the pane |

They grow with the text size, up to the container, the visible viewport or, for the rail, 30% of its width.

Do not add device widths (390, 500, 800, 1024px). Use the width classes above: `xs` or `md`, `lg`.

## Screens use the whole display

A screen of an app fills the width and the height it gets. Spare width gets another column, never an empty margin. Portrait and landscape are designed separately.

| | `stack` | `split` | `full` |
|---|---|---|---|
| Navigation | bottom bar | icon rail | side bar |
| Chat | conversation | list, conversation | list, conversation, details |
| Tasks | list | board of three columns | board, opened task |
| Projects | list | list, project | list, project, information |
| Settings, help | sections on top, one column | section list, one or two columns of cards | section list, three or more columns |
| Sign-in, questionnaire | one column | explanation, form | explanation, form |

```tsx
<DiscoveryShell navigation="adaptive" contentLayout="anchored" shellPadding={0} sidebar={navigation}>
  <GdsPaneLayout
    view={view}
    onViewChange={setView}
    list={{ label: 'Conversations', content: <Conversations onOpen={() => setView('content')} /> }}
    label="Conversation"
    info={{ label: 'Details', content: <Details /> }}
  >
    <GdsPaneButton to="list">Conversations</GdsPaneButton>
    <Conversation />
  </GdsPaneLayout>
</DiscoveryShell>
```

- `view` is the pane the reader is in. On `stack` it is the only one. On `split` the list stays, and the other column shows the information for `view="info"` and the content otherwise. On `full` all panes show.
- Use `GdsPaneButton` for the way back to the list and the way to the details. It is hidden while the pane it goes to is on screen, so no Back button shows beside the list. To leave out something else beside the list, read `listVisible` from `useGdsPanes()`.
- Each pane scrolls on its own and stays mounted, so its scroll position, a draft and the focus survive when the device turns.
- A narrow container or enlarged text shows fewer panes than the class allows: two panes need 28rem, three need 44rem.
- Give a board `columnSizing="fit"` and `fillHeight`: it shows as many whole columns as are readable in the width its pane leaves, and the scrollbar to the others stays on screen.
- A page of sections of cards, such as settings or help, is a `GdsPaneLayout variant="sections"` with a `GdsTabNav` as its list. See [the example](#sections-of-cards).
- A sign-in page is an `AuthShell` with an `explanation`. A questionnaire or another multi-step flow is a `GdsEntryLayout`. See [the example](#explanation-and-form).
- Keep a readable line by giving the width to another pane. Only pages of reading text, such as an article, hold their text in a `GdsContainer`.
- Put Settings in a `SidebarNavSection pushToBottom`. It is the last item of the bottom bar, and at the bottom of the rail and the side bar.
- Give every item of an adaptive navigation an `icon`: the rail shows it alone, and an item without one keeps its label there.

### Sections of cards

```tsx
<GdsPaneLayout
  variant="sections"
  contentKey={section}
  label="Settings"
  list={{ label: 'Sections', content: <GdsTabNav ariaLabel="Settings" activeHref={pathname} linkComponent={Link} items={sections} /> }}
>
  <GdsGrid columns="auto-fit" minColumnWidth="card">{cards}</GdsGrid>
</GdsPaneLayout>
```

- On `stack` the sections are a row of tabs above the cards. Otherwise they are a column beside them. `--gds-layout-section-list-width` is used for the width of that column.
- `GdsGrid columns="auto-fit" minColumnWidth="card"` shows one more column wherever it fits, and the cards share the rest of the width. The theme token `--gds-layout-card-min-width` is used for the least width of a card. A section with a single card stretches it across the width: join such a section with another.
- Every section has the same width. Room for the scrollbar is kept, also in a section that does not scroll.
- Give each section its own address. Pass its id as `contentKey`, so it opens at its top.

### Explanation and form

```tsx
<AuthShell title="Sign in" explanation={<Benefits />} safeArea="all">{form}</AuthShell>

<GdsEntryLayout component="main" safeArea="all" explanation={<><PageTitle>Your plan</PageTitle><BodyText>Three questions.</BodyText></>}>
  <GdsWizardStepper steps={steps} activeStep={step} onStepChange={setStep} titleOrder={2} focusTitle>{fields}</GdsWizardStepper>
</GdsEntryLayout>
```

- The explanation comes first in reading and focus order in both arrangements. On an upright phone it is above the form, so keep it to a few lines.
- Two columns need 34rem; enlarged text below that gets one.
- In an app shell use `height="parent"`, with `contentLayout="anchored"` and `shellPadding={0}` on the `DiscoveryShell`.

`verify:adaptive-layout-runtime` checks the shell and the panes on phones, a tablet and a desktop: placement, no unused width or height around the panes, scrolling, turning the device, focus, right to left, safe areas and text at 200%, and that a `columnSizing="fit"` board shows whole columns only. It also checks the number and width of the card columns, that switching sections keeps the width, and that a sign-in form and a questionnaire of two fields fit a phone held sideways. `verify:screen-fit-runtime` checks that these layouts leave no part of the screen unused.

Both check the layouts of GDS. Run `runGdsScreenFitGate` from `@sovereignsquad/gds-a11y` on your own pages: it reports empty strips, content narrower than its room, empty columns, and empty height while something scrolls. [Screen fit](../A11Y_CI_PACKAGE.md#screen-fit) has the rules and what it allows. It does not check that a page follows the table. To see the layouts on your own device, open the [full-screen workspace](https://sovereignsquad.github.io/general-design-system/live-proofs/full-screen-workspace) or the [full-screen sign-in](https://sovereignsquad.github.io/general-design-system/live-proofs/full-screen-sign-in).

## Anything held at the bottom

Anything that must always be reachable at the bottom of a screen, such as a message box or a bottom bar, is held there by layout as one block, and only the content above it scrolls.

```tsx
<DiscoveryShell contentLayout="anchored" phoneNavigation="bottom-bar" sidebar={navigation}>
  <GdsAnchoredLayout bottom={<GdsChatComposer value={text} onChange={setText} onSend={send} />}>
    <GdsMessageThread ariaLabel="Messages" selfId={me} messages={messages} height="100%" />
  </GdsAnchoredLayout>
</DiscoveryShell>
```

- Do not size the content with a measured height, `useGdsViewportFill`, or `calc()` over the header and bar sizes.
- Do not fix a message box to the viewport with your own styles.
- Do not add your own keyboard listeners. The phone keyboard is the one case that is measured, and the shell does it ([policy](PWA_VIEWPORT_POLICY.md#on-screen-keyboard)).
- Do not lay a button over the messages. `GdsMessageThread` and `GdsAnchoredLayout` give the way back its own row.

The header, the content and the bottom bar of an anchored shell are fixed to the screen, so a page that iOS leaves scrolled after the keyboard closes moves none of them. The page has nothing to scroll to, and the shell returns it to the top unless a text field has the focus, the page is pinch-zoomed, or the page holds more than the shell.

`verify:anchored-layout-runtime` checks this on a phone upright and sideways, a tablet and a desktop. To try it on your own device, open the [full-screen chat](https://sovereignsquad.github.io/general-design-system/live-proofs/full-screen-chat).

## One page gutter

One gutter stands between the screen and the content of a page, however its containers are nested. `styles.css` does this for `Container` and `GdsContainer`:

- In the main area of `DiscoveryShell`, `DocsShell` and `AppShell` a container adds only what the padding of the shell leaves of `--gds-space-page-gutter`. With the default theme and `shellPadding` that is nothing.
- A container inside another container adds nothing.
- A container outside a padded shell, as in `PublicShell`, keeps its gutter. So does one in a `Card` or `Paper`, in a `GdsBleed`, or in an element with an inline background, such as `bg`.
- A `px` of your own applies. Below 48em a responsive one does not on a container directly inside another.

Where a ground of your own comes from a class, set `--gds-container-gutter: initial` on it, or give the container a `px`. `GdsBleed` and `PageBand` reach both edges. `verify:screen-fit-runtime` checks the gutter.

## Per-screen-size best practices

### `compact` (phones, portrait / small windows)
- One primary column; stack, don't shrink. Use `GdsStack`/`GdsGrid` reflow, never horizontal scrolling of primary content (WCAG 1.4.10 Reflow).
- Primary destinations stay reachable without a hidden-drawer-only pattern (see the mobile-navigation contract in `COMPONENTS_AND_PATTERNS.md`).
- Keep focused text inputs ≥ 16px so mobile browsers don't force-zoom (guarded by default — see `PWA_VIEWPORT_POLICY.md` and `verify:input-zoom-guard-runtime`).
- Prefer bottom-anchored primary actions and sticky action bars; keep tap targets comfortably large.
- Nesting does not compound insets (#982). In `@sovereignsquad/gds-theme/styles.css`, below 48em:
  - a `Container` directly inside a `Container` adds no inline padding, even with a responsive `px`;
  - a `SectionPanel` inside a `SectionPanel` drops its side padding and border, and keeps its heading and divider.
- `DocsShell`'s content container does not pad on phones, because the shell's main area already does.
- Text wraps whole words (`overflow-wrap: break-word`). A word breaks only when it is longer than its line. Inline code moves to the next line as a unit.
- A child of a `Stack` or a non-growing `Group` is never wider than its container.
- Lay pairs out with `GdsGrid columns="auto-fit" minColumnWidth=…` so they stack when the container is narrow, whatever the viewport. A side-by-side `Group grow` does not stack.
- Wrap a table in `GdsTableScrollContainer`, so a wide table scrolls inside its card instead of widening the page. The scroll region is focusable and named, so it can be scrolled from the keyboard.
- `verify:word-wrap-runtime` fails a build in which any route breaks a word that would have fitted its line, at 390px or 320px. `verify:viewport-reachability-runtime` fails on sideways page scroll, in English and in German. `verify:rendering-runtime` sweeps every route at 390px and 1280px in both schemes. It measures a page once no font is loading and every element keeps its size, and fails a page that does not settle within five seconds. It also fails on mixed heading styles within one scope, a heading that looks like body text, a scroll container that overflows by 8px or less, and a scroll region keyboard users cannot reach.

### `medium` (phones landscape, small tablets)
- Show the list beside its content, and the explanation beside a form ([layouts](#screens-use-the-whole-display)).
- Multi-column surfaces (Kanban, data views) switch on here via the governed orientation hooks — horizontal scrolling is acceptable for *secondary* rails (a Kanban board), never for primary reading content.

### `expanded` (tablets, split-screen desktop)
- The **list-detail** and **supporting-pane** templates become primary (see [Canonical layout templates](#canonical-layout-templates)).
- Persistent navigation at the side rather than a drawer: `DiscoveryShell navigation="adaptive"` shows a rail or a side bar.

### `large` / `xlarge` (laptops, desktops, TV/kiosk)
- Use the extra space for supporting panes, not for margins or larger fonts. Line length stays readable because the panes share the width; only reading pages, such as articles, cap it with a `GdsContainer`. On TV/kiosk, increase hit-target and focus-ring sizes and assume a 10-foot / touch context; keep keyboard/remote focus order deterministic.
- Avoid hover-only affordances (kiosk/touch and TV remotes have no hover).

## Canonical layout templates

Compose these from shipped primitives instead of bespoke page scaffolds:

- **List-detail** — `GdsPaneLayout` with the list, the content and optional information, by layout class ([layouts](#screens-use-the-whole-display)). Use `DetailProfileShell` for the detail side. `GdsSplit` and `GdsSidebar` suit two columns in a page that scrolls as one.
- **Supporting pane** — a primary content column plus a secondary pane (filters, metadata, activity) via `GdsSidebar`/`SectionPanel`; the supporting pane moves below primary content at `compact`.
- **Operational shell** — `AppShell` (from `@sovereignsquad/gds-admin`) provides the header/nav/main structure with a collapsible rail across size classes.

## Scope decisions

These are engineering **recommendations** (the roadmap owner may override); each is stated explicitly so there is no implicit gap.

### PWA — *partial build (delivered)*
GDS ships the thin, standards-based PWA pieces and no app framework: the viewport/zoom policy + helper (`getGdsPwaViewportMetaContent`, the `app-shell-fixed` exception lane), plus the #458 thin build below.
- **Delivered (#458):** a web-app-manifest generator (`getGdsWebAppManifest`), `display-mode: standalone` detection (`useGdsStandaloneDisplayMode`), and `env(safe-area-inset-*)` safe-area tokens (`gdsSafeAreaInset` + the `--gds-safe-area-inset-*` custom properties). See [`PWA_VIEWPORT_POLICY.md`](PWA_VIEWPORT_POLICY.md#pwa-thin-build-helpers-458).
- **Documented non-goal:** service-worker/offline caching strategy and an install-prompt UX framework — these are application-architecture concerns that belong to the consuming app, not a component library. GDS documents the integration point rather than owning the runtime.

### Multi-screen — *documented non-goal (recommended), with one exception*
GDS is single-viewport-responsive. **Recommendation:**
- **Non-goal:** multi-monitor / multi-window orchestration and the Window Management API — these are application/OS concerns with no component-library surface; GDS will not add them.
- **Decided — do not build yet (#459):** foldable / dual-screen support via CSS `viewport-segments` + a size-class extension is **deferred**. A single-window fold reads as a normal responsive size-class boundary today, and committing a token/size-class surface now would gate GDS on an unstable, narrowly-supported spec. **Re-evaluation trigger:** revisit when `viewport-segments` (or `env(viewport-segment-*)`) reaches baseline support across the browsers in `compatibility.matrix.json`, then file a fresh issue for an additive `folded`/`spanned` size class. Full rationale in [`CASE_STUDIES_BY_SCREEN.md`](CASE_STUDIES_BY_SCREEN.md#foldable--dual-screen--recorded-decision-do-not-build-yet).

### Per-screen case studies — *delivered (#459)*
Current migration/adoption case studies are joined by **screen-organized** ones — a list-detail admin, a public discovery surface, and a kiosk/large-screen lane, each composed from the canonical layout templates and walked across the named size classes — in [`CASE_STUDIES_BY_SCREEN.md`](CASE_STUDIES_BY_SCREEN.md).

### Guidance & community — *incremental build*
Do/don't visual pairs, a recipes/templates gallery, wider prose-doc localization, and a public support channel are worthwhile but each is its own effort. The `request-feature` route already exists as the intake seed. These remain tracked under the parent epic (#440) and are decomposed as picked up.

## Child issues filed

Per the epic's "split into child issues as each is picked up" guidance, the concrete **build** decisions above are filed as their own tracked issues:

- **#457** — consolidate the duplicated `breakpointByAlias` into one shared size-class token. ✅ **Delivered** as the exported `gdsBreakpointByAlias` (see [Single source of truth](#named-size-classes) above).
- **#458** — PWA thin build: web-app-manifest helper, `display-mode: standalone` detection, and `env(safe-area-inset-*)` safe-area tokens (with service-worker/offline and install-prompt UX kept as explicit non-goals). ✅ **Delivered** as `getGdsWebAppManifest`, `useGdsStandaloneDisplayMode`, and `gdsSafeAreaInset` (see [`PWA_VIEWPORT_POLICY.md`](PWA_VIEWPORT_POLICY.md#pwa-thin-build-helpers-458)).
- **#459** — screen-organized case studies + a foldable/dual-screen (`viewport-segments`) exploration. ✅ **Delivered** in [`CASE_STUDIES_BY_SCREEN.md`](CASE_STUDIES_BY_SCREEN.md); foldable decision recorded: **defer**, re-evaluate when `viewport-segments` reaches baseline browser support.

This document is the standing decision record those issues resolve against; update it when a decision changes.
