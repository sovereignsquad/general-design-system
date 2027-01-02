# Release Publish Runbook

Status: Active SSOT
Version: 7.23.0
Last updated: 2026-11-13

This runbook defines the authenticated package-publish flow for the General Design System.

Primary registry: **npmjs.com** (`https://registry.npmjs.org`). Mirror: **GitHub Packages** (`https://npm.pkg.github.com`).

Current registry reality:

- canonical install source: GitHub Packages
- current repository line: `7.23.0`

GDS publishes every release to two registries: npmjs.com, the primary public registry where installs are anonymous (from `6.8.0`, through `publish-npmjs.yml` with trusted publishing), and GitHub Packages, the authenticated audit mirror (through `publish-github-packages.yml` with the workflow's ambient `GITHUB_TOKEN`). `@sovereignsquad/gds` is the preferred convenience package; on both registries its dependency on the granular runtime packages resolves against the same registry.

A frozen `3.9.0` snapshot of the `@sovereignsquad` packages also exists on npmjs.com from the period when GDS published to GitHub Packages only, and the older `@doneisbetter` packages remain there too. GDS policy deprecates both; they still install so existing consumers are not broken, but they are frozen and never updated. `latest` on npmjs.com is the current release, so only an install pinned to `3.9.0` gets the snapshot. As of 2026-11-13 the registry marks none of them deprecated, so installing them prints no warning. Marking them is the manual step in [Deprecating the legacy npmjs packages](#deprecating-the-legacy-npmjs-packages) below.

### Registry policy decision (2026-10-07): npmjs.com becomes the primary public registry

**Status: in effect for 6.8.0 and later, automatic from the next release.** GDS 6.8.0 was published to npmjs.com on 2026-10-07 by `publish-npmjs.yml` with trusted publishing. Every release is also published to GitHub Packages, which remains the audit mirror. `auto-tag-release.yml` dispatches `publish-npmjs.yml` on each new release tag, at the same time as `publish-github-packages.yml` (decided 2026-11-13). Tracked in issue #938.

Why: GitHub Packages needs a `read:packages` token for every install, even of public packages, while npmjs.com installs anonymously. A GitHub Packages quota/billing `403` has already broken CI installs, and four consumer repos work around it by vendoring tarballs. GitHub Packages stays as the audit mirror.

How: npm trusted publishing (OIDC) from GitHub Actions, so no long-lived npm token is stored. A granular token in the existing `NPM_TOKEN` repository secret is the fallback.

Setup, in order:

1. On npmjs.com, for each of the seven `@sovereignsquad` packages, add a trusted publisher for GitHub Actions: **Organization or user** `sovereignsquad`, **Repository** `general-design-system`, **Workflow filename** `publish-npmjs.yml`. This is an owner action on npmjs; the packages already exist there (`3.9.0`). Allow `npm publish` in addition to the default `npm stage publish` on each configuration: a configuration that only allows staging rejects the workflow's plain `npm publish`. A new configuration must complete its first successful publish within 2 days or it expires. Done on 2026-10-07 for all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages.
2. `.github/workflows/publish-npmjs.yml` authenticates with trusted publishing: the publish job has `permissions: id-token: write`, no step reads `secrets.NPM_TOKEN`, a step fails early unless npm is 11.5.1 or later, and it keeps the hosted runner and Node 24. npm documents npm CLI 11.5.1 or later and Node 22.14 or later as the minimum, self-hosted runners as unsupported, and the registered workflow filename as the workflow that actually runs `npm publish` (a reusable workflow is validated by its caller's name). Provenance is generated automatically. If a package has no valid trusted publisher, the workflow fails at that package's publish step with an auth error. The publish script skips versions that are already published, so re-running after a fix is safe. The workflow waits up to 10 minutes for the registry to show each version: npmjs took about 5 minutes to show `@sovereignsquad/gds-core` 6.8.0.
3. Publish each release to npmjs: `auto-tag-release.yml` dispatches `GDS Publish (npmjs.com)` on the new release tag, concurrently with the GitHub Packages publish. A release tag cut before this change carries the older workflow file, so a manual re-run for one of those dispatches on `main` instead. If the workflow reports a registry-wait failure, run `npm run verify:published` against `GDS_NPM_REGISTRY=https://registry.npmjs.org`.
4. Install documentation points at npmjs.com: done on 2026-11-13 (`INSTALLATION_GUIDE.md`, `README.md`, `llms.txt`, `docs/AI_AGENT_GUIDE.md`, `COMPATIBILITY_AND_RELEASES.md` and the reference site's install page). Then deprecate the `@sovereignsquad` `3.9.0` snapshot with a pointer to the latest release by dispatching `deprecate-legacy-npmjs.yml` (see below), and remove the `NPM_TOKEN` repository secret once that run has marked every package. That workflow is its only remaining reader.

GitHub Packages authenticates every install, including of public packages, so a consumer that uses the mirror needs a personal access token (`read:packages` scope) and an `.npmrc` entry. Consumers that install from npmjs.com need neither. See "Consumer install" below and `INSTALLATION_GUIDE.md`.

## Consumer install

```bash
npm install @sovereignsquad/gds react react-dom
```

This installs from npmjs.com with no `.npmrc` entry and no token. Consumers that use the GitHub Packages mirror add the `.npmrc` lines in [`INSTALLATION_GUIDE.md` → GitHub Packages mirror](INSTALLATION_GUIDE.md#github-packages-mirror-authenticated), with their own personal access token or their CI's provisioned token — not a GDS-owned secret. Peer dependencies follow the single rule in [`INSTALLATION_GUIDE.md` → Peer dependencies](INSTALLATION_GUIDE.md#peer-dependencies).

## Preconditions

- local branch is `main`
- local `HEAD` is ready to release
- `VERSION` matches every publishable package version
- `npm run verify:release` passes
- API documentation and i18n gates pass:
  - `npm run verify:api-docs-coverage`
  - `npm run verify:i18n-route-coverage`
  - `npm run verify:i18n-message-parity`
  - `npm run verify:i18n-package-copy`
- for strict adoption releases, all scoped implementation issues are complete before publishing
- `npm run audit:board:strict` passes before and after the version bump

No local npm authentication step is required — publishing runs only in CI: `.github/workflows/publish-github-packages.yml`, authenticated by that workflow run's own `GITHUB_TOKEN`, and `.github/workflows/publish-npmjs.yml`, authenticated by npm trusted publishing. There is no `npm whoami`/`npm adduser` precondition.

## Publishable packages

- `@sovereignsquad/gds`
- `@sovereignsquad/gds-theme`
- `@sovereignsquad/gds-core`
- `@sovereignsquad/gds-admin`
- `@sovereignsquad/gds-a11y`
- `@sovereignsquad/gds-eslint-config`
- `@sovereignsquad/gds-compliance`

## Dry-run first

```bash
npm run publish:dry-run
```

## Real publish

The real publish runs in CI, not from a maintainer's machine:

```bash
npm run audit:board:strict
```

then trigger `.github/workflows/publish-github-packages.yml` (automatically, via a `gds-v<VERSION>` tag push — see "Fully automatic release cutover" below — or manually via `workflow_dispatch`). That workflow runs `verify:release`, publishes all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages to GitHub Packages, and polls the registry until every package is listed and downloads (`npm run verify:published`).

Do not announce the release or update client install prompts until that workflow's "Verify registry publication" step passes.

The `7.23.0` release install matrix must remain version-locked:

```bash
npm install @sovereignsquad/gds@7.23.0
npm install -D @sovereignsquad/gds-eslint-config@7.23.0 @sovereignsquad/gds-compliance@7.23.0 @sovereignsquad/gds-a11y@7.23.0

npm install @sovereignsquad/gds-theme@7.23.0 @sovereignsquad/gds-core@7.23.0 @sovereignsquad/gds-admin@7.23.0
```

(All installs above require the `.npmrc` scope mapping from "Consumer install".)

## Expected publish order

1. `@sovereignsquad/gds-theme`
2. `@sovereignsquad/gds-core`
3. `@sovereignsquad/gds-admin`
4. `@sovereignsquad/gds-a11y`
5. `@sovereignsquad/gds`
6. `@sovereignsquad/gds-eslint-config`
7. `@sovereignsquad/gds-compliance`

## Post-publish verification

```bash
npm run verify:published
```

Environment knobs for propagation delay:

```bash
GDS_REGISTRY_RETRIES=8 GDS_REGISTRY_DELAY_MS=7000 npm run verify:published
```

Use `npm run verify:published:availability` when you need only registry polling during incident triage. Use `npm run verify:published:consumer` to rerun the clean npm install/import smoke after propagation succeeds (this needs a `read:packages`-scoped token in `NODE_AUTH_TOKEN`/`GDS_NPM_TOKEN` to authenticate the temporary install against GitHub Packages).

To close known delivered issues on the label board after publish (closing an issue is its "move to Done"; this also strips its `status:` label):

```bash
GDS_RELEASE_DELIVERED_ISSUES=123,124 npm run board:sync-release
npm run audit:board:strict
```

Retry policy:

- default verification uses five attempts with a five-second delay
- retries are bounded and visible in logs
- do not loop indefinitely
- if verification still fails after the retry window, treat the release as not ready for client communication

## GitHub Actions publish path

This repository includes five release workflows:

- `.github/workflows/auto-tag-release.yml`
- `.github/workflows/release-bundles.yml`
- `.github/workflows/publish-github-packages.yml`
- `.github/workflows/publish-npmjs.yml` (npm trusted publishing, no stored token)
- `.github/workflows/deprecate-legacy-npmjs.yml` (manual; reads the `NPM_TOKEN` secret)

The first three authenticate with the workflow run's own ambient `GITHUB_TOKEN`.

### Auto-tag-release (fully automatic — no manual tag/release step)

Triggers on every push to `main` that changes the root `VERSION` file. It reads `VERSION`, checks whether the matching `gds-v<VERSION>` tag already exists on the remote, and if not, creates and pushes it using the workflow run's own ambient `GITHUB_TOKEN`. This makes a routine release a normal merge, not a separate manual step: bump `VERSION` (and the aligned package/doc versions per `check-release-alignment.mjs`), merge to `main`, and the tag push happens automatically. It then dispatches `release-bundles.yml`, `publish-github-packages.yml` and `publish-npmjs.yml` on that tag (a tag pushed with `GITHUB_TOKEN` does not trigger other workflows by itself) — no maintainer needs to run `git tag`/`git push` or draft a release in the GitHub web UI for a routine version bump.

Manually creating the tag (via `git push` or the GitHub UI) still works and is the fallback if this workflow is ever disabled or a hotfix tag is needed outside the normal `VERSION`-bump flow.

### Bundle workflow (`release-bundles.yml`)

Triggers on `workflow_dispatch` or any pushed `gds-v*` tag:

1. runs `npm ci --omit=optional`
2. installs Linux-native `rollup` and `rolldown` bindings explicitly
3. runs `npm run verify:release`
4. runs `npm run pack:release`
5. uploads the tarballs as a workflow artifact
6. on a `gds-v*` tag, creates (or updates) the GitHub Release for that tag and attaches the tarballs as release assets

This workflow is **not** a documented consumer install path — it exists to give each release a visible GitHub Release page (notes, tag history) and a downloadable artifact for audit/offline purposes. The canonical way to install GDS is GitHub Packages; do not point consumers at these tarball URLs.

### Publish workflow (`publish-github-packages.yml`)

Triggers on `workflow_dispatch` or any pushed `gds-v*` tag:

1. runs `npm ci --omit=optional`
2. installs Linux-native `rollup` and `rolldown` bindings explicitly
3. runs `npm run verify:release`
4. publishes all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages to `https://npm.pkg.github.com` (via `actions/setup-node`'s `registry-url`/`scope` inputs + the ambient `GITHUB_TOKEN` — no repository secret configured)
5. polls that registry until the release line is visible

Both `release-bundles.yml` and `publish-github-packages.yml` gate their real side effects (creating the release, publishing to the registry) behind their own `verify:release` run — a version bump that fails verification never reaches either. A tag can exist without a completed release/publish if `verify:release` fails downstream; treat that the same as any other failed release attempt (see Recovery guidance) rather than assuming the tag alone means the release shipped.

### Issue board (`board-sync.yml`)

The project board is **GitHub Issues filtered by `status:` labels** — see [`PROJECT_BOARD.md`](PROJECT_BOARD.md). The `board-sync.yml` workflow keeps the labels consistent: it provisions the canonical labels (`npm run board:labels`) and runs the strict board audit (`npm run audit:board:strict`, every open issue in exactly one status column). It triggers via `workflow_run` after **GDS Release Bundles** completes, plus manual `workflow_dispatch` and pushes to `main` that touch the board tooling — deliberately not `push: tags`, since a `GITHUB_TOKEN`-pushed tag never fires `push`/`tag` triggers (the same anti-recursion rule documented under Auto-tag-release). Both steps use the ambient `GITHUB_TOKEN` with `issues: write`.

The org Projects v2 board (Project 11) mirrors the issues through `project-board-sync.yml`, on every issue change and nightly, authenticated as the org-owned Project Board Management GitHub App; see [`PROJECT_BOARD.md` → Project 11 sync](PROJECT_BOARD.md#project-11-sync). A release needs no board step: closing delivered issues moves their cards to `Done`.

## Deprecating the legacy npmjs packages

Two legacy lines remain on **npmjs.com** from before the move to GitHub-Packages-only: the `3.9.0` snapshot of the seven `@sovereignsquad` packages, and every version of the seven `@doneisbetter` packages. The policy is to mark them deprecated (with a pointer to the current `@sovereignsquad` release) so consumers see a warning, without unpublishing them — unpublishing would break the apps still installing them, and npm blocks unpublish after 72 hours anyway. Their deprecation records are in [`DEPRECATIONS_AND_MIGRATIONS.md` → Registry deprecations](DEPRECATIONS_AND_MIGRATIONS.md#registry-deprecations).

Registry state as of 2026-11-13, before the first run of `deprecate-legacy-npmjs.yml`: no listing on either line is marked deprecated.

Run it by dispatching `GDS Deprecate legacy npmjs packages` (`.github/workflows/deprecate-legacy-npmjs.yml`). Trusted publishing covers `npm publish` only, so the workflow authenticates with the `NPM_TOKEN` repository secret, which needs publish rights to both scopes (`@sovereignsquad`, `@doneisbetter`). It marks every package, then prints each mark and fails if any is missing. The equivalent manual commands, for a maintainer authenticated to npmjs (`npm login --registry=https://registry.npmjs.org`) in a shell whose `.npmrc` does **not** map `@sovereignsquad` to GitHub Packages:

```bash
MSG="Deprecated: frozen snapshot. Upgrade to the current release (npm install @sovereignsquad/gds@latest). See INSTALLATION_GUIDE.md."
for pkg in gds gds-core gds-theme gds-admin gds-a11y gds-compliance gds-eslint-config; do
  npm deprecate "@sovereignsquad/${pkg}@3.9.0" "$MSG" --registry=https://registry.npmjs.org
done

MSG_SCOPE="Deprecated: renamed to @sovereignsquad. Install @sovereignsquad/gds instead. See MIGRATION_TO_SOVEREIGNSQUAD.md."
for pkg in gds gds-core gds-theme gds-admin gds-a11y gds-compliance gds-eslint-config; do
  npm deprecate "@doneisbetter/${pkg}" "$MSG_SCOPE" --registry=https://registry.npmjs.org
done
```

`npm deprecate` without a version marks every version of the package. Do **not** unpublish any of these versions.

To confirm afterward, print the mark for each package; empty output means not marked, and the `>=0.0.0` range covers every published version. The scoped flag reads npmjs even where `.npmrc` maps `@sovereignsquad` to GitHub Packages:

```bash
npm view @sovereignsquad/gds-core@3.9.0 deprecated --@sovereignsquad:registry=https://registry.npmjs.org
npm view "@doneisbetter/gds-core@>=0.0.0" deprecated --registry=https://registry.npmjs.org
```

After the run, replace the dated registry-state lines here, in [`DEPRECATIONS_AND_MIGRATIONS.md`](DEPRECATIONS_AND_MIGRATIONS.md#registry-deprecations) and in [`INSTALLATION_GUIDE.md`](INSTALLATION_GUIDE.md#migrating-from-the-legacy-npmjs-390-packages) with the run date and that output.

## Recovery guidance

- if `verify:release` fails, do not publish anything. When the fix changes no package file, merge it and dispatch the publish workflows on `main`: a run on the existing tag uses the old checks
- if `verify:published` fails because of propagation delay, rerun the availability step with a larger retry window before assuming publication failed
- if `verify:published:consumer` fails, treat the release as not ready for client communication even if registry availability passed
- if a partial publish succeeds, do not republish the same version with changed contents
- ship a corrective patch version instead
- update `CHANGELOG.md` if the corrective patch changes consumer behavior
