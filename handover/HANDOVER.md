# Maintainer Notes

Status: Active reference
Last updated: 2026-12-19

Working notes for anyone changing this repository: the current state and open work, the commands, the conventions that are easy to get wrong, and how to read gate output. Contribution rules are in [CONTRIBUTING.md](../CONTRIBUTING.md); release history is in [CHANGELOG.md](../CHANGELOG.md) and the GitHub issues. Earlier revisions of this file were session logs; they remain in git history.

## 0. Current state and open work

**Released:** 7.4.1 (2026-12-19, tag `gds-v7.4.1`). All <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages show `latest` 7.4.1 on npmjs.com and are published to GitHub Packages. 7.4.1 carries #1110 (`ConfirmDialog` above an open modal or drawer, on the `nestedModal` z-index tier), #1109 (`InlineAlert` and `BannerNotice` messages accept block content) and #1060 (the runtime gates in Firefox and WebKit). Changes on `main` after a release are listed under `## Unreleased` in the CHANGELOG.

**Open work.** Each item is a GitHub issue with its deliverables checklist and its `HVB:` (order) and `Depends on:` (blocker) lines, mirrored on the project board [{GDS} - From IDEA to LIVE](https://github.com/orgs/sovereignsquad/projects/11). The handover milestone [Handover after 7.3.0](https://github.com/sovereignsquad/general-design-system/milestone/43) and its tracking issue [#1096](https://github.com/sovereignsquad/general-design-system/issues/1096) are delivered apart from #1060, which closes once CI is green with Firefox and WebKit in the published browser list.

| Issue | Status | Done when |
| --- | --- | --- |
| [#1088 Client audit](https://github.com/sovereignsquad/general-design-system/issues/1088), wave 1: [moldovancsaba/sso#191](https://github.com/moldovancsaba/sso/issues/191) | in progress | sso runs the current GDS with the `cobalt` preset applied on the server, its pages on GDS components, no raw design values, and `gds-compliance check` in CI |
| [#1107 Typed-name confirmation](https://github.com/sovereignsquad/general-design-system/issues/1107) | ready | `useGdsConfirm` can require the user to type a value before an irreversible action; sso replaces its `prompt()` before deleting a user |
| [#1108 `InlineAlert` ref and `onClose`](https://github.com/sovereignsquad/general-design-system/issues/1108) | ready | `InlineAlert` forwards a ref for focus and takes `onClose`; sso replaces its last Mantine `Alert`s |
| [#1104 Generated README command list](https://github.com/sovereignsquad/general-design-system/issues/1104) | ready | the README command list is generated from `package.json` scripts and a gate holds it |

**sso#191 (client audit wave 1).** Branch `feature/gds-7-upgrade`. Steps 1–6 are on the branch: baseline, inventory, the upgrade to GDS from npm, the `cobalt` preset as the theme lane, and the token and style-in-code sweeps. Step 7 (the component sweep: feedback, confirmation and status on GDS components) is in the working tree on GDS 7.4.1 and is pushed with step 8, the rendered check of every route in light and dark at phone and desktop widths. Step 9 remains: `gds/no-raw-design-values` with zero errors, and the `identity.provider.custom-controls` warning on `/admin/users`, whose Link Facebook and Link Google buttons hardcode provider colours. The sso repository's rules apply there: `feature/*` branches, `npm run verify` on Node 24, squash merge, and `docs/CHANGELOG.md`, `docs/RELEASE_NOTES.md` and `docs/DESIGN_SYSTEM.md` updated with each change. Waves 2–4 (classscout, sportolok, compare, management, messmass, fanmass, camera) are listed in #1088 and have not started.

Translations are machine-produced and ship without a human review step. A wrong translation is corrected at its source when reported: a site-only phrase in `scripts/site-phrase-corrections.mjs`, a short label that a package message translates in `packages/gds-core/src/locales/<locale>.ts` (see section 2), then `npm run artifacts:refresh`.

Evidence for this section is in [`evidence/`](evidence/): the 6.15.0 live check, the machine-translation wording fix, the 2026-12-09 live check of the corrected labels, the 7.0.0 theme sweep, every pre-push run from 2026-12-03 to 2026-12-05, and the [7.3.0 release check](evidence/2026-12-13-7.3.0-release-check/).

**Run times, for planning (measured 2026-12-03 to 2026-12-05):** `npm run preflight` took about 30 minutes; with `--mantine-9`, 25–70 minutes; a separate runtime gate mutants run (`npm run build && npm run verify:gates:runtime`) about 70 minutes. `npm run preflight -- --runtime-mutants` runs longer than two hours, so start it where a process may run that long. In CI, GDS Quality took about 62 minutes. On a release, the two publish workflows took 30–33 minutes after the tag.

**Unpushed work is lost when a session's environment is replaced.** Push a branch at each green checkpoint, even before the work is finished.

## 1. Commands

```bash
npm run preflight                  # the gate before any push: clean tree before, full chain, clean tree after
npm run preflight -- --mantine-9   # also runs CI's Mantine 9 / React 19 leg on HEAD in a throwaway worktree
npm run build                      # full monorepo build of all workspaces (packages/* and apps/*)
npm run lint
npm run test:run
npm run verify:release             # the chain alone; preflight wraps it with the clean-tree checks
npm run artifacts:refresh          # regenerates every generated artifact, in dependency order
```

**Chain order.** `verify:release` runs the release-alignment and recorded-output checks, then `build`. Next come the fast checks that fail most often: `lint`, `test:run`, `verify:references` (which includes the docs-governance check), `verify:site-claims`, `verify:component-census`, `verify:doc-counts` and `audit:dependencies`. Only then does it run the mutation suite (`verify:gates`), the static gates, the browser gates, and `audit:board`, `verify:mantine` and `verify:component-catalog-parity` last. Preflight runs these steps one at a time. It prints `preflight [n/N, <elapsed> in]: <step>` before each step and the step's time after it, and on a failure it names the step.

CI (`.github/workflows/quality.yml`) runs `verify:release` on Mantine 7 and on Mantine 9 with React 19, on pushes to `main` and on pull requests. It installs with `npm ci --omit=optional`, then the Linux native build bindings. `preflight -- --mantine-9` reads those steps from the workflow file, so the local leg matches CI.

## 2. Conventions and gotchas

- **Build the whole monorepo.** A scoped `npm run build --workspace=…` can pass while a consuming workspace (the playground, the reference apps) has a type error. Use the root `npm run build`.
- **Generated artifacts come only from their generators.** Never hand-edit anything under `tokens/`, `audit/`, `__snapshots__/`, `apps/playground/src/generated-*`, `apps/playground/public/release-notes/` or `apps/playground/public/pattern-usage.json`. Run `npm run artifacts:refresh`; its order matters, because the registry indexes the other generated files and the audit traces read the registry.
- **Translations need the network.** `artifacts:refresh` translates new copy through `translate.googleapis.com`. The endpoint rate-limits automated traffic: a run that fails more than 10% of its calls stops, preserves the committed translations, and asks for a retry. Wait and rerun; never write translations by hand into generated site packs.
- **Package message packs are source.** `packages/gds-core/src/locales/<locale>.ts` values may be corrected by hand; the generator appends new keys and never overwrites an existing value. Machine translation picks the wrong sense of short labels ("Table" as furniture), so check new short labels against an existing message for the same concept in the same pack. Site phrase packs take the package value for any short label a package message also translates, so a package correction reaches the site on the next `artifacts:refresh`.
- **Correct a site phrase at its source.** A short label that a package message translates follows the package pack, so fix it there. A site-only phrase is corrected in `scripts/site-phrase-corrections.mjs`. Then run `npm run artifacts:refresh`, which regenerates the phrase packs and the registry that indexes them.
- **A CHANGELOG edit regenerates the release notes.** `verify:release-notes` fails when `apps/playground/public/release-notes/` is stale; run `node scripts/generate-release-notes.mjs` or `artifacts:refresh`.
- **Budgets are a ratchet with 10% slack.** `scripts/verify-budgets.mjs` (`DEFAULT_SLACK = 0.10`) reports a measurement worse than its budget as exceeded and one better than the slack band as unclaimed. Tighten a budget to the measured value, and prepend an evidence-based `justifiedBy` entry for every change; never delete earlier entries.
- **Some allowlists are keyed by file and line.** `scripts/density-token-adoption.config.mjs` keys entries by `file:line`, so an unrelated edit that shifts lines orphans an entry. Move the key to the new line; do not widen a budget instead. `scripts/shape-token-adoption.config.mjs` keys by source text and survives line shifts.
- **Recorded gate outputs change with the code.** Gates such as `verify:generated-imagery-only`, `verify:obligation-coverage` and the mutation suite (`verify:gates`) write their results under `audit/`. When a change alters what they measure, run them and commit their output before preflight, or preflight fails its clean-tree check at the end.
- **The mutation stage plants defects.** While `verify:gates` runs, it edits source files on purpose and restores them as each mutant finishes. Do not commit or edit the tree during a preflight; a killed run can leave a planted edit behind.
- **Packages build one file per module.** `gds-theme`, `gds-core` and `gds-admin` build with tsup `bundle: false`, so every module keeps its own `'use client'` directive (a bundler merging modules drops them), then `scripts/fix-esm-specifiers.mjs` makes the ESM output's relative imports explicit (`./Foo.mjs`) for Node.
- **Project 11 is written only by GitHub Actions.** Sessions change issues (`status:` labels, `HVB:` and `Depends on:` body lines); `project-board-sync.yml` mirrors them as the org-owned Project Board Management App (private key in the `GDS_BOARD_APP_PRIVATE_KEY` secret). Release tags after a history rewrite move with `release-tag-repoint.yml`; branches whose contents are all on `main` are deleted with `branch-delete.yml`. None of these needs a local machine (#1004).
- **AI attribution is off at the source and removed on arrival.** `.claude/settings.json` disables Claude Code's commit and PR attribution. `strip-ai-footers.yml` strips a trailing AI footer from each issue, PR, comment and review when it is created or edited, plus a nightly sweep; the GitHub comment tool in cloud sessions appends a footer that no setting removes (#1006, #1007).
- **Commits carry a person's identity.** `npm install` installs the `commit-msg` hook (`.githooks/`, via `core.hooksPath`), which rejects an AI author, committer or attribution line; `verify:commit-authors` in `verify:release` enforces the same over history (#1003).
- **Server entries follow React Server Component rules.** A module that uses a hook or context starts with `'use client'`. A module that also exports plain values or functions keeps those in a sibling `<Module>.shared.ts` without the directive, because on the server every export of a `'use client'` module is a reference. `verify:server-entry-boundaries` follows what the `/server` entries load and fails on a hook, a call into a client module, or a function prop to a client component. `verify:next-server-components` builds the Next 16 fixture in `scripts/fixtures/next-rsc-consumer` from the packed packages.
- **Layout props take tokens.** `GdsStack` `gap` and similar props take `GdsResponsiveValue<GdsLayoutToken>`; `GdsGrid` `minColumnWidth` takes a `GdsLayoutSize` (`aside`, `content`, `narrow`, `page`, `wide`, `full` or a layout token). See `packages/gds-core/src/LayoutPrimitives.tsx`.
- **Icons come from real icon sets.** Use `@tabler/icons-react` first (check the export exists under `node_modules/@tabler/icons-react/dist/esm/icons/`), then an iconify.design collection. Never hand-draw an icon path.
- **Issue numbers in playground code literals.** `gds-compliance` reads `#NNN` inside a string or JSX literal in `apps/*` as a hex colour; write `issue NNN` there. Comments and Markdown are not affected.
- **Verify before reusing a reference.** Line numbers, counts and states quoted in issues and docs drift. Re-read the source before acting on one.

## 3. Live verification

Runtime gates drive Chrome through the DevTools protocol with the helpers in `scripts/lib/browser-runtime.mjs`:

- `startPreviewServer` serves `apps/playground/dist` on port 4173 unless a base URL is passed in the environment.
- `launchBrowser` and `createCdpClient` start and connect to Chrome.
- `waitForReady` waits until the page has rendered a GDS surface with text, then for webfonts (`document.fonts.ready`), so measurements use the final font.
- `evaluate` runs an expression in the page and awaits promises.

Most runtime gates sweep every route that `scripts/lib/pattern-routes.mjs` reads from `apps/playground/src/App.tsx`, in light and dark, at the widths the gate declares. To check a fix by hand, build, start a preview (`npx vite preview` in `apps/playground`), and measure computed styles in a browser rather than judging screenshots alone.

## 4. Reading gate output

- A line that starts with `FAIL` is not always a failure: several tests and gates run deliberate self-checks that print `FAIL` for a planted defect. Read the process exit code and the runner's summary line.
- "Preflight passed" and "CI passed" are separate claims. A push to `main` is complete when CI's GDS Quality run and the Pages deploy have finished; report their actual conclusions.
- A runner-environment failure (for example a DevTools connection timeout after `Failed to connect to the bus` messages) on one Mantine leg while the other passes on the same commit is worth one rerun before investigating code. If it recurs across commits, check the runner image and the workflow file.
