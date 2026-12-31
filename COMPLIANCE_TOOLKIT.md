# Compliance Toolkit

Status: Active SSOT
Version: 7.18.1
Last updated: 2026-10-01

This document defines the canonical governance enforcement toolkit for GDS consumers.

## Packages

- `@sovereignsquad/gds-eslint-config` provides shared lint rules for raw design values and forbidden UI imports. What they inspect is listed under [Lint scope](#lint-scope).
- `@sovereignsquad/gds-compliance` provides the `gds-compliance` CLI for manifest validation, adapter verification, stale-doc detection, and repo-level drift checks.

### Lint scope

`createGdsConfig()` in `packages/gds-eslint-config/index.js` enables `gds/no-raw-design-values` and `gds/no-forbidden-ui-imports` at `error`. `gds/require-exported-jsdoc`, `gds/no-accent-as-background`, `gds/no-raw-numeric-design-values` and [`gds/google-fonts`](#fonts) are opt-in. `shouldIgnoreFile` skips files under `dist/`, `coverage/` and `node_modules/`, and `gds/no-raw-design-values` also skips files under a `theme/` or `tokens/` directory.

`gds/no-raw-design-values` inspects string literals and template-literal text only:

- it reports a string that contains a hex colour, `rgb(` or `rgba(` (`RAW_COLOR_PATTERN`)
- it reports a string in which `padding`, `margin`, `gap`, `radius` or `borderRadius` is followed by a colon and a `px` or `rem` number in that same string (`RAW_SPACING_PATTERN`), as in the CSS text `'padding: 16px'`

It does not report:

- numeric values, such as `gap={48}`, `py={80}` or `style={{ padding: 16 }}`
- a unit string without the property name in the same string, such as `size="2.5rem"` or `style={{ padding: '16px' }}`
- font sizes, widths, heights or letter-spacing in any form
- other colour notations, such as `hsl()` or named colours

A clean lint run with the default configuration does not show that spacing, size and type values come from tokens. Turn on [`gds/no-raw-numeric-design-values`](#hand-written-values) for that.

`gds/no-forbidden-ui-imports` reports `import` declarations whose source matches `DEFAULT_FORBIDDEN_IMPORTS`, except exact specifiers passed as `allowedImports` (`resolveAllowedImports(manifest)` collects them from exception `dependency` and `allowImports` fields). The config has no option to extend the list, and the list does not include `@mantine/core` or `@tabler/icons-react`.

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
| `exceptions` | Yes | Yes | `dependency-boundary` exceptions | Any error |
| `expire-check` | Yes | Yes | `dependency-boundary` exceptions | Any error, or one past `removeBy` with `enforcementMode: "error"` |
| `check-design-rules` | Only an unreadable manifest | Yes | `design-rule.*` findings | A `design-rule.*` error, or an unreadable manifest |
| `update-baseline` | Reads it | Stylesheets only | Writes the [stylesheet baseline](#stylesheet-rule) | A finding the baseline does not accept, or no baseline configured |

The schema ships in the package as `@sovereignsquad/gds-compliance/gds-adoption.schema.json` (a copy of `schemas/gds-adoption.schema.json`). A manifest may name it in `$schema`. `--current-date` is accepted and ignored by `validate-manifest`, which runs no date rule. Malformed JSON is reported as `manifest.parse` with line and column.

Adapters whose `status` is not `active` or `exception` are not checked for path existence, strict local-adapter rules or exception coverage. Reports list them under `skippedAdapters` (`Skipped adapters:` in text); this is not a finding.

No command checks:

- `requiredContracts` or `supportedEntryPoints` against imports, or that `identityProviderBranding.policyDocument` exists ([#830](https://github.com/sovereignsquad/general-design-system/issues/830))
- `reviewDate` expiry. It is advisory for every exception; only `dependency-boundary` `removeBy` is date-checked ([#832](https://github.com/sovereignsquad/general-design-system/issues/832))
- `lastReviewedAt` staleness ([#832](https://github.com/sovereignsquad/general-design-system/issues/832))
- `gdsVersion` against installed packages ([#836](https://github.com/sovereignsquad/general-design-system/issues/836))

Supported output modes:

```bash
gds-compliance check --manifest ./gds-adoption.json --format text
gds-compliance check --manifest ./gds-adoption.json --format json
gds-compliance adoption-report --manifest ./gds-adoption.json --format md
gds-compliance exceptions --manifest ./gds-adoption.json --format html
gds-compliance expire-check --manifest ./gds-adoption.json --current-date 2026-06-14
```

Exit behavior:

- `0` when the command finds no error
- non-zero when the manifest is invalid or, for the commands that scan, drift is detected
- `expire-check` also exits non-zero when a dependency-boundary exception is past `removeBy` and its `enforcementMode` is `error`

## Covered rule classes

Manifest rules live in `packages/gds-compliance/manifest-validation.js`, repository rules in `packages/gds-compliance/index.js`. `runComplianceCheck` decides which families run.

| Rule family | Findings | Source | Runs |
|---|---|---|---|
| Manifest schema | `manifest.schema.<keyword>` (with a JSON-pointer `path`), `manifest.parse` | `validateManifest`, `readManifest` | Always |
| Manifest fields and compliance config types | `manifest.missingField`, `manifest.invalidException`, `manifest.invalidComplianceConfig` | `validateManifest` | Always |
| Declared paths exist | `missing-adapter`, `missing-documentation-path`, `missing-protected-surface` | `runComplianceCheck` | Always, for each declared path |
| Stale SSOT references in docs, including legacy paths to superseded local SSOT directories | `stale-documentation-reference` | `scanDocumentationFile` | Only on files listed in `compliance.documentationPaths` |
| Raw colour literals outside theme and token files | `forbidden-color` | `scanSourceFile` | Always, whatever `compliance.strictMode` is. See [Colour literals](#colour-literals). A literal used only as a `var(--token, <fallback>)` fallback is ignored, and `compliance.themeOwnershipPaths` is honoured (see [Where a literal value is allowed to live](#where-a-literal-value-is-allowed-to-live)) |
| Unresolved variables in standalone HTML | `standalone-html-unresolved-var` (`warn`) | `scanSourceFile` | Always. A string or template holding `<html` or `<!doctype html` references `var(--mantine-*)` or `var(--gds-*)` without a fallback, and neither links a `gds*.css` stylesheet, interpolates a stylesheet, nor defines `--gds-*` properties. Documents assembled from several strings are not read |
| Forbidden UI imports, such as `@radix-ui/*`, `tailwindcss` or configured legacy UI dependencies | `forbidden-import` | `scanSourceFile` | Always: `DEFAULT_FORBIDDEN_IMPORTS` plus `compliance.bannedImports` (exact specifiers, or prefixes ending in `/`). An exception's `dependency` and `allowImports` specifiers are exempt in every file, not only inside that exception's `scope` |
| Exception metadata | `exception-required-fields`, `exception-invalid-category`, `exception-invalid-status`, `exception-broad-scope`, `exception-product-authored-metadata`, `dependency-boundary.*` | `validateApprovedExceptions` | Always |
| Ignore patterns over governed paths | `ignore-path-hides-governed-surface` | `validateIgnorePaths` | Only when `compliance.ignorePaths` is declared. A pattern matches a `protectedSurfacePaths` entry or a file inside one, or the patterns together match every file of an exception scope |
| Exception scopes against the repository | `exception-scope-no-matches`, `exception-adapter-outside-scope` | `validateApprovedExceptionsAgainstRepo` | Always |
| Theme ownership | `theme.noncanonical-extend-helper`, `theme.parallel-branding-layer` | `scanThemeGovernance` | Only when `compliance.themeOwnershipPaths` is declared |
| Identity-provider branding | `identity.provider.*` | `scanIdentityProviderBranding` | Only when `compliance.identityProviderBranding.approvedProviders` is non-empty |
| Design rules | `design-rule.accent-as-background`, `design-rule.missing-profile` | `scanDesignRuleUsage` | Always. Both report `warn`; `compliance.designRuleProfile.enforced: true` raises accent-as-background to `error` |
| [Fonts](#fonts) | `font.not-google`, `font.google-request` (`warn`) | `scanFonts` | Always. Errors from 8.0.0 |
| Utility classes on protected surfaces | `protected-surface-utility-drift` (`warn`) | `runComplianceCheck` | Only when `compliance.protectedSurfacePaths` is declared |
| Strict surface adapters and wrappers | `strict.<surface>.local-adapter`, `strict.shell.mantine-app-shell`, `strict.action.legacy-wrapper`, `strict.listing.local-card-wrapper`, `strict.media.local-upload-wrapper`, `strict.reporting.local-chart-wrapper`, `strict.access.local-auth-wrapper`, `strict.admin.local-wrapper` | `runStrictCompliance` | Only when `compliance.strictMode` is `true` |
| Strict consumer drift | listed below | `scanStrictConsumerViolations` | Only when `compliance.strictMode` is `true` |
| [Hand-written stylesheet values](#stylesheet-rule) | `strict.raw-css-value`, `raw-css-baseline-stale`, `raw-css-baseline-invalid` | `checkStylesheets` | Only when `compliance.rawCssValues.enabled` is `true`, whatever `strictMode` is |

Strict consumer drift rules (remediation text: `STRICT_RULE_METADATA`):

- `strict.import.mantine-core` for `from '@mantine/core'` imports. Rule, enforcement limits and replacements: [DEPENDENCY_GOVERNANCE.md, "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary)
- `strict.import.tabler-icons` for `from '@tabler/icons-react'` imports
- `strict.raw-control` for raw `<button>`, `<input>`, `<select>`, or `<textarea>` usage outside approved scopes. Tag names match case-sensitively: lowercase JSX tags are native elements, and a component such as `<Button>` or `<Select>` is not reported. `<input type="hidden">` is exempt. `strict.raw-table` matches `<table>`, `<th>` and `<td>` the same way. Neither reads text in a string, template or regular expression, or a type argument such as `readTable<table>()`
- `strict.browser-dialog` for `alert()`, `confirm()` and `prompt()`: any `window.`, `globalThis.` or `self.` call, and a bare call whose name has no local binding in scope. A binding in a `for` header ends with the loop, and the name of a function or class expression is visible only inside it, so a call outside them is reported, as is a call behind a ternary or `case`. Other member calls such as `api.confirm()`, the `confirm` from `useGdsConfirm()`, and local functions or parameters of the same name are not reported. Inside a string, a call counts only in markup with a `<script>` or an event handler, and never in a test file (`*.test.*`, `*.spec.*`, `__tests__/`), where such a string is a fixture
- `strict.raw-table` for raw `<table>`, `<th>`, or `<td>` usage outside approved table contracts
- `strict.raw-color` for [colour literals](#colour-literals) outside theme-owned paths
- `strict.inline-color` for literal colour values in inline `style={{ ... }}` objects
- `strict.non-token-radius` for numeric, `px` or `rem` `radius` and `borderRadius` values
- `strict.inline-style` for inline `style={{ ... }}` drift outside approved scopes
- `strict.local-gds-adapter` for undeclared local `components/gds/*` adapters

#### Colour literals

`forbidden-color` and `strict.raw-color` share one grammar:

- 6 and 8 digit hex and `rgb()` / `rgba()` count anywhere in the file, and `hsl()` / `hsla()` / `oklch()` in any string or template literal
- 3 and 4 digit hex and CSS named colours count only in a colour position: the value of a colour-bearing property or prop (`color`, `c`, `bg`, `fill`, `stroke`, `background`, `border*`, `outline`, `boxShadow`, `textShadow`) or of a CSS declaration. A variable or property whose name ends in `Color` is a colour position for short hex only
- a Mantine theme colour name (`red`, `gray`, `white`) is a theme token, not a literal, on a component's `color`, `c` or `bg` prop and in plain data (`{ label: 'Blocked', color: 'red' }`). It is reported in a style context: a `style`, `sx` or `styles` value, a `*Style` or `CSSProperties` object, a CSS declaration, or an element attribute such as `<path fill="red">`
- `transparent`, `currentColor` and `inherit` are never reported

A 6 digit hex word such as `'#facade'` is reported wherever it appears. A colour assembled at runtime (`` `#${digits}` ``) is not detected.

`design-rule.accent-as-background` reports an accent-classed token only when it is part of a background value:

- the value of a `background`, `backgroundColor`, `'background-color'` or `bg` object property
- the value of a `bg` or `background` JSX attribute, or of a `.background` / `.backgroundColor` assignment
- the value of a `background:` or `background-color:` declaration inside a string or template literal

A custom-property definition key (`'--gds-brand-accent': x`) is a definition, not a use. The value may wrap over several lines, and nested functions such as `linear-gradient(...)` belong to it. The finding's location is `path:line:column` of the token.

### Scanner scope

The source rules scan only the directory that contains the manifest.

- **File types.** The source rules read only files with an extension in the exported `scannedExtensions`: `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` and `.cjs`, compared case-insensitively. Apart from the font rules, no source rule reads stylesheets, HTML or other templates, JSON, Markdown, or non-JavaScript code. The only other files read are those listed in `compliance.documentationPaths`, and only for stale-reference strings.
- **Stylesheets and pages.** `.css`, `.scss`, `.less`, `.html` and `.htm` files are read by the [font rules](#fonts). [`strict.raw-css-value`](#stylesheet-rule), when enabled, reads `.css` files too.
- **Skipped paths.** `walkRepository` (`packages/gds-compliance/scan-scope.js`) does not follow symbolic links to directories, and skips:
  - directories named `node_modules`, `.git`, `.next`, `dist` or `coverage`, at any depth
  - directories named `site-packages` or `__pycache__`
  - Python virtualenvs: any subdirectory holding a `pyvenv.cfg` file
  - nested repositories, worktrees and submodules: any subdirectory holding a `.git` file or directory
  - files git ignores (`.gitignore` at any level, `.git/info/exclude`, `core.excludesFile`) when the manifest directory is in a git work tree. Tracked files are always scanned. The rules are not applied when `git` is unavailable or the manifest directory is itself ignored
  - files matching `compliance.ignorePaths`

  Anything else is scanned like source, including committed or unignored build output.
- **Scope report.** JSON output of every command has a `scanScope` object: `defaultIgnoredDirectories`, `structuralSkips` (`path` and `reason`), `gitIgnoreApplied`, `ignorePaths` and `scannedFileCount`. The text output of `check`, `validate-manifest` and `check-design-rules` ends with the file count and whether git ignore rules were applied.
- **Declared paths no rule reads.** An exception scope is matched against every repository file, and a protected surface against the filesystem, whatever the file type. A scoped file of another type, or a protected entry with no scanned file, is listed in `report.notices` as `path-not-scanned` (`field`, `path`, `extension`, plus `surface` or `reason`). Text output lists notices under `Not scanned:`. They are not findings: exit code and adoption score ignore them.
- **Comments.** `stripComments` blanks JavaScript comments before the content rules run, so text inside a comment never matches.
- **Strings.** The rules that look for code read it with the text of strings, template literals and regular expressions blanked (`readCode` in `packages/gds-compliance/source-tokens.js`); code inside a `${...}` hole still counts. These are `strict.raw-control`, `strict.raw-table`, `strict.inline-style`, the `@mantine/core` and `@tabler/icons-react` import rules, and the names of local wrappers. HTML built as a string is therefore not reported. The colour, radius and accent rules read strings on purpose, since a string is where a style value is written.
- **Path exemptions.**
  - `isThemeOwnedPath`: a path with a `theme/` or `tokens/` directory segment, or one matching `compliance.themeOwnershipPaths`, is exempt from `forbidden-color`, `strict.raw-color`, `strict.inline-color` and `strict.non-token-radius`.
  - A palette module is exempt from `forbidden-color` and `strict.raw-color`: a file that holds only data and is imported only by modules that pass it to `createBrandTheme` or `createPublicBrandTheme` and render nothing, or by another such palette. Its colours are reported again as soon as a component imports it. Tests do not count.
  - `strict.admin.local-wrapper` leaves out a component that only draws the content of a card: it is not exported, takes no `children` and no rest props, and is used only inside `renderItem` of the GDS `KanbanBoard`.
  - Files under `packages/gds-core/`, `packages/gds-admin/` or `packages/gds-theme/` are exempt from `strict.import.mantine-core`, `strict.import.tabler-icons`, `strict.raw-color`, `strict.inline-color` and `strict.non-token-radius`.
  - Files under a `docs/` directory are exempt from `strict.raw-control`, `strict.raw-table`, `strict.raw-color`, `strict.inline-color` and `strict.non-token-radius`.
  - `scanThemeGovernance` skips theme-ownership files that any `approvedExceptions` scope covers.
- **Exception suppression.** `getSuppressionDecision` applies only to the rules `scanStrictConsumerViolations` emits and to `strict.raw-css-value`. It suppresses a finding when an exception whose scope matches the file has `status` `approved` or `temporary` and a `category` listed in that rule's `allowedExceptionCategories`. An exception in any other status, including `active` and `removing`, suppresses nothing. `runStrictCompliance` local-adapter findings are cleared only through the `approved*Primitives` lists and `approvedTemporaryExceptions`; its other findings cannot be suppressed.

### Known limitations of the current rules

Each item differs from the rule's stated purpose and affects what a finding means.

- `design-rule.accent-as-background` reads values written in the source. It does not follow indirection (`'--card-bg': 'var(--gds-brand-accent)'` used as `background: var(--card-bg)`, or a variable passed as `bg={fill}`).
- A template in `protectedSurfacePaths` or an exception scope is accepted, but only the font rules read a template, and only an `.html` one. For other rules a stylesheet is read only when `compliance.rawCssValues` is enabled.

### What a zero-finding run proves

A run with no findings shows that, within the scope above, none of the rule families that ran matched. It does not show:

- anything but [fonts](#fonts) about markup or stylesheets, unless `compliance.rawCssValues` is enabled for the latter, or anything about other templates and non-JavaScript code
- that `requiredContracts`, `supportedEntryPoints`, review dates or `gdsVersion` match reality (see [Canonical command contract](#canonical-command-contract))
- anything only the strict rules check, when `compliance.strictMode` is not `true`: direct `@mantine/core` and `@tabler/icons-react` imports, raw controls, browser dialogs, raw tables, inline styles and colours, numeric radius, and local GDS adapters and wrappers
- that `@sovereignsquad/gds-theme/styles.css` is loaded: no rule checks for it. No default rule flags a direct `import '@mantine/core/styles.css'`; listing `@mantine/core/styles.css` and `@mantine/notifications/styles.css` in `compliance.bannedImports` reports such imports as `forbidden-import` in JavaScript and TypeScript files, but an `@import` in a stylesheet is never read
- that spacing, size and type values come from tokens in script files: no compliance rule checks them there. `strict.raw-css-value` covers stylesheets and `gds/no-raw-numeric-design-values` covers style props and style objects, both only when [turned on](#hand-written-values)
- runtime accessibility (contrast, focus, accessible names, keyboard operation); [A11Y_CI_PACKAGE.md](A11Y_CI_PACKAGE.md) covers assembled routes

## Fonts

Every GDS app uses a Google font set in its GDS theme and serves the files itself ([INSTALLATION_GUIDE.md, "Fonts"](INSTALLATION_GUIDE.md#fonts)). `gds-compliance check` reports both halves as warnings in 7.x, which fail no run, and as errors from 8.0.0:

- `font.not-google`: a font stack led by another font, such as `system-ui`, `Arial` or a bought brand font. It reads `fontFamily`, `fontFamilyMonospace` and `font-family` values, the `ff` prop, the `display` and `body` families of a `fonts` object, the argument of `createGdsFontStack`, and `font-family`, `font` and `--gds-font-family-*` declarations in strings, stylesheets and HTML. A stack that starts with a variable, an interpolation or `inherit` passes, and so do Mantine's own `ff` values.
- `font.google-request`: `fonts.googleapis.com` or `fonts.gstatic.com` in a script, stylesheet or HTML file, a content security policy included, and a read of the deprecated `cssImportUrl` or `getGdsFontLaneStylesheetUrls`.

The list of Google fonts is `generated-google-fonts.js` in both packages, from the table `next/font` ships (`npm run generate:google-fonts`). A variable set elsewhere (`--font-brand: Arial`) is not followed.

The lint rule `gds/google-fonts` reports the same in script files. It is opt-in in 7.x, because an app that allows no lint warning would fail:

```js
export default [...createGdsConfig({ googleFonts: true })];
```

## Hand-written values

Two opt-in rules find sizes, spacing, weights, line heights, radii and stacking layers typed by hand: one for script, one for stylesheets. Both are off by default in 7.x. Each finding names a `--gds-*` token whose default value equals the one written, or the nearest one; the names come from `packages/gds-theme/styles.css` (`scripts/generate-design-value-tokens.mjs`).

For 6px and 8px use the spacing roles `text-gap` and `text-gap-loose` ([THEME_GOVERNANCE.md](THEME_GOVERNANCE.md)); no `space` step holds them. A theme can change what a token resolves to, so a suggestion matches on the default value.

### Lint rule

```js
import { createGdsConfig } from '@sovereignsquad/gds-eslint-config';

export default [...createGdsConfig({ numericDesignValues: true, themePaths: ['src/theme.ts'] })];
```

`gds/no-raw-numeric-design-values` reads:

- Mantine style props and spacing props on components: `m*`, `p*`, `w`, `h`, `miw`, `maw`, `mih`, `mah`, `size`, `fz`, `fw`, `lh`, `lts`, `radius`, `bdrs`, `gap`, `rowGap`, `columnGap`, `spacing`, `verticalSpacing`, `horizontalSpacing`, `zIndex`, `top`, `right`, `bottom`, `left`, `inset`, including responsive objects, conditional values and `rem()` / `em()` calls. Intrinsic elements such as `<svg>` or `<img>` are skipped.
- style objects: `style`, `styles`, `sx`, `css` and `vars` values, variables named `style`, `styles`, `sx` or `*Style`, and objects typed `CSSProperties`. Custom properties in them are checked for lengths.

It reports numbers and lengths in `px`, `rem`, `pt`, physical units and viewport units. It allows `0`, `line-height: 1`, percentages, `em`, `ch`, `fr`, `auto`, token names and anything inside `var()` or `env()`, fallbacks included. Border widths, shadows, durations and opacity are not checked, and neither is CSS written inside a string, a value computed from variables, or a plain data object (`{ width: 1200 }`).

`themePaths` turns this rule and `gds/no-raw-design-values` off for the listed files or globs. Files under a `theme/` or `tokens/` directory are exempt already. To adopt on a codebase with findings, record them with ESLint's [bulk suppressions](https://eslint.org/docs/latest/use/suppressions) (ESLint 9.24 or later): `eslint --suppress-rule gds/no-raw-numeric-design-values` writes `eslint-suppressions.json`, new findings still fail, and a suppression that no longer matches fails until `--prune-suppressions` removes it.

### Stylesheet rule

```json
{
  "compliance": {
    "rawCssValues": { "enabled": true, "baseline": "gds-css-baseline.json" },
    "themeOwnershipPaths": ["src/brand.css"]
  }
}
```

`strict.raw-css-value` reads every `.css` file in [scanner scope](#scanner-scope) and reports, at `file:line`:

- the numbers and lengths the lint rule reports, in spacing, size, type, radius and `z-index` declarations, and lengths in custom properties
- colour literals (hex, colour functions that write a channel, and named colours in a colour or custom property); `rgb(var(--brand-rgb), 0.5)` takes its channels from a token and passes
- `!important`

Selectors, `@media`, `@container` and `@supports` conditions, `@font-face` and `@property` descriptors, comments, `var()` and `env()` fallbacks, `url()` and strings are not read. `theme/`, `tokens/` and `docs/` directories, the GDS packages and `themeOwnershipPaths` are exempt; an `approvedExceptions` entry of category `product-authored-experience`, `runtime-constraint`, `package-coverage-gap` or `migration-bridge` in status `approved` or `temporary` exempts its scope. It is not reported twice with `strict.non-token-radius`, which reads script files only. `.scss`, `.less` and other preprocessor files are not read.

**Baseline.** `gds-compliance update-baseline` creates the file named by `baseline`, holding a count per file, property, value and kind, without line numbers. Recorded findings are not reported. On an existing file the command only removes what is no longer there: a new finding is never added, and `check` fails with `raw-css-baseline-stale` until a fixed value is removed from the file. Deleting the file and running the command again records everything, so review changes to it.

## Where a literal value is allowed to live

The rules above prohibit literal colour and radius values. The places a plain hex or pixel value is correct are narrow and named, and each has a reason. Categories 1 and 6 are the paths `isThemeOwnedPath` exempts; categories 2 to 5 live inside the GDS packages, which the strict colour and radius rules skip ([Scanner scope](#scanner-scope)):

1. **Theme and token sources** — any path matching `theme/` or `tokens/`, plus whatever a
   consumer declares in `compliance.themeOwnershipPaths` in its `gds-adoption.json`. This is
   the *authority*: the place literals are turned into tokens. `packages/gds-theme`'s ramps and
   vibe definitions are the canonical example.
2. **The GDS packages themselves** (`packages/gds-core|admin|theme`) for the strict raw-colour
   rule — the packages are what the rules route consumers *toward*, so scanning them with
   consumer rules would be a category error. Inside the packages the shape/radius gates
   (`verify:shape-token-adoption`) and the theme-governance gates apply instead; "unscanned by
   consumer compliance" does not mean ungoverned.
3. **Generated SVG output** (`generated-art-svg.ts`, `generated-art-engine.ts`, the generated
   thumbnail/hero palettes): an SVG data URI has no stylesheet and no theme in scope by the
   time it is a string, so its palette is *derived from tokens at build time* and emitted as
   literal hex — see `resolveGdsGeneratedPaletteHex`, whose darkening step is real RGB
   arithmetic on the resolved value.
4. **Map paint** (`GdsMapPinBadge`, `GdsPinSystemReference`): pin silhouettes are SVG paths
   painted outside any stylesheet, same reasoning as 3. The values are resolved from the badge
   token system, not invented per pin.
5. **The PWA manifest** (`packages/gds-theme/src/pwa.ts`): `manifest.json` fields
   (`theme_color`, `background_color`) are consumed by the platform, not by CSS — there is no
   `var()` to read. The generator resolves them from the active theme at build time.
6. **A consumer's own categorical/data-visualization color set** (a chart-library color array, a
   map-legend palette): the same reasoning as 3 and 4 — by the time it's a literal array passed
   to a charting or mapping API, there is no stylesheet and no theme in scope, and it typically
   needs more distinct hues than GDS's semantic accent set provides. Declare the file(s) under
   `compliance.themeOwnershipPaths` in `gds-adoption.json` (worked example below) — the same
   mechanism category 1 already uses, and honored by `forbidden-color` whether or not
   `compliance.strictMode` is set:

   ```json
   {
     "compliance": {
       "themeOwnershipPaths": ["src/lib/chartTheme.ts"]
     }
   }
   ```

   This is a narrow, path-scoped declaration, not a blanket escape hatch — reach for it only
   when the palette genuinely can't be expressed as GDS accent tokens (a 2-3 color palette
   usually can be), and scope it to the specific file(s), not a wide glob.

Everything else reads tokens. If a seventh category ever seems necessary, the burden is on the
new case to show its output genuinely has no stylesheet and no theme in scope — "the token was
inconvenient here" does not qualify. Comments are never scanned (`stripComments`).

**HTML emitted outside the React tree is not a literal-value location.** An HTML document that
an API route or server handler returns as a string loads no GDS or Mantine stylesheet, so
`var(--gds-*)` and `var(--mantine-*)` do not resolve in it (`standalone-html-unresolved-var`
reports those references), and a literal palette there is not one of the categories above. Serve the page through GDS instead: render `GdsErrorPageTemplate`
or `AccessRecoveryPanel` on a route and have the handler redirect to it. Pattern:
[INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider". An
app with no React tree at all follows the "Runtime-constrained mirror" profile in
[ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md).

**`themeOwnershipPaths` vs. `approvedExceptions` vs. `approvedTemporaryExceptions`** — three
different manifest mechanisms, easy to confuse by name:

- `compliance.themeOwnershipPaths` (used above): declares a file or glob as a literal-value
  *authority*, exempting it from the raw-color/radius scans entirely, in both strict and
  non-strict mode. This is what a categorical color palette needs.
- `approvedExceptions` (top-level manifest array): suppresses specific `strict.*` findings
  (`strict.raw-color`, `strict.inline-color`, `strict.raw-control`, etc.) — **only when
  `compliance.strictMode` is `true`**, and only for an exception in status `approved` or
  `temporary` (see [Scanner scope](#scanner-scope)). It does not affect the always-on
  `forbidden-color` check a non-strict consumer actually runs, and is the wrong mechanism for
  the categorical-palette case above unless the repo has also adopted strict mode.
- `compliance.approvedTemporaryExceptions` (a flat list of contract names): unrelated to color at
  all — it only suppresses `strict.<surface>.local-adapter` findings for declared `localAdapters`
  entries.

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

`ignorePaths` lists globs, relative to the manifest directory, for files that are not first-party source, such as committed build output. Globs follow exception `scope` syntax: `*` matches within one segment and `**` across segments, so a directory needs `dir/**`. See [Scanner scope](#scanner-scope) for what is already skipped. Use `ignorePaths` for code the app does not own; use `approvedExceptions` for code it does.

`approvedExceptions` entries must now use the canonical exception contract, not a free-form note. Each exception should declare:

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
- `removeBy` for time-bounded dependency exceptions
- `exitCondition`
- `status`
- `replacementIssue`, `rollbackPlan`, `riskLevel`, and `enforcementMode` for `dependency-boundary` exceptions

Dependency-boundary status contract:

- `active` for a reviewed live bypass
- `removing` when rollout is in progress
- `expired` when CI should fail and force cleanup

Under `compliance.strictMode`, an exception in status `active` or `removing` does not suppress `strict.*` findings; only `approved` and `temporary` do (see [Scanner scope](#scanner-scope)).

`gds-compliance` fails broad scopes such as `src/**` (`exception-broad-scope`). It reports fields the schema does not declare, values outside an enum or pattern and missing schema-required fields (`manifest.schema.*`), and missing exception fields (`exception-required-fields`, `exception-product-authored-metadata`, `dependency-boundary.missing-metadata`). Use [EXCEPTION_SURFACES.md](EXCEPTION_SURFACES.md) and [TEMPLATES/gds-adoption.json.template](TEMPLATES/gds-adoption.json.template) as the normative examples.

Additional enforcement now applies for creator-authored experience exceptions:

- `category: "product-authored-experience"` must also define `a11yRequirements`, `testingRequirements`, and `observabilityRequirements`
- an exception scope must match at least one repository file outside the skipped paths. Scopes are globs; a scope over a file type no rule reads produces a `path-not-scanned` notice, not an error
- local adapters with `status: "exception"` must be covered by an approved exception scope

### Consumers that cannot import the packages

A consumer with no React tree (for example a server-rendered Python app) does not pin `@sovereignsquad/gds-*` packages it cannot import, and omits `supportedEntryPoints` or declares it as `[]`. What GDS supports for such a consumer, and which contracts still apply, is stated in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider". A minimal manifest that `gds-compliance check` accepts:

```json
{
  "schemaVersion": 1,
  "gdsVersion": "7.18.1",
  "productArchetype": "public",
  "requiredContracts": ["control-height-min-target"],
  "localAdapters": [],
  "approvedExceptions": [],
  "migrationStatus": "planned",
  "owner": "platform-ui",
  "lastReviewedAt": "2026-10-01"
}
```

`requiredContracts` names the GDS contracts the app still meets; `control-height-min-target` is a rule id from [docs/ACCESSIBILITY_FLOOR.md](docs/ACCESSIBILITY_FLOOR.md). An app that mirrors GDS token values adds the exception and adapter entries of the "Runtime-constrained mirror" profile in [ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md). The scanner reads none of the app's stylesheets, templates or non-JavaScript code ([Scanner scope](#scanner-scope)).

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

When those fields are present, `gds-compliance` will flag:

- direct consumer `extendGdsTheme(...)` usage
- local Mantine theme construction in declared theme-ownership files that bypasses the approved GDS lanes

The output must name the offending theme ownership file and provide an approved remediation path. A valid failure should point the team back to shipped lanes such as `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, or `createPublicBrandTheme(...)`.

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

For repositories targeting true GDS-only enforcement, enable strict mode:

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
    "approvedTemporaryExceptions": ["MapPanel"]
  }
}
```

Strict mode adds hard failures for:
- local Mantine `AppShell` wrappers
- direct `@mantine/core` and `@tabler/icons-react` imports, unless an exception in status `approved` or `temporary` covers the file with a category the rule allows (`STRICT_RULE_METADATA`); the Mantine rule and its replacements are in [DEPENDENCY_GOVERNANCE.md, "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary)
- local shell/detail/listing/action/media/reporting/access adapters that are not approved or explicitly excepted
- legacy local button-wrapper patterns that bypass the canonical semantic action system
- local Mantine-card listing wrappers that should use `ListingCard`, `PublicProductCard`, `PublicFoodCard`, or `MediaCard`
- local media/upload wrappers that should use `MediaField` or `UploadDropzone`
- local reporting/chart wrappers that should use `ReportingSection`, `EvidencePanel`, `PeriodSelector`, or `ChartTokenPanel`
- local auth/access wrappers that should use `AuthShell`, provider identity controls, `AccessSummary`, or `AccessRecoveryPanel`

A wrapper rule reads the file's `import` and `export ... from` declarations. A file is exempt when it imports one of the rule's GDS names from `@sovereignsquad/gds` or `@sovereignsquad/gds-core`, each optionally with `/client` or `/server`. Names match by imported name, so aliases count, and so does `<Ns.Name>` through a namespace import. `import type` never counts. A Mantine component counts when it is imported from `@mantine/core` under any alias. Dynamic `import()` and `require()` are not read.

For the official reference site, strict mode should also be treated as the baseline expectation, not an optional maturity step. `apps/playground` is the canonical proof that docs, demos, and theme exploration can be delivered through GDS-owned contracts.

Recommended activation order:

1. migrate to `DiscoveryShell` and governed sidebar primitives
2. migrate action stacks to `ActionBar`
3. migrate repeated discovery cards to `ListingCard`
4. migrate detail surfaces to `DetailProfileShell`
5. migrate media/upload surfaces to `MediaField` and `UploadDropzone`
6. migrate reporting surfaces to `ReportingSection`, `EvidencePanel`, `PeriodSelector`, and `ChartTokenPanel`
7. migrate access/auth surfaces to `AuthShell`, provider identity controls, `AccessSummary`, and `AccessRecoveryPanel`
8. enable `strictMode` and keep any short-lived gaps in `approvedTemporaryExceptions`
9. add `approvedThemeLanes` and `themeOwnershipPaths` once provider/theme files are stable so custom branding-layer drift becomes measurable

Reference review input for migration teams:

- SSOT policy: [COMPONENTS_AND_PATTERNS.md](COMPONENTS_AND_PATTERNS.md)
- live pattern site: `https://sovereignsquad.github.io/general-design-system/patterns`

The compliance toolkit does not replace design review. It enforces the declared contract after teams have confirmed the shipped surface inventory.

Use this only for additive repo-local bans and legacy cleanup signals. Do not use it to carve holes in the canonical GDS ruleset.

## CI integration

Recommended consumer CI step:

```bash
npm run lint
gds-compliance validate-manifest --manifest ./gds-adoption.json
gds-compliance check --manifest ./gds-adoption.json
gds-compliance expire-check --manifest ./gds-adoption.json
```

If the repo uses the reference codemods during migration, run them in dry-run mode in PRs before switching to strict mode:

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
