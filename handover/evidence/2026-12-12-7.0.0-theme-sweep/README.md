# 7.0.0 theme sweep

Run 2026-12-12 against https://sovereignsquad.github.io/general-design-system, deployed from release commit `7390844` (7.0.0).

```bash
node handover/evidence/2026-12-12-7.0.0-theme-sweep/sweep.mjs . <out-file>
node handover/evidence/2026-12-12-7.0.0-theme-sweep/recheck.cjs <out-file>
```

`sweep.mjs` needs Playwright with Chromium and a built `packages/gds-theme/dist`. It reads the routes from the `path="..."` literals in `apps/playground/src/App.tsx` and the presets from `getGdsThemePresets()`, then loads every route under every preset in light and dark, at 1280px, with the selection stored the way the site stores it. Each page is recorded with:

- HTTP status, the number of `h1` elements and the colour scheme the page rendered in;
- whether the page scrolls horizontally, and its console and page errors;
- a geometry fingerprint: `--gds-radius-card`, `--gds-space-md`, `--gds-layout-header-height`, `--gds-control-height-md`, the `h1` font family and size, the header height and the `main` width.

Result (`result.json`): 28 routes × 29 presets × 2 schemes = 1624 pages.

- 1617 pages loaded with status 200, one `h1`, the requested scheme, no horizontal scroll and no errors.
- 7 pages were flagged: 6 did not show their `h1` within 15 seconds, and 1 logged a failed font request to fonts.gstatic.com. `recheck.cjs` loaded all 7 again; each returned 200 with one `h1`, the requested scheme, no horizontal scroll and no errors (`recheck.txt`). Those loads took 4 to 16 seconds; `/themes` was the slowest.
- Every route renders 20 distinct geometry fingerprints across the 58 preset and scheme combinations, except `/patterns/operations` and `/patterns/public` with 19. The scheme does not change geometry, so 20 is the most the 29 presets produce: some presets share every measured value.

Not covered: phone widths, locales other than English, and style profiles other than each preset's default.
