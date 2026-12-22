# Developer Handover

Status: Active reference
Last updated: 2026-12-22

This file covers what a developer needs to pick up work on the General Design System: the released state, the open work in order, setting up a machine, where things live, how a change reaches `main`, how a release ships, and the conventions and failure modes that cost time. Contribution rules are in [CONTRIBUTING.md](../CONTRIBUTING.md), the operating rules for automated sessions in [AGENTS.md](../AGENTS.md), and release history in [CHANGELOG.md](../CHANGELOG.md). Earlier revisions of this file are in git history.

Contents:

1. [Current state](#1-current-state)
2. [Open work](#2-open-work)
3. [Client audit: moldovancsaba/sso](#3-client-audit-moldovancsabasso)
4. [Getting started](#4-getting-started)
5. [Repository map](#5-repository-map)
6. [CI/CD workflows](#6-cicd-workflows)
7. [Making a change](#7-making-a-change)
8. [Releasing](#8-releasing)
9. [Commands](#9-commands)
10. [Conventions and gotchas](#10-conventions-and-gotchas)
11. [Live verification](#11-live-verification)
12. [Reading gate output and troubleshooting](#12-reading-gate-output-and-troubleshooting)
13. [Branches](#13-branches)
14. [Access and secrets](#14-access-and-secrets)
15. [Evidence](#15-evidence)

## 1. Current state

| Item | State | Checked |
| --- | --- | --- |
| Released version | 7.4.1 (tag `gds-v7.4.1`) on npmjs.com (`latest`) and GitHub Packages, all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages | 2026-12-20, [state check](evidence/2026-12-20-7.4.1-state-check/) |
| Tagged commit | `gds-v7.4.1` points at `e8223641`, one commit after the release commit `900a5a54`. No file under `packages/` differs between the two, so the published code is the release commit's | 2026-12-20, `git diff --name-only 900a5a54 e8223641 -- packages` is empty |
| `main` | `7962e032` and later. Changes since 7.4.1 are under `## Unreleased` in the CHANGELOG | |
| CI on `main` | GDS Quality run 50550292367 on `7962e032`: success on `validate (mantine-7)`, `validate (mantine-9)`, `runtime gates (firefox)`, `runtime gates (webkit)` and `runtime gate mutants` | 2026-12-20 |
| Reference site | <https://sovereignsquad.github.io/general-design-system>, deployed by run 50550292344 from `7962e032` | 2026-12-20 |
| Project board | [{GDS} - From IDEA to LIVE](https://github.com/orgs/sovereignsquad/projects/11), mirrored from issue labels by `project-board-sync.yml`; the last full sync reported every issue unchanged | 2026-12-20 |

7.4.1 carries #1110 (`ConfirmDialog` above an open modal or drawer, on the `nestedModal` z-index tier), #1109 (`InlineAlert` and `BannerNotice` messages accept block content) and #1060 (the runtime gates run in Firefox and WebKit as well as Chrome).

## 2. Open work

The board is GitHub Issues: an issue's status is its `status:` label, its order the `HVB:` line in its body, and its blocker the `Depends on:` line. The label taxonomy is in [PROJECT_BOARD.md](../PROJECT_BOARD.md) and `scripts/board-labels.config.mjs`.

### 2.1 Next, in order

Milestone [Handover after 7.4.1](https://github.com/sovereignsquad/general-design-system/milestone/44), tracking issue [#1113](https://github.com/sovereignsquad/general-design-system/issues/1113). Each issue holds its deliverables checklist.

| HVB | Issue | Status | Done when |
| --- | --- | --- | --- |
| 1 | [#1088 Client audit](https://github.com/sovereignsquad/general-design-system/issues/1088), wave 1: [moldovancsaba/sso#191](https://github.com/moldovancsaba/sso/issues/191) | in progress | the sso owner merges and deploys `feature/gds-7-upgrade` and the "Done when" list on sso#191 holds in production; then waves 2–4 (section 3) |
| 2 | [#1107 Typed-name confirmation](https://github.com/sovereignsquad/general-design-system/issues/1107) | ready | `useGdsConfirm` can require a typed value before an irreversible action; sso drops its `prompt()` and the matching `gds-adoption.json` exception |
| 3 | [#1108 `InlineAlert` ref and `onClose`](https://github.com/sovereignsquad/general-design-system/issues/1108) | ready | `InlineAlert` forwards a ref for focus and takes `onClose`; sso replaces its last Mantine `Alert`s and drops that exception |
| 4 | [#1112 Provider button label alignment](https://github.com/sovereignsquad/general-design-system/issues/1112) | backlog | `ProviderIdentityButton` renders its label next to the provider mark in stack and grid layouts, LTR and RTL |
| 5 | [#1104 Generated README command list](https://github.com/sovereignsquad/general-design-system/issues/1104) | ready | the README command list is generated from `package.json` scripts and a gate holds it |

Notes per item:

- **#1107.** The confirm service is `packages/gds-core/src/ConfirmDialog.tsx`, opened through `useGdsConfirm` in `packages/gds-core/src/FeedbackRuntime.client.tsx`; the contract is in [docs/CONFIRMATION_SERVICE.md](../docs/CONFIRMATION_SERVICE.md). The consumer to update afterwards is `pages/admin/users.js` in sso (`handleDeleteUser`).
- **#1108.** `InlineAlert` is in `packages/gds-core/src/Notifications.tsx`. sso keeps Mantine `Alert` on `/login` (server error), `/register` (existing account), `/admin/privacy-erasure` and in `lib/RedirectNotice.js`.
- **#1112.** `packages/gds-core/src/ProviderIdentityButtons.tsx`: the `Button` sets `justify="space-between"` with only a `leftSection`. Consumer manifests forbid `variant` and `size` on provider buttons, so consumers cannot work around it.
- **#1104.** #1090, its former blocker, is closed. The doc-count generator (`scripts/generate-doc-counts.mjs`) is the pattern for a generated, gated section of `README.md`.

### 2.2 The wider backlog

Issues outside the milestone keep their own `HVB:` lines. Useful views:

- [Ready, oldest first](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22status%3A+ready%22+sort%3Acreated-asc)
- [p0](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22priority%3A+p0%22) and [p1](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22priority%3A+p1%22)
- [In review](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22status%3A+in+review%22) and [blocked](https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22status%3A+blocked%22)

Many `status: ready` issues were scoped months before 7.x. Before starting one, reproduce the defect on the current `main` or the deployed site; if it no longer reproduces, close it with the evidence rather than implementing it.

### 2.3 Translations

Every non-English string is machine-translated and ships without a human review step. A wrong translation is a defect fixed at its source when reported: a site-only phrase in `scripts/site-phrase-corrections.mjs`; a short label that a package message translates in `packages/gds-core/src/locales/<locale>.ts`. Then run `npm run artifacts:refresh` and read the corrected text back in every locale. Short labels pick the wrong sense often: "Table" as furniture, "Gate" as a physical gate, "Release checks" as bank cheques.

## 3. Client audit: moldovancsaba/sso

[#1088](https://github.com/sovereignsquad/general-design-system/issues/1088) moves the paying client apps onto current GDS. Wave 1 is sso ([moldovancsaba/sso#191](https://github.com/moldovancsaba/sso/issues/191)); waves 2–4 (classscout, sportolok, compare, management, messmass, fanmass, camera) are listed in #1088 and have not started. Brand presets for messmass, fanmass and camera are #844, #843 and #842.

**State of sso#191.** All nine steps are on branch `feature/gds-7-upgrade`, latest `b223f71`, with evidence comments on the issue:

| Step | What | Commit |
| --- | --- | --- |
| 1–3 | baseline, inventory, upgrade to GDS from npm (now 7.4.1, vendored tarballs removed) | earlier commits on the branch |
| 4 | the `cobalt` preset as the theme lane, applied on the server by `getGdsThemePresetDocument` in `pages/_document.js` | earlier commits on the branch |
| 5–6 | token and inline-style sweeps | earlier commits on the branch |
| 7 | feedback, confirmation, status, cards and alerts on GDS components | `c9bf595` |
| 8 | rendered check: every route in light and dark at 1280px and 390px, no overflow, no console errors | `c9bf595` |
| 9 | provider controls on `ProviderIdentityButtonGroup`, login-method badges on `StatusBadge`, `gds/no-raw-design-values` at zero errors including `pages/api`, every remaining exception declared in `gds-adoption.json`; `gds:validate-manifest` and `gds:check` already run in its CI | `b223f71` |

**What remains on sso#191** is the owner's: merge `feature/gds-7-upgrade` to sso `main` (squash merge), deploy, and check the "Done when" list against production. The declared exceptions each name their exit condition; two of them close with #1107 and #1108.

**sso repository rules.** `feature/*` or `fix/*` branches; `npm run verify` on Node 24 before every push; squash merge only; push to `main` only on the owner's instruction; each change updates `docs/CHANGELOG.md`, `docs/RELEASE_NOTES.md` and `docs/DESIGN_SYSTEM.md`.

**Running sso locally for a rendered check.** `next start` cannot be used locally: production sets the session cookie for `.doneisbetter.com` with `Secure`. Use the dev server against a throwaway MongoDB:

1. Start an in-memory MongoDB (`mongodb-memory-server`) on a fixed port, for example 27999.
2. Start `npx next dev -p 4102` with `SSO_MONGODB_URI` and `SSO_MONGODB_DB` pointing at it, local-only values of at least 32 characters for `SSO_JWT_SECRET`, `SSO_CSRF_SECRET` and `SSO_ADMIN_MAGIC_SECRET`, `SSO_ADMIN_DEV_BYPASS=true`, `SSO_DISABLE_LOGIN_PIN=true` and `SSO_BASE_URL=http://localhost:4102`.
3. Register users through `POST /api/public/register`. To make one an admin, upsert an `appPermissions` document for client `sso-admin-dashboard` with `status: 'approved'`, `hasAccess: true` and `role: 'admin'`.
4. `/api/oauth/authorize` answers 400 for the admin client locally because no `sso-admin-dashboard` OAuth client exists in the throwaway database; `/oauth/consent` answers 400 without its query parameters by design.
5. When capturing screenshots with Playwright, pass `caret: 'initial'`. The default hides the text caret on the autofocused input, and the resulting style difference reads as a hydration mismatch.

At 390px, `/admin/users` renders its rows as cards, not table rows; locate a row by its text, not by `tr`.

## 4. Getting started

**Prerequisites.** Node 24 (CI uses `node-version: 24` in every workflow) and npm. Playwright and Chromium for the browser gates. For the Firefox and WebKit gates, install those engines as well (section 11).

```bash
git clone https://github.com/sovereignsquad/general-design-system.git
cd general-design-system
npm install                 # also installs the commit-msg hook (prepare: scripts/install-git-hooks.mjs)
git config user.name "<your name>"
git config user.email "<your email>"
npm run build               # every workspace: packages/* and apps/*
npm run dev                 # the reference site (apps/playground) on Vite
```

Before the first push, run `npm run preflight` once on a clean tree to see the full chain pass on your machine; it takes about 48 minutes (section 9).

**Identity.** Commits carry a person's name and email. The `commit-msg` hook rejects an AI tool as author or committer and AI attribution lines; `verify:commit-authors` enforces the same over history in `verify:release`.

## 5. Repository map

| Path | Contents |
| --- | --- |
| `packages/gds-theme` | design tokens, theme presets, font lanes, motion system and the stylesheet |
| `packages/gds-core` | layouts, cards, shells, forms, tables, overlays, charts, page templates, access gates and i18n, including the locale message packs in `src/locales/` |
| `packages/gds-admin` | operator scaffolds: `AppShell`, `PageHeader`, `ContentOpsEditor`, `ResponsiveDataView` |
| `packages/gds-compliance` | the manifest-driven compliance checks consumers run (`gds-compliance check`, `validate-manifest`) |
| `packages/gds-eslint-config` | the ESLint flat-config rules, including `gds/no-raw-design-values` |
| `packages/gds-a11y` | Playwright and axe accessibility test helpers |
| `packages/gds` | the umbrella package re-exporting the others |
| `apps/playground` | the reference site, deployed to GitHub Pages; it consumes the packages exactly as a client does |
| `apps/reference-next`, `apps/reference-vite` | minimal consumer apps that prove the install paths |
| `scripts/` | generators (`generate-*`), gates (`verify-*`), the preflight runner and shared helpers in `scripts/lib/` |
| `tokens/` | generated token outputs, including `gds.tokens.json` (DTCG) |
| `audit/` | recorded gate outputs and audit traces, committed with the change that alters them |
| `docs/` | per-topic specifications (overlay system, confirmation service, i18n runtime, tokens and more) |
| `handover/` | this file and dated evidence folders |
| `.github/workflows/` | CI, deploy, release and board automation (section 6) |

Top-level documents worth reading first: [README.md](../README.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [AGENTS.md](../AGENTS.md), [RELEASE_PUBLISH.md](../RELEASE_PUBLISH.md), [COMPATIBILITY_AND_RELEASES.md](../COMPATIBILITY_AND_RELEASES.md), [THEME_GOVERNANCE.md](../THEME_GOVERNANCE.md), [PROJECT_BOARD.md](../PROJECT_BOARD.md) and [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).

## 6. CI/CD workflows

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `quality.yml` (GDS Quality) | push to `main`, pull requests | `verify:release` on Mantine 7 and on Mantine 9 with React 19; the runtime gates in Firefox and WebKit; the runtime gate mutants |
| `deploy-pages.yml` | push to `main`, manual | builds and deploys the reference site |
| `auto-tag-release.yml` | push to `main` that changes `VERSION` | creates `gds-v<VERSION>` and dispatches `release-bundles.yml`, `publish-github-packages.yml` and `publish-npmjs.yml` on the tag |
| `release-bundles.yml` | dispatched on a tag, manual | runs `verify:release`, packs the release tarballs (`npm run pack:release`) and attaches them to the GitHub release for the tag |
| `publish-github-packages.yml` | dispatched on a tag, manual | publishes every package to GitHub Packages with the run's `GITHUB_TOKEN` |
| `publish-npmjs.yml` | dispatched on a tag, manual | publishes every package to npmjs.com through npm trusted publishing (OIDC) |
| `project-board-sync.yml` | issue events, nightly, manual | mirrors issue labels onto project 11 as the org-owned board app |
| `board-sync.yml` (GDS Issue Board) | push to `main`, after other workflows, manual | keeps the label-based issue board consistent |
| `strip-ai-footers.yml` | issue, PR, comment and review events, nightly | removes trailing AI attribution footers from issue and PR text |
| `branch-delete.yml` | manual | deletes a branch only if every commit's tree also exists on `main`; asks for the name twice |
| `release-tag-repoint.yml` | manual | moves release tags after a history rewrite |
| `deprecate-legacy-npmjs.yml` | manual | deprecates the legacy npmjs package names |

Run times measured 2026-12-19 on `7962e032`: GDS Quality took 95 minutes end to end, bounded by the runtime gate mutants job; the two `validate` legs took 39–46 minutes, `runtime gates (webkit)` 39 minutes and `runtime gates (firefox)` 17 minutes. The Pages deploy took 3 minutes. On a release, the two publish workflows took 30–33 minutes after the tag (measured on earlier releases).

## 7. Making a change

1. **Issue first.** Every code, doc or config change has a GitHub issue with a deliverables checklist and `HVB:` / `Depends on:` lines. Reference it in each commit message.
2. **Fix at the system level.** A defect seen on the reference site is fixed in the package that renders it, with governed tokens, never with page-local CSS or overrides in `apps/playground`. Anything visible on the site must be obtainable by installing the packages.
3. **Derive checkable claims.** A count, value or threshold stated in documentation is computed from its source (see `generate-doc-counts.mjs`, `generate-site-facts.mjs` and `GdsPinSystemReference`), not typed.
4. **Ship documentation and tests with the change.** Update the docs whose behaviour changed, the CHANGELOG `## Unreleased` section, and the tests or gates that cover it. A new gate gets a mutant in `verify:gates` that proves it fails on the defect.
5. **Regenerate, then commit generated output.** `npm run artifacts:refresh`, then any recorded gate output the change alters (section 10).
6. **Preflight on a clean tree.** `npm run preflight`. Add `-- --mantine-9` when Mantine props or Mantine/React dependencies change, and `-- --runtime-mutants` when a browser gate or `RUNTIME_GATE_MUTANTS` changes. For a change to one browser gate, plain preflight followed by `GDS_GATES_ONLY=<gate> npm run verify:gates:runtime` runs only that gate's mutants.
7. **Push, then watch.** `git push origin main` (or a branch and pull request). Watch GDS Quality and the Pages deploy to their conclusions; a red run is fixed at the source before other work.
8. **Verify live and close.** Check the change on the deployed site (section 11), then close the issue with a comment naming the commit, the CI run and what was checked where. Remove its `status:` label on close.

## 8. Releasing

The runbook is [RELEASE_PUBLISH.md](../RELEASE_PUBLISH.md). In short:

1. Open a release issue.
2. Bump the version: replace the previous version in the files the previous release commit changed (`git show --stat <previous release commit>`), then review the diff for replacements that were not version strings.
3. In `CHANGELOG.md`, rename `## Unreleased` to `## <version> - <date> — <summary>`.
4. `npm install` (updates the lockfile), `node scripts/check-release-alignment.mjs`, `npm run artifacts:refresh`, then `npm run preflight` on a clean tree.
5. Push to `main`. `auto-tag-release.yml` creates the tag and dispatches the bundle and both publish workflows; no local npm login is involved.
6. Verify: `npm view @sovereignsquad/<package> dist-tags` for every package, the release's exports in the packed tarballs, and the deployed site. The [state check](evidence/2026-12-20-7.4.1-state-check/) script records the first and last.

## 9. Commands

```bash
npm run preflight                  # the gate before any push: clean tree before, full chain, clean tree after
npm run preflight -- --mantine-9   # also runs CI's Mantine 9 / React 19 leg on HEAD in a throwaway worktree
npm run preflight -- --runtime-mutants  # also runs CI's runtime gate mutants job after the chain
npm run build                      # full monorepo build of all workspaces (packages/* and apps/*)
npm run lint
npm run test:run
npm run verify:release             # the chain alone; preflight wraps it with the clean-tree checks
npm run artifacts:refresh          # regenerates every generated artifact, in dependency order
GDS_RUNTIME_ENGINE=webkit npm run verify:runtime-engines    # the engine-run gates in WebKit (or firefox, chromium)
GDS_GATES_ONLY=verify:button-variants-runtime npm run verify:gates:runtime  # one gate's runtime mutants
```

**Chain order.** `verify:release` runs the release-alignment and recorded-output checks, then `build`. Next come the fast checks that fail most often: `lint`, `test:run`, `verify:references` (which includes the docs-governance check), `verify:site-claims`, `verify:component-census`, `verify:doc-counts` and `audit:dependencies`. Only then does it run the mutation suite (`verify:gates`), the static gates, the browser gates, and `audit:board`, `verify:mantine` and `verify:component-catalog-parity` last. Preflight runs these steps one at a time. It prints `preflight [n/N, <elapsed> in]: <step>` before each step and the step's time after it, and on a failure it names the step.

**Run times.** `npm run preflight` took 47m36s on `7962e032` (2026-12-19). Earlier measurements: with `--mantine-9`, 25–70 minutes; a separate runtime gate mutants run about 70 minutes; `--runtime-mutants` more than two hours, so start it where a process may run that long.

CI installs with `npm ci --omit=optional`, then the Linux native build bindings. `preflight -- --mantine-9` reads those steps from `.github/workflows/quality.yml`, so the local leg matches CI.

## 10. Conventions and gotchas

- **Build the whole monorepo.** A scoped `npm run build --workspace=…` can pass while a consuming workspace (the playground, the reference apps) has a type error. Use the root `npm run build`.
- **Generated artifacts come only from their generators.** Never hand-edit anything under `tokens/`, `audit/`, `__snapshots__/`, `apps/playground/src/generated-*`, `apps/playground/public/release-notes/` or `apps/playground/public/pattern-usage.json`. Run `npm run artifacts:refresh`; its order matters, because the registry indexes the other generated files and the audit traces read the registry.
- **Translations need the network.** `artifacts:refresh` translates new copy through `translate.googleapis.com`. The endpoint rate-limits automated traffic: a run that fails more than 10% of its calls stops, preserves the committed translations, and asks for a retry. Wait and rerun; never write translations by hand into generated site packs.
- **Package message packs are source.** `packages/gds-core/src/locales/<locale>.ts` values may be corrected by hand; the generator appends new keys and never overwrites an existing value. Site phrase packs take the package value for any short label a package message also translates, so a package correction reaches the site on the next `artifacts:refresh`.
- **A CHANGELOG edit regenerates the release notes.** `verify:release-notes` fails when `apps/playground/public/release-notes/` is stale; run `node scripts/generate-release-notes.mjs` or `artifacts:refresh`.
- **Recorded gate outputs change with the code.** Gates such as `verify:generated-imagery-only`, `verify:obligation-coverage`, `verify:i18n-leakage` (`audit/i18n-leakage.json`, written by `node scripts/verify-i18n-leakage.mjs`, not by `artifacts:refresh`) and the mutation suite (`verify:gates`) write results under `audit/`. When a change alters what they measure, run them and commit their output before preflight, or preflight fails its clean-tree check at the end. New site phrases change the leakage totals.
- **The mutation stage plants defects.** While `verify:gates` runs, it edits source files on purpose and restores them as each mutant finishes. Do not commit or edit the tree during a preflight; a killed run can leave a planted edit behind.
- **Budgets are a ratchet with 10% slack.** `scripts/verify-budgets.mjs` (`DEFAULT_SLACK = 0.10`) reports a measurement worse than its budget as exceeded and one better than the slack band as unclaimed. Tighten a budget to the measured value, and prepend an evidence-based `justifiedBy` entry for every change; never delete earlier entries.
- **Some allowlists are keyed by file and line.** `scripts/density-token-adoption.config.mjs` keys entries by `file:line`, so an unrelated edit that shifts lines orphans an entry. Move the key to the new line; do not widen a budget instead. `scripts/shape-token-adoption.config.mjs` keys by source text and survives line shifts.
- **Packages build one file per module.** `gds-theme`, `gds-core` and `gds-admin` build with tsup `bundle: false`, so every module keeps its own `'use client'` directive, then `scripts/fix-esm-specifiers.mjs` makes the ESM output's relative imports explicit (`./Foo.mjs`) for Node.
- **Server entries follow React Server Component rules.** A module that uses a hook or context starts with `'use client'`. A module that also exports plain values or functions keeps those in a sibling `<Module>.shared.ts` without the directive. `verify:server-entry-boundaries` follows what the `/server` entries load; `verify:next-server-components` builds the Next 16 fixture in `scripts/fixtures/next-rsc-consumer` from the packed packages.
- **Stacked overlays use the `nestedModal` tier.** A dialog opened from inside a modal or drawer sits on `gdsZIndexToken.nestedModal` (`calc(var(--mantine-z-index-modal) + 1)`, `packages/gds-theme/src/z-index.ts`); `ConfirmDialog` uses it.
- **Layout props take tokens.** `GdsStack` `gap` and similar props take `GdsResponsiveValue<GdsLayoutToken>`; `GdsGrid` `minColumnWidth` takes a `GdsLayoutSize`. See `packages/gds-core/src/LayoutPrimitives.tsx`.
- **Icons come from real icon sets.** Use `@tabler/icons-react` first (check the export exists under `node_modules/@tabler/icons-react/dist/esm/icons/`), then an iconify.design collection. Never hand-draw an icon path.
- **Issue numbers in playground code literals.** `gds-compliance` reads `#NNN` inside a string or JSX literal in `apps/*` as a hex colour; write `issue NNN` there. Comments and Markdown are not affected.
- **Project 11 is written only by GitHub Actions.** Change issues (`status:` labels, `HVB:` and `Depends on:` lines); `project-board-sync.yml` mirrors them. Report the board as updated only after reading that run's summary.
- **AI attribution is off at the source and removed on arrival.** `.claude/settings.json` disables commit and PR attribution for Claude Code sessions; `strip-ai-footers.yml` strips trailing AI footers from issue and PR text, plus a nightly sweep.
- **Verify before reusing a reference.** Line numbers, counts and states quoted in issues and docs drift. Re-read the source before acting on one.
- **Push at each green checkpoint.** Work that exists only in a local or cloud working tree is lost when that environment is replaced.

## 11. Live verification

Runtime gates drive Chrome through the DevTools protocol with the helpers in `scripts/lib/browser-runtime.mjs`:

- `startPreviewServer` serves `apps/playground/dist` on port 4173 unless a base URL is passed in the environment.
- `launchBrowser` and `createCdpClient` start and connect to Chrome.
- `waitForReady` waits until the page has rendered a GDS surface with text, then for webfonts (`document.fonts.ready`), so measurements use the final font.
- `evaluate` runs an expression in the page and awaits promises.

Most runtime gates sweep every route that `scripts/lib/pattern-routes.mjs` reads from `apps/playground/src/App.tsx`, in light and dark, at the widths the gate declares.

**Firefox and WebKit.** `scripts/lib/playwright-engine.mjs` runs the same gates through Playwright when `GDS_RUNTIME_ENGINE` is `firefox`, `webkit` or `chromium`. The gates it runs are `RUNTIME_ENGINE_GATES` in that file; `RUNTIME_GATE_BROWSERS` in `scripts/lib/browser-runtime.mjs` lists them per browser and feeds the Browser support section of the install page. Locally: `npm install --no-save playwright`, `npx playwright install firefox webkit` (WebKit on Linux also needs `npx playwright install-deps webkit`), build, then `GDS_RUNTIME_ENGINE=webkit npm run verify:runtime-engines`. An expression that navigates (`location.reload()`, `location.assign()`, `location.href =`) returns only after the new document has loaded; WebKit otherwise lets the next expression read the old page.

To check a fix by hand, build, start a preview (`npx vite preview` in `apps/playground`), and measure computed styles in a browser rather than judging screenshots alone.

## 12. Reading gate output and troubleshooting

- A line that starts with `FAIL` is not always a failure: several tests and gates run deliberate self-checks that print `FAIL` for a planted defect. Read the process exit code and the runner's summary line.
- "Preflight passed" and "CI passed" are separate claims. A push to `main` is complete when GDS Quality and the Pages deploy have finished; report their actual conclusions.
- A runner-environment failure (for example a DevTools connection timeout after `Failed to connect to the bus` messages) on one leg while the other passes on the same commit is worth one rerun before investigating code. If it recurs across commits, check the runner image and the workflow file.
- A pixel-sampling gate that measures a control against the page colour on one leg only has usually captured while the layout was still moving. `verify:button-variants-runtime` re-reads each button's position around its capture and retries a capture taken while it moved; reuse that approach in a new sampling gate.
- Preflight, a Mantine 9 worktree and a browser sweep each use several gigabytes of memory. Run them one at a time on a machine with a shared memory limit; a process killed by the out-of-memory handler can look like a hung or failed gate.
- Preflight fails its clean-after check when a gate rewrote a recorded output. Run `git status`, commit the regenerated file from its generator, and rerun.

## 13. Branches

`main` is the only branch that matters for current work. `dev` and `preview` may be used freely for staging and previews, but both currently hold history from before the rewrite; recreate them from `main` before use. The remote branches, checked 2026-12-20 with `git rev-list --count origin/main..<branch>` and `git cherry origin/main <branch>`:

| Branch | Last commit | State |
| --- | --- | --- |
| `claude/1095-1097-checkpoint` | 2026-12-16 | no commits outside `main`; safe to delete with `branch-delete.yml` |
| `claude/1095-dark-accent-fills` | 2026-12-16 | one commit; its change landed on `main` as `081a6f8e` and `62ddcb1a` under different hashes |
| `claude/handover-7-3-0-1797172833` | 2026-12-13 | one commit; landed on `main` as `6cdec4fc` |
| `claude/gracious-ramanujan-eatilj`, `ci/npmjs-first-release-followup`, `ci/npmjs-trusted-publishing`, `docs/npmjs-primary-registry-policy`, `docs/proof-6.8.0-baseline`, `feat/kanban-board-fill-height`, `fix/sharp-advisory`, `release/6.8.0`, `dev`, `preview` | 2026-10-06 to 2026-12-09 | hundreds of commits not on `main` by hash, from before the history rewrite; do not merge |

`feat/kanban-board-fill-height` was the head of PR #947. The `fillHeight` prop it proposed for #946 was rebuilt on `main`, and the PR is closed as superseded.

`branch-delete.yml` refuses any branch with a commit whose tree is not on `main`, so the branches in the last two rows need a reviewed decision before deletion. Deleting a branch needs the owner's confirmation each time.

## 14. Access and secrets

Names only; values live in the repository's Actions secrets.

| Secret | Used by |
| --- | --- |
| `GDS_BOARD_APP_PRIVATE_KEY` | `project-board-sync.yml`, as the org-owned Project Board Management App |
| `NPM_TOKEN` | `deprecate-legacy-npmjs.yml` |
| `GITHUB_TOKEN` (per run) | the GitHub Packages publish, tagging, branch deletion and footer stripping |

npmjs.com publishing uses trusted publishing (OIDC, `id-token: write` in `publish-npmjs.yml`), with no stored token.

## 15. Evidence

Dated folders under [`evidence/`](evidence/), each naming the commit it checked; the index is [README.md](README.md). The latest is the [7.4.1 state check](evidence/2026-12-20-7.4.1-state-check/): npm `latest` for every package, the tag's commit and the deployed Browser support section.
