# 7.3.0 release check (#1089, #1093, #1094)

Run 2026-12-13 against npmjs.com and https://sovereignsquad.github.io/general-design-system, deployed from release commit `9d7bee51` (7.3.0, tag `gds-v7.3.0`).

Workflows on `9d7bee51`: GDS Auto Tag Release [49118037760](https://github.com/sovereignsquad/general-design-system/actions/runs/49118037760), GDS Release Bundles [49118062516](https://github.com/sovereignsquad/general-design-system/actions/runs/49118062516), GDS Publish [49118064916](https://github.com/sovereignsquad/general-design-system/actions/runs/49118064916), GDS Publish (npmjs.com) [49118067279](https://github.com/sovereignsquad/general-design-system/actions/runs/49118067279) and the Pages deploy [49118037567](https://github.com/sovereignsquad/general-design-system/actions/runs/49118037567) succeeded. GDS Quality [49118037605](https://github.com/sovereignsquad/general-design-system/actions/runs/49118037605): validate (mantine-7), validate (mantine-9) and runtime gate mutants succeeded.

`release-check.mjs` checks:

- `npm view` reports `latest` 7.3.0 for all seven packages;
- the published `gds-theme` exports `getGdsThemePresetDocument` and `GDS_STATIC_FONT_LANE`, and `getGdsThemePresetDocument('cobalt', { colorScheme: 'dark' })` returns the preset attributes and CSS;
- the published `gds-core` exports the #1089 components and helpers, and `resolveGdsSportIdentity('tenisz')` returns Tennis;
- `/systems/` on the deployed site shows version 7.3.0 and renders the logo fallback marks.

`result.json` is its output; `screenshots/systems-logo-fallback-light.png` is the logo fallback section of the deployed page. Rerun with `node release-check.mjs <dir> [baseUrl] > result.json`, where `<dir>` has `@sovereignsquad/gds-theme@7.3.0`, `@sovereignsquad/gds-core@7.3.0` and `playwright` installed; it exits 1 when any check fails.
