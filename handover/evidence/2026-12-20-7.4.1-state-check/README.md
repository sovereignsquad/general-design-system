# 7.4.1 state check (2026-12-20)

Checked commit: `main` at `7962e032`; release tag `gds-v7.4.1` at `e8223641`.

Workflows on `7962e032`: GDS Quality [50550292367](https://github.com/sovereignsquad/general-design-system/actions/runs/50550292367) (validate on Mantine 7 and Mantine 9, runtime gates in Firefox and WebKit, runtime gate mutants) and the Pages deploy [50550292344](https://github.com/sovereignsquad/general-design-system/actions/runs/50550292344) succeeded.

`state-check.mjs` records:

- the npm `latest` dist-tag of every published package under `packages/`, compared with `VERSION`;
- the commit the release tag points to;
- the text of the Browser support section (`#browser-support`) on the deployed install page.

Run it from the repository root with Playwright resolvable (`NODE_PATH` may point at a Playwright install outside the repository):

```bash
node handover/evidence/2026-12-20-7.4.1-state-check/state-check.mjs [outFile]
```

`result.json` is the run of 2026-12-20: every package at `latest` 7.4.1, the tag at `e8223641`, and the install page listing Google Chrome and Chromium (every browser-driven release check) and the Firefox and WebKit Playwright builds (the runtime checks in `RUNTIME_ENGINE_GATES`).
