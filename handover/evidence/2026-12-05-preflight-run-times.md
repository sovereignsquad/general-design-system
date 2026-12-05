# Pre-push run times and failures, 2026-12-03 to 2026-12-05

Every full local run of `npm run preflight` (and the separate runtime gate mutants run) on `main` work in this period, with what ended it. Times are UTC; durations are wall-clock on the cloud development container.

| Start | Run | Minutes | Outcome |
| --- | --- | --- | --- |
| 12-03 04:06 | preflight `--clean-dist --mantine-9` | 5 | failed: gate fixes needed; reported as exit 0 because the command ended with `echo` |
| 12-03 04:13 | same | 1 | failed: unescaped apostrophe broke the build |
| 12-03 04:16 | same | 25 | failed at the clean-tree check: audit counts not committed |
| 12-03 04:41 | same | 25 | main chain passed; the separately run Mantine 9 leg then failed twice on Node 22 and was rerun on Node 24, the CI toolchain |
| 12-03 08:01 | same, on Node 24 | 26 | failed at the clean-tree check: i18n audit counts not committed |
| 12-03 08:27 | same | 10 | lost: the container restarted |
| 12-03 08:37 | same | 65 | passed |
| 12-03 11:36 | preflight | 31 | exit 0 reported; the log was not read before work paused |
| 12-03 13:20 | preflight `--clean-dist --mantine-9` | 67 | passed |
| 12-03 15:00 | same, `--runtime-mutants` | 8 | failed: stale component count in `docs/AI_AGENT_GUIDE.md`; reported as exit 0 |
| 12-03 15:08 | same | 13 | stopped: a Mantine spacing variable used where a GDS token was required |
| 12-03 15:23 | same | 120 | killed at the 2-hour background limit |
| 12-04 09:37 | build + `verify:gates:runtime` | 69 | passed |
| 12-04 10:57 | preflight | 7 | failed: unregistered site claim |
| 12-04 11:05 | preflight | 11 | failed: `#1049` in a playground test title read as a hex colour |
| 12-04 11:16 | preflight | 31 | failed at the clean-tree check: `audit/gate-mutation-score.json` changed |
| 12-04 12:06 | preflight `--mantine-9` | 47 | failed: rich text editor test on the Mantine 9 leg |
| 12-04 12:54 | same | 65 | passed |
| 12-04 13:59 | build + `verify:gates:runtime` | 70 | passed |
| 12-04 15:12 | preflight `--mantine-9` (6.14.0) | 64 | passed |
| 12-05 09:50 | same | 27 | stopped on request while healthy |
| 12-05 10:22 | same | 30 | failed: new `minimatch` advisory (GHSA-3924-r96c-gp9w) in `audit:dependencies` |
| 12-05 10:59 | same | 65 | passed |
| 12-05 12:13 | preflight | 30 | passed |
| 12-05 14:44 | preflight `--mantine-9` (6.15.0) | 64 | passed |

CI, same period: GDS Quality took 62 minutes per push (runtime gate mutants is the longest job). After a release tag, GDS Publish and GDS Publish (npmjs.com) took 30 and 33 minutes.

## What the failures have in common

- Most failures came from checks that run in seconds on their own: build, the compliance scan, `verify:site-claims`, the docs-governance counts, the count-writing gates and `audit:dependencies`. Inside preflight they surfaced after 5 to 47 minutes, and each forced a full rerun.
- Two runs reported success while failing, because a trailing command replaced the exit code. A background run must record `$?` before anything else runs.
- Two runs were lost to the environment: a container restart and the 2-hour background limit.

Remedy, tracked in [#1061](https://github.com/sovereignsquad/general-design-system/issues/1061): run the fast checks first, then the browser gates and the Mantine 9 leg, and print elapsed time per stage. Until it lands, run these before `npm run preflight`:

```bash
npm run build && npm run lint && npm run test:run
npm run verify:site-facts && npm run verify:site-claims && npm run verify:release-notes && npm run verify:release-policy
node scripts/verify-docs-governance-consistency.mjs && npm run audit:dependencies
```
