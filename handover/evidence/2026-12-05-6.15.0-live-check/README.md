# 6.15.0 live check

Run 2026-12-05 against https://sovereignsquad.github.io/general-design-system, deployed from release commit `f454b51` (tag `gds-v6.15.0`).

```bash
node handover/evidence/2026-12-05-6.15.0-live-check/live-check.cjs . 6.15.0 <out-dir>
```

It needs Playwright with Chromium. It writes `result.json` and the screenshots into `<out-dir>` and exits 1 on any failed check.

What it checks, at 1280px and on iPhone 13, for each of the 12 site locales:

- `/install` shows the release version;
- English shows no machine-translation notice; every other locale shows it, the report link opens a new tab, and the page text contains the locale's translation of the notice sentence, read from `apps/playground/src/generated-site-phrases/<locale>.ts`;
- the page does not scroll horizontally;
- `/releases` (English) lists the release first.

Result: 26 checks, 0 failed (`result.json`). Screenshots: `/install` in en, de, ar and zh, and `/releases` in en, each at both widths.
