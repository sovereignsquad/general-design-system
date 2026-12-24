# Project Board

Status: Active
Last updated: 2026-11-28

GDS tracks work in GitHub Issues, and shows it on the org Projects v2 board
[`{GDS} - From IDEA to LIVE`](https://github.com/orgs/sovereignsquad/projects/11)
(Project 11).

1. **Issues are the source of truth.** An issue's column is its `status:` label;
   its `Execution Sequence (HVB)` and `Dependency Signal` are `HVB:` and
   `Depends on:` lines in its body. Every environment that can edit issues can
   move work on the board, including agent sessions with no Projects access and
   no local machine.
2. **Project 11 mirrors the issues.** The
   [`project-board-sync.yml`](.github/workflows/project-board-sync.yml) workflow
   runs on GitHub's runners on every issue change, nightly, and on demand. It
   authenticates as the org-owned **Project Board Management** GitHub App, so no
   personal token is involved. A change made only on the board is overwritten by
   the next sync; change the issue instead.

The label taxonomy is defined once in
[`scripts/board-labels.config.mjs`](scripts/board-labels.config.mjs) and enforced
by `npm run audit:board`. This document is the human-readable view of that same
source of truth; keep the two in sync.

## Columns — `status:` labels

Every **open** issue carries exactly one status label; that label is its column.
A **closed** issue needs no status label: closed as completed is `Done`, closed as
not planned or duplicate is `Declined (NEVER)`.

| Label | Project 11 `Status` | Meaning |
| --- | --- | --- |
| `status: idea` | `IDEABANK (SOMEDAY)` | Captured, not committed to |
| `status: roadmap` | `Roadmap (LATER)` | On the roadmap, not yet scoped |
| `status: backlog` | `Backlog (SOONER)` | Captured and scoped, not yet scheduled |
| `status: ready` | `Todo (NEXT)` | Scoped and ready to be picked up |
| `status: in progress` | `In Progress (NOW)` | Actively being worked on |
| `status: in review` | `Review (ALMOST)` | Implementation complete; PR open / under review |
| `status: blocked` | `Blocked` | Waiting on a dependency or decision |
| *(closed, completed)* | `Done` | Delivered |
| *(closed, not planned or duplicate)* | `Declined (NEVER)` | Will not be done |

The mapping lives in `column` on each entry of
[`scripts/board-labels.config.mjs`](scripts/board-labels.config.mjs). Every
`Status` option it names must exist on the board, spelled exactly; the sync fails
when one is missing.

Moving a card between columns = swapping its `status:` label. Finishing a card =
closing the issue (which also strips its status label at release time via
`npm run board:sync-release`).

## Priority — `priority:` labels

Optional, at most one per issue: `priority: p0` (urgent — do next),
`priority: p1` (important), `priority: p2` (nice to have / later).

## Area — `area:` labels

Optional, one or more per issue, to group work by subsystem:
`area: kanban`, `area: theme`, `area: forms`, `area: admin`, `area: docs`,
`area: tooling`, `area: a11y`, `area: onboarding`, `area: map`, `area: imagery`,
`area: motion`, `area: governance`, `area: i18n`, `area: playground`,
`area: build`, `area: components`. Extend the set by editing the config and running
`npm run board:labels`.

## Type labels

The existing repository type labels remain in use: `bug`, `enhancement`,
`documentation`, `housekeeping`.

## Board views (saved searches)

The board "columns" are just issue searches. Open these, or bookmark them:

- **Ideas** — `is:issue is:open label:"status: idea"`
- **Roadmap** — `is:issue is:open label:"status: roadmap"`
- **In progress** — `is:issue is:open label:"status: in progress"`
- **Ready** — `is:issue is:open label:"status: ready"`
- **Backlog** — `is:issue is:open label:"status: backlog"`
- **Blocked** — `is:issue is:open label:"status: blocked"`
- **P0, open** — `is:issue is:open label:"priority: p0"`
- **Kanban area** — `is:issue is:open label:"area: kanban"`

URL form (replace the query, keeping it URL-encoded):
`https://github.com/sovereignsquad/general-design-system/issues?q=is%3Aissue+is%3Aopen+label%3A%22status%3A+in+progress%22`

## Projects v2 fields — `Execution Sequence (HVB)`

Project 11's `Execution Sequence (HVB)` field is a single global ordering across
every tracked issue, banded so a number carries meaning on sight:

| Band | Meaning |
| --- | --- |
| `0–20` | The active milestone, in dependency order. `0` is its tracking issue. |
| `21–29` | Follow-on work gated on that milestone landing (re-based scope, superseded issues awaiting their replacement). |
| `30–39` | Independent work with no blockers — pick up any time. |
| `40–49` | Process and documentation backlog. |
| `90+` | Blocked on something outside this repository (permissions, an unmade design decision, a third party). |

`Dependency Signal` is free text and must name the actual blocker (`Blocked by
#566`, `Superseded by #569 + #572`, `No blockers`) — never a bare "blocked".

Both are set from the issue body, one line each, anywhere in the body (a list
marker and bold are allowed):

```md
HVB: 12
Depends on: #566 (map pins)
```

An issue without one of these lines leaves that board field as it is; the sync
never clears a field.

## Tooling

| Command | What it does | Auth |
| --- | --- | --- |
| `npm run board:labels` | Idempotently provisions the label taxonomy (colors + descriptions) from the config SSOT | default `GITHUB_TOKEN` (`issues: write`) |
| `npm run audit:board` | Reports each open issue's column, read through the REST issues endpoint (`gh api`, no GraphQL); **warns and skips** if `gh` or the API is unavailable | default `GITHUB_TOKEN` (`issues: read`) |
| `npm run audit:board:strict` | Same audit, **fails hard** on any open issue missing/duplicating a status label — used for release sign-off | default `GITHUB_TOKEN` |
| `npm run board:sync-release` | Closes each `GDS_RELEASE_DELIVERED_ISSUES` issue ("Done") and strips its status label | default `GITHUB_TOKEN` (`issues: write`) |
| `node scripts/sync-project-board.mjs [--dry-run] [--issue N]` | Mirrors issues into Project 11; `--dry-run` reports without writing | board App installation token (Organization projects: read and write) |

CI keeps the board consistent via
[`.github/workflows/board-sync.yml`](.github/workflows/board-sync.yml), which
provisions labels and runs the strict audit after each release (and on changes
to the board tooling) using the ambient `GITHUB_TOKEN` — no secret required.

`npm run audit:board` is part of `npm run verify:release`; it is non-strict there
so a missing `gh`/token never blocks a release.

## Repository hygiene

Only reusable GDS work belongs on this board — components, patterns, docs,
compliance, migration, release, or package tooling. Product-specific requests
must be transferred to the owning product's repository or closed with a comment
naming the owner. Promote a request to a GitHub issue only when it can become a
reusable GDS contract with accessibility, tests, documentation, and migration
value.

## Project 11 sync

[`project-board-sync.yml`](.github/workflows/project-board-sync.yml) runs
`scripts/sync-project-board.mjs`:

- **On every issue change** (opened, edited, labeled, unlabeled, closed,
  reopened, transferred) it syncs that issue. Each issue has its own run queue,
  so changes to different issues sync in parallel and none is dropped; repeated
  changes to one issue while it syncs collapse to the latest.
- **Nightly** and **on manual dispatch** it reconciles every issue. A manual run
  can be a dry run (`dry_run: true`), which reports without writing.
- It **adds** open issues missing from the board and updates closed issues only
  when they are already on it. It never removes items, never clears a field an
  issue does not declare, and ignores items from other repositories.
- Each run writes a summary to the job: counts, cards that changed column, open
  issues without exactly one status label, and failed writes. A failed write, a
  missing `Status` option or a missing key fails the run.

[`close-delivered-issues.yml`](.github/workflows/close-delivered-issues.yml) runs
the same script for each issue it closes from a `Delivers #N` commit line, since
its own `GITHUB_TOKEN` changes trigger no workflow.

**Authentication.** The default `GITHUB_TOKEN` cannot reach organization
projects. The workflow mints a short-lived installation token for the org-owned
**Project Board Management** GitHub App (Organization projects: read and write;
Issues: read) with `actions/create-github-app-token`. The App's private key is
the `GDS_BOARD_APP_PRIVATE_KEY` repository secret; its client ID is public and
lives in the workflow. The token is not tied to a person and does not expire.

**Project 11's built-in workflows.** `Item added to project` (sets `Todo (NEXT)`)
and `Item closed` (sets `Done`) must stay **off**: they race the sync and would
overwrite a column it set, and `Item closed` cannot tell Done from Declined.
`Auto-add to project` may stay on; the sync sets the column of anything it adds.

## Git refs without a local machine

### Release tags after a history rewrite

[`release-tag-repoint.yml`](.github/workflows/release-tag-repoint.yml) moves an
existing release tag to the rewritten copy of its commit, from GitHub's runners,
so no local `git push` is needed. Dispatch it with the tag and the full SHA on
`main`; it refuses unless that commit has the same tree and subject as the one
the tag points at now, and keeps the tag's annotation. A tag pushed with
`GITHUB_TOKEN` triggers no other workflow, so moving a tag publishes nothing.

### Deleting a branch

[`branch-delete.yml`](.github/workflows/branch-delete.yml) deletes a branch from
GitHub's runners. Dispatch it with the branch name twice (`branch` and
`confirm`). It refuses `main`, `dev`, `preview` and `gh-pages`, and refuses any
branch with a commit whose tree does not also exist on `main`, listing those
commits, so a deletion never loses content.

## History

An earlier Projects v2 sync (#431) depended on a personal token
(`GDS_PROJECT_TOKEN`) that was never provisioned, ran only at release time, and
skipped silently when the token was missing, so the board drifted; #438 replaced
it with the label board alone, and Project 11 kept only its built-in
open/`Done` mirror. #1004 reconnected Project 11 through the org-owned App, with
labels still the source of truth. The 3.4.x board handovers are preserved in
[`docs/BOARD_SYNC_CHECKLIST.md`](docs/BOARD_SYNC_CHECKLIST.md).
