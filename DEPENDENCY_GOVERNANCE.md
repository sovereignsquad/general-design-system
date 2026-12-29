# Dependency Governance

Status: Active SSOT
Version: 7.14.0
Last updated: 2026-10-01

GDS is dependency-governed, not dependency-free. React, Mantine, and Tabler are accepted only behind GDS-owned contracts and release gates.

Scope: which dependencies GDS accepts and the contracts around them. The advisory policy that `npm run audit:dependencies` enforces is in [DEPENDENCY_AUDIT.md](DEPENDENCY_AUDIT.md).

## Dependency Classes

| Class | Packages | Public authority | Consumer rule |
|---|---|---|---|
| Platform | `react`, `react-dom` | Required React runtime foundation | Consumers install compatible peers directly |
| Primitive engine | `@mantine/core`, `@mantine/hooks`, `@mantine/modals`, `@mantine/notifications`, `@mantine/dates`, `dayjs` | GDS implementation engine for accessible primitives, overlays, forms, layout, theme runtime, and date/time input | Consumers use GDS exports, including the sanctioned passthroughs. A direct `@mantine/core` import is not allowed in any consumer (see [Mantine boundary](#mantine-boundary)). `@mantine/dates` and `dayjs` are peer dependencies (not regular dependencies) like the rest of this class, since `@mantine/dates` shares the same single-Mantine-instance context requirement as `@mantine/core`, and `dayjs` must be a single shared instance across the host app for locale/plugin configuration to apply consistently |
| Asset | `@tabler/icons-react` | Internal icon source behind semantic GDS icon APIs | Consumers use `GdsIcon`, `GdsIcons`, or semantic actions instead of direct Tabler imports |
| Interaction engine | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | Internal pointer/touch/keyboard drag-and-drop engine for `KanbanBoard`'s opt-in `enableDrag` interaction | Fully encapsulated inside `KanbanBoard.client.tsx` — never a public GDS export or a consumer-facing import |
| Content engine | `@tiptap/core`, `@tiptap/pm`, `@tiptap/react`, `@tiptap/starter-kit` | Internal rich-text editing engine for `GdsRichTextEditor` | Fully encapsulated inside `GdsRichTextEditor.client.tsx` — never a public GDS export or a consumer-facing import; consumers get/set HTML strings through `GdsRichTextEditor`'s props only, never Tiptap's `Editor`/extension APIs directly |
| Tooling | `eslint`, `typescript`, `vite`, `vitest`, `tsup`, compatibility/audit tooling | Build, validation, docs, and compliance only | Tooling does not become runtime UI authority |

## Replacement Triggers

A dependency replacement or package-native rewrite is justified only when at least one trigger is concrete and documented:

- unresolved production accessibility defect
- unsupported React/Mantine compatibility line
- security advisory affecting production runtime with no acceptable mitigation
- unacceptable bundle or performance cost measured in a release report
- abandoned dependency or incompatible license change
- repeated consumer issues proving a missing GDS contract

Preference alone is not a replacement trigger.

## Public API Boundary

Consumers build against GDS exports. API reference entries classify each export by:

- `canonical`: stable product-facing GDS contract
- `support-api`: helper, hook, registry, or utility that supports a canonical contract
- `compatibility`: retained migration surface with preferred replacement guidance
- `internal-risk`: published but not recommended as product UI authority

Dependency boundaries are also classified:

- `gds-contract`
- `mantine-backed`
- `tabler-backed`
- `tooling`

## Import Boundary

`@mantine/core` follows [Mantine boundary](#mantine-boundary), which applies to every consumer.

The other dependency UI packages follow the same rule: consumers use the GDS export.

- `@mantine/hooks`: `useGdsBreakpoint` and `useGdsReducedMotion` replace `useMediaQuery` and `useReducedMotion`. The other hooks render nothing and stay allowed.
- `@mantine/form`, `@mantine/modals`, `@mantine/notifications`, `@mantine/dates` and `@mantine/dropzone`: the GDS form, dialog, toast, date and upload parts.
- `@tabler/icons-react` and every other icon library: `GdsIcon` and `GdsIcons`.

`gds-compliance check` reports a direct import of a name GDS replaces as an error and names the replacement (`MANTINE_PARTS` and `TABLER_PARTS` in `packages/gds-compliance/gds-parts.js`). A name GDS has no part for is the warning `strict.import.no-gds-part`: open a GDS issue. No manifest entry allows an import ([Full Alignment Rule](GOVERNANCE_AND_ADOPTION.md#full-alignment-rule)).

## Mantine boundary

This section is the canonical rule for using Mantine components in a consumer. Other documents link here.

### Sanctioned passthroughs

`packages/gds-core/src/GdsPrimitives.tsx` re-exports a fixed set of `@mantine/core` components, and their `*Props` types, unchanged. Those names are GDS exports. The file is the list; this document does not copy it.

- Import them from `@sovereignsquad/gds` or `@sovereignsquad/gds-core`, root or `/client` entry, never from `@mantine/core`. Type-only imports (`SelectProps` and the other `*Props` types) come from the same entry.
- Use the root or `/client` entry from client components. The `/server` entry also re-exports the passthroughs; this document does not designate `/server` for interactive passthroughs such as `Modal`, `Tabs` or `Select`. Interactive passthroughs are client components; a Server Component may render one from `/server`, but cannot pass it function props.
- A passthrough has Mantine's behaviour only. Where a GDS component carries a contract for the same job, use it:
  - `SemanticButton` rather than `Button` for an action with a vocabulary entry (its label resolves from the semantic `action` id)
  - `InlineAlert` rather than a hand-built alert (`role="alert"` for errors, `role="status"` otherwise, live region from `getGdsNotificationLivePolicy`)
  - `FormField` to give an input its label, description and error text
  - `SearchableSelect` (`@sovereignsquad/gds-core`) or `AdminSelect` (`@sovereignsquad/gds-admin`) as the governed selects; the `Select` and `MultiSelect` passthroughs stay allowed
  - `SidebarNavItem` (sets `aria-current="page"` when `active`) or `SemanticNavLink` (`@sovereignsquad/gds-admin`) for navigation links
- The passthrough set changes only through a [DEPRECATIONS_AND_MIGRATIONS.md](DEPRECATIONS_AND_MIGRATIONS.md) entry. Removing a name is a breaking change ([docs/PUBLIC_TYPE_BOUNDARY.md](docs/PUBLIC_TYPE_BOUNDARY.md)).

### Mantine style props

Mantine style props (`c`, `p*`, `m*`, `variant`, `color`, `size`, `radius` and the rest) work on the passthroughs, because the passthroughs are Mantine components. GDS-owned components accept only the props their own types declare; for example, the typography roles take `lineClamp` and `ta` but no `c`, `size`, `fw`, `lh` or `truncate`. Using a style prop is not permission to import `@mantine/core`.

### Direct `@mantine/core` imports

A direct `@mantine/core` import is not allowed in any consumer ([Full Alignment Rule](GOVERNANCE_AND_ADOPTION.md#full-alignment-rule)).

A consumer-side barrel that re-exports `@mantine/core` components under a GDS-looking path (for example `components/gds/Primitives.tsx`) is a local adapter, not a GDS entry. Declare it in `localAdapters` and point every name GDS re-exports at the GDS entry instead.

Enforcement:

- `gds-compliance check` always reports `strict.import.mantine-core`, for named, default, namespace and re-export forms, `require()` and dynamic `import()`. Type-only imports render nothing and are not reported.
- `strict.import.mantine-styles` reports a Mantine stylesheet imported in script or CSS.
- `strict.local-gds-adapter` reports any file whose path contains `components/gds/` and that is not declared in `localAdapters`.
- `@sovereignsquad/gds-eslint-config` does not cover `@mantine/core`.

Scope: this rule covers `@mantine/core` component imports. Mantine stylesheets are a separate rule: the GDS stylesheet (`@sovereignsquad/gds/styles.css`, or `@sovereignsquad/gds-theme/styles.css` for split installs) already imports Mantine's core and notifications sheets, so a consumer does not import them directly ([INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), section 3). The other Mantine packages follow [Import Boundary](#import-boundary).

### Replacements for names GDS does not re-export

| `@mantine/core` name | GDS export | Notes |
|---|---|---|
| `Alert` | `InlineAlert` | Live-region role and `aria-live` from `getGdsNotificationLivePolicy`. |
| `AspectRatio` | `GdsMediaFrame` (`aspectRatio` token), `MediaWithFallback` (`ratio`) | |
| `Avatar` | `GdsGeneratedAvatar` | Photo from `src`, with an initials mark derived from `name` while there is no photo or it fails to load. Exported from the root entries only (`@sovereignsquad/gds`, `@sovereignsquad/gds-core`). |
| `Burger` | No standalone export | `DiscoveryShell` and `DocsShell` render their own labelled navigation toggle. |
| `Card` | `ListingCard`, `SectionPanel`, `InfoCard` (`@sovereignsquad/gds-admin`) | |
| `ColorSchemeScript` | `getGdsAppearanceScript` (`@sovereignsquad/gds-theme/server`) | Returns the text of the inline `<head>` script; the Next.js layout in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) shows it. |
| `Drawer` | `GdsDrawer`, `AdminDetailDrawer` (`@sovereignsquad/gds-admin`) | Outside an `OverlayManagerProvider`, `GdsDrawer` works standalone (focus trap, escape and outside-click policy) with a development warning; stacking, the overlay registry and close blocking need the provider. |
| `FileInput` | `MediaField`, `UploadDropzone`, `AdminFileUpload` (`@sovereignsquad/gds-admin`) | |
| `Grid` | `GdsGrid`, or the `SimpleGrid` passthrough | |
| `Image` | `MediaWithFallback`, `GdsMediaFrame` | `MediaWithFallback` requires `alt` and renders a fallback when the image fails. |
| `NavLink` | `SidebarNavItem`, `SemanticNavLink` (`@sovereignsquad/gds-admin`) | |
| `Paper` | `SectionPanel` | |
| `Skeleton` | `GdsSkeleton` | `StateBlock` with `variant="loading"` covers a whole loading state. |
| `Text` | `BodyText`, `MetadataText`, `LabelText`, `InlineText` | These take `children`, `id`, `className`, `role` and `component`. `BodyText`, `MetadataText` and `LabelText` also take `lineClamp` (1 to 6 lines; `lineClamp={1}` replaces `truncate`) and `ta` (`start`, `center`, `end`). Size, weight, colour and line height belong to the role and have no prop. |
| `Title` | `PageTitle`, `SectionTitle`, `CardTitle` | `order` sets the heading level (defaults 1, 2 and 3); there is no `size` prop. |
| `UnstyledButton` | `SemanticButton`, `Button`, `ActionIcon` | No GDS export removes the button's look. |

Exports without a package named come from `@sovereignsquad/gds-core`; every export in the table is also available from `@sovereignsquad/gds`. `packages/gds-compliance/gds-parts.test.js` checks this table against the check and the package exports.

## Operational Gates

Required release evidence:

- `npm run verify:references`
- `npm run audit:dependencies`
- `npm run verify:mantine`
- `npm run verify:release`

The dependency-risk report separates workspace packages from third-party runtime peers, dev tooling, optional native bindings, and accepted advisories.
