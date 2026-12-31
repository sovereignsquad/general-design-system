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
