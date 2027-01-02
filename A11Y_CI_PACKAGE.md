# GDS Accessibility CI Package

`@sovereignsquad/gds-a11y` is the reusable consumer test layer for GDS accessibility gates. It is intentionally lightweight: Playwright and axe are optional peer dependencies, so product repositories opt into browser-test weight only in CI.

## Install

```bash
npm install -D @sovereignsquad/gds-a11y @playwright/test axe-core
```

## Public Helpers

- `createGdsA11yTest(page, config)` opens a route, runs axe, optional keyboard order assertions, and the GDS contrast gate, then returns one deterministic report. It navigates with `page.goto(config.route)`, so axe must be loaded with `page.addInitScript`; a script added with `page.addScriptTag` before the call is discarded by that navigation. When `axe` is not defined in the page, the scan returns a critical `gds-axe-missing` failure instead of an empty result.
- `runGdsAxeScan(page, config)` maps axe violations into GDS findings with severity, route, selector, status, help URL, and suggested GDS replacement.
- `expectGdsTabOrder(page, selectors, config)` verifies that expected keyboard stops are focusable in order.
- `expectGdsFocusTrap(page, containerSelector, config)` verifies that modal, drawer, command, or overlay focus remains inside the governed container.
- `runGdsContrastGate(page, config)` measures the contrast of visible governed controls against what is painted behind them (4.5:1, large text 3:1). Elements over a gradient or an image are counted as `unmeasured`.
- `runGdsScreenFitGate(page, config)` opens each route on a phone, a tablet and a desktop and reports the parts of the screen it leaves unused. See [Screen fit](#screen-fit).
- `measureGdsScreenFit(options)` is the measurement behind it. It runs in the page and uses nothing outside itself, so another browser driver can send it there as source text.
- `createGdsA11yReport(config)` creates a deterministic JSON report with pass, warning, failure, suppressed, and incomplete states.
- `formatGdsA11yReport(report)` emits a readable CI summary.
- `applyGdsA11ySuppressions(findings, suppressions)` applies suppression metadata and refuses to hide expired suppressions.

## Playwright Example

```ts
import { test, expect } from '@playwright/test';
import { createGdsA11yTest, formatGdsA11yReport } from '@sovereignsquad/gds-a11y';
import axeSource from 'axe-core/axe.min.js?raw';

test('GDS route accessibility', async ({ page }) => {
  // addInitScript runs in every document, including the one createGdsA11yTest navigates to.
  await page.addInitScript({ content: axeSource });

  const report = await createGdsA11yTest(page, {
    // Passed to page.goto: a path needs Playwright's baseURL, otherwise use an absolute URL.
    route: '/settings',
    severityThreshold: 'serious',
    expectedTabOrder: [
      '[data-gds-shell-nav]',
      '[data-gds-primary-action]',
    ],
    suppressions: [
      {
        id: 'color-contrast',
        selector: '.vendor-map iframe',
        reason: 'Third-party map internals are vendor-owned.',
        owner: 'Maps team',
        expiresAt: '2026-09-01',
        replacementPath: 'Use MapPanel fallback text and remove this suppression after provider update.',
      },
    ],
  });

  console.info(formatGdsA11yReport(report));
  expect(report.status).not.toBe('failure');
});
```

## Screen fit

A screen uses the whole display. The gate fails when a page leaves a part of it unused.

```ts
import { test, expect } from '@playwright/test';
import { runGdsScreenFitGate } from '@sovereignsquad/gds-a11y';

test('pages use the whole screen', async ({ page }) => {
  const { findings, status } = await runGdsScreenFitGate(page, {
    routes: ['/inbox', '/board', '/settings', '/sign-in'],
    ready: (current) => current.evaluate(() => document.fonts.ready.then(() => undefined)),
  });
  expect(findings.filter((finding) => finding.status === 'failure')).toEqual([]);
  expect(status).not.toBe('failure');
});
```

- `sizes` are the screens, by default `GDS_SCREEN_FIT_SIZES`: a phone and a tablet upright and sideways, a small phone sideways and a desktop.
- `area` is a selector of the area to measure, or of each of its columns. By default it is the panes of `GdsPaneLayout` and the parts of `GdsEntryLayout`, or else `main`. An area that is not on screen fails.
- `reading` is a selector of text held at a readable width. `data-gds-fit="reading"` on the element does the same.
- `ready` waits until the page shows its content. The page is measured as it is then, without scrolling it. By default the gate waits for `networkidle`, at most `timeoutMs`, and measures anyway.
- `suppressions` are the dated exceptions of the other helpers. The `id` is `gds-screen-fit-` and the fault.

The page needs `@sovereignsquad/gds-theme/styles.css`: every allowance is a theme token.

### What counts as unused

The screen is the viewport without its scrollbar and its safe areas. One gutter is allowed at each edge: the larger of `--gds-space-page-gutter` and `--gds-space-panel-padding`. Padding beyond one gutter counts as unused, so a wrapper that adds a second gutter is reported. Inside a card or a panel its own padding is allowed, up to `--gds-space-panel-padding-xloose`.

| Fault | Reported when |
| --- | --- |
| `strip` | A strip wider than a gutter lies between the area and a side of the screen or a neighbour, or a gap wider than `--gds-space-inline-gap-xloose` between two columns in it. |
| `narrow` | The content of a part ends more than a gutter before the edge of the part. |
| `off-centre` | Text or a form at a readable width has more than a gutter more room at one side than at the other. |
| `lone-column` | A form at a readable width stands alone where another column of `--gds-layout-card-min-width` fits. |
| `empty-column` | A column, a pane or a bar takes width and shows no text, control or picture. |
| `height` | Height beyond a gutter is empty above or below the area while a part of it has to scroll. |
| `not-measured` | The area is not on screen, or the theme tokens are missing. |

### What is allowed

- **Little content.** A page that ends early passes: empty height counts only while something scrolls. Content lower than `--gds-layout-pane-min-height` is not judged on its width, and is listed in `short`. Nor is a `StateBlock`.
- **Reading text.** It may keep a readable width when the page declares it, the width is a layout width token of the theme, and it is centred in its room, alone or together with a side rail. Undeclared, it is `narrow`.
- **A centred form.** It may keep a width token in a `GdsEntryLayout`, centred in its column, with the explanation beside it. Alone in the middle of a wide screen it is reported, also in an `AuthShell` without an `explanation`.

### What it does not see

- A small block beside the one that takes most of the height, and the rows inside a list or a table.
- Content that looks sparse but reaches both edges, such as one short line in a wide paragraph.
- The height of a side column whose content is shorter than the screen.

## Pages outside GdsProvider

The helpers drive any route a Playwright page can load, including pages a non-React server renders. The consumer duties in [docs/ACCESSIBILITY_PER_COMPONENT.md](docs/ACCESSIBILITY_PER_COMPONENT.md) apply to those pages too; what else applies to them is stated in [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md), subsection "Surfaces outside GdsProvider". `runGdsAxeScan` reads `axe` from the document it scans and returns no findings when `axe` is absent, so axe-core must be loaded into that document.

## CI States

- `pass`: no active findings.
- `warning`: warnings or incomplete checks exist below the configured failure threshold.
- `failure`: at least one active finding meets the severity threshold.
- `suppressed`: every finding is covered by non-expired suppression metadata; this is the suppressed with expiry state.
- `incomplete`: a route or scan could not provide complete evidence.

## Suppression Policy

Suppression is allowed only with explicit metadata:

- `reason`
- `owner`
- `expiresAt`
- `replacementPath`
- optional `route`
- optional `selector`

Expired suppressions return as active findings. A suppression must never be used to hide a missing GDS primitive, unlabeled control, broken keyboard path, invisible focus trap, or avoidable contrast failure.

## Operational Behavior

Browser startup and route loading are owned by the consumer Playwright test. GDS helpers keep their output deterministic and privacy-safe:

- no screenshots are captured
- no page HTML is logged
- findings include only route, selector, severity, state, and remediation text
- app-owned auth and data setup stay in the consumer fixture

## Rollback

The package is additive. Consumers can pin the previous package version or remove the CI helper call without changing runtime UI. Runtime accessibility requirements still remain governed by `@sovereignsquad/gds-core` and `@sovereignsquad/gds-theme`.
