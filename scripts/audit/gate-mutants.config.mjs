// Maps each governed gate to the mutants a correct implementation must kill.
//
// Verdict is inverted vs ordinary testing: under a planted defect a correct gate
// FAILS. A gate that exits 0 did not detect the defect; `claim` names the unsupported
// assertion.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The docs-governance mutant below plants a stale version on a real SSOT document. Its anchor
// must track VERSION rather than a literal frozen at the commit that wrote it, or the mutant
// goes INVALID (anchor not found) on the next release — exactly what happened at 6.5.0, caught
// by this repo's own release preflight rather than by CI.
const CURRENT_VERSION = readFileSync(resolve(import.meta.dirname, '../../VERSION'), 'utf8').trim();

// Same defect class as the version anchor above, one file over: this mutant plants a stale
// component count on docs/AI_AGENT_GUIDE.md, so its anchor must read the live census rather
// than freeze a number that changes every time a component ships (306 at #665's writing,
// 308 by #669's -- caught by this release's own preflight, not by CI).
const CURRENT_COMPONENT_COUNT = (() => {
  const source = readFileSync(
    resolve(import.meta.dirname, '../../apps/playground/src/generated-component-census.ts'), 'utf8',
  );
  const match = source.match(/GDS_PUBLIC_COMPONENT_COUNT = (\d+);/);
  if (!match) throw new Error('Could not read GDS_PUBLIC_COMPONENT_COUNT for the docs-governance mutant.');
  return match[1];
})();

/**
 * Gates deliberately not mutated, each with a reason and a review date.
 * An exemption without a reason, or past its `reviewBy`, fails the suite.
 */
export const EXEMPTIONS = {
  'build': { reason: 'The compiler is the gate; mutating source to prove tsc detects errors tests TypeScript, not GDS.', reviewBy: '2027-08-01' },
  'lint': { reason: 'ESLint is third-party and separately tested upstream.', reviewBy: '2027-08-01' },
  'test:run': { reason: 'The unit suite is itself the assertion layer; mutating it is the job of a full mutation run over packages, which is a separate initiative.', reviewBy: '2027-02-01' },
  'audit:dependencies': { reason: 'Asserts against a live npm advisory database; a planted mutation cannot produce a deterministic verdict.', reviewBy: '2027-02-01' },
  'audit:board': { reason: 'Soft-warns by design when the GitHub API is unreachable, so it cannot be relied on to fail deterministically in a sandbox.', reviewBy: '2027-02-01' },
  'verify:mantine': { reason: 'Compatibility smoke across Mantine 7/8/9 x React 18/19; mutating it would test Mantine, not GDS.', reviewBy: '2027-08-01' },
  'verify:commit-authors': { reason: 'Reads git history, which a file mutation cannot change; the identity matcher is unit-tested in scripts/lib/commit-identity.test.mjs. Its negative control was observed: run against the pre-rewrite main (7020286, 1a20fc2) it fails on both commits\' author and committer (#1003).', reviewBy: '2027-05-01' },
  'verify:references': { reason: 'Aggregate of 25 sub-gates; mutants belong on the individual scripts, which the aggregate only runs in sequence.', reviewBy: '2027-08-01' },
};

/**
 * Gate -> mutants. Each mutant states the CLAIM it tests.
 */
export const GATE_MUTANTS = [
  {
    npmScript: 'verify:umbrella-stylesheets',
    script: 'verify-umbrella-stylesheet-resolution.mjs',
    standalone: true,
    // Packs, installs and builds two consumers.
    timeoutMs: 600000,
    mutants: [
      {
        id: 'umbrella-stylesheets-detect-added-rule',
        claim: 'Detects an umbrella stylesheet that carries rules of its own',
        file: 'packages/gds/styles.css',
        find: '@import',
        replace: 'body { margin: 0; }\n@import',
        once: true,
      },
      {
        id: 'umbrella-stylesheets-detect-missing-font-family',
        claim: 'Detects a font stylesheet without the default family',
        file: 'packages/gds-theme/fonts.css',
        find: '@font-face{font-family:"Inter";',
        replace: '@font-face{font-family:"Other";',
      },
      {
        id: 'umbrella-stylesheets-detect-gds-rules-before-mantine',
        claim: 'Detects a GDS rule that a build puts before the Mantine rules',
        file: 'packages/gds-theme/fonts.css',
        find: '@font-face{font-family:"Inter";',
        replace: '[data-gds-viewport-gated="sm"]{display:none}@font-face{font-family:"Inter";',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:server-entry-boundaries',
    script: 'verify-server-entry-boundaries.mjs',
    standalone: true,
    mutants: [
      {
        id: 'server-entry-detects-star-export-in-a-client-module',
        claim: 'Detects a use client module with export *, which Next.js rejects with webpack',
        file: 'packages/gds-core/src/GdsAccessGate.tsx',
        find: "import { GdsTitle } from './GdsExampleScope.client';\n",
        replace: "import { GdsTitle } from './GdsExampleScope.client';\nexport * from './GdsAccessGateRuntime';\n",
        once: true,
      },
      {
        id: 'server-entry-detects-hook-in-a-module-without-use-client',
        claim: 'Detects a module loaded by a /server entry that calls a React hook without being marked use client',
        file: 'packages/gds-core/src/SimpleDataTable.tsx',
        find: "'use client';\n\n",
        replace: '',
        once: true,
      },
      {
        id: 'server-entry-detects-hook-behind-a-client-entry',
        claim: 'Detects a module loaded only by a /client entry that calls a React hook without being marked use client',
        file: 'packages/gds-admin/src/DataTable.tsx',
        find: "'use client';\n\n",
        replace: '',
        once: true,
      },
      {
        id: 'server-entry-detects-handler-on-a-mantine-component',
        claim: 'Detects a server module passing a function prop to a Mantine component',
        file: 'packages/gds-admin/src/AdminForms.tsx',
        find: "'use client';\n\n",
        replace: '',
        once: true,
      },
      {
        id: 'server-entry-detects-handler-on-a-dom-element',
        claim: 'Detects a server module passing a function prop to a DOM element',
        file: 'packages/gds-core/src/PeriodSelector.tsx',
        find: "'use client';\n\n",
        replace: '',
        once: true,
      },
      {
        id: 'server-entry-detects-compound-mantine-component',
        claim: 'Detects a server module rendering a property of a Mantine client module',
        file: 'packages/gds-admin/src/EditorScaffold.tsx',
        find: '<GridCol ',
        replace: '<Grid.Col ',
        once: true,
      },
      {
        id: 'server-entry-detects-call-into-a-use-client-module',
        claim: 'Detects a server module calling a function exported by a use client module',
        // GdsContentDesign (a server module) calls createGdsTextExpansionFixture from here.
        file: 'packages/gds-core/src/GdsI18nRuntime.shared.ts',
        find: "import { type ReactNode } from 'react';",
        replace: "'use client';\n\nimport { type ReactNode } from 'react';",
        once: true,
      },
      {
        id: 'server-entry-detects-function-prop-to-a-client-component',
        claim: 'Detects a server module passing a function prop to a component from a use client module',
        file: 'packages/gds-core/src/GdsAccessibilitySystemReference.tsx',
        find: "'use client';\n\n",
        replace: '',
        once: true,
      },
    ],
  },
  {
    // Run directly rather than through `verify:references`, which aggregates 25 sub-gates and
    // is exempted above for exactly that reason. This is the first of them to carry a mutant.
    npmScript: 'verify:docs-governance-consistency',
    script: 'verify-docs-governance-consistency.mjs',
    standalone: true,
    mutants: [
      {
        id: 'docs-governance-detects-stale-version-outside-the-old-list',
        claim: 'Detects a stale Version header on an Active SSOT document that the pre-#658 hand-written array did not cover',
        // docs/BADGE_SYSTEM.md was never in that array and sat at 6.0.0 for four releases.
        // The anchor and its replacement both read the live VERSION file (issue 663's sibling
        // defect: a mutant with a version number frozen in source breaks on every release).
        file: 'docs/BADGE_SYSTEM.md',
        find: `Version: ${CURRENT_VERSION}`,
        replace: 'Version: 0.0.0-mutant',
        once: true,
      },
      {
        id: 'docs-governance-detects-active-ssot-doc-with-no-version-header',
        claim: 'Detects an Active SSOT document that has no Version header at all, not just a stale one',
        // docs/MAP_SYSTEM.md, docs/SITE_ARCHITECTURE.md, and docs/ACCESS_GATE.md all shipped
        // this exact way: Active SSOT, no Version line, invisible to the derivation because it
        // only ever scanned docs that already had one (deep-audit finding F1). Deleting the
        // line this mutant plants proves the fix, rather than just re-proving the sibling
        // mutant above.
        file: 'docs/ACCESS_GATE.md',
        find: 'Status: Active SSOT\nVersion: ' + CURRENT_VERSION + '\n',
        replace: 'Status: Active SSOT\n',
        once: true,
      },
    ],
  },
  {
    // A member of the verify:references aggregate, run directly.
    npmScript: 'verify:api-docs-coverage',
    script: 'verify-api-docs-coverage.mjs',
    standalone: true,
    mutants: [
      {
        id: 'api-docs-coverage-detects-undocumented-public-export',
        claim: 'Detects a runtime name a public entry exports (the Tooltip passthrough) with no coverage entry',
        file: 'apps/playground/src/pattern-export-coverage.ts',
        find: "  { packageName: '@sovereignsquad/gds-core', exportName: 'Tooltip',",
        replace: "  { packageName: '@sovereignsquad/gds-core', exportName: 'TooltipRemoved',",
        once: true,
      },
      {
        id: 'api-docs-coverage-detects-entry-for-non-public-name',
        claim: 'Detects a coverage entry for a name no public entry exports, at runtime or as a type (#1041)',
        file: 'apps/playground/src/pattern-export-coverage.ts',
        find: 'export const patternExportCoverage: ExportCoverageEntry[] = [\n',
        replace: "export const patternExportCoverage: ExportCoverageEntry[] = [\n  { packageName: '@sovereignsquad/gds-theme', exportName: 'rgbToLab', status: 'support-api', registryId: 'color-theming', rationale: 'mutant' },\n",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:budgets',
    script: 'verify-budgets.mjs',
    mutants: [
      {
        id: 'budgets-detects-regression',
        claim: 'Detects a measured value exceeding its budget',
        file: 'audit/budgets.json',
        // Anchored on renderMutationScore, a `min` budget fixed at its ceiling of 100.
        find: '"value": 100,',
        replace: '"value": 200,',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:smoke-import-surface',
    script: 'verify-smoke-import-surface.mjs',
    mutants: [
      {
        id: 'smoke-detects-stale-import',
        claim: 'Detects a fixture import resolved from an entrypoint that does not export it — the exact issue 553 defect',
        file: 'scripts/verify-published-consumer-smoke.mjs',
        find: "import { ReferenceThemeExplorer } from '@sovereignsquad/gds-core/reference-theme-explorer';",
        replace: "import { ReferenceThemeExplorer } from '@sovereignsquad/gds/client';",
      },
    ],
  },
  {
    npmScript: 'verify:api-jsdoc-coverage',
    script: 'verify-api-jsdoc-coverage.mjs',
    standalone: true,
    mutants: [
      {
        id: 'jsdoc-detects-undocumented-export',
        claim: 'Reports true JSDoc coverage rather than a vacuous 0/0 = 100%',
        file: 'packages/gds-a11y/src/index.ts',
        find: ' * Renders a {@link GdsA11yReport} as plain text for CI logs.',
        replace: 'RENDERS_A_REPORT_PLACEHOLDER',
        // Strips the block terminator so the export directly below is undocumented.
        alsoRemove: [' */\nexport function formatGdsA11yReport'],
        replaceWith: ['\nexport function formatGdsA11yReport'],
      },
    ],
  },
  {
    // verify:theme-tokens validates graph structure only; a renamed role stays structurally
    // valid. Renaming makes the committed tokens/gds.tokens.json stale, so this drift check
    // catches it (verify:tokens-dtcg exits 1). Regenerating the artifact makes it pass again;
    // value regressions are caught separately by verify:theme-accessibility.
    npmScript: 'verify:tokens-dtcg',
    script: null,
    mutants: [
      {
        id: 'tokens-dtcg-detects-renamed-semantic-token',
        claim: 'Detects a semantic token disappearing from the published graph',
        file: 'packages/gds-theme/src/semantic-token-source.ts',
        find: "    '--gds-support': supportLight,",
        replace: "    '--gds-support-RENAMED': supportLight,",
        // verify-theme-token-contract imports from packages/gds-theme/dist; needs a rebuild to see a source mutation.
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:site-facts',
    script: null,
    mutants: [
      {
        id: 'site-facts-detects-stale-release-in-copy',
        claim: 'Detects site copy that names a GDS release other than the current one',
        file: 'apps/playground/src/showcase-pages.tsx',
        find: '<MetricCard label="npm line" value={targetGdsVersion}',
        replace: '<MetricCard label="npm line" value="6.4.0"',
      },
      {
        id: 'site-facts-detects-unexported-import-in-example',
        claim: 'Detects a code example importing a name its GDS entry does not export',
        file: 'apps/playground/src/info-pages.tsx',
        find: "import { PageHeader, SimpleDataTable } from '@sovereignsquad/gds/server';",
        replace: "import { PageHeader, SimpleDataTable, NotAnExport } from '@sovereignsquad/gds/server';",
      },
      {
        id: 'site-facts-detects-internal-shorthand-in-copy',
        claim: 'Detects internal shorthand or a tracker number in site copy',
        file: 'apps/playground/src/pattern-pages.tsx',
        find: "{ id: 'traceable', title: 'Matches the docs',",
        replace: "{ id: 'traceable', title: 'Traceable to SSOT (GH-644)',",
      },
      {
        id: 'site-facts-detects-tracker-number-in-package-copy',
        claim: 'Detects an issue number in copy a package component renders, outside the site copy files (#1039)',
        file: 'packages/gds-core/src/GdsPinSystemReference.tsx',
        find: 'The governing rule: the fill belongs to the activity',
        replace: 'The governing rule (issue 545): the fill belongs to the activity',
        once: true,
      },
      {
        id: 'site-facts-detects-guidance-for-unknown-entry',
        claim: 'Detects design guidance keyed to an entry the registry does not have',
        file: 'apps/playground/src/pattern-guidance.ts',
        find: "  'simple-data-tables': {",
        replace: "  'simple-data-tablez': {",
      },
      {
        id: 'site-facts-detects-drifted-licence',
        claim: 'Detects a site-facts module that no longer matches the published manifest',
        file: 'packages/gds/package.json',
        find: '"email": "gds@moldovancsaba.com"',
        replace: '"email": "someone-else@example.com"',
      },
    ],
  },
  {
    npmScript: 'verify:boundary',
    script: null,
    mutants: [
      {
        id: 'boundary-detects-new-vendor-selector',
        claim: 'Detects a vendor class selector added to the public stylesheet',
        // verify-css-boundary reads packages/gds-theme/styles.css directly, so no rebuild is needed.
        file: 'packages/gds-theme/styles.css',
        find: ':root {',
        replace: '.mantine-GdsMutant-root { color: inherit; }\n:root {',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:a11y-package',
    script: null,
    mutants: [
      {
        id: 'a11y-package-detects-required-peer',
        claim: 'Detects a gds-a11y peer dependency that is no longer optional',
        file: 'packages/gds-a11y/package.json',
        find: '"optional": true',
        replace: '"optional": false',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:token-contrast-scoring',
    script: null,
    mutants: [
      {
        id: 'token-contrast-detects-low-meta-text',
        claim: 'Detects a preset whose meta text falls below 4.5:1 on its card and page',
        // The npm script rebuilds gds-theme before scoring; requiresBuild restores dist/ afterwards.
        file: 'packages/gds-theme/src/presets/skyline.ts',
        find: "mutedLight: '#5f6d82',",
        replace: "mutedLight: '#c5ccd6',",
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:theme-tokens',
    script: 'verify-theme-token-contract.mjs',
    standalone: true,
    mutants: [
      {
        id: 'theme-tokens-detects-unresolvable-token-value',
        claim: 'Detects a token whose value does not resolve to a static CSS colour',
        file: 'packages/gds-theme/src/semantic-token-source.ts',
        find: "    '--gds-support': supportLight,",
        replace: "    '--gds-support': 'not-a-resolvable-color',",
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:component-catalog-parity',
    script: 'verify-component-catalog-parity.mjs',
    standalone: true,
    mutants: [
      {
        id: 'catalog-detects-unregistered-component',
        claim: 'Detects a public UI component that is neither registered nor exempted',
        file: 'packages/gds-core/src/index.ts',
        find: 'export',
        replace: 'export const GdsAuditMutantComponent = () => null;\nexport',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:vendor-pin',
    script: 'verify-vendor-governance.mjs',
    mutants: [
      {
        id: 'vendor-pin-detects-unpinned-version',
        claim: 'Detects a governed vendor dependency drifting off its pinned version',
        file: 'vendor-governance.json',
        find: '"pinnedRange": "^7.9.0 || ^8.3.0 || ^9.0.0"',
        replace: '"pinnedRange": "^1.0.0"',
      },
    ],
  },
  {
    npmScript: 'verify:theme-accessibility',
    script: 'verify-theme-accessibility.mjs',
    standalone: true,
    mutants: [
      {
        id: 'theme-a11y-detects-contrast-regression',
        // Scores the derived --gds-* semantic roles, not the vibe ATMOSPHERE palette.
        claim: 'Detects a semantic text colour dropping below its contrast floor',
        file: 'packages/gds-theme/src/semantic-token-source.ts',
        find: "    '--gds-text-body': vibe.textLight,",
        replace: "    '--gds-text-body': '#f5f5f5',",
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:tokens-dtcg',
    script: null,
    mutants: [
      {
        id: 'dtcg-detects-token-graph-drift',
        claim: 'Detects the committed DTCG graph drifting from the source tokens',
        file: 'tokens/gds.tokens.json',
        find: '"$value"',
        replace: '"$value_MUTANT"',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:registry-drift',
    script: null,
    mutants: [
      {
        id: 'registry-drift-detects-stale-committed-registry',
        claim: 'Detects the committed registry drifting from what source extraction produces',
        file: 'audit/registry.json',
        find: '"prop":',
        replace: '"prop_MUTANT":',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:tokens-entry',
    script: null,
    mutants: [
      {
        id: 'tokens-entry-detects-mantine-in-graph',
        claim: 'Detects a module in the /tokens graph that loads Mantine at runtime',
        file: 'packages/gds-theme/src/tokens.ts',
        find: "export { deltaE76 } from './color-math';",
        replace: "export { deltaE76 } from './color-math';\nexport { gdsTheme } from './theme';",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:token-single-source',
    script: null,
    mutants: [
      {
        id: 'single-source-detects-parallel-table',
        claim: 'Detects a semantic-role table re-declared outside semantic-token-source.ts',
        file: 'packages/gds-theme/src/vibe-themes.ts',
        find: 'const brandSemanticCssVariablesByPreset',
        replace:
          "const auditMutantTable = {\n  '--gds-brand-primary': '#123456',\n"
          + "  '--gds-bg-card': '#654321',\n  '--gds-text-body': '#abcdef',\n};\n\n"
          + 'const brandSemanticCssVariablesByPreset',
        once: true,
      },
      {
        id: 'single-source-detects-one-path-override',
        // Overrides a role on one consumption path only (provider vs document), with no duplicated table for a structural scan to catch.
        claim: 'Detects the two consumption paths resolving one role to different values',
        file: 'packages/gds-theme/src/brand-tokens.ts',
        find: '  const cssVariables = emitGoldAthleteCssVariables(ramps, axes);',
        replace: "  const cssVariables = emitGoldAthleteCssVariables(ramps, axes);\n  cssVariables['--gds-bg-card'] = '#ff0000';",
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:generated-imagery-only',
    script: null,
    mutants: [
      {
        id: 'imagery-detects-external-image',
        claim: 'Detects an image the site renders from a third-party host',
        file: 'apps/playground/src/pattern-pages.tsx',
        find: '            preview={(',
        replace: '            preview={<img alt="x" src="https://picsum.photos/id/1/64/64" />}\n            unusedPreview={(',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:theme-identity',
    script: null,
    mutants: [
      {
        id: 'identity-detects-collapsed-identity',
        claim: 'Detects an identity that no longer distinguishes themes',
        file: 'packages/gds-theme/src/theme-identity.ts',
        find: '  return `${preset}:${colorScheme}:${fnv1a(parts.join(\';\'))}`;',
        replace: '  return `constant:${fnv1a(\'\')}`;',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:accent-contrast',
    script: null,
    mutants: [
      {
        id: 'accent-detects-dark-fill-on-dark-page',
        claim: 'Detects a dark-scheme accent shade that no longer separates from the dark surface',
        file: 'packages/gds-theme/src/accent-axis.ts',
        find: "scheme === 'dark' ? liftGdsAccentForDarkSurface(shades[shade]) : shades[shade];",
        replace: 'shades[shade];',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
      {
        id: 'accent-detects-white-glyph-on-lifted-fill',
        claim: 'Detects a white glyph kept on a dark-scheme accent shade lifted too light to carry it',
        file: 'packages/gds-theme/src/accent-axis.ts',
        find: "scheme === 'dark' ? resolveGdsAccentGlyph(fill, on) : on;",
        replace: 'on;',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
      {
        id: 'accent-detects-illegible-base',
        claim: 'Detects an accent whose filled mode cannot carry its white foreground',
        file: 'packages/gds-theme/src/accent-axis.ts',
        find: "    plum: { base: '#7c3a6e' },",
        replace: "    plum: { base: '#e8d5e2' },",
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
      {
        id: 'accent-detects-a-sweep-that-measures-nothing',
        // Narrows the sweep to a single accent; must fail on the length assertion.
        claim: 'Detects a shortened sweep rather than accepting it as clean',
        file: 'packages/gds-theme/src/accent-axis.ts',
        find: "export const GDS_ACCENT_SHADES: GdsAccentShade[] = ['base', 'deep', 'deeper', 'deepest'];",
        replace: "export const GDS_ACCENT_SHADES: GdsAccentShade[] = ['base'];",
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:a11y-floor',
    script: null,
    mutants: [
      {
        id: 'a11y-floor-detects-thin-focus-ring',
        claim: 'Detects a theme thinning the focus ring below the 2px floor',
        file: 'packages/gds-theme/src/axes.ts',
        find: "  width: '2px',",
        replace: "  width: '1px',",
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
      {
        id: 'a11y-floor-detects-a-floor-that-checks-nothing',
        // A floor evaluating no rules also reports zero violations; the gate must prove rules are live via a canary.
        claim: 'Detects a floor that evaluates nothing and reports a vacuous pass',
        file: 'packages/gds-theme/src/accessibility-floor.ts',
        find: '  return gdsAccessibilityFloorRules.flatMap((rule) => rule.evaluate(ctx));',
        // Keeps ctx and the rule set referenced so the mutant compiles.
        replace: '  return gdsAccessibilityFloorRules.flatMap((rule) => (ctx ? [] : rule.evaluate(ctx)));',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-theme'],
      },
    ],
  },
  {
    npmScript: 'verify:density-token-adoption',
    script: null,
    mutants: [
      {
        id: 'density-detects-hardcoded-spacing',
        claim: 'Detects a component hardcoding spacing instead of reading the density axis',
        file: 'packages/gds-core/src/DetailFactsTable.tsx',
        find: "padding: 'var(--gds-space-list-item-padding-loose) var(--gds-space-panel-padding)'",
        replace: "padding: '0.625rem 1rem'",
        once: true,
      },
      {
        id: 'density-detects-step-in-spacing-prop',
        claim: 'Detects a component spacing prop naming a step instead of a space role (issue 1071)',
        file: 'packages/gds-core/src/MetricCard.tsx',
        find: '<Card withBorder padding="card-padding-loose"',
        replace: '<Card withBorder padding="lg"',
        once: true,
      },
      {
        id: 'density-detects-literal-length-in-spacing-prop',
        claim: 'Detects a component spacing prop set to a literal length (issue 1071)',
        file: 'packages/gds-core/src/ChatSurface.tsx',
        find: '<Group gap="text-gap" aria-label={label}>',
        replace: '<Group gap={6} aria-label={label}>',
        once: true,
      },
      {
        id: 'density-detects-undeclared-spacing-key',
        claim: 'Detects a spacing prop naming a key gdsTheme.spacing does not declare, which resolves to an undefined variable (issue 1078)',
        file: 'packages/gds-core/src/GdsMap.client.tsx',
        find: '<Stack gap="text-gap-tight" component="section"',
        replace: '<Stack gap="4xs" component="section"',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:colour-literals',
    script: null,
    mutants: [
      {
        id: 'colour-detects-hex-literal',
        claim: 'Detects a hex colour in a package component',
        file: 'packages/gds-core/src/GdsMapPinBadge.tsx',
        find: "const EMOJI_DISC_FILL = 'var(--mantine-color-dark-7)';",
        replace: "const EMOJI_DISC_FILL = '#1f2937';",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:shape-token-adoption',
    script: null,
    mutants: [
      {
        id: 'shape-detects-radius-size-prop',
        claim: 'Detects a radius prop on a size key instead of a theme default or radius role',
        file: 'packages/gds-core/src/MapPanel.tsx',
        find: '<Paper withBorder p="card-padding-loose">',
        replace: '<Paper withBorder radius="xl" p="card-padding-loose">',
        once: true,
      },
      {
        id: 'shape-detects-stylesheet-radius',
        claim: 'Detects a literal corner radius in a package stylesheet',
        file: 'packages/gds-theme/styles.css',
        find: 'border-radius: var(--gds-radius-input);',
        replace: 'border-radius: 4px;',
        once: true,
      },
      {
        id: 'shape-detects-hardcoded-radius',
        claim: 'Detects a component hardcoding a corner radius instead of reading the shape axis',
        file: 'packages/gds-core/src/MapPanel.tsx',
        find: "borderRadius: 'var(--gds-radius-image)' }",
        replace: 'borderRadius: 12 }',
        once: true,
      },
      {
        id: 'shape-detects-undeclared-radius-token',
        // An undeclared token reference renders as nothing, with no error.
        claim: 'Detects a var(--gds-radius-*) reference to a step or role the axis does not declare',
        file: 'packages/gds-core/src/MapPanel.tsx',
        find: "borderRadius: 'var(--gds-radius-image)' }",
        replace: "borderRadius: 'var(--gds-radius-nonexistent)' }",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:motion-scale',
    script: null,
    mutants: [
      {
        id: 'motion-scale-detects-offscale-literal',
        claim: 'Detects a shipped transition reintroducing a literal duration or easing',
        file: 'packages/gds-theme/styles.css',
        find: '  transition: top var(--gds-motion-duration-slow) var(--gds-motion-ease-standard), left var(--gds-motion-duration-slow) var(--gds-motion-ease-standard);',
        replace: '  transition: top 200ms ease, left 200ms ease;',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:motion-css',
    script: null,
    mutants: [
      {
        id: 'motion-css-detects-hand-edited-scale',
        // styles.css's motion scale is generated from motion.ts and must not be hand-edited.
        claim: 'Detects the stylesheet motion scale drifting from motion.ts',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-motion-duration-fast: 120ms;',
        replace: '  --gds-motion-duration-fast: 137ms;',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:token-reachability',
    script: null,
    mutants: [
      {
        id: 'reachability-detects-newly-unreachable-token',
        claim: 'Detects a declared token that no rule or component references',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-tour-spotlight-padding: 8px;',
        replace: '  --gds-tour-spotlight-padding: 8px;\n  --gds-audit-mutant-orphan: 4px;',
        once: true,
      },
      {
        id: 'reachability-detects-undefined-token',
        claim: 'Detects a token that the stylesheet reads without a fallback and nothing sets',
        file: 'packages/gds-theme/styles.css',
        find: 'flex: 0 1 var(--gds-product-pack-size);',
        replace: 'flex: 0 1 var(--gds-audit-mutant-undefined);',
        once: true,
      },
      {
        id: 'reachability-detects-expired-extension-point',
        claim: 'Detects an extension-point allowlist entry whose reviewBy date has passed',
        // Anchored on one whole entry of a token that nothing consumes; a consumed token's entry is never read.
        file: 'scripts/token-reachability.config.mjs',
        find: "  '--gds-accent-plum-base': { reason: 'Accent-axis token (issue 593). Every accent and shade is emitted for every preset so a category surface reads its colour from the theme; verify:accent-contrast proves the filled-mode guarantee.', reviewBy: '2027-08-01' },",
        replace: "  '--gds-accent-plum-base': { reason: 'Accent-axis token (issue 593). Every accent and shade is emitted for every preset so a category surface reads its colour from the theme; verify:accent-contrast proves the filled-mode guarantee.', reviewBy: '2020-01-01' },",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:component-census',
    script: null,
    mutants: [
      {
        id: 'census-detects-stale-published-count',
        claim: 'Detects a published component count that no longer matches the packages',
        // Mutates the component-name predicate, not the published number, so the anchor survives future component additions.
        file: 'scripts/lib/component-census.mjs',
        find: "  return /^[A-Z]/.test(name) && /[a-z]/.test(name) && !/^use[A-Z]/.test(name);",
        replace: "  return /^[A-Z]/.test(name) && /[a-z]/.test(name) && !/^use[A-Z]/.test(name) && !name.startsWith('Gds');",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:doc-counts',
    mutants: [
      {
        id: 'doc-counts-detects-stale-component-count',
        claim: 'Detects a documented component count that no longer matches the census',
        file: 'scripts/generate-doc-counts.mjs',
        find: '    components: Number(components),',
        replace: '    components: Number(components) + 1,',
        once: true,
      },
      {
        id: 'doc-counts-detects-stale-component-count-in-ai-guide',
        claim: 'Detects docs/AI_AGENT_GUIDE.md stating a component count that no longer matches the generated census (deep-audit F4)',
        file: 'docs/AI_AGENT_GUIDE.md',
        find: `ships <!-- gds:count:components -->${CURRENT_COMPONENT_COUNT}<!-- /gds:count --> components`,
        replace: 'ships <!-- gds:count:components -->250<!-- /gds:count --> components',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:command-list',
    mutants: [
      {
        id: 'command-list-detects-undescribed-release-script',
        claim: 'Detects a verify:release script with no description',
        file: 'scripts/script-descriptions.mjs',
        find: "  'verify:budgets': ",
        replace: "  'verify:budgets-renamed': ",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:architecture-doc',
    mutants: [
      {
        id: 'architecture-doc-detects-dropped-entry-point',
        claim: 'Detects a package entry point missing from the generated architecture table',
        file: 'scripts/generate-architecture-doc.mjs',
        find: "      entries: Object.keys(manifest.exports ?? { '.': true }),",
        replace: "      entries: Object.keys(manifest.exports ?? { '.': true }).slice(1),",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:ai-reserved-usage',
    script: null,
    mutants: [
      {
        id: 'ai-reserved-usage-detects-unsanctioned-reference',
        claim: 'Detects a --gds-ai-* reference in a scanned file that is not on the sanctioned consumer allowlist',
        // packages/gds-theme/styles.css is one of the two directories/files the gate scans
        // (packages/gds-core/src/** is the other); its very first line is a stable anchor.
        file: 'packages/gds-theme/styles.css',
        find: "@import '@mantine/core/styles.css';",
        replace: "@import '@mantine/core/styles.css'; /* --gds-ai-mutant-probe */",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:font-lane-coverage',
    script: null,
    mutants: [
      {
        id: 'font-coverage-detects-partial-lane',
        claim: 'Detects a font lane that cannot render every supported language',
        // Reads dist/; needs a rebuild.
        requiresBuild: ['@sovereignsquad/gds-theme'],
        // Strips the universal script fallback from the shared sans stack (hebrew/arabic/han/kana/hangul lose face; ja/ko/zh render tofu).
        file: 'packages/gds-theme/src/font-lanes.ts',
        find: 'const sansFallback = `Inter, "Inter Fallback", ${universalScriptFallback}, ${systemSans}`;',
        replace: 'const sansFallback = `Inter, "Inter Fallback", ${systemSans}`;',
        once: true,
      },
      {
        id: 'font-coverage-detects-request-to-another-host',
        claim: 'Detects a package stylesheet that loads a font from another host',
        file: 'packages/gds-theme/styles.css',
        find: "@import './fonts.css';",
        replace: "@import url('https://fonts.googleapis.com/css2?family=Inter');",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:stylesheet-prefixing',
    mutants: [
      {
        id: 'stylesheet-prefixing-detects-end-in-flex',
        claim: 'Detects `align-items: end` in a flex container of the theme stylesheet (#1342)',
        file: 'packages/gds-theme/styles.css',
        find: '[data-gds-product-art] {\n  display: flex;\n  align-items: flex-end;',
        replace: '[data-gds-product-art] {\n  display: flex;\n  align-items: end;',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:fonts-css',
    script: null,
    mutants: [
      {
        id: 'fonts-css-detects-hand-edit',
        claim: 'Detects a hand-edited face in fonts.css',
        file: 'packages/gds-theme/fonts.css',
        find: 'font-display:swap;src:url("./fonts/files/inter-latin-wght-normal.woff2")',
        replace: 'font-display:block;src:url("./fonts/files/inter-latin-wght-normal.woff2")',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:google-fonts',
    script: null,
    mutants: [
      {
        id: 'google-fonts-detects-stale-list',
        claim: 'Detects a family list that differs from its source',
        file: 'packages/gds-compliance/generated-google-fonts.js',
        find: 'ABeeZee|',
        replace: '',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:self-hosted-fonts-runtime',
    timeoutMs: 900000,
    mutants: [
      {
        id: 'self-hosted-fonts-detects-device-font',
        claim: 'Detects a lane whose Hebrew text falls back to a device font',
        file: 'packages/gds-theme/fonts.css',
        find: '@font-face{font-family:"Noto Sans Hebrew";',
        replace: '@font-face{font-family:"Other";',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:accent-background-vars',
    script: null,
    mutants: [
      {
        id: 'accent-background-vars-detects-stale-committed-list',
        claim: 'Detects the committed accent-background variable list drifting from ACCENT_ROLES',
        file: 'packages/gds-eslint-config/generated-accent-background-vars.js',
        find: '"--gds-brand-accent",',
        replace: '"--gds-brand-accent-MUTANT",',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:design-value-tokens',
    script: null,
    mutants: [
      {
        id: 'design-value-tokens-detects-stale-token-value',
        claim: 'Detects the committed value-to-token module drifting from the theme stylesheet',
        file: 'packages/gds-eslint-config/generated-design-values.js',
        find: "[16, '--gds-space-md'],",
        replace: "[18, '--gds-space-md'],",
        once: true,
      },
    ],
  },
  {
    // A member of the verify:references aggregate, run directly; reads the build outputs.
    npmScript: 'verify:reference-consumers',
    script: 'verify-reference-consumers.mjs',
    standalone: true,
    mutants: [
      {
        id: 'reference-consumers-detect-hand-written-css-value',
        claim: 'Detects a hand-written size in a reference app stylesheet',
        file: 'apps/reference-next/app/globals.css',
        find: 'margin: 0;',
        replace: 'margin: 12px;',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:design-rule-coverage-module',
    script: null,
    mutants: [
      {
        id: 'design-rule-coverage-module-detects-stale-committed-copy',
        claim: 'Detects the committed gds-core coverage module drifting from audit/design-rule-coverage.json',
        file: 'packages/gds-core/src/generated-design-rule-coverage.ts',
        find: "'default': { dominant:",
        replace: "'default_MUTANT': { dominant:",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:i18n-leakage',
    script: null,
    mutants: [
      {
        id: 'leakage-detects-untranslated-value',
        claim: 'Detects a locale pack shipping English where a translation belongs',
        // zh has no English cognates, so this can't false-positive the way a German `Pause` would.
        file: 'packages/gds-core/src/locales/zh.ts',
        find: "'gds.action.trendingUp': '趋势上升',",
        replace: "'gds.action.trendingUp': 'Trending Up',",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:pattern-coverage',
    script: null,
    mutants: [
      {
        id: 'pattern-coverage-detects-stale-derivation',
        claim: 'Detects a demo removed without the derived coverage being regenerated',
        // Anchored on a demo case label rather than a status that can legitimately change.
        file: 'apps/playground/src/pattern-pages.tsx',
        find: "    case 'searchable-select':",
        replace: "    case 'searchable-select-renamed':",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:site-claims',
    script: null,
    mutants: [
      {
        id: 'site-claims-detects-demo-word',
        claim: 'Detects the reference site calling one of its proof surfaces a demo',
        file: 'apps/playground/src/showcase-pages.tsx',
        find: 'How to read these proofs',
        replace: 'How to read these demos',
        once: true,
      },
      {
        id: 'site-claims-detects-malformed-rename',
        claim: 'Detects a substring rename that fused a replacement term onto another word',
        file: 'apps/playground/src/pattern-pages.tsx',
        find: "{ id: 'live', title: 'Live proofs',",
        replace: "{ id: 'live', title: 'Live proofnstrations',",
        once: true,
      },
      {
        id: 'site-claims-detects-short-visible-demo-label',
        claim: 'Detects a SHORT visible label calling a proof surface a demo',
        // `label: 'Live Demos'` is ten characters; the capture regex must not require a length floor above that.
        file: 'apps/playground/src/site-routes.ts',
        find: "    label: 'Live Proofs',",
        replace: "    label: 'Live Demos',",
        once: true,
      },
      {
        id: 'site-claims-detects-hardcoded-number',
        claim: 'Detects a number typed into visible prose instead of interpolated from its source',
        file: 'apps/playground/src/pattern-pages.tsx',
        find: "'Online orders account for %online% percent of visible orders; in-store orders account for %instore% percent.'",
        replace: "'Online orders account for 62 percent of visible orders; in-store orders account for 38 percent.'",
        once: true,
      },
      {
        id: 'site-claims-detects-unevidenced-claim',
        claim: 'Detects an absolute claim on the reference site with no registered evidence',
        file: 'scripts/site-claims.config.mjs',
        find: "  'Focus never depends on hover-only reveal.': {",
        replace: "  'Focus never depends on hover-only reveal. (mutant: registration removed)': {",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:component-color-pairs',
    script: null,
    mutants: [
      {
        id: 'component-pairs-detects-fixed-foreground-on-themeable-fill',
        claim: 'Detects a component pairing a themeable fill with a foreground not derived against it',
        // `--gds-text-on-inverse` is derived against `--gds-bg-inverse`; against the athlete-gold dark accent it drops to 1.22:1.
        file: 'packages/gds-core/src/BottomTabBar.tsx',
        find: "color: 'var(--gds-brand-accent-fg, var(--gds-text-on-inverse, var(--mantine-color-white)))',",
        replace: "color: 'var(--gds-text-on-inverse, var(--mantine-color-white))',",
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:mantine-governance',
    script: null,
    mutants: [
      {
        id: 'mantine-governance-detects-new-ungoverned-variable',
        claim: 'Detects a newly consumed --mantine-* variable that no GDS theme dictates',
        file: 'packages/gds-core/src/GdsBadge.tsx',
        // Must add a consumption, not swap one, or the ungoverned count doesn't move.
        find: 'var(--mantine-color-gray-1)',
        replace: 'var(--mantine-color-gray-1, var(--mantine-color-pink-6))',
        once: true,
      },
      {
        id: 'mantine-governance-detects-expired-delegation',
        claim: 'Detects a delegation whose reviewBy date has passed',
        file: 'scripts/mantine-governance.config.mjs',
        find: "reviewBy: '2027-08-01',\n  },\n  '--mantine-z-index-modal'",
        replace: "reviewBy: '2020-01-01',\n  },\n  '--mantine-z-index-modal'",
        once: true,
      },
    ],
  },
  {
    // Mutates the coverage half only, through scripts/verify-gate-coverage.mjs, so the suite does
    // not re-enter itself. The mutant runner's inverted verdicts are not mutation-tested.
    npmScript: 'verify:gates',
    script: 'verify-gate-coverage.mjs',
    standalone: true,
    mutants: [
      {
        id: 'gates-detect-expired-exemption',
        claim: 'Detects a release-chain gate exemption whose reviewBy date has passed',
        file: 'scripts/audit/gate-mutants.config.mjs',
        find: "'lint': { reason: 'ESLint is third-party and separately tested upstream.', reviewBy: '2027-08-01' },",
        replace: "'lint': { reason: 'ESLint is third-party and separately tested upstream.', reviewBy: '2020-01-01' },",
        once: true,
      },
      {
        id: 'gates-detect-uncovered-gate',
        claim: 'Detects a release-chain gate with neither mutants nor an exemption',
        file: 'scripts/audit/gate-mutants.config.mjs',
        find: "  'lint': { reason: 'ESLint is third-party and separately tested upstream.', reviewBy: '2027-08-01' },\n",
        replace: '',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:default-lane-axis-runtime',
    script: 'verify-default-lane-axis-runtime.mjs',
    standalone: true,
    mutants: [
      {
        id: 'default-lane-runtime-detects-sub-floor-control-height',
        claim: 'Detects a default control height that renders a NavLink row below the 44px floor',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-control-height-md: 44px;\n',
        replace: '  --gds-control-height-md: 24px;\n',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:default-lane-axis-tokens',
    script: 'verify-default-lane-axis-tokens.mjs',
    standalone: true,
    mutants: [
      {
        id: 'default-lane-detects-missing-pill-radius',
        claim: 'Detects a no-fallback axis read that a non-preset lane leaves undefined',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-radius-pill: 9999px;\n  --gds-radius-card:',
        replace: '  --gds-radius-card:',
        once: true,
      },
      {
        id: 'default-lane-detects-missing-badge-role',
        claim: 'Detects a badge colour role that a non-preset lane leaves undefined',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-badge-solid-success: light-dark(rgb(54, 118, 116), rgb(132, 191, 157));\n',
        replace: '',
        once: true,
      },
      {
        id: 'default-lane-detects-unresolved-transitive-reference',
        claim: 'Detects an axis token whose var() reference has no default-lane value',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-vibe-focus: var(--gds-vibe-text);\n',
        replace: '',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:axis-css',
    script: null,
    mutants: [
      {
        id: 'axis-css-detects-hand-edited-default',
        claim: 'Detects a hand-edited value in the generated axis-defaults block',
        file: 'packages/gds-theme/styles.css',
        find: '  --gds-radius-pill: 9999px;\n  --gds-radius-card:',
        replace: '  --gds-radius-pill: 999px;\n  --gds-radius-card:',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:built-entries',
    script: 'verify-built-entries.mjs',
    standalone: true,
    mutants: [
      {
        id: 'built-entries-detect-dropped-locale-side-effect',
        claim: 'Detects a lazy locale entry that a sideEffects-honouring bundler drops',
        file: 'packages/gds-core/package.json',
        find: '    "./dist/locales/lazy/*",\n',
        replace: '',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-core'],
      },
      {
        id: 'built-entries-detect-split-cjs-registry',
        claim: 'Detects the ESM and CommonJS builds getting separate locale registries in one process',
        file: 'packages/gds-core/src/locales/lazy/registry.ts',
        find: 'registryHost[REGISTRY_KEY] ?? new Map',
        replace: 'new Map',
        once: true,
        requiresBuild: ['@sovereignsquad/gds-core'],
      },
      {
        id: 'built-entries-detect-unresolvable-map-asset',
        claim: 'Detects a map.css that references an asset the package does not ship',
        file: 'packages/gds-core/scripts/copy-map-css.mjs',
        find: "const stripped = css.replace(/^\\s*background-image:\\s*url\\(images\\/[^)]+\\);\\r?\\n/gm, '');",
        replace: "const stripped = css;",
        alsoRemove: ["if (/url\\(images\\//.test(stripped)) {"],
        replaceWith: ["if (false) {"],
        once: true,
        requiresBuild: ['@sovereignsquad/gds-core'],
      },
    ],
  },
  {
    npmScript: 'verify:release-notes',
    script: null,
    mutants: [
      {
        id: 'release-notes-detect-unregenerated-changelog',
        claim: 'Detects a CHANGELOG.md edit whose release notes data was not regenerated',
        file: 'CHANGELOG.md',
        find: 'All notable policy changes to the General Design System are recorded here.',
        replace: 'All notable policy changes to the General Design System are recorded here.\n\n## 0.0.0 - 2026-01-01 — Planted',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:release-policy',
    script: null,
    mutants: [
      {
        id: 'release-policy-detects-removal-in-the-next-major',
        claim: 'Detects a deprecated name scheduled for removal before a full major has passed (#1049)',
        file: 'packages/gds-theme/src/theme-presets.ts',
        find: '/** @deprecated Use `harborThemePreset`. Deprecated in 6.10.0. Removed in 8.0.0. */',
        replace: '/** @deprecated Use `harborThemePreset`. Deprecated in 6.10.0. Removed in 7.0.0. */',
      },
      {
        id: 'release-policy-detects-deprecation-without-version',
        claim: 'Detects a @deprecated note that does not say when it was deprecated (#1049)',
        file: 'packages/gds-core/src/GdsMapPinPreviewCard.tsx',
        find: '/** @deprecated Use `category`. Deprecated in 6.10.0. Removed in 8.0.0. */',
        replace: '/** @deprecated Use `category`. Removed in 8.0.0. */',
      },
      {
        id: 'release-policy-detects-major-without-migration',
        claim: 'Detects a major release whose notes have no migration section (#1049)',
        file: 'CHANGELOG.md',
        find: 'All notable policy changes to the General Design System are recorded here.',
        replace: 'All notable policy changes to the General Design System are recorded here.\n\n## 7.0.0 - 2027-01-04 — Planted\n\n- A breaking change.',
        once: true,
      },
      {
        id: 'release-policy-detects-two-majors-in-a-quarter',
        claim: 'Detects two major releases in one calendar quarter (#1049)',
        file: 'CHANGELOG.md',
        find: 'All notable policy changes to the General Design System are recorded here.',
        replace: 'All notable policy changes to the General Design System are recorded here.\n\n## 8.0.0 - 2027-02-01 — Planted\n\n### Migration\n\n- A step.\n\n## 7.0.0 - 2027-01-04 — Planted\n\n### Migration\n\n- A step.',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:pattern-usage',
    script: null,
    mutants: [
      {
        id: 'pattern-usage-detects-unregenerated-demo',
        claim: 'Detects a pattern demo edit whose usage code was not regenerated',
        file: 'apps/playground/src/pattern-pages.tsx',
        find: 'progressLabel="Pattern-site coverage"',
        replace: 'progressLabel="Pattern-site coverage (planted)"',
      },
    ],
  },
  {
    npmScript: 'verify:package-readmes',
    script: null,
    mutants: [
      {
        id: 'package-readmes-detect-bootstrap-drift',
        claim: 'Detects an umbrella README whose bootstrap code differs from llms.txt',
        file: 'packages/gds/README.md',
        find: '<GdsProvider defaultColorScheme="light">',
        replace: '<GdsProvider defaultColorScheme="dark">',
        once: true,
      },
      {
        id: 'package-readmes-detect-unnamed-subpath',
        claim: 'Detects a README that omits one of its package exported subpaths',
        file: 'packages/gds-core/README.md',
        find: '`@sovereignsquad/gds-core/rich-text-editor`',
        replace: '`rich text editor`',
        once: true,
      },
      {
        id: 'package-readmes-detect-unpacked-llms',
        claim: 'Detects an umbrella tarball that no longer ships llms.txt',
        file: 'packages/gds/package.json',
        find: '    "llms.txt",\n',
        replace: '',
        once: true,
      },
    ],
  },
  {
    npmScript: 'verify:obligation-coverage',
    script: null,
    mutants: [
      {
        id: 'obligation-detects-new-undocumented-prop',
        claim: 'Detects a newly added prop that carries no JSDoc, without any manual registration',
        file: 'packages/gds-core/src/MapPanel.tsx',
        find: '  minHeight?: number | string;',
        replace: '  minHeight?: number | string;\n  auditMutantUndocumented?: string;',
        // The gate reads audit/registry.json; the registry must be regenerated for the new prop to be visible.
        regenerate: ['registry'],
      },
    ],
  },
];


/**
 * Mutants of the browser-driven gates, run by `npm run verify:gates:runtime` (verify-gates.mjs
 * --runtime) in its own CI job. Each mutant rebuilds the playground (and the package it plants a
 * defect in) and runs the gate against the built site, so the suite takes about an hour; it is
 * kept out of verify:release, which already runs each of these gates once.
 */
export const RUNTIME_GATE_MUTANTS = [
  {
    npmScript: 'verify:first-paint-safe-area-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'first-paint-detects-unpainted-colour-scheme',
      claim: 'Detects a pre-paint script that leaves the stored colour scheme to the application',
      file: 'packages/gds-theme/src/appearance.ts',
      find: "    `  root.setAttribute(${literal(GDS_COLOR_SCHEME_ATTRIBUTE)}, scheme);`,\n",
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }, {
      id: 'safe-area-detects-shell-ignoring-side-insets',
      claim: 'Detects a shell asked for safeArea="all" whose controls stay inside a side inset',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: "const allSides = safeArea === 'all';",
      replace: 'const allSides = false;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }],
  },
  {
    npmScript: 'verify:keyboard-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'keyboard-detects-dropped-blur-grace',
      claim: 'Detects a shell that moves while a button takes the focus, before its click arrives',
      file: 'packages/gds-core/src/useGdsKeyboard.client.ts',
      find: 'const BLUR_GRACE_MS = 400;',
      replace: 'const BLUR_GRACE_MS = 0;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'keyboard-detects-header-left-behind',
      claim: 'Detects a fitted shell whose header does not follow the visible top',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: '...(fit && !headerReleased ? { top: keyboard.visibleTop } : undefined),',
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }],
  },
  {
    npmScript: 'verify:anchored-layout-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'anchored-layout-detects-unanchored-content',
      claim: 'Detects a message box that is no longer held at the bottom of the shell',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: '    bottom: 0,\n    left: 0,\n    minHeight: 0,',
      replace: '    left: 0,\n    minHeight: 0,',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'anchored-layout-detects-covering-jump-control',
      claim: 'Detects a way back that sits over the message text',
      file: 'packages/gds-core/src/GdsJumpToLatest.client.tsx',
      find: "flex: 'none', display: 'flex'",
      replace: "flex: 'none', marginTop: -80, position: 'relative', display: 'flex'",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'anchored-layout-detects-composer-under-keyboard',
      claim: 'Detects a message box left under the phone keyboard',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: "      bottom: 'auto',\n      height: keyboard.visibleHeight,\n",
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'anchored-layout-detects-content-moved-by-the-page',
      claim: 'Detects content that moves from under the header when the browser leaves the page scrolled',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: "    position: 'fixed',\n    top: 0,",
      replace: "    position: 'absolute',\n    top: 0,",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }],
  },
  {
    npmScript: 'verify:screen-fit-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'screen-fit-detects-second-gutter',
      claim: 'Detects a second gutter on an ordinary page',
      file: 'packages/gds-theme/styles.css',
      find: '  --gds-container-gutter: max(0px, var(--gds-space-page-gutter) - var(--app-shell-padding, 0px));',
      replace: '  --gds-container-gutter: var(--gds-space-page-gutter);',
      once: true,
    }, {
      id: 'screen-fit-detects-gutter-of-nested-containers',
      claim: 'Detects a gutter that a nested container adds',
      file: 'packages/gds-theme/styles.css',
      find: '[data-gds-page-band-body]) > * {\n  --gds-container-gutter: 0px;',
      replace: '[data-gds-page-band-body]) > * {\n  --gds-container-gutter: initial;',
      once: true,
    }, {
      id: 'screen-fit-detects-text-at-an-edge',
      claim: 'Detects text that touches the edge of a coloured ground or a card',
      file: 'packages/gds-theme/styles.css',
      find: ':where(.gds-paper, .gds-card, [style*=\'background\'], [data-gds-bleed], [data-gds-page-shell])',
      replace: ':where([data-gds-page-shell])',
      once: true,
    }, {
      id: 'screen-fit-detects-article-at-a-side',
      claim: 'Detects an article that is not in the middle',
      file: 'packages/gds-core/src/ArticleShell.tsx',
      find: 'align="flex-start" justify="center"',
      replace: 'align="flex-start"',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'screen-fit-detects-strip-beside-panes',
      claim: 'Detects panes that stop before the end of the screen',
      file: 'packages/gds-theme/styles.css',
      find: '    [data-gds-panes-row][data-list] {\n      grid-template-columns: var(--gds-layout-pane-width) minmax(0, 1fr);',
      replace: '    [data-gds-panes-row][data-list] {\n      grid-template-columns: var(--gds-layout-pane-width) minmax(0, 20rem);',
      once: true,
    }, {
      id: 'screen-fit-detects-off-centre-form',
      claim: 'Detects a form at the side of its column',
      file: 'packages/gds-theme/styles.css',
      find: '  grid-template-columns: minmax(0, var(--entry-max));\n  justify-content: center;',
      replace: '  grid-template-columns: minmax(0, var(--entry-max));\n  justify-content: start;',
      once: true,
    }, {
      id: 'screen-fit-detects-lone-form',
      claim: 'Detects a form that stands alone on a wide screen',
      file: 'packages/gds-theme/styles.css',
      find: '@container gds-entry (min-width: 34rem)',
      replace: '@container gds-entry (min-width: 240rem)',
      once: true,
    }, {
      id: 'screen-fit-detects-cards-left-narrow',
      claim: 'Detects cards that do not fill their pane',
      file: 'packages/gds-theme/styles.css',
      find: '  padding: var(--gds-space-panel-padding);\n  overflow-y: auto;\n',
      replace: '  padding: var(--gds-space-panel-padding) calc(3 * var(--gds-space-panel-padding));\n  overflow-y: auto;\n',
      once: true,
    }, {
      id: 'screen-fit-not-blind-to-narrow',
      claim: 'The measurement reports a page that is held narrow',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'if (!exceeds(before) && !exceeds(after)) return true;',
      replace: 'if (!exceeds(before) || !exceeds(after)) return true;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }, {
      id: 'screen-fit-not-blind-to-off-centre',
      claim: 'The measurement reports reading text that is off centre',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'exceeds(Math.abs(before - after))',
      replace: 'exceeds(before - after - room.right)',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }, {
      id: 'screen-fit-not-blind-to-strips',
      claim: 'The measurement reports an empty strip at a side of the screen',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'if (!exceeds(end - start)) continue;',
      replace: 'if (!exceeds(end - start, screen.right)) continue;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }, {
      id: 'screen-fit-not-blind-to-empty-columns',
      claim: 'The measurement reports a column that shows nothing',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'if (!contents(child).length) {',
      replace: 'if (!child.childNodes) {',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }, {
      id: 'screen-fit-not-blind-to-height',
      claim: 'The measurement reports empty height while a list scrolls',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'const scrollers = root.scrollHeight > innerHeight + 1 ? []',
      replace: 'const scrollers = root.scrollHeight > 0 ? []',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }, {
      id: 'screen-fit-not-blind-to-missing-area',
      claim: 'The measurement fails when the area is not on the page',
      file: 'packages/gds-a11y/src/screen-fit.ts',
      find: 'found = matches.length || area ? matches',
      replace: 'found = matches.length ? matches',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-a11y'],
    }],
  },
  {
    npmScript: 'verify:adaptive-layout-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'adaptive-layout-detects-empty-third-column',
      claim: 'Detects a wide screen that leaves out the third pane',
      file: 'packages/gds-theme/styles.css',
      find: '@container gds-panes (min-width: 44rem)',
      replace: '@container gds-panes (min-width: 120rem)',
      once: true,
    }, {
      id: 'adaptive-layout-detects-count-over-icon',
      claim: 'Detects a count pill that covers the icon in the rail',
      file: 'packages/gds-theme/styles.css',
      find: '        grid-row: 2;\n        max-width: 100%;\n',
      replace: '        grid-row: 1;\n        max-width: 100%;\n',
      once: true,
    }, {
      id: 'adaptive-layout-detects-shared-scrolling',
      claim: 'Detects panes that do not scroll on their own',
      file: 'packages/gds-theme/styles.css',
      find: '  padding: var(--gds-space-panel-padding);\n  overflow-y: auto;\n',
      replace: '  padding: var(--gds-space-panel-padding);\n',
      once: true,
    }, {
      id: 'adaptive-layout-detects-sections-off-screen',
      claim: 'Detects a page of sections that hides the choice on an upright phone',
      file: 'packages/gds-theme/styles.css',
      find: "> :is([data-gds-pane='list'], [data-gds-pane='content']) {",
      replace: "> :is([data-gds-pane='content']) {",
      once: true,
    }, {
      id: 'adaptive-layout-detects-section-width-change',
      claim: 'Detects content that changes width between a short and a long section',
      file: 'packages/gds-theme/styles.css',
      find: '  scrollbar-gutter: stable;\n',
      replace: '',
      once: true,
    }, {
      id: 'adaptive-layout-detects-missing-card-column',
      claim: 'Detects a card column left out where it fits',
      file: 'packages/gds-theme/styles.css',
      find: '--gds-layout-card-min-width: 13.5rem;',
      replace: '--gds-layout-card-min-width: 26rem;',
      once: true,
    }, {
      id: 'adaptive-layout-detects-single-entry-column',
      claim: 'Detects an explanation that stays above its form on a wide screen',
      file: 'packages/gds-theme/styles.css',
      find: '@container gds-entry (min-width: 34rem)',
      replace: '@container gds-entry (min-width: 240rem)',
      once: true,
    }, {
      id: 'adaptive-layout-detects-explanation-scrolled-away',
      claim: 'Detects an explanation that leaves the screen beside a long form',
      file: 'packages/gds-theme/styles.css',
      find: '      position: sticky;\n      inset-block-start: 0;\n      align-self: start;\n',
      replace: '      align-self: start;\n',
      once: true,
    }, {
      id: 'adaptive-layout-detects-section-opened-midway',
      claim: 'Detects a section that opens where the last one was scrolled to',
      file: 'packages/gds-core/src/GdsPaneLayout.client.tsx',
      find: '    if (content) content.scrollTop = 0;\n',
      replace: '    void content;\n',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'adaptive-layout-detects-lost-focus',
      claim: 'Detects focus left behind in a pane that is no longer on screen',
      file: 'packages/gds-core/src/GdsPaneLayout.client.tsx',
      find: '    pane(view)?.focus({ preventScroll: true });\n',
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'adaptive-layout-detects-cut-off-board-column',
      claim: 'Detects board columns that leave no room for a folded one, so a column is cut off',
      file: 'packages/gds-core/src/kanbanTracks.ts',
      find: 'strip: -page.folded / open,',
      replace: 'strip: 0,',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'adaptive-layout-detects-stop-inside-a-view',
      claim: 'Detects scrolling that stops at a folded column, where the view from there cuts a column off',
      file: 'packages/gds-core/src/KanbanBoard.client.tsx',
      find: 'scrollMarginInlineStart: stop,',
      replace: 'scrollMarginInlineStart: stop && 0,',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'adaptive-layout-detects-scroll-between-columns',
      claim: 'Detects a board that stops scrolling between two columns',
      file: 'packages/gds-theme/styles.css',
      find: '  scroll-snap-type: x mandatory;\n',
      replace: '',
      once: true,
    }],
  },
  {
    npmScript: 'verify:enlarged-text-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'enlarged-text-detects-header-off-screen',
      claim: 'Detects an enlarged header row that runs off the screen instead of wrapping',
      file: 'packages/gds-theme/styles.css',
      find: '  flex-wrap: wrap !important;\n',
      replace: '',
      once: true,
    }, {
      id: 'enlarged-text-detects-header-over-content',
      claim: 'Detects a header that covers the page because its rows are not measured',
      file: 'packages/gds-core/src/useGdsHeaderContentHeight.client.ts',
      find: 'const height = content.offsetHeight;',
      replace: 'const height = 0;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'enlarged-text-detects-columns-that-squeeze-the-text',
      claim: 'Detects a sidebar and a rail that keep their place while enlarged text has no room beside them (#1221)',
      file: 'packages/gds-core/src/enlarged-breakpoint.client.tsx',
      find: 'return enabled && em ? inPixels(em * textSize / 100) : undefined;',
      replace: 'return enabled && em && textSize < 100 ? inPixels(em) : undefined;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'enlarged-text-detects-unbounded-panel-layout',
      claim: 'Detects a filled side panel layout that grows with its content',
      file: 'packages/gds-core/src/GdsSidePanelLayout.client.tsx',
      find: 'data-gds-side-panel-fill={fillHeight || undefined}',
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'enlarged-text-detects-wrong-camera-side',
      claim: 'Detects an inset kept on the side away from the camera',
      file: 'packages/gds-theme/src/safe-area-sides.client.ts',
      find: "angle === 90 ? 'left' : 'right'",
      replace: "angle === 90 ? 'right' : 'left'",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }],
  },
  {
    npmScript: 'verify:theme-preset-ssr-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'theme-preset-ssr-detects-missing-dark-scheme-block',
      claim: 'Detects a preset document whose dark-scheme variables never apply on the first paint',
      file: 'packages/gds-theme/src/theme-preset-document.ts',
      find: "[data-mantine-color-scheme='dark'] {",
      replace: "[data-mantine-color-scheme='dim'] {",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }, {
      id: 'theme-preset-ssr-detects-missing-preset-attribute',
      claim: 'Detects a preset document that leaves data-gds-theme-preset off <html>',
      file: 'packages/gds-theme/src/theme-preset-document.ts',
      find: "    'data-gds-theme-preset': preset,\n",
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }],
  },
  {
    npmScript: 'verify:invalid-field-border-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'invalid-field-border-detects-preset-border-winning',
      claim: 'Detects an invalid field whose border keeps the colour a preset paints on every field',
      file: 'packages/gds-theme/styles.css',
      find: 'border-color: var(--gds-state-danger) !important;',
      replace: 'border-color: var(--gds-state-danger);',
      once: true,
    }, {
      id: 'invalid-field-border-detects-ignored-aria-invalid',
      claim: 'Detects a Mantine field marked only with aria-invalid that shows no error border',
      file: 'packages/gds-theme/styles.css',
      find: "  .mantine-Input-input[aria-invalid='true'],\n",
      replace: '',
      once: true,
    }],
  },
  {
    npmScript: 'verify:consumer-theme-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'consumer-theme-detects-skip-link-below-the-edge',
      claim: 'Detects a skip link that shows without the focus',
      file: 'packages/gds-theme/styles.css',
      find: 'inset-block-end: calc(100% + var(--gds-space-xl, 2rem));',
      replace: 'inset-block-start: 0;',
      once: true,
    }, {
      id: 'consumer-theme-detects-unpainted-brand-page',
      claim: 'Detects a brand page colour that is not painted on the page',
      file: 'packages/gds-theme/src/brand-tokens.ts',
      find: "    '--gds-neutral-page': variables['--gds-bg-page'],\n",
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }, {
      id: 'consumer-theme-detects-unreadable-hover',
      claim: 'Detects a filled button whose measured label is unreadable under the pointer',
      file: 'packages/gds-theme/src/filled-hover.ts',
      find: 'const MIN_LABEL_RATIO = 4.5;',
      replace: 'const MIN_LABEL_RATIO = 1;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }, {
      id: 'consumer-theme-detects-fixed-feature-colour',
      claim: 'Detects a feature mark that ignores the primary a preset paints',
      file: 'packages/gds-theme/styles.css',
      find: 'html[data-gds-theme-preset] [data-gds-primary-tint]:where(',
      replace: 'html[data-gds-theme-preset] [data-gds-primary-tint-off]:where(',
      once: true,
    }, {
      id: 'consumer-theme-detects-collapsed-product-pack',
      claim: 'Detects a drawn product pack without a width',
      file: 'packages/gds-theme/styles.css',
      find: 'flex: 0 1 var(--gds-product-pack-size);',
      replace: 'flex: 0 1 0;',
      once: true,
    }, {
      id: 'consumer-theme-detects-two-tone-drawer',
      claim: 'Detects a drawer whose title row has another colour than its content (#1342)',
      file: 'packages/gds-theme/styles.css',
      find: '  background-color: var(--gds-overlay-fill);\n',
      replace: '',
      once: true,
    }, {
      id: 'consumer-theme-detects-cut-fact-label',
      claim: 'Detects a long word that runs out of its column in the facts band (#1342)',
      file: 'packages/gds-theme/styles.css',
      find: '[data-gds-facts] dt > div {\n  min-width: 0;',
      replace: '[data-gds-facts] dt > div {\n  min-width: auto;',
      once: true,
    }, {
      id: 'consumer-theme-detects-ignored-badge-colour',
      claim: 'Detects a poster badge that ignores the theme colour set for it (#1342)',
      file: 'packages/gds-theme/styles.css',
      find: 'background: var(--gds-poster-badge-bg, var(--gds-brand-accent));',
      replace: 'background: var(--gds-brand-accent);',
      once: true,
    }, {
      id: 'consumer-theme-detects-broken-consent-word',
      claim: 'Detects a consent button too narrow for a word of its label (#1348)',
      file: 'packages/gds-theme/styles.css',
      find: '  flex: 1 1 min-content;\n',
      replace: '  flex: 1 1 0;\n',
      once: true,
    }, {
      id: 'consumer-theme-detects-unlevel-card-actions',
      claim: 'Detects a card in a grid column that is not as tall as its row (#1348)',
      file: 'packages/gds-theme/styles.css',
      find: ':is(.mantine-Grid-col, li) > [data-gds-product-card]:only-child',
      replace: 'li > [data-gds-product-card]:only-child',
      once: true,
    }, {
      id: 'consumer-theme-detects-cut-pack-line',
      claim: 'Detects a brand line that is too wide for its drawn pack (#1348)',
      file: 'packages/gds-core/src/GdsProductArt.tsx',
      find: 'const CAPITAL_WIDTH = 0.76;',
      replace: 'const CAPITAL_WIDTH = 0.4;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'consumer-theme-detects-narrow-page-band',
      claim: 'Detects a page band whose ground stops at its container (#1348)',
      file: 'packages/gds-theme/styles.css',
      find: '  box-shadow: 0 0 0 100vmax var(--gds-band-bg);\n',
      replace: '',
      once: true,
    }, {
      id: 'consumer-theme-detects-unreadable-page-band',
      claim: 'Detects secondary text on a page band in the colour meant for the page (#1348)',
      file: 'packages/gds-theme/styles.css',
      find: '  --gds-vibe-muted: var(--gds-band-muted);\n  padding-block: var(--gds-space-section-gap-xloose);',
      replace: '  padding-block: var(--gds-space-section-gap-xloose);',
      once: true,
    }, {
      id: 'consumer-theme-detects-floating-footer',
      claim: 'Detects an inverse footer that ends above the bottom of a short page (#1348)',
      file: 'packages/gds-theme/styles.css',
      find: '  margin-block-start: auto;\n  background: var(--gds-bg-inverse);',
      replace: '  background: var(--gds-bg-inverse);',
      once: true,
    }, {
      id: 'consumer-theme-detects-ignored-page-band-colour',
      claim: 'Detects a page band that ignores the theme colour set for it (#1360)',
      file: 'packages/gds-theme/styles.css',
      find: '--gds-band-bg: var(--gds-page-band-bg, color-mix(in srgb, var(--gds-bg-brand) 10%, var(--gds-bg-page)));',
      replace: '--gds-band-bg: color-mix(in srgb, var(--gds-bg-brand) 10%, var(--gds-bg-page));',
      once: true,
    }, {
      id: 'consumer-theme-detects-squeezed-product-description',
      claim: 'Detects a product description that does not use the width of its card (#1360)',
      file: 'packages/gds-core/src/ProductCard.tsx',
      find: '<Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>',
      replace: '<Text size="sm" c="dimmed" maw="60%" lineClamp={contract.descriptionClamp}>',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }, {
      id: 'consumer-theme-detects-short-card-header-band',
      claim: 'Detects a card header band that stops before the edge of the card (#1360)',
      file: 'packages/gds-theme/styles.css',
      find: '  max-width: calc(100% + var(--card-padding, 0px) * 2 * var(--gds-surface-header-bleed, 0));\n',
      replace: '',
      once: true,
    }, {
      id: 'consumer-theme-detects-collapsed-poster-grid',
      claim: 'Detects a grid without a width in the poster hero (#1360)',
      file: 'packages/gds-theme/styles.css',
      find: '[data-gds-poster-media] > [data-gds-grid] {\n  width: 100%;',
      replace: '[data-gds-poster-media] > [data-gds-grid] {\n  width: auto;',
      once: true,
    }, {
      id: 'consumer-theme-detects-mixed-field-corners',
      claim: 'Detects a multi-line field with other corners than a one-line field (#1360)',
      file: 'packages/gds-theme/src/theme.ts',
      find: 'props.radius === undefined ?',
      replace: "props.radius === undefined && !('multiline' in props) ?",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }, {
      id: 'consumer-theme-detects-detached-button-icon',
      claim: 'Detects a short button label that stands away from its icon (#1360)',
      file: 'packages/gds-theme/styles.css',
      find: '[data-gds-button-label-stack] > * {\n  display: inline-flex;',
      replace: '[data-gds-button-label-stack] > * {\n  display: flex;\n  width: 100%;\n  justify-content: space-between;',
      once: true,
    }, {
      id: 'consumer-theme-detects-fixed-heading-size',
      claim: 'Detects a section heading that ignores the size a theme gives it on a phone (#1348)',
      file: 'packages/gds-theme/src/axes.ts',
      find: 'tokens[`--gds-heading-${level}-size`] = fluidHeadingSize(min.px, size.px);',
      replace: 'tokens[`--gds-heading-${level}-size`] = fluidHeadingSize(size.px, size.px);',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme'],
    }],
  },
  {
    npmScript: 'verify:theme-geometry-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'theme-geometry-detects-card-ignoring-radius-role',
      claim: 'Detects a Card whose radius no longer follows the theme card radius role',
      file: 'packages/gds-theme/src/theme.ts',
      find: "        radius: 'var(--gds-radius-card)',",
      replace: "        radius: 'lg',",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }, {
      id: 'theme-geometry-detects-style-prop-role-unresolved',
      claim: 'Detects a space role that a Mantine style prop (p, px, m*) can no longer resolve',
      file: 'packages/gds-theme/src/theme.ts',
      find: "'panelpadding': 'var(--gds-space-panel-padding)'",
      replace: "'panelpadding-unresolved': 'var(--gds-space-panel-padding)'",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }, {
      id: 'theme-geometry-detects-navigation-placement-ignored',
      claim: 'Detects a shell that renders sidebar-end navigation at the start edge',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: "  const atEnd = placement === 'sidebar-end';",
      replace: '  const atEnd = false;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:forced-colors-runtime',
    timeoutMs: 600000,
    mutants: [{
      // Forced-colors mode itself replaces colours and gradient images, so a planted colour or
      // gradient defect cannot reach the screen; outline width and style are not forced.
      id: 'forced-colors-detects-missing-focus-outline',
      claim: 'Detects a focused control with no visible focus outline in forced-colors mode',
      file: 'packages/gds-theme/styles.css',
      find: '    outline-color: Highlight !important;\n    outline-style: solid !important;\n    outline-width: var(--gds-focus-ring-width) !important;',
      replace: '    outline-color: Highlight !important;\n    outline-style: none !important;\n    outline-width: 0 !important;',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:link-color-runtime',
    timeoutMs: 1200000,
    mutants: [{
      id: 'link-color-detects-anchor-inheriting-text',
      claim: 'Detects an Anchor under a preset that renders in the inherited text colour, not the link role',
      file: 'packages/gds-theme/styles.css',
      find: "html[data-gds-theme-preset] .mantine-Anchor-root.mantine-Text-root:not([data-gds-link-tone='text']):not([style*='color']):where(:not([data-gds-fixed-tone])) {",
      replace: "html[data-gds-theme-preset] .mantine-Anchor-root.mantine-Text-root[data-gds-link-role-off]:not([data-gds-link-tone='text']):not([style*='color']):where(:not([data-gds-fixed-tone])) {",
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:focus-ring-runtime',
    timeoutMs: 300000,
    mutants: [{
      id: 'focus-ring-detects-ring-off-role',
      claim: 'Detects the global focus ring painting a colour other than the canonical focus role before hydration (#769)',
      file: 'packages/gds-theme/styles.css',
      find: '  outline: var(--gds-focus-ring-width) var(--gds-focus-ring-style) var(--gds-focus-ring-color) !important;',
      replace: '  outline: var(--gds-focus-ring-width) var(--gds-focus-ring-style) var(--gds-focus-ring) !important;',
      once: true,
    }],
  },
  {
    npmScript: 'verify:focus-ring-preset-runtime',
    timeoutMs: 1200000,
    mutants: [{
      id: 'focus-ring-preset-detects-input-border-off-role',
      claim: 'Detects a preset input focus border painted outside the canonical focus role (#769)',
      file: 'packages/gds-theme/styles.css',
      find: '  border-color: var(--gds-focus-ring-color) !important;\n  box-shadow: 0 0 0 calc(var(--gds-focus-ring-width) * 1.5)',
      replace: '  border-color: var(--gds-vibe-accent) !important;\n  box-shadow: 0 0 0 calc(var(--gds-focus-ring-width) * 1.5)',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:theme-trust-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'theme-trust-detects-missing-header-marker',
      claim: 'Detects a DocsShell header without its governed actions marker',
      file: 'packages/gds-core/src/DocsShell.tsx',
      find: '            data-gds-docs-shell-actions\n',
      replace: '            data-gds-docs-shell-actions-removed\n',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:input-zoom-guard-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'input-zoom-guard-detects-small-input-font',
      claim: 'Detects xs/sm inputs rendering below 16px, which iOS zooms on focus (issue 379)',
      file: 'packages/gds-theme/src/theme.ts',
      find: "'--input-fz': `max(1rem, ${GDS_CONTROL_TOKENS[step].fontSize})`",
      replace: "'--input-fz': GDS_CONTROL_TOKENS[step].fontSize",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }],
  },
  {
    npmScript: 'verify:kanban-drag-accessibility-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'kanban-detects-unlabelled-drag-handle',
      claim: 'Detects a Kanban drag handle with no accessible name',
      file: 'packages/gds-core/src/KanbanBoard.client.tsx',
      find: '              aria-label={dragHandleLabel}\n',
      replace: '              aria-label={dragHandleLabel ? undefined : undefined}\n',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:card-surface-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'card-surface-detects-ignored-declared-surface',
      claim: 'Detects Card painting the body colour over a preset\'s declared opaque surface (#865)',
      file: 'packages/gds-theme/src/theme.ts',
      find: "          background: 'var(--gds-vibe-card, var(--gds-panel-paint, var(--mantine-color-body)))',",
      replace: "          background: 'var(--mantine-color-body)',",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }, {
      id: 'card-surface-detects-dropped-surface-tint',
      claim: 'Detects a component surface tint overridden by a preset !important paper/card rule (#1102)',
      file: 'packages/gds-theme/styles.css',
      find: 'html[data-gds-theme-preset][data-mantine-color-scheme] :is(.gds-paper, .gds-card)[data-gds-surface-tint]:where(:not([data-gds-fixed-tone])) {',
      replace: 'html[data-gds-theme-preset][data-mantine-color-scheme] :is(.gds-paper, .gds-card)[data-gds-surface-tint-off]:where(:not([data-gds-fixed-tone])) {',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:button-variants-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'button-variants-detects-illegible-filled-label',
      claim: 'Detects a filled button label painted in its own background colour',
      file: 'packages/gds-theme/styles.css',
      find: '  color: var(--gds-action-fill-fg, var(--mantine-color-white));\n  box-shadow: 0 12px 34px color-mix(in srgb, var(--gds-vibe-glow) 58%, transparent);',
      replace: '  color: var(--gds-vibe-primary);\n  box-shadow: 0 12px 34px color-mix(in srgb, var(--gds-vibe-glow) 58%, transparent);',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:word-wrap-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'word-wrap-detects-mid-word-breaks',
      claim: 'Detects text that breaks words which would have fitted on their line (#982)',
      file: 'packages/gds-theme/styles.css',
      find: '  overflow-wrap: break-word;\n',
      replace: '  overflow-wrap: break-word;\n  word-break: break-all;\n',
      once: true,
      requiresBuild: ['playground'],
    }, {
      id: 'word-wrap-detects-clipped-button-labels',
      claim: 'Detects a button label cut off where a long word cannot be hyphenated',
      file: 'packages/gds-theme/styles.css',
      find: '  display: block;\n  height: auto;\n  min-width: 0;\n',
      replace: '  height: auto;\n  min-width: 0;\n',
      once: true,
      requiresBuild: ['playground'],
    }, {
      id: 'word-wrap-detects-clipped-badge-labels',
      claim: 'Detects a badge label cut off in accessibility mode',
      file: 'packages/gds-theme/styles.css',
      find: '  white-space: normal;\n  overflow-wrap: break-word;\n  text-overflow: clip;\n',
      replace: '  white-space: nowrap;\n  overflow-wrap: break-word;\n  text-overflow: clip;\n',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:viewport-reachability-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'viewport-reachability-detects-long-german-heading',
      claim: 'Detects a heading whose compound word makes the page scroll sideways in German (#1360)',
      file: 'packages/gds-core/src/BrowseSurface.tsx',
      find: 'miw={0} maw={760}',
      replace: 'maw={760}',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'viewport-reachability-detects-physical-slider-mark',
      claim: 'Detects slider marks placed from the left, whose label reaches past the screen under right-to-left (#1365)',
      file: 'packages/gds-theme/styles.css',
      find: `.mantine-Slider-markWrapper[style*="--mark-offset: 0%"] {
  inset-inline-start: 0% !important;
}
.mantine-Slider-markWrapper[style*="--mark-offset: 100%"] {
  inset-inline-start: 100% !important;
}
.mantine-Slider-markLabel {
  --gds-slider-label-shift: calc(-50% + var(--slider-size) / 2);
  transform: translate(var(--gds-slider-label-shift), calc(var(--mantine-spacing-xs) / 2));
}
[dir='rtl'] .mantine-Slider-markLabel {
  --gds-slider-label-shift: calc(50% - var(--slider-size) / 2);
}
.mantine-Slider-markWrapper[style*="--mark-offset: 0%"] .mantine-Slider-markLabel {
  --gds-slider-label-shift: 0%;
}
`,
      replace: `.mantine-Slider-markWrapper[style*="--mark-offset: 0%"] {
  left: 0% !important;
}
.mantine-Slider-markWrapper[style*="--mark-offset: 100%"] {
  left: 100% !important;
}
.mantine-Slider-markLabel {
  transform: translate(calc(-50% + var(--slider-size) / 2), calc(var(--mantine-spacing-xs) / 2));
}
`,
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:accessibility-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'accessibility-detects-missing-focus-ring',
      claim: 'Detects controls that draw no focus ring while they have keyboard focus (#1366)',
      file: 'packages/gds-theme/styles.css',
      find: '  outline: var(--gds-focus-ring-width) var(--gds-focus-ring-style) var(--gds-focus-ring-color) !important;',
      replace: '  outline: none !important;',
      once: true,
      requiresBuild: ['playground'],
    }, {
      id: 'accessibility-detects-unnamed-slider',
      claim: 'Detects a slider whose thumb has no accessible name',
      file: 'packages/gds-core/src/GdsFormControls.tsx',
      find: "        thumbLabel={ariaLabel ?? (typeof label === 'string' ? label : 'Slider')}\n",
      replace: "        aria-label={ariaLabel ?? (typeof label === 'string' ? label : 'Slider')}\n",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:touch-target-floor-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'touch-target-floor-detects-controls-that-stay-small',
      claim: 'Detects controls that keep their mouse size on a touch screen (#1283)',
      file: 'packages/gds-theme/styles.css',
      find: '    --gds-touch-target-min: var(--gds-control-height-md);',
      replace: '',
      once: true,
      requiresBuild: ['playground'],
    }, {
      id: 'touch-target-floor-detects-box-below-its-label',
      claim: 'Detects a radio that hangs below its label in a row that centres its parts (#1283)',
      file: 'packages/gds-theme/styles.css',
      find: '    align-self: flex-start;\n  }\n  /* A field of one line',
      replace: '  }\n  /* A field of one line',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:rendering-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'rendering-detects-keyboard-unreachable-scroll-region',
      claim: 'Detects a scroll region that cannot be reached from the keyboard (WCAG 2.1.1, #986)',
      file: 'packages/gds-theme/src/theme.ts',
      find: '        viewportProps: { tabIndex: 0 },',
      replace: '        viewportProps: {},',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }],
  },
  {
    npmScript: 'verify:map-preview-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'map-preview-detects-clipped-preview-card',
      claim: 'Detects the selected-pin preview card cut off by a clipping ancestor at 390px (#1037)',
      file: 'packages/gds-core/src/GdsMap.client.tsx',
      find: '<Box data-gds-map-preview-dock="">',
      replace: '<Box data-gds-map-preview-dock="" style={{ maxHeight: 120, overflow: \'hidden\' }}>',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:prose-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'prose-detects-underlined-button-link',
      claim: 'Detects prose rules that reach a Button inside GdsProse (#819)',
      file: 'packages/gds-theme/styles.css',
      find: '.gds-prose :where(a:not(.mantine-Button-root)) {',
      replace: '.gds-prose :where(a) {',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-theme', 'playground'],
    }],
  },
  {
    npmScript: 'verify:overlay-opacity-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'overlay-opacity-detects-translucent-dialog',
      claim: 'Detects dialog content without the opaque overlay surface under a translucent preset (#1036)',
      file: 'packages/gds-theme/styles.css',
      find: 'html[data-gds-theme-preset][data-mantine-color-scheme] .gds-overlay-content.gds-paper',
      replace: 'html[data-gds-theme-preset][data-mantine-color-scheme] .gds-overlay-content-removed.gds-paper',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:site-navigation-runtime',
    timeoutMs: 600000,
    mutants: [{
      id: 'site-navigation-detects-new-page-not-at-top',
      claim: 'Detects a client-side navigation that keeps the previous page\'s scroll position',
      file: 'packages/gds-core/src/GdsRouteScroll.client.tsx',
      find: "      } else {\n        window.scrollTo({ left: 0, top: 0, behavior: 'auto' });\n        return;",
      replace: '      } else {\n        return;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'site-navigation-detects-arrival-restoring-another-documents-position',
      claim: 'Detects a page opened from a deep link that restores the previous document\'s scroll position instead of going to its #fragment (#1043)',
      file: 'packages/gds-core/src/GdsRouteScroll.client.tsx',
      find: 'const arrival = firstRun.current && documentOpenedByNavigation();',
      replace: 'const arrival = firstRun.current && documentOpenedByNavigation() && false;',
      // Both halves of the fix: an arrival treated as a restore, and one shared key per entry.
      alsoRemove: ['return `${locationKey} ${pathname}`;'],
      replaceWith: ['return pathname ? locationKey : locationKey;'],
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'site-navigation-detects-internal-shorthand-on-a-rendered-page',
      claim: 'Detects internal shorthand in text a page renders from a package component, such as the Theme Lab (#1039)',
      file: 'packages/gds-core/src/ReferenceThemeExplorer.copy.ts',
      find: "    runtimeLane: 'Theme export:',",
      replace: "    runtimeLane: 'Runtime lane:',",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'site-navigation-detects-target-under-the-sticky-header',
      claim: 'Detects a #fragment jump that leaves its target under the fixed header (#1044)',
      file: 'packages/gds-core/src/DiscoveryShell.tsx',
      find: "useGdsScrollPadding('top', scrollOffset);",
      // Still reads the variable: an unused one fails the type build before the gate runs.
      replace: "useGdsScrollPadding('top', scrollOffset && '0px');",
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'site-navigation-detects-a-second-h1-from-an-example',
      claim: 'Detects a page shell inside a catalog example rendering a second h1 (#1050)',
      file: 'packages/gds-core/src/GdsExampleScope.client.tsx',
      find: '  return useGdsInExample() ? (Math.min(order + 1, 6) as GdsHeadingOrder) : order;',
      replace: '  return order;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }, {
      id: 'site-navigation-detects-a-dialog-open-on-arrival',
      claim: 'Detects a catalog page that opens a dialog without the reader asking (#1052)',
      file: 'apps/playground/src/pattern-pages.tsx',
      find: '  const [filtersOpen, setFiltersOpen] = useState(false);',
      replace: '  const [filtersOpen, setFiltersOpen] = useState(true);',
      once: true,
      requiresBuild: ['playground'],
    }, {
      id: 'site-navigation-detects-back-to-top-leaving-focus-behind',
      claim: 'Detects Back to top that scrolls up without moving focus to the page title (#1051)',
      file: 'packages/gds-core/src/GdsPageNavigation.client.tsx',
      find: '      title.focus({ preventScroll: true });',
      replace: '      void title;',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core', 'playground'],
    }],
  },
  {
    npmScript: 'verify:button-motion-runtime',
    timeoutMs: 900000,
    mutants: [{
      id: 'button-motion-detects-missing-keyframes',
      claim: 'Detects a declared success motion whose keyframes do not exist (#1000)',
      file: 'packages/gds-theme/styles.css',
      find: '@keyframes gds-button-pop-in {',
      replace: '@keyframes gds-button-pop-in-removed {',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:badge-contrast',
    timeoutMs: 600000,
    mutants: [{
      id: 'badge-contrast-detects-translucent-badge',
      claim: 'Detects a badge tint mixed against transparent, which has no contrast ratio of its own (issue 597)',
      file: 'packages/gds-theme/styles.css',
      find: '  background: color-mix(in srgb, var(--gds-vibe-primary) 15%, var(--gds-bg-card));',
      replace: '  background: color-mix(in srgb, var(--gds-vibe-primary) 15%, transparent);',
      once: true,
      requiresBuild: ['playground'],
    }],
  },
  {
    npmScript: 'verify:next-server-components',
    timeoutMs: 1200000,
    mutants: [{
      id: 'next-server-components-detects-hook-component-without-directive',
      claim: 'Detects a /server-entry component that uses a hook but ships without \'use client\', which fails next build in a Server Component (#1002)',
      file: 'packages/gds-core/src/PublicShell.tsx',
      find: "'use client';\n\n",
      replace: '',
      once: true,
      requiresBuild: ['@sovereignsquad/gds-core'],
    }],
  },
];

/**
 * Mutants that legitimately survive today because the gate they target has a known,
 * filed weakness. Fails once `reviewBy` passes.
 */
export const KNOWN_SURVIVORS = {
  // Empty. New entries need a reason and a review date.
};

