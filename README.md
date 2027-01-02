# General Design System

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-11-17

[![npm](https://img.shields.io/npm/v/@sovereignsquad/gds)](https://www.npmjs.com/package/@sovereignsquad/gds)
[![GDS Quality](https://github.com/sovereignsquad/general-design-system/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/sovereignsquad/general-design-system/actions/workflows/quality.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A governed React design system built on Mantine: components, design tokens, theme presets, style profiles and page templates, with accessibility and localization enforced by release gates. This repository is the single source of truth for design, UI and UX across projects.

- **Live reference site:** [sovereignsquad.github.io/general-design-system](https://sovereignsquad.github.io/general-design-system/). Every component renders live, with its usage code.
- **Release notes:** [/releases](https://sovereignsquad.github.io/general-design-system/releases), built from [CHANGELOG.md](CHANGELOG.md).

## Quick start

```bash
npm install @sovereignsquad/gds react react-dom
```

Import the stylesheet once at the app entry, then mount one `GdsProvider` at the root:

```tsx
import ReactDOM from 'react-dom/client';
// Releases up to 7.4.1 lack this export: use @sovereignsquad/gds-theme/styles.css there.
import '@sovereignsquad/gds/styles.css'; // once, before your own styles
import { GdsProvider, MetricCard, PageTitle, SectionPanel, SemanticButton } from '@sovereignsquad/gds/client';

function App() {
  return (
    <>
      <PageTitle>Requests</PageTitle>
      <SectionPanel title="This week">
        <MetricCard label="Open requests" value={12} />
        <SemanticButton action="refresh" />
      </SectionPanel>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <GdsProvider>
    <App />
  </GdsProvider>,
);
```

Next.js App Router, the server/client split and peer dependencies are covered in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md).

## What's included

- **Components and patterns:** shells, navigation, forms, data tables, charts, maps, overlays, feedback and access gates. See the [pattern catalog](https://sovereignsquad.github.io/general-design-system/patterns) and [COMPONENTS_AND_PATTERNS.md](COMPONENTS_AND_PATTERNS.md).
- **Page templates:** dashboards, workspace inbox, asset manager, analytics, settings, CRUD editors and error and empty states.
- **Theming:** colour presets in light and dark, plus style profiles (`minimal`, `soft`, `structured`) for corner radius, density and elevation. Try them in the [Theme Lab](https://sovereignsquad.github.io/general-design-system/themes). See [THEME_GOVERNANCE.md](THEME_GOVERNANCE.md).
- **Accessibility:** an accessibility floor enforced for every preset and scheme, plus runtime contrast, word-wrap and rendering checks. See [docs/ACCESSIBILITY_FLOOR.md](docs/ACCESSIBILITY_FLOOR.md).
- **Localization:** component messages in 12 locales, with right-to-left support. See [Where the language files are](#where-the-language-files-are).
- **Tooling:** `gds-compliance` adoption checks, an ESLint config and codemods.

## Community

- [CONTRIBUTING.md](CONTRIBUTING.md): how to propose and land a change.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): Contributor Covenant 2.1.
- [SECURITY.md](SECURITY.md): how to report a vulnerability privately.
- Known issues: the [open issues labelled `bug`](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3Abug). No document keeps a separate list.

## Use with AI coding agents

GDS is built to be consumed by AI coding agents, not just humans:

- **Universal entry point:** [`llms.txt`](llms.txt), also served at https://sovereignsquad.github.io/general-design-system/llms.txt: the machine-readable index any LLM coding tool can read. It covers what GDS is, install, the non-negotiable rules, which style profile suits which product, packages, component families, and where to read more.
- **Agent usage guide:** [`docs/AI_AGENT_GUIDE.md`](docs/AI_AGENT_GUIDE.md) — how an agent installs, loads the GDS stylesheet, wraps the app in `GdsProvider`, styles with props/tokens, and honors the GDS contracts.
- **Drop-in repo rules:** [`TEMPLATES/AGENTS.md.template`](TEMPLATES/AGENTS.md.template) (the cross-tool `AGENTS.md` standard) — copy into a consuming repo as `AGENTS.md` so every agent session builds with GDS automatically.
- **Creating a new GDS theme:** [`TEMPLATES/GDS_THEME_CREATION_PROMPT.md`](TEMPLATES/GDS_THEME_CREATION_PROMPT.md) — a copy-pasteable brief for any Claude session (Claude Code, Claude for Design, or plain claude.ai) to prepare a new environment and build a theme lane, including how to responsibly import an externally-produced design (a Figma file, a screenshot, Claude Design output) instead of copying it directly. See [`CONTRIBUTING.md`](CONTRIBUTING.md#importing-an-externally-designed-theme) and [`THEME_GOVERNANCE.md`](THEME_GOVERNANCE.md) for the governing rules.

The quickest start for any agent: install `@sovereignsquad/gds`, import `@sovereignsquad/gds/styles.css` once at the app entry, wrap the app once in `GdsProvider`, and compose shipped components with no custom CSS. Import the Mantine components GDS re-exports from a GDS entry, never from `@mantine/core`; see [DEPENDENCY_GOVERNANCE.md "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary). Releases up to `7.4.1` do not export it: use `@sovereignsquad/gds-theme/styles.css` there.

## How to Use This Design System

This repository serves as the central, hardened hub for all UI, UX, and design patterns across projects. It is organized around strict foundation rules, reusable component contracts, a cross-project pattern service model, and governance requirements.

### Getting Started

> **Mandatory first step for consumers:** import the GDS stylesheet exactly once at your app entry, before your own app styles — `import '@sovereignsquad/gds/styles.css'`. Without it, GDS surfaces (including dropdown/menu/overlay backgrounds) render unstyled. `GdsProvider` does not replace it: the stylesheet supplies the default `--gds-*` role, overlay and motion tokens, the Google fonts, served from the app, and the `forced-colors`, `prefers-reduced-motion` and `:focus-visible` rules. It already includes the Mantine core and notifications stylesheets, so do not import those separately. See [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md). An app that installs the split packages instead of the umbrella imports the same sheets from `@sovereignsquad/gds-theme`; either way, import exactly one. Releases up to `7.4.1` do not export it: use `@sovereignsquad/gds-theme/styles.css` there.

1. **Familiarize Yourself with the Foundation**: Start by reading [FOUNDATION.md](FOUNDATION.md) to understand the core principles, accessibility baselines, and our strict Mantine token policies.
2. **Review the Component Contracts**: Before building a new UI component or workflow, check [COMPONENTS_AND_PATTERNS.md](COMPONENTS_AND_PATTERNS.md) to see if a canonical pattern already exists for buttons, tables, modals, public shells, docs pages, or public data surfaces. Its [Component Selection Rules](COMPONENTS_AND_PATTERNS.md#component-selection-rules) state when a panel, card, metric or progress component is the wrong choice and what to use instead.
3. **Open the Live Pattern Catalog**: Use [https://sovereignsquad.github.io/general-design-system/patterns](https://sovereignsquad.github.io/general-design-system/patterns) to inspect the public, registry-backed reference site that demonstrates the documented contracts directly.
4. **Use the Pattern Service Model**: Before borrowing from Mantine UI or another project, read [PATTERN_SERVICE_MODEL.md](PATTERN_SERVICE_MODEL.md) to convert references into governed, reusable contracts.
5. **Read the Service Backbone Plan**: Use [SERVICE_BACKBONE_IMPLEMENTATION_PLAN.md](SERVICE_BACKBONE_IMPLEMENTATION_PLAN.md) to understand how the GDS operates as a reliable, cross-project service with adoption, validation, and portfolio layers.
6. **Adopt & Migrate**: Use [GOVERNANCE_AND_ADOPTION.md](GOVERNANCE_AND_ADOPTION.md) to understand how to correctly implement this system in a new or legacy codebase, including the required local project statement, the adoption manifest, and compliance tooling.
7. **Run the Adoption Playbook**: Use [ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md) when converting a local mirror, a legacy UI system, or a new product to direct package consumption.
8. **Check Compatibility & Release Rules**: Use [COMPATIBILITY_AND_RELEASES.md](COMPATIBILITY_AND_RELEASES.md) before wiring package installs, CI/Vercel builds, or framework upgrades.

> **Prefer to learn by building?** Follow the hands-on
> [Tutorial: Build a CRUD Admin Screen with GDS Primitives](docs/TUTORIAL_CRUD_ADMIN_SCREEN.md)
> to assemble a real list/detail/create/update screen from the governed resource,
> form, table, and shell primitives, step by step.

### What You Can Find Here

- **Core Principles & Tokens**: [FOUNDATION.md](FOUNDATION.md) — The fundamental rules that guide UI decisions, dark/light modes, and Mantine boundaries.
- **Component Contracts & Patterns**: [COMPONENTS_AND_PATTERNS.md](COMPONENTS_AND_PATTERNS.md) — Required behaviors for standard UI elements and full-page workflows.
- **Live Pattern Catalog**: [https://sovereignsquad.github.io/general-design-system/patterns](https://sovereignsquad.github.io/general-design-system/patterns) — The public registry-backed component and pattern reference site with family pages for foundations, public, operations, data, access, and feedback coverage.
- **API Reference**: [https://sovereignsquad.github.io/general-design-system/api](https://sovereignsquad.github.io/general-design-system/api) and [API_REFERENCE.md](API_REFERENCE.md) — Registry-backed package export reference with import paths, runtime lanes, accessibility notes, state contracts, and verification coverage.
- **Maturity Capabilities**: [https://sovereignsquad.github.io/general-design-system/maturity](https://sovereignsquad.github.io/general-design-system/maturity) — The seven recommended high-value capability groups with issue links, package lanes, benefits, accessibility, observability, rollback, testing, and product-owner delivery value in every supported site language.
- **Product Use Cases**: [https://sovereignsquad.github.io/general-design-system/use-cases](https://sovereignsquad.github.io/general-design-system/use-cases) and [USER_GUIDE.md](USER_GUIDE.md) — Product-owner adoption guide for choosing GDS package lanes and operational checks.
- **CLI and Low-Level Design**: [CLI_AND_LLD.md](CLI_AND_LLD.md) — Verification command inventory and the low-level docs/i18n architecture.
- **Coverage Matrix**: [https://sovereignsquad.github.io/general-design-system/coverage](https://sovereignsquad.github.io/general-design-system/coverage) — Route-level parity view of documented patterns versus live runtime representation status.
- **Interactive Theme Lab**: [https://sovereignsquad.github.io/general-design-system/themes](https://sovereignsquad.github.io/general-design-system/themes) — Live testing for shipped theme presets, colorful app lanes, light/dark behavior, token surfaces, and the bounded creator-authored theming lane.
- **Feature request intake**: [https://sovereignsquad.github.io/general-design-system/request-feature](https://sovereignsquad.github.io/general-design-system/request-feature) — Canonical intake for capability requests, governance questions, and missing contracts.
- **Repository hygiene rule**: only reusable GDS components, patterns, docs, compliance, migration, release, or package work belongs on this repository's [issue board](PROJECT_BOARD.md). Product-specific requests must be transferred or closed with an explicit owner.
- **Pattern Service Model**: [PATTERN_SERVICE_MODEL.md](PATTERN_SERVICE_MODEL.md) — The reusable cross-project process for borrowing Mantine-native patterns, promoting them into contracts, and enforcing consistency.
- **Service Backbone Plan**: [SERVICE_BACKBONE_IMPLEMENTATION_PLAN.md](SERVICE_BACKBONE_IMPLEMENTATION_PLAN.md) — The operating model that makes the GDS reliable, adaptable, and replicable across a portfolio of projects.
- **GDS 3.0.0 Implementation Plan**: [GDS_3_0_IMPLEMENTATION_PLAN.md](GDS_3_0_IMPLEMENTATION_PLAN.md) — The next major-release plan for the adoption platform, reference site, feature intake, compliance, and release process.
- **Governance & Migration**: [GOVERNANCE_AND_ADOPTION.md](GOVERNANCE_AND_ADOPTION.md) — Strict rules on how projects must adopt the system, review PRs, and deprecate old code.
- **Adoption & Migration Playbook**: [ADOPTION_AND_MIGRATION_PLAYBOOK.md](ADOPTION_AND_MIGRATION_PLAYBOOK.md) — The canonical step-by-step path from local mirrors or legacy UI systems to direct `@sovereignsquad/gds` or granular `@sovereignsquad/gds-*` package consumption.
- **Architecture**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — the packages, their entry points and dependencies, and the theme preset model, with the package and preset tables generated from the manifests and the preset registry.
- **Compatibility & Releases**: [COMPATIBILITY_AND_RELEASES.md](COMPATIBILITY_AND_RELEASES.md) — Supported Mantine/React/Next ranges and browsers, subpath exports, version alignment, the versioning and deprecation policy, support, and upgrade expectations.
- **Documentation Versioning**: [docs/DOCUMENTATION_VERSIONING.md](docs/DOCUMENTATION_VERSIONING.md) — How to read docs for a specific version: current major on `main`/the live site, and every released version (including the previous major `2.x` at `gds-v2.6.5`) immutably addressable at its `gds-v*` release tag, plus the support policy.
- **Case Study — ClassScout**: [docs/CASE_STUDY_CLASSSCOUT.md](docs/CASE_STUDY_CLASSSCOUT.md) — How a real consumer integration's 10 blocking gaps became 10 governed, reusable GDS components instead of app-local one-offs.
- **Case Studies by Screen**: [docs/CASE_STUDIES_BY_SCREEN.md](docs/CASE_STUDIES_BY_SCREEN.md) — Three screen-organized case studies (list-detail admin, public discovery, kiosk/large-screen) composed from the canonical layout templates and walked across the named size classes, plus the recorded foldable/dual-screen decision.
- **Dependency Governance**: [DEPENDENCY_GOVERNANCE.md](DEPENDENCY_GOVERNANCE.md) — React, Mantine, and Tabler dependency classes, import boundaries, exception lifecycle, compatibility gates, and risk reporting.
- **Installation Guide**: [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) — The canonical production install path, runtime bootstrap, verification sequence, and common setup mistakes for consumers.
- **Release Publish Runbook**: [RELEASE_PUBLISH.md](RELEASE_PUBLISH.md) — Authenticated npm publish flow, dry-run command, and recovery guidance.
- **Verified Consumer Install Proof**: [VERIFIED_CONSUMER_INSTALL_PROOF.md](VERIFIED_CONSUMER_INSTALL_PROOF.md) — The current evidence for Next 15 / React 19 / Mantine 8 and 9 package consumption plus the canonical npm install path.
- **Compliance Toolkit**: [COMPLIANCE_TOOLKIT.md](COMPLIANCE_TOOLKIT.md) — Shared lint, manifest validation, stale-doc detection, banned-import governance, and repo-level drift checks.
- **Reference Codemods**: [scripts/codemods/README.md](scripts/codemods/README.md) — Narrow, production-safe migration helpers for shells, actions, listing cards, Mantine controls, Tabler icons, raw controls, inline styles, alerts/confirms, and tables, verified by `node scripts/verify-codemods.mjs`.
- **Layout Primitives**: [docs/LAYOUT_PRIMITIVES.md](docs/LAYOUT_PRIMITIVES.md) — Governed Box, Stack, Inline, Cluster, Grid, Split, Sidebar, Bleed, and Container composition APIs with responsive token props and replacement guidance.
- **Safe Styling API**: [docs/SAFE_STYLING.md](docs/SAFE_STYLING.md) — Token-backed style contracts, media wrappers, overflow wrappers, responsive visibility, scanner guidance, and do-not-use examples.
- **Site Navigation**: [docs/SITE_NAVIGATION.md](docs/SITE_NAVIGATION.md) — `GdsRouteScroll` (top of page on a new route, `#id` targets scrolled to and focused, Back restores position) and `GdsSiteSearch` / `GdsSearchButton` (Ctrl+K site search with ranked, grouped results) and `GdsSearchField` (the same search as a field in the page).
- **Icon Registry**: [docs/ICON_REGISTRY.md](docs/ICON_REGISTRY.md) — Semantic `GdsIcon`, `GdsIcons`, metadata, aliases, accessibility defaults, and direct-import replacement guidance.
- **Notification Center**: [docs/NOTIFICATION_CENTER.md](docs/NOTIFICATION_CENTER.md) — Unified notification queue, severity/state policy, retry behavior, screen-reader announcements, metadata-only audit events, and disabled-provider rollback semantics.
- **Motion System**: [docs/MOTION_SYSTEM.md](docs/MOTION_SYSTEM.md) — Duration/easing tokens, overlay/list/feedback/skeleton/state presets, reduced-motion/no-motion fallbacks, CSS variables, and the `useGdsReducedMotion` client hook.
- **Overlay System**: [docs/OVERLAY_SYSTEM.md](docs/OVERLAY_SYSTEM.md) — Modal, drawer, sheet, command, nesting, close policy, focus return, route recovery, mobile-fullscreen, and overlay-event governance.
- **Design Rule Profiles**: [docs/DESIGN_RULE_PROFILES.md](docs/DESIGN_RULE_PROFILES.md) — Computed 60-30-10 color-proportion classification, named type-scale ratios, hue-angle color-harmony classification, lint/CLI/runtime enforcement, rendered-pixel measurement, and the Theme Lab panel that displays it all live.
- **Responsive & Platform Guidance**: [docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md) — Named size-class semantics, per-screen-size best practices (compact → xlarge / TV / kiosk), canonical layout templates (list-detail, supporting-pane), and the explicit scope decisions for PWA (partial build) and multi-screen (documented non-goal with a foldable exception).
- **PWA Viewport & Zoom Policy**: [docs/PWA_VIEWPORT_POLICY.md](docs/PWA_VIEWPORT_POLICY.md) — Canonical `<meta name="viewport">` content via `getGdsPwaViewportMetaContent(...)`, the reviewed `app-shell-fixed` (zoom-disabled) exception lane for installed PWA app shells, and its required WCAG 1.4.4/1.4.10 mitigations.
- **Confirmation Service**: [docs/CONFIRMATION_SERVICE.md](docs/CONFIRMATION_SERVICE.md) — Typed destructive action requests, risk copy, async execution, retry, undo windows, focus return, and metadata-only confirmation events.
- **Form Orchestration**: [docs/FORM_ORCHESTRATION.md](docs/FORM_ORCHESTRATION.md) — Advanced validation, dirty state, autosave, optimistic submit, server error mapping, retry, draft restore, and metadata-only form events.
- **Schema Forms**: [docs/SCHEMA_FORMS.md](docs/SCHEMA_FORMS.md) — JSON Schema, OpenAPI, and Zod-like adapters for generated GDS forms with i18n keys, required metadata, validation, renderer overrides, and accessibility wiring. Field types include `checkbox-group` (themed grouped multi-select rendered with the governed Mantine `Checkbox`, not a raw native input) and `repeatable` (add-another-row of N sub-fields); all validation messages and `repeatable` aria-live announcements are localized across the 12 supported locales, and the date field types require the opt-in `@sovereignsquad/gds/dates.css` import.
- **I18n Runtime**: [docs/I18N_RUNTIME.md](docs/I18N_RUNTIME.md) — Pluralization, number/currency/date/relative-time formatting, locale-aware sorting, RTL direction utilities, text-expansion fixtures, and missing-key telemetry.
- **Content Design System**: [docs/CONTENT_DESIGN.md](docs/CONTENT_DESIGN.md) — Voice/tone, errors, retry copy, destructive confirmations, empty states, permission messages, CTAs, form hints, success feedback, placeholder contracts, and localization-safe templates.
- **Design-To-Code Handoff**: [docs/DESIGN_HANDOFF.md](docs/DESIGN_HANDOFF.md) — Figma component mapping, token variable mapping, handoff status, prop annotations, state semantics, accessibility annotations, report generation, and stale/missing mapping validation.
- **Figma UI Kit — Build & Sync Playbook**: [docs/FIGMA_UI_KIT.md](docs/FIGMA_UI_KIT.md) — The documented sync path that produces a 1:1 Figma kit from GDS's authoritative substrate (DTCG variables + the handoff component/variable mapping), keeping code tokens authoritative, with the GDS-owned vs. design-owned publication boundary.
- **Evaluation Tooling & Tokenless Adoption**: [docs/EVALUATION_TOOLING.md](docs/EVALUATION_TOOLING.md) — Why a tokenless in-browser sandbox is a package-distribution decision (public npm) rather than a tooling one, the recommendation, the interim read→run path (live site + reference apps), and the re-evaluation trigger.
- **Data Table Engine**: [docs/DATA_TABLE_ENGINE.md](docs/DATA_TABLE_ENGINE.md) — Headless and visual table APIs for local/remote data, sorting, filtering, pagination, selection, export requests, mobile cards, state recovery, and virtualized windows.
- **Resource Manager**: [docs/RESOURCE_MANAGER.md](docs/RESOURCE_MANAGER.md) — CRUD/list/detail/edit/delete/activate/archive/copy-preview workflow framework with typed adapters, permissions, destructive confirmation boundaries, and metadata-only events.
- **Asset Manager**: [docs/ASSET_MANAGER.md](docs/ASSET_MANAGER.md) — Upload queue, validation, progress, retry, preview cards, thumbnails, display modes, alt/caption metadata policy, and failed asset recovery.
- **Access Gate and Paywall Runtime**: [docs/ACCESS_GATE.md](docs/ACCESS_GATE.md) — Canonical teaser/paywall contract, auth adapter boundary, protected-content non-rendering policy, metadata-only events, retries, rollback, testing, and live-proof route.
- **Task Patterns**: [docs/TASK_PATTERNS.md](docs/TASK_PATTERNS.md) — Structured best-practice workflow contracts for create resource, review submission, bulk approve, failed upload recovery, copy public link, publish toggle, and destructive confirmation tasks.
- **Production Page Templates**: [docs/PAGE_TEMPLATES.md](docs/PAGE_TEMPLATES.md) — Package-native admin dashboard, settings, resource manager, CRUD editor, analytics, public event, error page, and empty-state page templates with typed slots, required states, accessibility, telemetry events, and rollback guidance.
- **Theme Governance**: [THEME_GOVERNANCE.md](THEME_GOVERNANCE.md) — Brand extension, dark-mode defaults, white-label, flat-surface, and tenant-theme rules, plus the `data-gds-fixed-tone` element-level opt-out from the theme-preset repaint.
- **Default Semantic-Role Tokens**: [docs/SEMANTIC_ROLE_TOKENS.md](docs/SEMANTIC_ROLE_TOKENS.md) — The base `gdsTheme`'s canonical `--gds-bg-*`/`--gds-text-*`/`--gds-border-card` role layer defined at `:root`, its per-token-pair WCAG AA contrast contract (policed by `verify:token-contrast-scoring`), and the preset/brand override precedence.
- **Design Tokens (W3C DTCG export)**: [docs/DESIGN_TOKENS_DTCG.md](docs/DESIGN_TOKENS_DTCG.md) and [tokens/gds.tokens.json](tokens/gds.tokens.json) — The GDS token set exported in W3C DTCG format (<!-- gds:count:tokens -->15594<!-- /gds:count --> tokens across <!-- gds:count:presets -->30<!-- /gds:count --> presets) for Figma variables, Style Dictionary v4, and cross-platform tooling, generated from the authoritative code tokens and drift-checked in CI (`verify:tokens-dtcg`).
- **Accessibility Evidence**: [ACCESSIBILITY_EVIDENCE.md](ACCESSIBILITY_EVIDENCE.md) — Structured keyboard, focus, WCAG, AT/browser, limitation, and recovery evidence for stable patterns.
- **Accessibility Conformance Report (VPAT / WCAG 2.2 AA)**: [VPAT_CONFORMANCE.md](VPAT_CONFORMANCE.md) — The first-party VPAT® 2.5 / WCAG 2.2 Level AA conformance statement, generated from the accessibility-evidence registry and CI gates, with an explicit provider/consumer responsibility split and a per-release refresh path.
- **Per-Component Accessibility Reference**: [docs/ACCESSIBILITY_PER_COMPONENT.md](docs/ACCESSIBILITY_PER_COMPONENT.md) — Consumer-facing keyboard-interaction tables, focus/screen-reader behavior, and the provider/consumer responsibility split per pattern family and for high-traffic components (Kanban, GdsSchemaForm, overlays), plus how to adopt the `gds-a11y` CI helpers.
- **Accessibility CI Package**: [A11Y_CI_PACKAGE.md](A11Y_CI_PACKAGE.md) — Reusable Playwright/axe helpers for keyboard, focus-trap, contrast, suppression, and deterministic report gates.
- **Consumer Contrast Checker**: [docs/CONTRAST_CHECKER.md](docs/CONTRAST_CHECKER.md) — Pure, server-safe `getGdsContrastRatio(...)` / `getGdsExactContrastRatio(...)` / `getGdsRelativeLuminance(...)` / `checkGdsContrast(...)` exposing the same WCAG 2.x contrast math GDS hard-gates its own tokens with, so consumers can score their own brand/custom color pairs against AA/AAA (normal/large) thresholds before shipping. Verdicts compare the unrounded ratio.
- **Exception Surfaces**: [EXCEPTION_SURFACES.md](EXCEPTION_SURFACES.md) — Chart, map, embed, and other approved exception-surface guidance.
- **Deprecations & Migrations**: [DEPRECATIONS_AND_MIGRATIONS.md](DEPRECATIONS_AND_MIGRATIONS.md) — Contract retirement policy, migration rules, and release handover expectations.
- **Portfolio Matrix**: [PROJECTS/PORTFOLIO_ADOPTION_MATRIX.md](PROJECTS/PORTFOLIO_ADOPTION_MATRIX.md) — The current cross-project inventory, archetypes, and recommended next actions.
- **Operational Files**: `CONTRIBUTING.md` and `CHANGELOG.md` — Shared rules for contributing to the design system and its versioned history.
- **Templates**: `TEMPLATES/` — Starter templates for your project's theme, providers, shell, and thin wrappers.
- **Machine-readable Contracts**: `compatibility.matrix.json`, `schemas/gds-adoption.schema.json`, and `TEMPLATES/gds-adoption.json.template` — shared compatibility, adoption, and validation contracts. `gds-compliance` validates manifests against the schema it ships.
- **Adoption Reporting**: `gds-compliance adoption-report`, `gds-compliance exceptions`, and `gds-compliance expire-check` — score consumer drift, export Markdown/HTML evidence, and fail CI when dependency-boundary exceptions expire.
- **Design Rule Compliance**: `gds-compliance check-design-rules` — flags accent-classed tokens (issue #644) used as a background fill and `createBrandTheme(...)` calls with no `designRuleProfile` (issue #648) in a consumer's own source; informational by default, opt into `compliance.designRuleProfile.enforced: true` in `gds-adoption.json` to make an accent-as-background finding fail CI.
- **Primary Runtime Package**: `@sovereignsquad/gds` — the public umbrella install for most consumers, re-exporting the theme, core, and admin surface families through root, `client`, and `server` entrypoints.
- **Granular Runtime Packages**: `@sovereignsquad/gds-theme`, `@sovereignsquad/gds-core`, and `@sovereignsquad/gds-admin` — direct lanes for consumers that want tighter dependency boundaries or package-by-package upgrades.
- **Tooling Packages**: `@sovereignsquad/gds-eslint-config` and `@sovereignsquad/gds-compliance` — shared lint and compliance enforcement for adopting repos. `gds-compliance` skips git-ignored files, nested repositories and virtualenvs; `compliance.ignorePaths` excludes other non-source paths ([scanner scope](COMPLIANCE_TOOLKIT.md#scanner-scope)).
- **Accessibility Testing Package**: `@sovereignsquad/gds-a11y` — optional Playwright/axe helpers for consumer CI accessibility gates without adding browser-test weight to runtime packages.
- **Canonical Theme Lanes**: `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`, `gdsEditorialPublicTheme`, and `createPublicBrandTheme(...)` — the only approved adopter-facing theme ownership paths; `extendGdsTheme(...)` is retained only as a bounded internal/runtime helper and is no longer a canonical consumer lane.
- **CSS VibeThemes**: `sunset`, `oceanic`, `forest`, `ruby`, `amber`, `neon-night`, `skyline`, `aurora`, `coral`, `mint`, `orchid`, `royal`, and `cosmic` — governed vibrant lanes resolved through `getGdsThemePresets()`, `resolveGdsThemePreset(...)`, `getGdsVibeThemes()`, and runtime CSS variables so products can ship expressive color without image backgrounds or local theme authority. `cosmic` is the intentionally high-saturation multicolour showcase lane.
- **Font Lane Registry**: `getGdsFontLanes()`, `resolveGdsFontLane(...)`, `isGdsFontLaneId(...)`, `applyGdsFontLane(...)` and `createGdsFontStack(...)` from `@sovereignsquad/gds-theme` — the Google font lanes, served from the app's own build by `styles.css`, with fallback stacks for every supported language. Any other Google font goes into the theme by name ([INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md#fonts)).
- **Theme Token Operations**: `createGdsTokenGraph()`, `validateGdsTokenGraph(...)`, `createGdsTokenDiff(...)`, `createGdsThemeCompatibilityReport(...)`, and the `gds-theme-tokens` CLI from `@sovereignsquad/gds-theme` — governed token graph, diff, lint, and compatibility evidence for theme release review and rollback-safe audits.
- **Theme Runtime State**: `useGdsThemePresetState(...)` from `@sovereignsquad/gds-theme/client` — canonical runtime hook for persistent whole-site preset switching, font-lane switching, root runtime attributes, corrupted-storage fallback, and reset behavior.
- **Fixed Theme Preset**: `getGdsThemePresetDocument(id, { colorScheme })` from every `@sovereignsquad/gds-theme` entry, `/server` included — the `<html>` attributes, both schemes' `--gds-*` variables as stylesheet text and the `GdsProvider` theme for a product that uses one preset as its theme, all rendered on the server ([THEME_GOVERNANCE.md](THEME_GOVERNANCE.md#a-preset-as-a-products-fixed-theme)).
- **Motion Runtime State**: `gdsMotionDurations`, `gdsMotionEasings`, `gdsMotionPresets`, `getGdsMotionPreset(...)`, `createGdsMotionCssVariables(...)`, and `useGdsReducedMotion(...)` from `@sovereignsquad/gds-theme` / `@sovereignsquad/gds-theme/client` — canonical motion timing, preset, reduced-motion, and no-motion policy APIs for overlays, command surfaces, feedback, skeletons, lists, and state transitions.
- **Locale Bridge**: `getGdsMessages(locale)`, `GdsLocale`, `GdsLocaleText`, `GdsFormattedNumber`, `GdsFormattedCurrency`, `GdsFormattedDate`, `GdsRelativeTime`, `GdsPlural`, `GdsDirectionBoundary`, `resolveGdsLocale`, `resolveGdsMessage`, `formatGdsNumber`, `formatGdsCurrency`, `formatGdsDate`, `formatGdsRelativeTime`, `formatGdsPlural`, `compareGdsLocaleString`, `sortGdsLocaleStrings`, `createGdsMissingKeyTracker`, `createGdsTextExpansionFixture`, and `useGdsDirection` from `@sovereignsquad/gds-core`, plus `GdsI18nContext`, `gdsLocaleMetadata`, `getGdsLocaleMetadata(...)`, `isGdsRtlLocale(...)`, and `getGdsLocaleIdsByScript(...)` from `@sovereignsquad/gds-theme` — canonical bridges for host i18n systems, runtime formatting, locale-aware sorting, missing-key telemetry, RTL direction, script coverage, text expansion, and GDS-owned semantic labels. Consumers must centralize language resources instead of embedding per-language prose or local Intl wrappers in UI components.
- **Accessibility mode**: a reader switch (`GdsAccessibilityModeSwitch`), off by default, for text at 125 to 200% and pinch zoom in installed apps ([policy](docs/PWA_VIEWPORT_POLICY.md#accessibility-mode)).
- **Anchored bottom layout**: `DiscoveryShell contentLayout="anchored"` with `GdsAnchoredLayout` keeps a message box and the bottom bar at the bottom by layout, above the phone keyboard too ([rule](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md#anything-held-at-the-bottom)).
- **Layouts that use the whole screen**: `DiscoveryShell navigation="adaptive"` moves one navigation between the bottom edge, an icon rail and a side bar, and `GdsPaneLayout` shows one, two or three panes, or a section list beside as many card columns as fit, by the layout class of the screen (`useGdsLayoutClass`, `gdsLayoutClassQuery`). `AuthShell explanation` and `GdsEntryLayout` set an explanation beside a form. Count pills on `SidebarNavItem` (`count`) ([rule](docs/RESPONSIVE_AND_PLATFORM_GUIDANCE.md#screens-use-the-whole-display)).
- **Skip link and main landmark**: the page shells render both, translated; an application's own `main` takes the landmark over.
- **Public, Discovery, Detail, Reporting, and Access Primitives**: `GdsBox`, `GdsStack`, `GdsInline`, `GdsCluster`, `GdsGrid`, `GdsSplit`, `GdsSidebar`, `GdsBleed`, `GdsContainer`, `GdsSafeBox`, `GdsMediaFrame`, `GdsOverflowFrame`, `GdsResponsiveVisibility`, `AccentPanel`, `ChoiceChip`, `EditorialHero`, `FeatureBand`, `PageBand`, `BrowseSurface`, `EditorialCard`, `ConsumerSection`, `ConsumerDashboardGrid`, `SectionPanel`, `MediaField`, `UploadDropzone`, `GdsFileButton`, `ReportingSection`, `PeriodSelector`, `EvidencePanel`, `ChartTokenPanel`, `GdsChart`, `PublicBrandFooter`, `DiscoveryShell`, `SidebarNav`, `ActionBar`, `ListingCard`, `ShareButtonGroup`, `MapPanel`, `DetailProfileShell`, `PublicFlowShell`, `PlaybackSurface`, `PublicFoodCard`, `FoodMenuSection`, `CreatorThemeBoundary`, `validateCreatorCss`, `CreatorThemeDiagnostics`, `PublicConsentStep`, `ProviderIdentityButton`, `ProviderIdentityButtonGroup`, `SocialAuthButtons`, `AccessSummary`, `AccessRecoveryPanel`, `GdsAccessGate`, `resolveGdsAccessState`, `createGdsAccessAdapter`, `resolveGdsAccessAdapterState`, `validateGdsAccessGateContract`, `createGdsAccessGateEvent`, and the enhanced `PublicShell` / `PublicProductCard` / `AuthShell` contracts from `@sovereignsquad/gds-core` — canonical layout, safe styling, public/editorial, accent-safe, sidebar-first, governed navigation/action, unified discovery, sanctioned share/embed, detail/profile, public staged flow, kiosk/playback, food/menu, reporting/evidence/chart containment, access recovery, teaser/paywall boundaries, consumer dashboard, operational framing, social-auth, and localized media-first card contracts. Access-gated pages must use `protectedContentPolicy="never-render-while-locked"` so private or paid content is not mounted behind CSS or overlays. Card families now share `size`, `density`, and `variant` through `resolveGdsCardContract`, so adopters can choose compact or spacious cards without local layout CSS; `ListingCard` also owns keyboard-safe `interactiveMode` lanes for `surface-link`, `surface-button`, and `flip` reveal behavior. Chart-heavy surfaces use `GdsChart` with `gdsChartTypeRegistry`, `gdsChartSetATypeRegistry`, `gdsChartSetBTypeRegistry`, `validateGdsChartData`, vendor-neutral renderer adapters, token legends, state shells, and accessible table fallback instead of local chart wrappers. Creator-authored CSS goes through `CreatorThemeBoundary`, which scopes it to a `data-gds-creator-theme` canvas and injects it only when `validateCreatorCss` reports no error (otherwise it renders `CreatorThemeDiagnostics`); the validator checks no contrast and does not evaluate `requiredVisibleSelectors`, so consent, legal and recovery controls render outside the canvas, as [THEME_GOVERNANCE.md](THEME_GOVERNANCE.md#creator-authored-experience-theming) describes. `PublicConsentStep` lays out consent copy above a supplied control; GDS has no cookie-consent banner, accept-state persistence or CTA-gating primitive. Block-based pages use `renderGdsLayout`, `validateGdsLayout`, `renderGdsLayoutWithDiagnostics`, `getGdsLayoutTemplates`, `getGdsLayoutTemplate`, `GdsLayoutTemplatePreview`, and `registerGdsBlock` for governed schema composition and developer cookbook previews instead of local page-builder glue.
- **Runtime Governance Primitives**: `useGdsForm`, `useGdsFormOrchestration`, `createGdsDraftAdapter`, `GdsSchemaForm`, `createGdsFormFromSchema`, `jsonSchemaToGdsFormSchema`, `openApiToGdsFormSchema`, `zodToGdsFormSchema`, `GdsDataTable`, `useGdsDataTable`, `createGdsTableAdapter`, `serializeGdsTableQuery`, `GdsResourceManager`, `useGdsResourceManager`, `createGdsResourceAdapter`, `GdsAssetManager`, `GdsAssetPreviewCard`, `useGdsAssetUploadQueue`, `createGdsAssetAdapter`, `validateGdsAsset`, `KanbanBoard`, `KanbanColumn`, `KanbanCard` (with `columnSizing="equal"` and `canMoveItem` drop rules for wide boards), `GdsSidePanelLayout`, `useGdsKanbanOrientation`, `getGdsTaskPatterns`, `getGdsTaskPattern`, `validateGdsTaskPatterns`, `GdsAdminDashboardTemplate`, `GdsSettingsTemplate`, `GdsResourceManagerTemplate`, `GdsCrudEditorTemplate`, `GdsAnalyticsTemplate`, `GdsPublicEventTemplate`, `GdsErrorPageTemplate`, `GdsEmptyStateTemplate`, `getGdsPageTemplates`, `getGdsPageTemplate`, `validateGdsPageTemplates`, `createGdsPageTemplateEvent`, `gdsFormReducer`, `GdsFormProvider`, `GdsValidationSummary`, `FormErrorSummary`, `ValidatedFieldMessage`, `GdsNotificationProvider`, `GdsNotificationCenter`, `NotificationCenter`, `useGdsNotifications`, `createGdsNotificationId`, `getGdsNotificationLivePolicy`, `createGdsNotificationAuditEvent`, `OverlayManagerProvider`, `useOverlayManager`, `GdsModal`, `GdsDrawer`, `GdsSheet`, `CommandRegistryProvider`, `CommandPalette`, `useCommandLauncher`, `GdsTelemetryProvider`, `useGdsTelemetry`, `emitGdsEvent`, `createGdsTelemetryAdapter`, `gdsOperationalEventTypes`, and `gdsUxFailureReasons` from `@sovereignsquad/gds-core` — canonical runtime lanes for deterministic form submit/validation behavior, generated schema-backed forms, governed data tables and resource workflows, responsive `KanbanBoard` columns with server-paginated `totalCount` badges, a `ReactNode` column `title`, per-column `renderColumnFooter` (load-more/pagination), and opt-in `collapsible` columns (`collapsedColumnIds`/`onCollapsedChange`), asset upload queues, task-pattern and production page-template contracts, notification queues with retry/announcement/audit semantics, overlay stack governance, keyboard-first quick actions, and privacy-safe UI observability with vendor-neutral adapter boundaries, sampling, payload rejection, retry, and timeout semantics.
- **7.17.0**: shell headers wrap at large text sizes, `GdsContextSwitcher` shows the unread total on its button, and as an opt-in `GdsProvider safeAreaSides="camera"` keeps the side safe-area inset only on the side of the camera when a phone is held sideways ([policy](docs/PWA_VIEWPORT_POLICY.md#only-the-side-of-the-camera)).
- **7.18.0**: `GdsWizardStepper` takes the content of the active step as its children, and serves a questionnaire with many steps with `stepNavigation="none"`, a `progress` measure and a `section` for each step.
- **7.18.1**: an anchored page returns to the top when iOS leaves it scrolled, Inter loads in webpack builds, and an invalid field shows the error colour on its border in every theme.
- **7.15.0 opt-in additions**: a bottom that stays in place and follows the phone keyboard (`GdsAnchoredLayout`, `contentLayout="anchored"`, `keyboardBehavior`, `useGdsKeyboard`); sign-in parts (`GdsOneTimeCodeInput`, `GdsDivider`); `GdsTaskRow`, `GdsFileButton` and `GdsBrandScope` for one customer colour; reordering that can wait for a save; `swipeActions` on chat messages; `overflow="fit"` for route tabs; device hooks (`useGdsPointer`, `useGdsOrientation`, `useGdsViewportHeight`); `tone` on `GdsButton` and `GdsActionIcon`; more named sizes; and `getGdsThemeColors` for manifests. Colours written with `light-dark()` stay valid in built apps. See [CHANGELOG.md](CHANGELOG.md).
- **7.19.0**: Google fonts for every language, served from the app; readable outline, subtle and red buttons in every theme; a poster layout for `EditorialHero` with a facts variant of `FeatureBand` and a full-width `PublicShell hero`; `GdsProductArt`, `GdsColorField`, `GdsPictureChoiceGroup` and `GdsConsentBanner`; a `structure` option on `resolveGdsThemePreset` for the place of the navigation; and `GdsPageFrame`, `GdsList`, `KanbanBoard onOpenItem`, `skipLinks` on page shells, and `grow` and `basis` on the layout parts. See [CHANGELOG.md](CHANGELOG.md).
- **7.20.0**: `GdsProductArt` draws a bottle and a bar; the brand roles `posterBadge` and `productArtGround` colour a poster badge and the ground of product art; `KanbanItemTitle opensDialog`; `FeatureBand ariaLabel`; one colour for a dialog or drawer with its title row; and no autoprefixer warning in a Next.js webpack build. See [CHANGELOG.md](CHANGELOG.md).
- **7.20.1**: drawn product packs have their width again; use it instead of 7.20.0 with `GdsProductArt`. See [CHANGELOG.md](CHANGELOG.md).
- **7.23.0**: on a touch screen controls are at least 44px high; one 16px gutter at the edge of ordinary pages, so they show more content; a brand role for the ground of `PageBand`; and corrections to form fields, product cards, sliders and table checkboxes. See [CHANGELOG.md](CHANGELOG.md).
- **7.22.0**: as opt-in parts, boards with whole columns only (`KanbanBoard columnSizing="fit"`), pages with sections of cards (`GdsPaneLayout variant="sections"`), sign-in pages that use the whole screen (`AuthShell explanation`, `GdsEntryLayout`), shop page parts (`PageBand`, a dark `PublicSiteFooter`) and a check for unused screen space (`runGdsScreenFitGate`); and corrected interface labels in all eleven translated languages. See [CHANGELOG.md](CHANGELOG.md).
- **7.21.0**: the content of `DiscoveryShell contentLayout="anchored"` stays in place after the iPhone keyboard closes; and, as opt-in parts, layouts that use the whole screen upright and sideways: `navigation="adaptive"`, `GdsPaneLayout`, `useGdsLayoutClass` and `SidebarNavItem count`. See [CHANGELOG.md](CHANGELOG.md).
- **7.16.0**: `DataTableColumn` takes `hideLabel`, which keeps a column's name for screen readers only; the title row of `Modal` and `Drawer` is no longer a second page banner.
- **7.14.0 opt-in additions**: saved appearance on the first paint (`getGdsAppearanceScript`, `colorSchemeStorageKey`, `safeArea`); task board movement and reading (`reorderable`, `dropOnCollapsed`, `onDragStart`/`onDragEnd`, `stickyColumnHeaders`, card `accent`); text role `lineClamp` and `ta`; named avatar, icon and sheet sizes, `mentionListMaxRows`, brand theme `cssVariables`; and checks for hand-written values (`numericDesignValues`, `rawCssValues`). See [CHANGELOG.md](CHANGELOG.md).
- **Content Governance Primitives**: `getGdsContentPatterns`, `getGdsContentPattern`, `getGdsCopyTemplates`, `getGdsCopyTemplate`, `renderGdsCopyTemplate`, `validateGdsCopyTemplate`, `validateGdsContentPatterns`, `createGdsContentExpansionReport`, and `GdsContentPatternCatalog` from `@sovereignsquad/gds-core` — canonical content patterns and copy-template contracts for localization-safe product messages.
- **Design Handoff Primitives**: `getGdsDesignComponentMappings`, `getGdsDesignTokenMappings`, `validateGdsDesignHandoffMappings`, `generateGdsDesignHandoffReport`, and `GdsDesignHandoffCatalog` from `@sovereignsquad/gds-core` — canonical design-to-code mapping and report contracts for approved Figma/code handoff.
- **Dependency-Governed Public API**: API reference entries classify each export as `canonical`, `support-api`, `compatibility`, or `internal-risk`, and mark whether the implementation boundary is `gds-contract`, `mantine-backed`, `tabler-backed`, or `tooling`.
- **Operator Editing Primitives**: `ContentOpsEditor`, `ContentOpsSection`, `ContentOpsActionBar`, `AppShell`, `ResponsiveDataView`, and `PageHeader` from `@sovereignsquad/gds-admin` — canonical scaffolds for multi-section content/settings operations, authenticated shell framing, and operational registry/detail workflows.
- **Reference Consumers**: `apps/reference-vite` and `apps/reference-next` — verified fixture apps that exercise the canonical package-consumption path.
- **Docs Site Source**: `apps/playground` — the GitHub Pages source app that publishes the install guide, governance guidance, theme explorer, live proofs, and the pattern catalog.
- **Reference-Site Primitives**: `ReferenceSection`, `ReferenceLinkGrid`, `ReferenceLocaleNotice`, `ReferenceThemeExplorer`, `DocsShell`, and `DocsHeaderActionSelect` — canonical GDS-owned primitives for reference/docs surfaces without site-local pseudo-components, including bounded localized header actions.
- **Project Board**: [PROJECT_BOARD.md](PROJECT_BOARD.md) — the issue board (GitHub Issues grouped by `status:` labels, mirrored into Project 11 by GitHub Actions), its taxonomy, saved-search views, and tooling.
- **Board Sync Checklist**: [docs/BOARD_SYNC_CHECKLIST.md](docs/BOARD_SYNC_CHECKLIST.md) — required consistency pass between implementation, docs, and issue-board state before release and after major delivery waves.
- **Client Upgrade Prompt**: [CLIENT_UPGRADE_PROMPT.md](CLIENT_UPGRADE_PROMPT.md) — copy/paste checklist and communication template for consumer teams.
- **Projects**: `PROJECTS/` — Product-specific migration plans and adoption strategies.

## Where the language files are

Every user-visible string on the reference site comes from one of **three** sources. If wording
is wrong in a language, this table says which file to edit.

Only the first row travels with the packages. The site's phrase overlay translates the rendered
DOM, which is why the reference site can look fully localized while a consumer who installs
`@sovereignsquad/gds-core` sees English — **what a consumer gets is the package messages and
nothing else** (issue 617).

| What | File(s) | Authored by | Locales |
| --- | --- | --- | --- |
| **Package messages** — semantic labels GDS components resolve through `getGdsMessages(locale)` / `t(...)`. **The only localization consumers of the packages receive.** | `packages/gds-core/src/locales/<locale>.ts` | **Edit directly**; new keys are appended by a generator that never overwrites an existing value. See below. | 12: `ar de en es fr he hu it ja ko ru zh` |
| **Site phrase packs** — every other visible string, matched by its English text at runtime through the **GDS engine** (`translateGdsDom`/`useGdsDomPhraseTranslation`, and `useGdsPhraseTranslation` for text a component measures, in gds-core; `overlays` adds dialogs, menus and notifications, Rule 16 — the site supplies only these packs and their loader) | `apps/playground/src/generated-site-phrases/<locale>.ts` | **Generated.** See below. | 11 (English is the key, so it has no pack) |
| **Structured page copy** — per-locale blocks for page titles, leads, nav labels and link lists | `apps/playground/src/page-copy.ts`, `apps/playground/src/site-copy.ts`, `packages/gds-core/src/ReferenceThemeExplorer.copy.ts` | **Generated**, then editable in place. | 12 |

Translation sources, the generators that write them, how to fix a wrong translation and the gates that hold them: [docs/I18N_RUNTIME.md, "Where translations come from"](docs/I18N_RUNTIME.md#where-translations-come-from).

## Public Site Contract

The GitHub Pages site is the public runtime reference for this repository:

- Overview: `https://sovereignsquad.github.io/general-design-system/`
- Install guide: `https://sovereignsquad.github.io/general-design-system/install`
- Feature request intake: `https://sovereignsquad.github.io/general-design-system/request-feature`
- Theme explorer: `https://sovereignsquad.github.io/general-design-system/themes`
- Governance guide: `https://sovereignsquad.github.io/general-design-system/governance`
- Pattern catalog: `https://sovereignsquad.github.io/general-design-system/patterns`
- Coverage matrix: `https://sovereignsquad.github.io/general-design-system/coverage`
- API reference: `https://sovereignsquad.github.io/general-design-system/api`
- Maturity capabilities: `https://sovereignsquad.github.io/general-design-system/maturity`
- Product use cases: `https://sovereignsquad.github.io/general-design-system/use-cases`
- Live proofs: `https://sovereignsquad.github.io/general-design-system/live-proofs`
- Style profiles side by side: `https://sovereignsquad.github.io/general-design-system/style-profiles`
- Release notes: `https://sovereignsquad.github.io/general-design-system/releases`
- Demo route families:
- `.../live-proofs/surfaces`
- `.../live-proofs/layouts`
- `.../live-proofs/semantics`
- `.../live-proofs/food`
- `.../live-proofs/playback`
- `.../live-proofs/analytics`
- `.../live-proofs/full-screen-chat` (opens as its own full screen)
- `.../live-proofs/full-screen-workspace` (opens as its own full screen)
- `.../live-proofs/full-screen-sign-in` (opens as its own full screen)
- `.../live-proofs/shop-page` (opens as its own full screen)
- Pattern family routes:
- `.../patterns/foundations`
- `.../patterns/public`
- `.../patterns/operations`
- `.../patterns/data`
- `.../patterns/access`
- `.../patterns/feedback`

Use the site for:
- live visual inspection of canonical contracts
- route-level pattern discovery
- installation and governance onboarding
- public demos of responsive and state behavior
- proof that the reference site itself is expected to consume GDS primitives directly rather than invent local shell, card, or docs wrappers
- live runtime proof of form validation, overlay stack governance, command palette behavior, and telemetry contract events through the catalog demos (`/patterns/foundations`, `/patterns/feedback`)

Use the markdown SSOT documents for:
- normative policy
- enforcement rules
- migration authority
- versioned contract wording

Reference-site rule:

- `apps/playground` is not a special exemption zone; it is expected to behave like the strictest public GDS consumer in the repository
- if the site needs a reusable docs/reference surface, that surface must be implemented in a GDS package or deleted as non-canonical local noise

---

Product repositories may document:
- local theme/provider paths
- local implementation paths for required pattern contracts
- wrapper component paths
- migration state
- validation commands
- narrow approved exceptions
- consumed GDS version and shared package install path

Product repositories may **not** redefine:
- component behavior
- interaction patterns
- token policy
- responsive strategy
- accessibility baseline
- UX meaning of canonical controls
- package-consumption and migration authority once the direct `@sovereignsquad/gds` or granular `@sovereignsquad/gds-*` path is active

**If a project-local UI document conflicts with this directory, this directory wins.**

## Install (npmjs.com)

GDS publishes every release from `6.8.0` on to **npmjs.com**, the primary registry. Installs are anonymous: no `.npmrc` entry and no token.

```bash
npm install @sovereignsquad/gds react react-dom
```

npm 7+ installs the umbrella's `peerDependencies` automatically. When peer auto-install is off (for example `--legacy-peer-deps`), follow the peer-dependency rule in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md#single-install-surface).

Every release is also published to **GitHub Packages** (`https://npm.pkg.github.com`) as an authenticated audit mirror; no install needs it. An `@sovereignsquad:registry=https://npm.pkg.github.com` line left in `.npmrc` from an earlier setup routes installs to the mirror, which requires a `read:packages` token with read access to the `sovereignsquad` org. Remove that line to install from npmjs.com. The `3.9.0` listings on npmjs.com are a frozen, deprecated snapshot; `latest` there is the current release. See [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) for switching an existing app, the mirror setup and `401` troubleshooting.

### Release-visibility artifacts (not an install path)

Every `gds-v<VERSION>` tag also produces a public GitHub Release with `.tgz` tarballs attached, via `npm run pack:release`. These exist for audit/offline visibility only — they are **not** a documented consumer install path, and the `@sovereignsquad/gds` umbrella package cannot be installed this way (its dependency ranges assume its sub-packages resolve from a registry). Do not point consumers at these tarball URLs; install from npmjs.com as above.

See [RELEASE_PUBLISH.md](RELEASE_PUBLISH.md) for the full publish process.

## Repository Rules

This directory is intended to be managed as its own git repository.

Required repository behavior:
- every normative change is committed here, not only in consuming product repos
- projects should reference the SSOT path and aligned version/date in local docs
- projects should use the portfolio matrix and project plans when sequencing GDS work
- breaking behavior changes should be treated as major contract changes
- additive patterns should be documented here before they spread to multiple products

## Validation Commands

The `npm run` list is generated from [`scripts/script-descriptions.mjs`](scripts/script-descriptions.mjs) by `node scripts/generate-command-list.mjs`.

<!-- gds:commands:start -->
- `npm run verify:release` — checks release alignment, builds all packages/apps, verifies export boundaries, then runs lint, tests, and reference validation
- `npm run verify:references` — validates reference consumers, adoption manifests, official `DocsShell` usage, strict playground GDS-only source rules (no `@mantine/core` imports and no inline `style={{...}}` on core Pages routes), SSOT pattern-catalog coverage, package export-to-pattern coverage, website trust/clarity checks, surface-presentation migration evidence, route-level locale coverage declarations, canonical theme-governance lanes, media/upload contracts, reporting/access contracts, and reference codemods
- `npm run verify:accessibility-evidence` — validates that every stable pattern publishes structured accessibility evidence with required WCAG mappings, AT/browser rows, freshness, owners, limitations, and recovery metadata
- `npm run verify:a11y-package` — builds and tests the reusable `@sovereignsquad/gds-a11y` Playwright/axe helper package and verifies its docs/API contract
- `npm run verify:package-readmes` — checks that every published package declares the root licence (a `license` field and a `LICENSE` copy) and the same `homepage`, `bugs` and `repository` as the umbrella, has a README for its npmjs.com page that names each exported subpath and command, uses absolute links and no mirror registry, that the umbrella README's bootstrap code equals `llms.txt`, and that `npm pack` of `@sovereignsquad/gds` ships `llms.txt` (copied from the root by its `prepack` script)
- `npm run verify:release-policy` — checks that every `@deprecated` note in `packages/*/src` says `Deprecated in x.y.z.` and either `Removed in x.0.0.` (at least one full major later, and not yet reached) or `Not scheduled for removal.`, and that every major release from `7.0.0` on has a `### Migration` section in `CHANGELOG.md` with at most one major per calendar quarter
- `npm run verify:site-facts` — checks that the reference site's generated facts (licence, version, peer ranges, tested consumer versions, support address) and export surface (which names each package entry exports at runtime and as types) match the published manifests and built packages, that site copy names no GDS release other than the current one, and that every GDS import in a site code example or pattern Usage snippet resolves against the built packages, that site copy, the registries the site renders and package source strings use no internal shorthand ("SSOT", "runtime lane", "VibeTheme") or tracker numbers, and that pattern design guidance names real entries and covers no fewer entries than `audit/pattern-guidance.json` records
- `npm run verify:overlay-opacity-runtime` — opens a dialog and a select dropdown in every preset and both colour schemes on the built site and fails if either background is not opaque
- `npm run verify:map-preview-runtime` — taps a map pin at 390px on the built site and fails if any ancestor cuts off the preview card
- `npm run verify:prose-runtime` — measures GdsProse with every covered element on the built site: values from tokens in light and dark, no sideways scroll at 320px, the table role, and Button and GdsBadge unchanged inside it
- `npm run templates:docs` — builds `gds-core` and writes the page-template catalog block in `llms.txt` and one spec per template in `docs/templates/` from `getGdsPageTemplates()`; `verify:release` runs it with `--check`
- `npm run verify:built-entries` — loads the built `gds-core` lazy locale entries as ESM, as CommonJS and through an esbuild consumer bundle (which honours `sideEffects`) and checks each registers its dictionary, and bundles `map.css` as a consumer would
- `npm run verify:theme-tokens` — validates the shipped theme token graph, light/dark pair ownership, and per-surface compatibility coverage
- `npm run verify:forced-colors-runtime` — emulates `forced-colors: active` in a headless browser and checks governed routes for platform-backed surfaces, visible focus, and readable control states
- `npm run verify:link-color-runtime` — renders `/systems` and `/install` under every preset in light and dark and checks that each link takes `--gds-vibe-link`, reaches 4.5:1 on its surface, and is underlined in running text.
- `npm run verify:api-docs-coverage` — fails on a runtime name a public package entry exports with no API coverage entry, or an entry for a name no public entry exports
- `npm run verify:access-gate` — validates the access-gate docs, exports, live proof registry, privacy policy, and non-rendering tests for paywall/protected-content boundaries
- `npm run verify:i18n-route-coverage` — validates localized route declarations and route-copy implementation markers
- `npm run audit:render-coverage` — Phase 3 of the deep audit (issue 583): generates a deterministic IPOG covering array over the 8-factor render state space (theme, scheme, route, theme-defined viewports, locale, reduced-motion, forced-colors, interaction state), WGA-selects against what the runtime gates already cover, executes in transition-cost order with the Phase-1 classifier, and writes achieved per-factor-group *t*-way coverage to `audit/coverage-array.json`; any skipped cell fails the phase
- `npm run audit:design-rule-coverage` — rendered color-proportion sample (issue #649): for every preset × scheme across a fixed four-route sample, captures each visible element's rendered background-color area, classifies it against issue #644's dominant/secondary/accent role split, and writes area-weighted percentages to `audit/design-rule-coverage.json`; a real measurement artifact, not a CI gate (see issue #650)
- `npm run verify:stale-theme-values-runtime` — switches theme in place through the Theme Lab's own controls and diffs ~16k element-properties (including SVG paint servers and image sources) against a fresh load of the target theme; any surviving value is reported as a `StaleValueReport` with selector, property, expected, actual, and from/to identities. Also asserts switch latency against a 3000ms budget and that keyboard focus and scroll position survive the remount
- `npm run verify:focus-ring-runtime` — renders a no-JS fixture linking only the published stylesheet, with no theme attribute, and asserts the default focus ring (width, offset and style from `GDS_DEFAULT_FOCUS_RING`, colour from `--gds-focus-ring-color`) computes on keyboard focus for native controls, the NavLink/Tabs.Tab classes and a tour button — the pre-hydration state a server-rendered consumer paints first; part of `verify:release`
- `npm run verify:focus-ring-preset-runtime` — on the built playground, for every preset in light and dark, tabs to a button, NavLink, tab, tour button and input and asserts each outline (and the input's focus border) renders the canonical focus role `--gds-focus-ring-color`; part of `verify:release`
- `npm run verify:accessibility-runtime` — opens four routes in six theme and scheme pairs on a 390px screen, and the home page in Russian, German, Hebrew and Arabic, and asserts that every control has an accessible name and draws a visible focus ring while it has keyboard focus, that the shell header is not clipped and its parts do not overlap, and that the page has one h1; part of `verify:release`
- `npm run verify:touch-target-floor-runtime` — measures every control of every route on an emulated touch screen, counting its label, field box or padded area, writes `audit/touch-target-floor.json` and fails when more controls are under 44px than `audit/budgets.json` allows; `--pointer fine` prints the count with a mouse; part of `verify:release`
- `npm run verify:viewport-reachability-runtime` — sweeps every declared route in headless Chrome on a 390px touch screen, in English, German and Arabic, and fails when content is unreachable: clipped by an overflow-hidden ancestor or inflating the page's scroll width, with working rails, off-canvas panels, `aria-hidden` subtrees, and `alt=""` images correctly not counted; part of `verify:release`
- `npm run verify:i18n-message-parity` — validates package locale pack key parity, that every `t()` id in `gds-core` source is defined in the packs, and that each pack's English matches the fallback at its call site
- `npm run verify:i18n-package-copy` — blocks native dialog prompt copy in packages
- `npm run board:labels` — idempotently provisions the issue-board label taxonomy (colors + descriptions) from `scripts/board-labels.config.mjs`; uses the default `GITHUB_TOKEN` (no PAT)
- `npm run audit:board` — audits the label-based issue board ([PROJECT_BOARD.md](PROJECT_BOARD.md)): reports each open issue's `status:` column and any open issue missing/duplicating one. CI note: if `gh`/the API is unavailable, the audit emits a warning and continues unless `GDS_BOARD_AUDIT_STRICT=1` is set
- `npm run audit:board:strict` — runs the same issue-board audit in fail-hard mode for local release sign-off and board normalization work
- `npm run audit:dependencies` — enforces zero production dependency advisories and verifies any dev/reference-tooling advisories are explicitly documented in [DEPENDENCY_AUDIT.md](DEPENDENCY_AUDIT.md)
- `npm run verify:doc-counts` — fails when a governed document states a component, preset, token or package count that differs from its source, or states one outside a `gds:count` marker
- `npm run verify:architecture-doc` — fails when the package and preset tables in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) differ from the package manifests and the preset registry
- `npm run verify:mantine` — packs the packages and validates a clean consumer install smoke for every matrix in `MANTINE_CONSUMER_MATRICES` (`scripts/lib/tested-versions.mjs`)
- `npm run publish:dry-run` — validates the authenticated package publish sequence without uploading artifacts
- `npm run publish:npm` — publishes the <!-- gds:count:packages-word -->seven<!-- /gds:count --> public GDS packages from an authenticated npm environment
- `npm run verify:published` — checks the registry until all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages resolve to the current `VERSION`, then installs and type-checks a clean npm consumer fixture
- `npm run verify:published:availability` — checks only that the registry lists the current `VERSION` of every package and serves its file
- `npm run verify:published:consumer` — installs the current `VERSION` from npm into a temporary consumer and verifies imports/types outside the monorepo
- `npm run board:sync-release` — closes explicitly delivered release issues from `GDS_RELEASE_DELIVERED_ISSUES` (closing is the "move to Done") and strips their `status:` labels
- `npm run pack:release` — creates public tarballs, checksums, and install instructions for the fallback GitHub release-bundle distribution path
- `npm run build` — builds `@sovereignsquad/gds-theme`, `@sovereignsquad/gds-core`, `@sovereignsquad/gds-admin`, `@sovereignsquad/gds-a11y`, `@sovereignsquad/gds`, the playground, and the `reference-vite` and `reference-next` apps in dependency order
- `npm run lint` — runs the playground lint target
- `npm run test:run` — runs the shared jsdom component test suite for the workspace packages
- `npm run verify:commit-authors` — fails when a commit reachable from HEAD has an AI tool as author or committer, or carries AI attribution in its message
- `npm run verify:budgets` — fails when a measured value in `audit/*.json` is worse than its budget in `audit/budgets.json`, or better while the budget was not lowered
- `npm run verify:registry-drift` — fails when `audit/registry.json` differs from the registry derived from the codebase
- `npm run verify:obligation-coverage` — fails when the gaps in registry atom obligations differ from their budget
- `npm run verify:release-notes` — fails when the reference site release notes differ from `CHANGELOG.md`
- `npm run verify:pattern-usage` — fails when the usage code shown under a pattern demo differs from the demo source
- `npm run verify:site-claims` — fails when an absolute claim on the reference site has no registered evidence
- `npm run verify:component-census` — fails when the published component count differs from the exported components
- `npm run verify:command-list` — fails when this list is stale, when the README names a script `package.json` does not define, or when a `verify:release` script has no description
- `npm run verify:gates` — plants a defect for each gate and fails when a gate still passes
- `npm run verify:server-entry-boundaries` — checks that everything a package `/server` or `/client` entry loads on the server is safe for React Server Components
- `npm run verify:next-server-components` — installs the packed packages into a Next.js App Router fixture and builds it
- `npm run verify:umbrella-stylesheets` — installs the umbrella alone with pnpm and npm and fails when its stylesheets do not resolve, or when a Vite or Next.js production build drops them, the font files or their order
- `npm run verify:smoke-import-surface` — checks, before publishing, the imports used by the published-consumer smoke test
- `npm run verify:tokens-entry` — checks that `@sovereignsquad/gds-theme/tokens` loads without React or Mantine
- `npm run verify:boundary` — runs the boundary suite that keeps the public type and install surface owned by GDS
- `npm run verify:token-single-source` — fails when a semantic-role token value has more than one definition
- `npm run verify:mantine-governance` — fails when the number of ungoverned `--mantine-*` properties GDS consumes exceeds its budget
- `npm run verify:token-reachability` — fails when a `--gds-*` token is declared without a rendering path, or is read without a fallback and set by nothing
- `npm run verify:stylesheet-prefixing` — fails when a stylesheet a package exports causes a warning in the PostCSS plugins of a Next.js webpack build
- `npm run verify:motion-css` — fails when the motion values in `styles.css` differ from `motion.ts`
- `npm run verify:axis-css` — fails when the default axis tokens in `styles.css` differ from their source
- `npm run verify:default-lane-axis-tokens` — checks that each axis token read without a fallback resolves in lanes without the preset runtime
- `npm run verify:motion-scale` — fails when a shipped transition or animation bypasses the motion scale
- `npm run verify:shape-token-adoption` — fails when package code sets a corner shape outside the theme's radius tokens
- `npm run verify:colour-literals` — fails when gds-core or gds-admin hardcodes a hex colour
- `npm run verify:density-token-adoption` — fails when component spacing does not come from a density space role
- `npm run verify:a11y-floor` — checks accessibility minimums across every preset and colour scheme
- `npm run verify:accent-contrast` — computes the contrast guarantee of the accent axis
- `npm run verify:theme-identity` — fails when two shipped themes share an identity
- `npm run verify:generated-imagery-only` — fails when the site renders an image that is not from the generated-imagery system
- `npm run verify:vendor-pin` — fails when a package peer range differs from `vendor-governance.json`
- `npm run verify:theme-accessibility` — fails on blocking theme accessibility findings
- `npm run verify:tokens-dtcg` — fails when the DTCG token export differs from the token graph
- `npm run verify:token-contrast-scoring` — scores WCAG contrast for the readable-text token pairs of every theme
- `npm run verify:ai-reserved-usage` — fails when a reserved `--gds-ai-*` token is used outside its surfaces
- `npm run verify:pattern-coverage` — fails when the derived pattern coverage status is stale
- `npm run verify:i18n-leakage` — fails when a locale pack ships English where a translation belongs
- `npm run verify:font-lane-coverage` — checks that every font lane leads with a font `fonts.css` declares, covers every supported language, and loads nothing from another host
- `npm run verify:fonts-css` — fails when `packages/gds-theme/fonts.css` differs from the font packages it is generated from
- `npm run verify:google-fonts` — fails when the list of Google font families in the compliance and ESLint packages is stale
- `npm run verify:self-hosted-fonts-runtime` — renders every font lane in every script, and the reference site in every language and font lane, in a browser that can reach only the local server, and fails on text in a device font or a font request to another host
- `npm run verify:design-value-tokens` — fails when the value-to-token module of the lint and compliance packages differs from the theme stylesheet
- `npm run verify:accent-background-vars` — fails when the generated accent custom-property list differs from the accent roles
- `npm run verify:design-rule-coverage-module` — fails when the generated design-rule coverage module differs from its audit file
- `npm run verify:component-color-pairs` — measures the background and text pairs components set, against every preset
- `npm run verify:badge-contrast` — fails when a rendered badge pair has no computable contrast or is below 4.5:1
- `npm run verify:card-surface-runtime` — checks in a browser that opaque preset surfaces paint cards flat
- `npm run verify:button-variants-runtime` — checks in a browser that button variants stay distinct and legible in every preset and scheme
- `npm run verify:word-wrap-runtime` — fails when a route breaks a word that would fit its line, at 390px and 320px
- `npm run verify:site-navigation-runtime` — checks in a browser that internal links resolve and every route is reachable
- `npm run verify:rendering-runtime` — checks rendering-quality rules on every reference-site route, in light and dark
- `npm run verify:button-motion-runtime` — checks `SemanticButton` micro-interactions in a browser
- `npm run verify:theme-trust-runtime` — checks in a browser that each preset and scheme applies and renders without overflow
- `npm run verify:input-zoom-guard-runtime` — fails when a focused input renders below 16px on mobile
- `npm run verify:kanban-drag-accessibility-runtime` — checks the keyboard path and drag-handle accessibility of `KanbanBoard`
- `npm run verify:keyboard-runtime` — checks that `keyboardBehavior` keeps the header and the focused field visible while a simulated or resizing phone keyboard is open
- `npm run verify:anchored-layout-runtime` — checks that an anchored layout keeps the message box at the bottom, with and without a simulated keyboard, and that the way back to the latest message covers no text, on a phone upright and sideways, a tablet and a desktop
- `npm run verify:adaptive-layout-runtime` — checks that an adaptive shell and its panes fill a phone, a tablet and a desktop in both orientations, and that each pane scrolls on its own and keeps its place when the device turns
- `npm run verify:screen-fit-runtime` — checks that the whole-screen layouts leave no part of a phone, a tablet or a desktop unused, and that pages which do are reported
- `npm run verify:enlarged-text-runtime` — checks with text at 100 to 200% that every shell header action stays on screen, a filled side panel layout keeps its height and the context switcher its one line, and that `safeAreaSides="camera"` keeps the inset of one side
- `npm run verify:first-paint-safe-area-runtime` — checks that the saved appearance is painted before the app runs and that `safeArea="all"` keeps shells out of the side insets
- `npm run verify:default-lane-axis-runtime` — checks computed styles for axis tokens without the preset runtime
- `npm run verify:theme-preset-ssr-runtime` — checks that a fixed preset is complete on the server-rendered first paint
- `npm run verify:theme-geometry-runtime` — checks that each preset renders the geometry it declares
- `npm run verify:invalid-field-border-runtime` — checks that the border of every kind of invalid field takes the error colour in every theme, in light, dark and forced colours
- `npm run verify:consumer-theme-runtime` — checks an app with a brand of its own, every preset and the default theme on a phone and a desktop: the painted page colour, hero, feature and chip colours, button labels under the pointer, product status, the skip link, and the parts of a shop page: level product cards, lines on drawn packs, page band, dark footer, growing headings and consent buttons
- `npm run verify:component-catalog-parity` — fails when a public component is neither in the pattern registry nor exempted
<!-- gds:commands:end -->

Other commands:

- `gds-compliance adoption-report --manifest ./gds-adoption.json --format md` — emits the governed adoption score and remediation summary for a consumer repository
- `gds-compliance expire-check --manifest ./gds-adoption.json` — fails when dependency-boundary exceptions are past `removeBy` with `enforcementMode: "error"`
- `gds-compliance check-design-rules --manifest ./gds-adoption.json` — flags accent-classed tokens used as a background fill and `createBrandTheme(...)` calls with no `designRuleProfile`; fails only when `compliance.designRuleProfile.enforced: true`
- `node scripts/codemods/run-codemod.mjs <transform> <path>` — runs the reference migration codemods in dry-run mode by default and emits `GdsCodemodResult` with changed files, manual follow-ups, failed transforms, and governed exception stubs
- `npm install` — on supported macOS and Linux x64 environments, the root optional native bindings now bootstrap the local Vite/tsup build layer without extra manual install steps

The shared package validation path is now expected to cover:
- provider composition in `@sovereignsquad/gds-theme` and `@sovereignsquad/gds`
- behavior coverage in `@sovereignsquad/gds-core` and `@sovereignsquad/gds-admin`
- i18n-safe shared copy
- reference consumer manifests and fixture validation
- compliance tooling and shared lint enforcement
- GitHub Actions quality gates before deployment
- version and project-plan alignment for active adopter releases

## Non-Negotiable Rules

- One interaction concept gets one canonical pattern.
- One product gets one active theme and token source.
- New product UI must use shipped GDS contracts first; Mantine and Tabler are implementation dependencies behind GDS-owned APIs unless a reviewed dependency-boundary exception is active ([DEPENDENCY_GOVERNANCE.md "Mantine boundary"](DEPENDENCY_GOVERNANCE.md#mantine-boundary)).
- No new product UI may bypass Mantine with raw custom primitives, ad hoc HTML/CSS controls, or alternate component frameworks.
- Mantine UI examples may be used only as reference material; reusable output must become GDS-governed project contracts.
- Raw colors and repeated hard-coded spacing in feature code are prohibited.
- Dark/light mode readability is mandatory; mixed-mode surfaces require documented exceptions.
- Loading, empty, error, success, disabled, and permission states are part of every component contract.
- Mobile and responsive behavior must be designed intentionally, not inherited accidentally from desktop.
- Translated labels, browser zoom, and resized windows are mandatory layout inputs. Shells and headers must avoid horizontal overflow, clipped action controls, and overlapping brand/action regions in every supported locale.
- Accessibility is part of design acceptance, not a cleanup pass.
- Internationalization resilience is mandatory for shared patterns.

## License

MIT. See [LICENSE](LICENSE).
