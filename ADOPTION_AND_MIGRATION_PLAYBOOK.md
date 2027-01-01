# Adoption & Migration Playbook

Status: Active SSOT
Version: 7.21.0
Last updated: 2026-10-01

This playbook defines the canonical path for adopting GDS through direct package consumption and for migrating repos away from local mirrored adapters or legacy UI systems.

## 1. Target End State

Every governed consumer should converge on this shape:

1. install `@sovereignsquad/gds-theme`, `@sovereignsquad/gds-core`, `@sovereignsquad/gds-admin`, and governance packages from a registry
2. import `@sovereignsquad/gds/styles.css` (split-package installs: `@sovereignsquad/gds-theme/styles.css`) once, before app styles, and mount `GdsProvider` once at the application root. The provider does not load the stylesheet, and the stylesheet already includes Mantine's core and notifications sheets, so the app does not import those separately ([INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), section 3)
3. consume shared contracts through documented `server` and `client` entrypoints
4. keep local adapters narrow, temporary, and machine-declared in `gds-adoption.json`
5. validate adoption through build, test, codemods where applicable, and `gds-compliance`

A product that cannot import the packages follows [Runtime-constrained mirror](#runtime-constrained-mirror) instead.

## 2. Adoption Profiles

### Package-first greenfield

Use when the product has little or no existing UI system.

Execution:
1. install packages
2. import `@sovereignsquad/gds/styles.css` once, then wire root provider and theme through one approved lane (`gdsTheme`, shipped public preset, or `createPublicBrandTheme(...)`)
3. choose shell, page-header, state-block, card, and action contracts
4. add `gds-adoption.json`
5. enable shared lint/gds-compliance in CI

### Mirrored-local transition

Use when the product can import the GDS packages and already mirrors GDS contracts locally because registry or release readiness was not available earlier. A product that can never import the packages uses [Runtime-constrained mirror](#runtime-constrained-mirror) instead.

Execution:
1. record all local mirrored contracts in `gds-adoption.json`
2. replace one mirrored contract family at a time with direct `@sovereignsquad/gds-*` consumption
3. delete the local mirror only after build, test, and route verification pass
4. remove temporary import aliases and sibling-repo assumptions
5. use the reference codemods for safe mechanical rewrites before touching bespoke cases manually

### Runtime-constrained mirror

Use when the product renders its pages outside `GdsProvider` and can never import the GDS packages at runtime, for example a server-rendered Python app. [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider", states what GDS ships for such a consumer and which contracts still bind it. This profile covers the one thing such a consumer may mirror: token values.

Requirements:
1. Record the mirror as an `approvedExceptions` entry with `category: "runtime-constraint"`, a narrow `scope`, `owner`, `reviewDate`, and an `exitCondition` that retires the mirror once GDS publishes a stylesheet the app can load without a bundler.
2. Declare the mirror file in `localAdapters` with `status: "exception"`, inside that exception's `scope`.
3. Generate the values in a Node build step; never type them. The step calls `getGdsVibeThemeCssVariables(presetId, colorScheme)` from `@sovereignsquad/gds-theme/server` for one named preset and writes the mirror file. That entry imports `@mantine/core` and `react` when it loads, so the build step installs them next to `@sovereignsquad/gds-theme`. These are build-time dependencies only: do not list `@sovereignsquad/gds-*` packages as runtime dependencies, and omit `supportedEntryPoints` from the manifest or declare it as `[]`.
4. Generate both colour schemes from the same preset, or declare the one scheme the app renders. Never combine values from different presets or pick values per scheme by hand.
5. Some returned values reference `var(--mantine-*)`; the density and radius steps, for example, are `calc(… * var(--mantine-scale))`. They do not resolve in a document that loads no Mantine stylesheet. The generator handles each such value explicitly and never replaces it with a hand-picked literal.
6. Do not re-declare a GDS-owned `--gds-*` name with any value other than the preset's generated value.
7. A third-party runtime that takes a theme map instead of CSS (for example a Gradio theme) reads from the same generated output, never from a second hand-typed palette.
8. Mirrored markup meets the same accessibility contracts as GDS components: the consumer duties in [docs/ACCESSIBILITY_PER_COMPONENT.md](docs/ACCESSIBILITY_PER_COMPONENT.md) and the rules in [docs/ACCESSIBILITY_FLOOR.md](docs/ACCESSIBILITY_FLOOR.md). A disclosure or navigation toggle is a `<button>` that exposes its state with `aria-expanded` and names the region it controls with `aria-controls`. A checkbox-driven CSS toggle does not conform.
9. Where the app has a Node toolchain, scan every served route with `runGdsAxeScan` ([A11Y_CI_PACKAGE.md](A11Y_CI_PACKAGE.md)). It reports axe violations only; keyboard order needs `expectGdsTabOrder`, and the `control-height-min-target` floor needs a test of its own.

`gds-compliance` reads only JavaScript and TypeScript files ([COMPLIANCE_TOOLKIT.md, "Scanner scope"](COMPLIANCE_TOOLKIT.md#scanner-scope)). The generator script must therefore be inside the exception's `scope`: a scope that lists only the generated stylesheet fails `exception-scope-no-matches`. The scanner never reads the mirror's CSS or the app's templates.

Manifest entries for this profile:

```json
{
  "localAdapters": [
    { "contract": "getGdsVibeThemeCssVariables", "path": "static/gds-tokens.css", "status": "exception" }
  ],
  "approvedExceptions": [
    {
      "surface": "Generated GDS token mirror",
      "category": "runtime-constraint",
      "scope": ["scripts/generate-gds-tokens.mjs", "static/gds-tokens.css"],
      "reason": "Pages are rendered by a non-React server and cannot import the GDS packages.",
      "allowedImplementation": ["static/gds-tokens.css generated by scripts/generate-gds-tokens.mjs from one named preset and colour scheme"],
      "mustStillUse": ["Consumer duties in docs/ACCESSIBILITY_PER_COMPONENT.md", "control-height-min-target"],
      "mustNotDo": ["Hand-edit generated values", "Re-declare --gds-* names with non-preset values", "Keep a second hand-typed palette for another runtime"],
      "a11yRequirements": ["Disclosure and navigation toggles are buttons with aria-expanded and aria-controls", "Every control has an accessible name"],
      "testingRequirements": ["runGdsAxeScan on every served route", "Generator check fails when the generated file differs from the committed one"],
      "observabilityRequirements": ["The generated file records the preset id, colour scheme and GDS version"],
      "owner": "platform-ui",
      "reviewDate": "2026-12-31",
      "exitCondition": "Retire the mirror when GDS publishes a stylesheet the app can load without a bundler.",
      "status": "approved"
    }
  ]
}
```

### Legacy migration

Use when the product still has a prior design/token/component authority.

Execution:
1. freeze legacy UI expansion
2. import `@sovereignsquad/gds/styles.css` once and establish `GdsProvider` and theme ownership
3. migrate one governed surface family at a time in this order: shell -> navigation -> actions -> listing -> detail -> embeds
4. record exceptions narrowly
5. delete legacy primitives and token sources

## 3. Next.js App Router Contract

### Server files

Use server-safe entrypoints for layouts, metadata builders, and non-interactive composition.

```tsx
import { gdsTheme } from '@sovereignsquad/gds-theme/server';
import { BrowseSurface, DocsPageShell, EditorialCard } from '@sovereignsquad/gds-core/server';
```

### Client files

Use client entrypoints for providers and interactive widgets.

```tsx
'use client';

import { GdsProvider } from '@sovereignsquad/gds-theme/client';
import { ThemeToggle } from '@sovereignsquad/gds-core/client';
import { AppShell } from '@sovereignsquad/gds-admin/client';
```

### Root bootstrap

`app/layout.tsx` should own:
- the single `@sovereignsquad/gds/styles.css` import, before app styles
- `ColorSchemeScript`, imported from `@mantine/core` because GDS has no export for it ([DEPENDENCY_GOVERNANCE.md, "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary))
- root `lang`
- root `dir`

`app/providers.tsx` should be the only required client boundary for the shared provider.

Theme ownership rule:

- use shipped theme lanes first
- use `createPublicBrandTheme(...)` when a branded public product needs governed overrides
- do not keep a consumer-local `extendGdsTheme(...)` branding layer as the long-term adopter path

## 4. Vite / SPA Contract

Single-runtime apps may consume `@sovereignsquad/gds-*/client` directly for interactive surfaces. Import `@sovereignsquad/gds-theme/styles.css` once in the entry file, keep the provider at the top of the tree, and avoid local theme forks.

## 5. Migration Algorithm

```ts
async function migrateConsumerRepo() {
  freezeLegacyUI();
  importGdsStylesheetOnce();
  addGdsProviderAtRoot();
  declareAdoptionManifest();
  runReferenceCodemods();
  replaceOneSurfaceFamilyAtATime();
  runBuildAndCompliance();
  deleteRetiredAdapters();
}
```

Reference codemods currently available:

- `node scripts/codemods/run-codemod.mjs discovery-shell ./src`
- `node scripts/codemods/run-codemod.mjs action-bar ./src`
- `node scripts/codemods/run-codemod.mjs listing-card ./src`
- `node scripts/codemods/run-codemod.mjs mantine-imports ./src`
- `node scripts/codemods/run-codemod.mjs tabler-icons ./src`
- `node scripts/codemods/run-codemod.mjs raw-controls ./src`
- `node scripts/codemods/run-codemod.mjs inline-styles ./src`
- `node scripts/codemods/run-codemod.mjs alerts-confirms ./src`
- `node scripts/codemods/run-codemod.mjs tables ./src`

Codemod governance contract:

- dry-run is the default; pass `--write` only after reviewing the `GdsCodemodResult`
- every run emits transformed, skipped, manual follow-up, failed-transform, and exception-stub counts
- supported patches are idempotent and preserve accessibility attributes for labelled raw controls
- unsupported inline styles, browser alerts/confirms, raw tables, unknown icons, and custom action groups must become manual follow-ups with owner and expiry metadata, not silent bypasses
- generated exception stubs are not blanket approval; they are the reviewed temporary format to paste into `gds-adoption.json` only when a narrow exception is justified

Inline-style replacement path:

1. replace page/layout spacing with `GdsBox`, `GdsStack`, `GdsInline`, `GdsGrid`, `GdsSidebar`, or `GdsContainer`
2. replace token-safe visual wrappers with `GdsSafeBox`
3. replace image/video/object wrappers with `GdsMediaFrame`
4. replace scroll wrappers with `GdsOverflowFrame`
5. replace responsive display hacks with `GdsResponsiveVisibility`
6. use `gdsStyle()` or `createGdsStyleContract()` only for reviewed adapter or package-native integration code

Direct icon import replacement path:

1. replace one-to-one action/status icons with `GdsIcon name="..."` or `GdsIcons.*`
2. use lowercase semantic aliases such as `delete`, `save`, `warning`, `filter`, or `download` where authored config needs string names
3. use `getGdsIconMetadata()` to validate CMS/configured icon names before rendering
4. replace icon-only buttons with `ActionBar`, `SemanticButton`, or a labelled GDS control
5. run the `tabler-icons` codemod for safe import rewrites and manually review unsupported icons by product meaning

## 6. Required Verification Before Promotion

Run:

```bash
npm install
npm run build
npm run test:run
npm run verify:mantine
gds-compliance check --manifest ./gds-adoption.json
gds-compliance adoption-report --manifest ./gds-adoption.json --format md
gds-compliance expire-check --manifest ./gds-adoption.json
```

Also verify the affected surface against the live public reference when applicable:

- `https://sovereignsquad.github.io/general-design-system/patterns`
- relevant family page for the surface being adopted

This prevents teams from reintroducing local wrappers for already-shipped contracts that are visibly available in the GDS site.

For Next.js consumers, also verify the production build path. For public products, verify at least one high-traffic route and one empty/error state.

Consumer dependency baseline:

- React `19.x` is supported
- Mantine `8.3.x` and `9.2.x` are verified consumer-install lines
- use GitHub release assets only as an operational fallback when npm publication is temporarily unavailable

For true GDS-only repos, enable strict mode in the manifest once the canonical primitives are in place:

```json
{
  "compliance": {
    "strictMode": true,
    "approvedShellPrimitives": ["DiscoveryShell"],
    "approvedDetailPrimitives": ["DetailProfileShell"],
    "approvedListingPrimitives": ["ListingCard"],
    "approvedActionPrimitives": ["ActionBar"],
    "approvedMediaPrimitives": ["MediaField", "UploadDropzone"],
    "approvedReportingPrimitives": ["ReportingSection", "PeriodSelector", "EvidencePanel", "ChartTokenPanel"],
    "approvedAccessPrimitives": ["AuthShell", "ProviderIdentityButtonGroup", "AccessSummary", "AccessRecoveryPanel"],
    "approvedAdminPrimitives": ["WorkspaceHeader", "InfoCard", "AdminCrudForm", "AdminFormSection", "AdminFormActions", "AdminTextInput", "AdminTextarea", "AdminCheckbox", "AdminSelect", "AdminFileUpload", "AdminResourceCard", "AdminModal", "AdminDetailDrawer"]
  }
}
```

## 6.1 Admin GDS-only migration contract

Use this contract when a consumer admin area has page-local or product-local shims such as `Stack`, `Group`, `Grid`, `SimpleGrid`, `Text`, `Title`, `Card`, `Button`, `Badge`, `Breadcrumbs`, `Anchor`, `TextInput`, `Textarea`, `Checkbox`, `Select`, `FileInput`, `Radio`, `Field`, `ColorField`, `Paper`, `Box`, `Image`, or `UnstyledButton`.

Architecture:

1. keep product-owned data fetching, permissions, server actions, persistence, uploads, retries, and telemetry adapters in the consuming app
2. replace visible admin layout, form, card, action, detail, overlay, and editor chrome with exported GDS contracts
3. keep payload keys and API endpoints unchanged unless the product team explicitly ships a backend migration
4. declare any remaining product-authored runtime surface as a narrow `approvedExceptions` entry with accessibility, testing, and observability obligations
5. enable `compliance.strictMode` with `approvedAdminPrimitives` and run `gds-compliance check`

Canonical replacement map:

| Local pattern | GDS contract |
|---|---|
| page heading, breadcrumb, primary action | `WorkspaceHeader` plus semantic actions |
| detail page hero and section stack | `DetailProfileShell`, `SectionPanel`, `InfoCard`, `StatusBadge` |
| create/edit form shell | `AdminCrudForm`, `AdminFormSection`, `AdminFormActions`, `AdminFormStatus` |
| routine text, textarea, checkbox, select, file fields | `AdminTextInput`, `AdminTextarea`, `AdminCheckbox`, `AdminSelect`, `AdminFileUpload` |
| repeated admin resource cards | `AdminResourceCard` and `AdminResourceGrid` |
| review, preview, audit, and secondary detail overlays | `AdminModal`, `AdminDetailDrawer`, `AdminReviewLayout` where available |
| save/cancel/delete/approve/retry bars | `ActionBar`, `SemanticButton`, or the admin action props that wrap them |
| upload and media preview chrome | `AdminFileUpload`, `MediaField`, `UploadDropzone`, `MediaPreviewCard` |
| CMS-like editors with sections, preview, settings, sticky actions | `ContentOpsEditor`, `ContentOpsSection`, `EditorScaffold` |
| slideshow, kiosk, or timed media controls | `PlaybackSurface`, `PlaybackControls`, `PlaybackOverlayControls` |

Runtime flow:

```ts
async function renderAdminCreateOrEditRoute(params) {
  const initialValues = await productOwnedLoader(params);
  const permissions = await productOwnedPermissionLoader(params);

  return (
    <AdminCrudForm
      title="Edit record"
      onSubmit={handleSave}
      status={mapProductStatusToAdminFormStatus(initialValues.status)}
      actions={mapProductActionsToAdminFormActions(permissions)}
    >
      <AdminFormSection title="Details">
        <AdminTextInput name="name" value={initialValues.name} onChange={setName} />
        <AdminSelect name="status" value={initialValues.status} data={statusOptions} onChange={setStatus} />
      </AdminFormSection>
    </AdminCrudForm>
  );
}
```

With `onSubmit`, `AdminCrudForm` renders a native `<form>` named by `title` (or `ariaLabel`) and makes `actions.submitAction` its `type="submit"` button. Enter in a field submits it, and the browser blocks submit until `required` and `type="url"` fields are valid. Call `event.preventDefault()` in the handler when saving through a request. Without `onSubmit` it renders no `<form>`, and every action button is `type="button"`.

Accessibility and UX requirements:

- every field must have a visible label and nearby error text
- keyboard order must follow the visual reading order through header, status, fields, secondary actions, and primary action
- submit errors must keep entered data available and move focus to the summary or first invalid field
- loading, readonly, permission-limited, empty, error, success, dirty, and stale-data states must be explicit and not color-only
- destructive actions must use confirmation/runtime feedback contracts and restate the target
- mobile action bars must keep one clear primary action and avoid adjacent ambiguous icon-only controls

Operational requirements:

- product-owned API calls keep existing retry, timeout, idempotency, upload, and rollback behavior
- GDS owns visible affordances and state mapping only
- observability events remain privacy-safe and should distinguish load, validation failure, submit start, submit success, submit failure, retry, timeout, and rollback/reopen
- strict-mode failures for `strict.admin.local-wrapper` mean the product still has local admin UI authority and should not claim 100% GDS-only operation

## 7. Rollback & Recovery

If direct package adoption fails:

1. revert to the last known good package version
2. restore the last working manifest and provider configuration
3. document the blocked contract or entrypoint in the local adapter
4. do not keep both the broken new contract and the restored legacy path active beyond the recovery window

## 7.1 Surface presentation migration

When replacing local state/panel wrappers, migrate to the shared presentation contract directly in `StateBlock` and `SectionPanel`.

Supported modes:

- `inline` for default in-flow surfaces
- `centered` for bounded loading/empty/error composition
- `fill` for panel-body or region-fill state presentation

Canonical replacement direction:

1. replace local `LoadingState` / `ErrorState` wrappers with `StateBlock` + presentation props
2. replace local `SectionCard`/panel-body alignment wrappers with `SectionPanel` + presentation props
3. keep `minHeight` on the canonical surface instead of parent layout wrappers

Example:

```tsx
<SectionPanel title="Catalog" presentation="fill" minHeight={320} contentAlign="center" contentJustify="center">
  <StateBlock
    variant="loading"
    title="Loading catalog"
    description="Retrieving governed listing data"
    presentation="centered"
    minHeight={240}
  />
</SectionPanel>
```

Migration acceptance rule:

- if a wrapper exists only to center/size state or panel-body content, it must be removed in favor of `inline` / `centered` / `fill` on GDS primitives.

## 7.2 Media and upload migration

When replacing local upload widgets, split ownership clearly:

- GDS owns visible field/dropzone chrome, labels, keyboard selection, drag state, selected-file summary, progress display, accepted-type/size guidance, policy copy, inline errors, and retry/remove/replace/reset action placement.
- The consuming product owns file validation, storage calls, signed URLs, retries, timeouts, virus scanning, persistence, and audit logging.
- Do not keep a local `UploadCard`, `ImagePicker`, `AssetDropzone`, or `MediaUploader` wrapper when it only duplicates `MediaField` or `UploadDropzone` behavior.

Canonical replacement direction:

1. replace local asset field wrappers with `MediaField`
2. replace local drop/select surfaces with `UploadDropzone`
3. map runtime state into the exported state unions (`uploading`, `upload-failed`, `unsupported-type`, `too-large`, `readonly`)
4. pass retry/replace/remove/reset through explicit action slots instead of hiding transport behavior inside GDS
5. keep storage/network logic in the product service layer and verify with route-level upload tests

Example:

```tsx
<MediaField
  label="Hero image"
  state={upload.status === 'failed' ? 'upload-failed' : upload.status === 'pending' ? 'uploading' : 'selected'}
  value={asset.url}
  preview={<img alt={asset.alt} src={asset.previewUrl} />}
  acceptedTypes="JPEG, PNG, WebP"
  maxSize="10 MB max"
  progress={upload.progress}
  policyText="Public media must be licensed for reuse and include alt text."
  retryAction={<button type="button" onClick={retryUpload}>Retry</button>}
  replaceAction={<button type="button" onClick={openAssetPicker}>Replace</button>}
  onRemove={removeAsset}
/>
```

Rollback rule:

- if storage integration fails, roll back only the product service/upload adapter and keep the GDS presentation contract in place unless the field itself breaks accessibility or form submission.

## 7.3 Reporting, evidence, and chart migration

When replacing local analytics/reporting wrappers, keep runtime ownership explicit:

- GDS owns period-control placement, state disclosure, chart wrapper chrome, text summaries, non-color-only legends, evidence/source/freshness/confidence panels, retry action slots, and accessible fallback placement.
- The consuming product owns data fetching, query retries, timeouts, timezone calculations, chart-library runtime, export generation, and permission filtering.
- Do not keep a local `ReportPanel`, `EvidenceCard`, `ChartCard`, or `DateRangeToolbar` wrapper when it only duplicates `ReportingSection`, `EvidencePanel`, `ChartTokenPanel`, or `PeriodSelector`.

Canonical replacement direction:

1. wrap mixed reporting pages with `ReportingSection`
2. replace local date/period selectors with `PeriodSelector`
3. replace evidence/proof/source disclosures with `EvidencePanel`
4. wrap charts or chart embeds with `ChartTokenPanel`
5. provide a text summary and table fallback for charts that communicate decision-making data
6. map product runtime states into `loading`, `below-threshold`, `partial`, `empty`, `error`, `stale`, `filtered`, and `permission-limited`

Rollback rule:

- if the chart engine or data service fails, roll back only the product chart/data adapter and keep `ReportingSection`, `ChartTokenPanel`, and `EvidencePanel` in place so the user still sees governed error or fallback states.

## 7.4 Auth, identity, and access migration

When replacing local auth and protected-route wrappers, keep identity runtime ownership explicit:

- GDS owns auth shell structure, provider button presentation, provider policy metadata, inline provider errors, tenant-disabled messaging, guest/support lanes, access summaries, and recovery action hierarchy.
- The consuming product owns OAuth/OIDC redirects, session mutation, account linking backend calls, provider telemetry, retries, timeout handling, and tenant policy source data.
- Do not keep a local `SocialLogin`, `ProviderButton`, `AuthCard`, `AccessDenied`, or `ProtectedRouteFallback` wrapper when it only duplicates `AuthShell`, `ProviderIdentityButtonGroup`, `SocialAuthButtons`, `AccessSummary`, or `AccessRecoveryPanel`.

Canonical replacement direction:

1. wrap login/signup/linking surfaces with `AuthShell`
2. replace provider stacks with `ProviderIdentityButtonGroup` or compatibility `SocialAuthButtons`
3. expose provider errors and tenant-disabled states through provider props
4. replace protected-route failures with `AccessRecoveryPanel`
5. replace role/scope summaries with `AccessSummary`
6. declare `compliance.identityProviderBranding` and run `gds-compliance check`

Rollback rule:

- if a provider integration fails, roll back only the product OAuth/session adapter and keep the GDS auth/access presentation in place so the user sees explicit recovery, guest, or support paths.

## 8. Documentation Requirements

Every adopter must maintain:

- local adapter document
- `gds-adoption.json`
- validation commands
- approved exceptions
- current consumed GDS version
- strict-mode status and approved primitive lanes if the repo is targeting 100% GDS-only
- a standardized client update template before each cross-team migration step

A ready-to-send template is maintained in [CLIENT_UPGRADE_PROMPT.md](CLIENT_UPGRADE_PROMPT.md).

Approved exceptions should be declared as governed records, not prose-only reminders. At minimum, each exception in `gds-adoption.json` should define:

- `surface`
- `category`
- narrow `scope`
- `reason`
- `allowedImplementation`
- `mustStillUse`
- `mustNotDo`
- `a11yRequirements`
- `testingRequirements`
- `observabilityRequirements`
- `owner`
- `reviewDate`
- `exitCondition`
- `status`

This keeps rollback, review cadence, and compliance enforcement deterministic across repos.

## 9. Anti-Patterns

Do not:
- rely on sibling `file:` links in CI or production-like environments
- preserve local mirrored contracts as permanent hidden authorities; a runtime-constrained mirror is declared, generated, and bounded by a review date and exit condition ([Runtime-constrained mirror](#runtime-constrained-mirror))
- mix direct package consumption with a second live token system, or hand-type GDS token values into any runtime
- skip manifest or compliance setup after package adoption
- introduce new shell/card/button wrappers after the canonical GDS primitive for that surface exists
