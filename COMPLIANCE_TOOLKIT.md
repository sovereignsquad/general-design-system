# Compliance Toolkit

Status: Active SSOT
Version: 7.14.0
Last updated: 2026-10-01

This document defines the canonical governance enforcement toolkit for GDS consumers. It enforces the [Full Alignment Rule](GOVERNANCE_AND_ADOPTION.md#full-alignment-rule): the check has no exception, baseline or switch.

## Packages

- `@sovereignsquad/gds-eslint-config` provides shared lint rules for raw design values and forbidden UI imports. What they inspect is listed under [Lint scope](#lint-scope).
- `@sovereignsquad/gds-compliance` provides the `gds-compliance` CLI for manifest validation, adapter verification, stale-doc detection, and repo-level drift checks.

### Lint scope

`createGdsConfig()` in `packages/gds-eslint-config/index.js` enables `gds/no-raw-design-values` and `gds/no-forbidden-ui-imports` at `error`. `gds/require-exported-jsdoc`, `gds/no-accent-as-background` and `gds/no-raw-numeric-design-values` are opt-in. `shouldIgnoreFile` skips files under `dist/`, `coverage/` and `node_modules/`, and `gds/no-raw-design-values` also skips files under a `theme/` or `tokens/` directory.

`gds/no-raw-design-values` inspects string literals and template-literal text only:

- it reports a string that contains a hex colour, `rgb(` or `rgba(` (`RAW_COLOR_PATTERN`)
- it reports a string in which `padding`, `margin`, `gap`, `radius` or `borderRadius` is followed by a colon and a `px` or `rem` number in that same string (`RAW_SPACING_PATTERN`), as in the CSS text `'padding: 16px'`

It does not report:

- numeric values, such as `gap={48}`, `py={80}` or `style={{ padding: 16 }}`
- a unit string without the property name in the same string, such as `size="2.5rem"` or `style={{ padding: '16px' }}`
- font sizes, widths, heights or letter-spacing in any form
- other colour notations, such as `hsl()` or named colours

A clean lint run with the default configuration does not show that spacing, size and type values come from tokens. Turn on [`gds/no-raw-numeric-design-values`](#hand-written-values) for that.

`gds/no-forbidden-ui-imports` reports `import` declarations whose source matches `DEFAULT_FORBIDDEN_IMPORTS`, with no option to allow one. The config has no option to extend the list, and the list does not include `@mantine/core` or `@tabler/icons-react`.

## Canonical command contract

```bash
gds-compliance validate-manifest --manifest ./gds-adoption.json
gds-compliance check --manifest ./gds-adoption.json
```

`validate-manifest` reads the manifest only. `check` includes every `validate-manifest` finding and adds the repository rules.

| Command | Manifest and schema | Repository scan and declared paths | Output | Exits non-zero on |
|---|---|---|---|---|
| `validate-manifest` | Yes | No | Findings and skipped adapters | A manifest error |
| `check` | Yes | Yes | Findings, skipped adapters, notices, scan scope | Any error |
| `adoption-report` | Yes | Yes | Score from the same findings | Any error |
| `exceptions` (deprecated) | Yes | Yes | Manifest entries that no longer have an effect | Any error |
| `expire-check` (deprecated) | Yes | Yes | The same as `check` | Any error |
| `check-design-rules` | Only an unreadable manifest | Yes | `design-rule.*` findings | A `design-rule.*` error, or an unreadable manifest |
| `update-baseline` (deprecated) | No | No | What to do instead; writes nothing | Always |

The schema ships in the package as `@sovereignsquad/gds-compliance/gds-adoption.schema.json` (a copy of `schemas/gds-adoption.schema.json`). A manifest may name it in `$schema`. `--current-date` is accepted and ignored by `validate-manifest`, which runs no date rule. Malformed JSON is reported as `manifest.parse` with line and column.

Adapters whose `status` is not `active` or `exception` are not checked for path existence or by the adapter rules. Their files are read like any other. Reports list them under `skippedAdapters` (`Skipped adapters:` in text); this is not a finding.

No command checks:

- `requiredContracts` or `supportedEntryPoints` against imports, or that `identityProviderBranding.policyDocument` exists ([#830](https://github.com/sovereignsquad/general-design-system/issues/830))
- `lastReviewedAt` staleness ([#832](https://github.com/sovereignsquad/general-design-system/issues/832))
- `gdsVersion` against installed packages ([#836](https://github.com/sovereignsquad/general-design-system/issues/836))

Supported output modes:

```bash
gds-compliance check --manifest ./gds-adoption.json --format text
gds-compliance check --manifest ./gds-adoption.json --format json
gds-compliance adoption-report --manifest ./gds-adoption.json --format md
```

Exit behavior:

- `0` when the command finds no error
- non-zero when the manifest is invalid or, for the commands that scan, drift is detected

## Covered rule classes

Manifest rules live in `packages/gds-compliance/manifest-validation.js`, repository rules in `packages/gds-compliance/index.js`. `runComplianceCheck` decides which families run.

| Rule family | Findings | Source | Runs |
|---|---|---|---|
| Manifest schema | `manifest.schema.<keyword>` (with a JSON-pointer `path`), `manifest.parse` | `validateManifest`, `readManifest` | Always |
| Manifest fields and compliance config types | `manifest.missingField`, `manifest.invalidComplianceConfig` | `validateManifest` | Always |
| Declared paths exist | `missing-adapter`, `missing-documentation-path`, `missing-protected-surface` | `runComplianceCheck` | Always, for each declared path |
| Stale SSOT references in docs, including legacy paths to superseded local SSOT directories | `stale-documentation-reference` | `scanDocumentationFile` | Only on files listed in `compliance.documentationPaths` |
| Hand-written colours | `strict.raw-color` | `findSourceViolations` | Always. See [Rendered values](#rendered-values) |
| Unresolved variables in standalone HTML | `standalone-html-unresolved-var` (`warn`) | `scanSource` | Always. A string or template holding `<html` or `<!doctype html` references `var(--mantine-*)` or `var(--gds-*)` without a fallback, and neither links a `gds*.css` stylesheet, interpolates a stylesheet, nor defines `--gds-*` properties. Documents assembled from several strings are not read |
| Forbidden UI imports, such as `@radix-ui/*`, `tailwindcss` or configured legacy UI dependencies | `forbidden-import` | `scanSource` | Always: `DEFAULT_FORBIDDEN_IMPORTS` plus `compliance.bannedImports` (exact specifiers, or prefixes ending in `/`) |
| Exceptions, baselines and switches a manifest still carries | `exception-without-effect` (`warn`) | `findSupersededEntries` | Always, one per entry. The entry changes nothing; the warning goes away when it is removed |
| Theme ownership | `theme.noncanonical-extend-helper`, `theme.parallel-branding-layer` | `scanThemeGovernance` | Always, on every source file |
| Identity-provider branding | `identity.provider.*` | `scanIdentityProviderBranding` | Only when `compliance.identityProviderBranding.approvedProviders` is non-empty |
| Design rules | `design-rule.accent-as-background`, `design-rule.missing-profile` | `scanDesignRuleUsage` | Always. Both report `warn`; `compliance.designRuleProfile.enforced: true` raises accent-as-background to `error` |
| Utility classes on protected surfaces | `protected-surface-utility-drift` (`warn`) | `runComplianceCheck` | Only when `compliance.protectedSurfacePaths` is declared |
| Local copies of GDS surfaces | `strict.<surface>.local-adapter`, `strict.shell.mantine-app-shell`, `strict.action.legacy-wrapper`, `strict.listing.local-card-wrapper`, `strict.media.local-upload-wrapper`, `strict.reporting.local-chart-wrapper`, `strict.access.local-auth-wrapper`, `strict.admin.local-wrapper` | `scanLocalParts` | Always. A declared adapter fails when its file renders no GDS part |
| Hand-written values and local controls in script | listed below | `scanSource` | Always |
| [Hand-written stylesheet and page values](#stylesheet-rule) | `strict.raw-css-value`, `strict.internal-selector`, `strict.raw-breakpoint`, `strict.import.mantine-styles` | `scanDocuments` | Always |

Every rule above without `warn` is an error. A failing report ends with the route from the [Full Alignment Rule](GOVERNANCE_AND_ADOPTION.md#full-alignment-rule): the GDS part, the theme, or a GDS issue.

- `strict.import.mantine-core`, `strict.import.mantine`, `strict.import.mantine-styles`, `strict.import.tabler-icons` and `strict.import.icon-library` for direct imports, with the GDS part to use. `strict.import.no-gds-part` (`warn`) for a name GDS has no part for. Rule and replacements: [DEPENDENCY_GOVERNANCE.md, "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary)
- `strict.raw-value` for hand-written sizes, spacing, type, radius, stroke, shadow, motion and stacking values
- `strict.raw-color` for hand-written colours
- `strict.style-override` for `!important`, a redefined `--mantine-*` variable and an imported Mantine stylesheet in CSS text
- `strict.internal-selector` for a selector or query on `.mantine-*` or `data-gds-*`
- `strict.raw-breakpoint` for a width media query, in CSS or `matchMedia`, that is not a GDS breakpoint
- `strict.inline-style` for a `style` attribute that sets a fixed value. Computed values (a drag position, a percentage) and custom properties pass
- `strict.raw-control` for raw `<button>`, `<input>`, `<select>`, or `<textarea>`. Tag names match case-sensitively: lowercase JSX tags are native elements, and a component such as `<Button>` or `<Select>` is not reported. `<input type="hidden">` renders nothing and is not reported
- `strict.raw-table` for raw `<table>`
- `strict.browser-dialog` for `alert()`, `confirm()` and `prompt()`: any `window.`, `globalThis.` or `self.` call, and a bare call whose name has no local binding in scope. A binding in a `for` header ends with the loop, and the name of a function or class expression is visible only inside it, so a call outside them is reported, as is a call behind a ternary or `case`. Other member calls such as `api.confirm()`, the `confirm` from `useGdsConfirm()`, and local functions or parameters of the same name are not reported. Inside a string, a call counts only in markup the application renders (a `<script>` or an event handler) and in a `javascript:` address of a link
- `strict.local-gds-adapter` for undeclared local `components/gds/*` adapters

#### Rendered values

A value counts where the application renders it. The same text held as data is not reported, so no list of allowed values is needed.

- Rendered: a `style`, `styles`, `sx` or `css` value, an object named `*Style` or typed `CSSProperties`, a Mantine style prop on a part imported from GDS or Mantine, a colour attribute, CSS text (`<style>`, `css` templates, `insertRule`), markup text, `element.style.x`, `setProperty`, a canvas `fillStyle`, the props of a third-party drawing library, and `theme_color`, `background_color` and `themeColor`.
- The check follows constants, ternaries, templates, arithmetic, simple functions and imports to the value, so moving a value to a constant or another file changes nothing.
- Data: content, a picked colour and the presets of a component whose name contains colour, swatch or palette, SVG path data, SVG documents with an `xmlns`, and markup shown as sample text.
- Code held as text: sample code in a string or template, and a string that is only looked at, such as a rejected `javascript:` address. A server module that renders no markup has no local GDS part, whatever its functions are called.
- The theme: arguments of a GDS theme factory (`create*Theme`, `withGdsMotion`) and the constants passed to it. That is where a brand value belongs.
- A drawn GDS part that documents a length (`<GdsGeneratedAvatar size={56} />`) takes a number. A part whose `size` is a named step does not.

#### Colour literals

Hex, colour functions that write a channel, and CSS named colours are literals. A Mantine theme colour name (`red`, `gray`) is a theme token on a component's `color`, `c` or `bg` prop. `transparent`, `currentColor`, `inherit`, a `var()` fallback and channels taken from a token (`rgb(var(--brand-rgb) / 50%)`) pass.

`design-rule.accent-as-background` reports an accent-classed token only when it is part of a background value:

- the value of a `background`, `backgroundColor`, `'background-color'` or `bg` object property
- the value of a `bg` or `background` JSX attribute, or of a `.background` / `.backgroundColor` assignment
- the value of a `background:` or `background-color:` declaration inside a string or template literal

A custom-property definition key (`'--gds-brand-accent': x`) is a definition, not a use. The value may wrap over several lines, and nested functions such as `linear-gradient(...)` belong to it. The finding's location is `path:line:column` of the token.

### Scanner scope

The source rules scan only the directory that contains the manifest.

- **File types.** The source rules read only files with an extension in the exported `scannedExtensions`: `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs`, `.mts` and `.cts`, compared case-insensitively. The only other files read are those listed in `compliance.documentationPaths`, and only for stale-reference strings.
- **Stylesheets, pages and manifests.** [`strict.raw-css-value`](#stylesheet-rule) reads CSS, SCSS, Less and PostCSS files, HTML pages, `*.webmanifest` and `manifest.json`. Vue, Svelte, Astro, MDX, `.sass` and server templates are not read.
- **Skipped paths.** `walkRepository` (`packages/gds-compliance/scan-scope.js`) does not follow symbolic links to directories, and skips:
  - directories named `node_modules`, `.git`, `.next`, `dist` or `coverage`, at any depth
  - directories named `site-packages` or `__pycache__`
  - Python virtualenvs: any subdirectory holding a `pyvenv.cfg` file
  - nested repositories, worktrees and submodules: any subdirectory holding a `.git` file or directory
  - files git ignores (`.gitignore` at any level, `.git/info/exclude`, `core.excludesFile`) when the manifest directory is in a git work tree. Tracked files are always scanned. The rules are not applied when `git` is unavailable or the manifest directory is itself ignored

  Anything else is scanned like source, including committed or unignored build output.
- **Tests.** A file named `*.test.*`, `*.spec.*`, `*.cy.*` or `*.e2e.*` that calls a test function, a story, and a file in a test directory outside a route tree are left out while no application file imports them.
- **Ignored paths.** `compliance.ignorePaths` is for tests, generated output and vendored files. A pattern does not apply to a file that is part of the interface: one the application imports, links or `@import`s (directly, through an alias or through another file), one that renders interface code, a protected surface, a hand-written page, or a stylesheet in a served directory. Such a file is checked, and the report names the pattern, the files and the reason in an `ignore-path-not-applied` notice. Minified files and built pages stay out.
- **Reached files.** A file the application imports is checked wherever it is: in `dist`, outside the manifest directory, or in a workspace package linked into `node_modules`. The GDS packages are not. A file git ignores is written by a build from checked sources, so it is not.
- **Scope report.** JSON output of every command has a `scanScope` object: `defaultIgnoredDirectories`, `structuralSkips` (`path` and `reason`), `gitIgnoreApplied`, `ignorePaths`, `scannedFileCount`, `scannedStylesheetCount`, `scannedPageCount` and `testFileCount`. The text output of `check`, `validate-manifest` and `check-design-rules` ends with the file count and whether git ignore rules were applied.
- **Declared paths no rule reads.** A protected entry with no scanned file is listed in `report.notices` as `path-not-scanned` (`field`, `path`, `extension` or `reason`). Text output lists notices under `Not scanned:`. They are not findings: exit code and adoption score ignore them.
- **Comments.** `stripComments` blanks JavaScript comments before the content rules run, so text inside a comment never matches.
- **No path exemptions.** `theme/`, `tokens/` and `docs/` directories and `themeOwnershipPaths` are checked like the rest.

### Known limitations of the current rules

Each item differs from the rule's stated purpose and affects what a finding means.

- `design-rule.accent-as-background` reads values written in the source. It does not follow indirection (`'--card-bg': 'var(--gds-brand-accent)'` used as `background: var(--card-bg)`, or a variable passed as `bg={fill}`).
- A colour that reaches a local component as a prop from another file is followed only when the prop name is a colour name.
- A number computed at runtime, `opacity`, `transform`, height media queries and `@container` conditions are not reported. GDS exports no custom media query and no container width.
- Selectors on `[data-mantine-*]` state attributes are not reported.

### What a zero-finding run proves

A run with no findings shows that, within the scope above, none of the rule families that ran matched. It does not show:

- anything about the file types and forms listed as not read
- that `requiredContracts`, `supportedEntryPoints`, review dates or `gdsVersion` match reality (see [Canonical command contract](#canonical-command-contract))
- that `@sovereignsquad/gds/styles.css` is loaded: no rule checks for it
- runtime accessibility (contrast, focus, accessible names, keyboard operation); [A11Y_CI_PACKAGE.md](A11Y_CI_PACKAGE.md) covers assembled routes

## Hand-written values

The check finds sizes, spacing, weights, line heights, radii, strokes, shadows, durations and stacking layers typed by hand. Each finding names a `--gds-*` token whose default value equals the one written, or the nearest one; the names come from `packages/gds-theme/styles.css` (`scripts/generate-design-value-tokens.mjs`). An opt-in lint rule gives part of the same advice in the editor.

For 6px and 8px use the spacing roles `text-gap` and `text-gap-loose` ([THEME_GOVERNANCE.md](THEME_GOVERNANCE.md)); no `space` step holds them. A theme can change what a token resolves to, so a suggestion matches on the default value.

### Lint rule

```js
import { createGdsConfig } from '@sovereignsquad/gds-eslint-config';

export default [...createGdsConfig({ numericDesignValues: true, themePaths: ['src/theme.ts'] })];
```

`gds/no-raw-numeric-design-values` reads:

- Mantine style props and spacing props on components: `m*`, `p*`, `w`, `h`, `miw`, `maw`, `mih`, `mah`, `size`, `fz`, `fw`, `lh`, `lts`, `radius`, `bdrs`, `gap`, `rowGap`, `columnGap`, `spacing`, `verticalSpacing`, `horizontalSpacing`, `zIndex`, `top`, `right`, `bottom`, `left`, `inset`, including responsive objects, conditional values and `rem()` / `em()` calls. Intrinsic elements such as `<svg>` or `<img>` are skipped.
- style objects: `style`, `styles`, `sx`, `css` and `vars` values, variables named `style`, `styles`, `sx` or `*Style`, and objects typed `CSSProperties`. Custom properties in them are checked for lengths.

It reports numbers and lengths in `px`, `rem`, `pt`, physical units and viewport units. It allows `0`, `line-height: 1`, percentages, `em` and `ch` (except in `letter-spacing`), `fr`, `auto`, token names and anything inside `var()` or `env()`, fallbacks included. The lint rule does not check CSS written inside a string, a value computed from variables, or a plain data object (`{ width: 1200 }`).

`themePaths` turns this rule and `gds/no-raw-design-values` off for the listed files or globs. Files under a `theme/` or `tokens/` directory are exempt already. Neither changes what `gds-compliance check` reports.

### Stylesheet rule

`strict.raw-css-value` reads every stylesheet and HTML page in [scanner scope](#scanner-scope) and reports, at `file:line`:

- the numbers and lengths the lint rule reports, in spacing, size, type, radius, stroke, shadow, motion and `z-index` declarations, and lengths in custom properties
- colour literals (hex, colour functions that write a channel, and named colours in a colour or custom property); `rgb(var(--brand-rgb), 0.5)` takes its channels from a token and passes
- `!important`, and a redefined `--mantine-*` variable

`strict.internal-selector` reports a selector on `.mantine-*` or `data-gds-*`, and `strict.raw-breakpoint` a width media query that is not a GDS breakpoint. `@supports` conditions, `@font-face` and `@property` descriptors, comments, `var()` and `env()` fallbacks, `url()` and strings are not read.

Write a hairline as `var(--gds-stroke-width) solid var(--gds-border)`.

## Where a literal value is allowed to live

In a client, a literal value has one place: the arguments of a GDS theme factory. Everything else reads tokens or a GDS export:

- **Charts:** `GdsChart`, or `var(--gds-chart-series-1)` and the other `--gds-chart-*` tokens as the colours of a chart library. GDS exports no resolved values for a chart drawn on a canvas; open a GDS issue.
- **Maps:** `GdsMap` and `GdsMapPinBadge`.
- **The web app manifest and `theme-color`:** `getGdsWebAppManifest` and `resolveGdsVibeTheme(id).primary`.
- **Images built as text:** the generated art parts and `resolveGdsGeneratedPaletteHex`.

Inside this repository, `packages/gds-theme` holds the ramps and vibe definitions that become tokens, and `verify:shape-token-adoption` and the theme gates cover the packages.

**HTML emitted outside the React tree is not a literal-value location.** An HTML document that
an API route or server handler returns as a string loads no GDS or Mantine stylesheet, so
`var(--gds-*)` and `var(--mantine-*)` do not resolve in it (`standalone-html-unresolved-var`
reports those references), and a literal palette there is not one of the categories above. Serve the page through GDS instead: render `GdsErrorPageTemplate`
or `AccessRecoveryPanel` on a route and have the handler redirect to it. Pattern:
[INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider". An
app with no React tree at all follows the "App without a bundler" profile in
[ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md).

## Manifest configuration

Optional compliance extensions live in `gds-adoption.json`:

```json
{
  "compliance": {
    "documentationPaths": ["README.md"],
    "staleDocumentationReferences": ["legacy-design-system"],
    "protectedSurfacePaths": ["src/gds", "src/components/public"],
    "bannedImports": ["legacy-ui-kit"],
    "ignorePaths": ["web/static/build/**"]
  }
}
```

`protectedSurfacePaths` lists files or directories. `protected-surface-utility-drift` reads the scanned files among them; an entry with none is reported as not scanned ([Scanner scope](#scanner-scope)).

`ignorePaths` lists globs, relative to the manifest directory, for tests, generated output and vendored files. `*` matches within one segment and `**` across segments, so a directory needs `dir/**`. [Scanner scope](#scanner-scope) states what is already skipped and which files a pattern cannot leave out.

`approvedExceptions`, `compliance.approvedTemporaryExceptions`, `compliance.strictMode` and `compliance.rawCssValues` are deprecated and have no effect. Remove them.

### Consumers that cannot import the packages

A consumer with no React tree (for example a server-rendered Python app) does not pin `@sovereignsquad/gds-*` packages it cannot import, and omits `supportedEntryPoints` or declares it as `[]`. What GDS supports for such a consumer, and which contracts still apply, is stated in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider". A minimal manifest that `gds-compliance check` accepts:

```json
{
  "schemaVersion": 1,
  "gdsVersion": "7.14.0",
  "productArchetype": "public",
  "requiredContracts": ["control-height-min-target"],
  "localAdapters": [],
  "migrationStatus": "planned",
  "owner": "platform-ui",
  "lastReviewedAt": "2026-10-01"
}
```

`requiredContracts` names the GDS contracts the app still meets; `control-height-min-target` is a rule id from [docs/ACCESSIBILITY_FLOOR.md](docs/ACCESSIBILITY_FLOOR.md). An app that loads GDS token values from a file follows the "App without a bundler" profile in [ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md). The scanner reads the app's stylesheets, HTML pages and scripts, and none of its server templates ([Scanner scope](#scanner-scope)).

Theme-governance enforcement may also be declared in `gds-adoption.json`:

```json
{
  "compliance": {
    "approvedThemeLanes": [
      "gdsTheme",
      "gdsDarkPublicTheme",
      "gdsFlatSurfaceTheme",
      "gdsEditorialPublicTheme",
      "createPublicBrandTheme"
    ],
    "themeOwnershipPaths": ["src/providers.tsx", "src/theme.ts"]
  }
}
```

`gds-compliance` always flags:

- direct consumer `extendGdsTheme(...)` usage
- local Mantine theme construction, in any file, that bypasses the approved GDS lanes

The output names the offending theme ownership file and an approved remediation path. A valid failure should point the team back to shipped lanes such as `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, or `createPublicBrandTheme(...)`.

For identity-provider branding governance, declare a dedicated policy block:

```json
{
  "compliance": {
    "identityProviderBranding": {
      "approvedProviders": ["google", "apple", "github", "microsoft", "discord", "x", "email"],
      "forbiddenCustomizations": ["leftSection", "variant", "size", "fullWidth"],
      "allowedVariants": ["solid", "outline", "neutral"],
      "colorAuthority": "provider",
      "minTouchTargetPx": 44,
      "policyDocument": "IDENTITY_PROVIDER_BRANDING.md"
    }
  }
}
```

`gds-compliance` checks this policy against all `SocialAuthButtons` usages in the repository source graph:

- rejects providers not listed in `approvedProviders`
- errors when a provider usage sets `variant` outside `allowedVariants`
- errors on forbidden prop customizations defined in `forbiddenCustomizations`
- warns at `path:line` on a Mantine `Button`, `UnstyledButton` or `ActionIcon` whose own label, `aria-label`, `label`, brand icon or sign-in action names a provider; a provider word elsewhere in the file does not count, and a translated label such as `{t('linkGoogle')}` is not statically known

The `approved*Primitives` lists are an inventory and do not change the result. The check always fails on:

- local Mantine `AppShell` wrappers
- local shell/detail/listing/action/media/reporting/access adapters that render no GDS part
- legacy local button-wrapper patterns that bypass the canonical semantic action system
- local Mantine-card listing wrappers that should use `ListingCard`, `PublicProductCard`, `PublicFoodCard`, or `MediaCard`
- local media/upload wrappers that should use `MediaField` or `UploadDropzone`
- local reporting/chart wrappers that should use `ReportingSection`, `EvidencePanel`, `PeriodSelector`, or `ChartTokenPanel`
- local auth/access wrappers that should use `AuthShell`, provider identity controls, `AccessSummary`, or `AccessRecoveryPanel`

A wrapper rule reads the file's `import` and `export ... from` declarations. A file is exempt when it imports one of the rule's GDS names from `@sovereignsquad/gds` or `@sovereignsquad/gds-core`, each optionally with `/client` or `/server`. Names match by imported name, so aliases count, and so does `<Ns.Name>` through a namespace import. `import type` never counts. A Mantine component counts when it is imported from `@mantine/core` under any alias. Dynamic `import()` and `require()` are not read.

`apps/playground` is the canonical proof that docs, demos, and theme exploration can be delivered through GDS-owned contracts.

Recommended migration order:

1. migrate to `DiscoveryShell` and governed sidebar primitives
2. migrate action stacks to `ActionBar`
3. migrate repeated discovery cards to `ListingCard`
4. migrate detail surfaces to `DetailProfileShell`
5. migrate media/upload surfaces to `MediaField` and `UploadDropzone`
6. migrate reporting surfaces to `ReportingSection`, `EvidencePanel`, `PeriodSelector`, and `ChartTokenPanel`
7. migrate access/auth surfaces to `AuthShell`, provider identity controls, `AccessSummary`, and `AccessRecoveryPanel`
8. add `approvedThemeLanes` and `themeOwnershipPaths` once provider/theme files are stable so custom branding-layer drift becomes measurable

Reference review input for migration teams:

- SSOT policy: [COMPONENTS_AND_PATTERNS.md](COMPONENTS_AND_PATTERNS.md)
- live pattern site: `https://sovereignsquad.github.io/general-design-system/patterns`

The compliance toolkit does not replace design review. It enforces the declared contract after teams have confirmed the shipped surface inventory.

The manifest can only add bans and legacy cleanup signals.

## CI integration

Recommended consumer CI step:

```bash
npm run lint
gds-compliance validate-manifest --manifest ./gds-adoption.json
gds-compliance check --manifest ./gds-adoption.json
```

If the repo uses the reference codemods during migration, run them in dry-run mode in PRs first:

```bash
node scripts/codemods/run-codemod.mjs discovery-shell ./src
node scripts/codemods/run-codemod.mjs action-bar ./src
node scripts/codemods/run-codemod.mjs listing-card ./src
```

## What this toolkit does not replace

- product-specific business-rule checks
- backend/security policy scanning
- visual regression tooling

Those may exist in consumer repos, but they do not replace the canonical GDS adoption checks.
