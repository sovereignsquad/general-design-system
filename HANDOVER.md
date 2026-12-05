# Maintainer Notes

Status: Active reference
Last updated: 2026-12-05

Working notes for anyone changing this repository: the current state and open work, the commands, the conventions that are easy to get wrong, and how to read gate output. Contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md); release history is in [CHANGELOG.md](CHANGELOG.md) and the GitHub issues. Earlier revisions of this file were session logs; they remain in git history.

## 0. Current state and open work

**Released:** 6.15.0 (2026-12-05, tag `gds-v6.15.0`, commit `f454b51`). All seven packages show `latest` 6.15.0 on npmjs.com and are published to GitHub Packages. The reference site is deployed from the same commit. GDS Quality is green on Mantine 7, Mantine 9 and the runtime gate mutants. `main` has no unreleased changes.

**Open work, in the order to continue:**

1. **#1033 — fluent review of the site translations.** Every non-English page shows a "Machine translation" notice with a link to report errors (#1057). A locale loses the notice only when it is added to `reviewedSiteLocales` in `apps/playground/src/locale-review.ts` with its reviewer and date, after a fluent speaker has reviewed it. Known wrong translations still on the site:
   - German: "Foundations" as "Stiftungen", "Governance" as "Regierungsführung".
   - Hungarian: "Governance" as "Kormányzás", "Governance rules" as "Kormányzási szabályok".

   A reviewer's correction to a site-only phrase goes in `scripts/site-phrase-corrections.mjs`; a short label that a package message also translates is corrected in `packages/gds-core/src/locales/<locale>.ts` (see section 2).
2. **#1061 — preflight order.** Run the fast checks that fail most often before the browser gates and the Mantine 9 leg, so a defect costs minutes instead of a full rerun.
3. **#1060 — Firefox and WebKit in the runtime gates.** The published browser support lists only what `RUNTIME_GATE_BROWSERS` runs (Chrome and Chromium); add an engine there only once its CI job is green.
4. **Board labels outside the taxonomy.** `status:done` (#531, #533) and `status:in-progress` (#509, #510, #511) are not in `scripts/board-labels.config.mjs`. Relabel those issues with the canonical `status: ` labels, then delete the two labels.
5. **Open p0 backlog:** #685 (map fails to mount, no tiles requested), #748 (`createGdsA11yTest` passes when axe never ran), #769 (one canonical focus-ring role).

**Run times, for planning (measured 2026-12-03 to 2026-12-05):** `npm run preflight` took about 30 minutes; with `--mantine-9`, 25–70 minutes; a separate runtime gate mutants run (`npm run build && npm run verify:gates:runtime`) about 70 minutes. In CI, GDS Quality took about 62 minutes. On a release, the two publish workflows took 30–33 minutes after the tag.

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

CI (`.github/workflows/quality.yml`) runs `verify:release` on Mantine 7 and on Mantine 9 with React 19, on pushes to `main` and on pull requests. It installs with `npm ci --omit=optional`, then the Linux native build bindings. `preflight -- --mantine-9` reads those steps from the workflow file, so the local leg matches CI.

## 2. Conventions and gotchas

- **Build the whole monorepo.** A scoped `npm run build --workspace=…` can pass while a consuming workspace (the playground, the reference apps) has a type error. Use the root `npm run build`.
- **Generated artifacts come only from their generators.** Never hand-edit anything under `tokens/`, `audit/`, `__snapshots__/`, `apps/playground/src/generated-*`, `apps/playground/public/release-notes/` or `apps/playground/public/pattern-usage.json`. Run `npm run artifacts:refresh`; its order matters, because the registry indexes the other generated files and the audit traces read the registry.
- **Translations need the network.** `artifacts:refresh` translates new copy through `translate.googleapis.com`. The endpoint rate-limits automated traffic: a run that fails more than 10% of its calls stops, preserves the committed translations, and asks for a retry. Wait and rerun; never write translations by hand into generated site packs.
- **Package message packs are source.** `packages/gds-core/src/locales/<locale>.ts` values may be corrected by hand; the generator appends new keys and never overwrites an existing value. Machine translation picks the wrong sense of short labels ("Table" as furniture), so check new short labels against an existing message for the same concept in the same pack. Site phrase packs take the package value for any short label a package message also translates, so a package correction reaches the site on the next `artifacts:refresh`.
- **Correct a site phrase at its source.** A short label that a package message translates follows the package pack, so fix it there. A site-only phrase is corrected in `scripts/site-phrase-corrections.mjs`. Then run `node scripts/generate-site-phrase-translations.mjs`.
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
