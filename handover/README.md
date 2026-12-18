# Handover

The current state of the repository, the open work and the evidence behind them.

| File | Contents |
| --- | --- |
| [HANDOVER.md](HANDOVER.md) | Maintainer notes: current state and open work (section 0), commands, conventions, live verification, reading gate output |
| [evidence/2026-12-05-6.15.0-live-check/](evidence/2026-12-05-6.15.0-live-check/) | `live-check.cjs`, its `result.json` and screenshots: 6.15.0 on the deployed reference site in 12 locales at desktop and phone widths |
| [evidence/2026-12-05-machine-translation-wording/](evidence/2026-12-05-machine-translation-wording/) | The first machine-translation notice wording, the three locales that mistranslated it, and the wording that shipped |
| [evidence/2026-12-05-preflight-run-times.md](evidence/2026-12-05-preflight-run-times.md) | Every pre-push run from 2026-12-03 to 2026-12-05 with its duration and outcome, and the fast checks to run first |
| [evidence/2026-12-09-translation-corrections-live-check/](evidence/2026-12-09-translation-corrections-live-check/) | `live-check.cjs` and its `result.json`: the corrected Foundations and Governance labels and the reworded machine-translation notice on the deployed reference site in seven locales |
| [evidence/2026-12-12-7.0.0-theme-sweep/](evidence/2026-12-12-7.0.0-theme-sweep/) | `sweep.mjs`, `recheck.cjs` and their output: the 7.0.0 theme sweep of the deployed reference site |
| [evidence/2026-12-13-7.3.0-release-check/](evidence/2026-12-13-7.3.0-release-check/) | `release-check.mjs`, its `result.json` and a screenshot: 7.3.0 on npmjs.com for all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages, the #1089 and #1093 exports from the published packages, and the logo fallback on the deployed reference site |
| [HANDOVER_3_0_0_RELEASE_BLOCKER.md](HANDOVER_3_0_0_RELEASE_BLOCKER.md) | Historical: the 3.0.0 npm publish blocker (2026-05-31) |
| [HANDOVER_GITHUB_PENDING.md](HANDOVER_GITHUB_PENDING.md) | Historical: the board handover from before the label-based board (superseded 2026-07-26) |

Open work is tracked in the milestone [Handover after 7.3.0](https://github.com/sovereignsquad/general-design-system/milestone/43), the tracking issue [#1096](https://github.com/sovereignsquad/general-design-system/issues/1096) and the project board [{GDS} - From IDEA to LIVE](https://github.com/orgs/sovereignsquad/projects/11).

Evidence folders are dated and name the commit they checked; add a new folder for a new check rather than editing an old one.
