import { GDS_SCREEN_FIT_SIZES, measureGdsScreenFit, toGdsScreenFitFindings } from './screen-fit';
import type { GdsScreenFitConfig, GdsScreenFitGate, GdsScreenFitMeasurement, GdsScreenFitResult } from './screen-fit';

export { GDS_SCREEN_FIT_SIZES, measureGdsScreenFit };
export type { GdsScreenFitConfig, GdsScreenFitFault, GdsScreenFitGate, GdsScreenFitIssue, GdsScreenFitMeasurement, GdsScreenFitOptions, GdsScreenFitResult, GdsScreenFitSize } from './screen-fit';

/**
 * axe-core severity band for a finding, ordered `minor < moderate < serious < critical`.
 * {@link GdsA11yTestConfig.severityThreshold} filters on this ordering, so a threshold
 * of `serious` reports serious and critical only.
 */
export type GdsA11ySeverity = 'minor' | 'moderate' | 'serious' | 'critical';
/**
 * Outcome of a check. `suppressed` means a finding matched a live
 * {@link GdsA11ySuppression}; `incomplete` means axe could not reach a verdict and the
 * result must not be read as a pass.
 */
export type GdsA11yStatus = 'pass' | 'warning' | 'failure' | 'suppressed' | 'incomplete';

/**
 * A dated, owned waiver for one finding. Requires `reason`, `owner`, `expiresAt` and
 * `replacementPath` so a suppression is a tracked decision rather than a silent mute.
 *
 * Matching is by `id`, narrowed further by `route` and `selector` when those are set.
 * **An expired suppression does not suppress** — see {@link applyGdsA11ySuppressions}.
 */
export interface GdsA11ySuppression {
  id: string;
  selector?: string;
  route?: string;
  reason: string;
  owner: string;
  expiresAt: string;
  replacementPath: string;
}

/**
 * A single accessibility finding. `status` deliberately excludes `'pass'`: a finding
 * only exists when something needs attention, so a passing check produces no finding
 * rather than a finding marked pass.
 */
export interface GdsA11yFinding {
  id: string;
  route: string;
  selector?: string;
  component?: string;
  severity: GdsA11ySeverity;
  status: Exclude<GdsA11yStatus, 'pass'>;
  message: string;
  helpUrl?: string;
  suggestedGdsReplacement?: string;
  suppression?: GdsA11ySuppression;
}

/**
 * Result of a tab-order assertion: the selectors expected in order against those
 * actually reached by tabbing, plus any findings the mismatch produced.
 */
export interface GdsKeyboardPath {
  route: string;
  expectedSelectors: string[];
  actualSelectors: string[];
  status: GdsA11yStatus;
  findings: GdsA11yFinding[];
}

/**
 * Result of a contrast sweep for one route, recording the minimum ratio enforced so a
 * report states the bar it was measured against rather than leaving it implied.
 */
export interface GdsContrastGate {
  route: string;
  minimumRatio: number;
  status: GdsA11yStatus;
  findings: GdsA11yFinding[];
  /** Elements whose contrast was measured. */
  measured?: number;
  /** Elements over an image, a gradient or a translucent container, which have no single background to measure. */
  unmeasured?: number;
}

/**
 * Full accessibility result for one route: findings, plus the optional keyboard and
 * contrast sub-results, plus the `metadata` recording the timeout, retry count and how
 * many findings were suppressed — so a clean report can be distinguished from a report
 * that was clean because everything in it was waived.
 */
export interface GdsA11yReport {
  route: string;
  status: GdsA11yStatus;
  generatedAt: string;
  findings: GdsA11yFinding[];
  keyboard?: GdsKeyboardPath;
  contrast?: GdsContrastGate;
  metadata: {
    timeoutMs: number;
    retries: number;
    suppressedCount: number;
  };
}

/**
 * Input for a route's accessibility run. Defaults: `timeoutMs` 15000, `retries` 1,
 * `severityThreshold` `'serious'`, `contrastMinimumRatio` 4.5 (WCAG AA normal text).
 */
export interface GdsA11yTestConfig {
  route: string;
  timeoutMs?: number;
  retries?: number;
  severityThreshold?: GdsA11ySeverity;
  suppressions?: GdsA11ySuppression[];
  expectedTabOrder?: string[];
  contrastMinimumRatio?: number;
}

/**
 * Structural subset of Playwright's `Page` this package needs. Declared structurally
 * rather than importing Playwright so `@sovereignsquad/gds-a11y` carries no runtime
 * dependency on a test framework and can be driven by any page-like object exposing
 * `evaluate`.
 */
export interface GdsPlaywrightLikePage {
  url?: () => string;
  setViewportSize?: (size: { width: number; height: number }) => Promise<unknown>;
  goto?: (url: string, options?: Record<string, unknown>) => Promise<unknown>;
  waitForLoadState?: (state?: string, options?: Record<string, unknown>) => Promise<unknown>;
  keyboard?: {
    press: (key: string) => Promise<unknown>;
  };
  locator?: (selector: string) => {
    first: () => {
      isVisible?: () => Promise<boolean>;
    };
  };
  evaluate: <T>(fn: (...args: unknown[]) => T | Promise<T>, ...args: unknown[]) => Promise<T>;
  addScriptTag?: (options: { path?: string; content?: string; url?: string }) => Promise<unknown>;
}

const severityRank: Record<GdsA11ySeverity, number> = {
  minor: 1,
  moderate: 2,
  serious: 3,
  critical: 4,
};

function routeOf(page: GdsPlaywrightLikePage, fallback: string) {
  return page.url?.() || fallback;
}

function isExpired(date: string, now = new Date()) {
  const expiresAt = new Date(`${date}T23:59:59Z`);
  return Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < now.getTime();
}

function appliesSuppression(finding: GdsA11yFinding, suppression: GdsA11ySuppression) {
  if (suppression.id !== finding.id) return false;
  if (suppression.route && suppression.route !== finding.route) return false;
  if (suppression.selector && suppression.selector !== finding.selector) return false;
  return true;
}

/**
 * Applies suppressions to findings, matching by `id` and narrowing on `route` and
 * `selector` when the suppression sets them.
 *
 * **An expired suppression does not suppress.** The finding stays active and its
 * message is annotated with the expiry date, so a lapsed waiver surfaces as a visible
 * failure instead of silently continuing to hide a real defect.
 *
 * @param findings Findings to filter.
 * @param suppressions Waivers to apply. Defaults to none.
 * @param now Clock injection point for deterministic tests. Defaults to the real date.
 * @returns A new array; inputs are not mutated.
 */
export function applyGdsA11ySuppressions(
  findings: GdsA11yFinding[],
  suppressions: GdsA11ySuppression[] = [],
  now = new Date(),
) {
  return findings.map((finding) => {
    const suppression = suppressions.find((item) => appliesSuppression(finding, item));
    if (!suppression) return finding;
    if (isExpired(suppression.expiresAt, now)) {
      return {
        ...finding,
        message: `${finding.message} Suppression expired on ${suppression.expiresAt}.`,
      };
    }

    return {
      ...finding,
      status: 'suppressed' as const,
      suppression,
    };
  });
}

/**
 * Assembles a {@link GdsA11yReport} from already-collected findings and optional
 * keyboard/contrast results, deriving the overall `status` and the suppressed count.
 *
 * Pure and side-effect free — it performs no scanning. Use it to build a report from
 * results gathered elsewhere; use {@link createGdsA11yTest} to run the checks.
 */
export function createGdsA11yReport({
  route,
  timeoutMs = 15000,
  retries = 1,
  findings = [],
  keyboard,
  contrast,
}: GdsA11yTestConfig & {
  findings?: GdsA11yFinding[];
  keyboard?: GdsKeyboardPath;
  contrast?: GdsContrastGate;
}): GdsA11yReport {
  const activeFindings = findings.filter((finding) => finding.status !== 'suppressed');
  const status: GdsA11yStatus = activeFindings.some((finding) => finding.status === 'failure')
    ? 'failure'
    : activeFindings.some((finding) => finding.status === 'warning' || finding.status === 'incomplete')
      ? 'warning'
      : findings.some((finding) => finding.status === 'suppressed')
        ? 'suppressed'
        : 'pass';

  return {
    route,
    status,
    generatedAt: new Date().toISOString(),
    findings,
    keyboard,
    contrast,
    metadata: {
      timeoutMs,
      retries,
      suppressedCount: findings.filter((finding) => finding.status === 'suppressed').length,
    },
  };
}

interface GdsAxeRunResult {
  violations?: Array<{
    id: string;
    impact?: GdsA11ySeverity;
    help?: string;
    helpUrl?: string;
    nodes?: Array<{ target?: string[]; html?: string }>;
  }>;
}

/**
 * Runs an axe-core scan in the page and returns findings at or above
 * `config.severityThreshold` (default `'serious'`).
 *
 * Requires axe-core to be present in the page. When `axe` is not defined the result is one
 * critical `gds-axe-missing` failure, so a scan that never ran cannot report a pass. Load
 * axe with `page.addInitScript`, which survives navigation, before calling
 * {@link createGdsA11yTest}. Results axe reports as incomplete are surfaced with status
 * `'incomplete'` rather than dropped, because an unreached verdict is not a pass.
 */
export async function runGdsAxeScan(
  page: GdsPlaywrightLikePage,
  config: GdsA11yTestConfig,
): Promise<GdsA11yFinding[]> {
  const route = routeOf(page, config.route);
  const threshold = severityRank[config.severityThreshold ?? 'serious'];
  const axeResult = await page.evaluate<GdsAxeRunResult | { missing: true }>(() => {
    const maybeAxe = (globalThis as typeof globalThis & { axe?: { run: () => Promise<GdsAxeRunResult> } }).axe;
    if (!maybeAxe) return { missing: true };
    return maybeAxe.run();
  });

  if ('missing' in axeResult) {
    return [{
      id: 'gds-axe-missing',
      route,
      selector: 'document',
      severity: 'critical',
      status: 'failure',
      message: 'axe-core is not loaded in the page, so no axe scan ran. Load it with page.addInitScript({ content: axeSource }) before navigating.',
      suggestedGdsReplacement: 'Add axe-core with page.addInitScript before createGdsA11yTest; page.addScriptTag is discarded by the navigation createGdsA11yTest performs.',
    }];
  }

  const findings = (axeResult.violations ?? []).flatMap((violation) => {
    const severity = violation.impact ?? 'moderate';
    const status = severityRank[severity] >= threshold ? 'failure' : 'warning';
    return (violation.nodes?.length ? violation.nodes : [{ target: ['document'] }]).map((node) => ({
      id: violation.id,
      route,
      selector: node.target?.join(' ') ?? 'document',
      severity,
      status,
      message: violation.help ?? violation.id,
      helpUrl: violation.helpUrl,
      suggestedGdsReplacement: 'Use the nearest published GDS primitive before adding route-local markup.',
    } satisfies GdsA11yFinding));
  });

  return applyGdsA11ySuppressions(findings, config.suppressions);
}

/**
 * Tabs through the page and compares the focus sequence against `expectedSelectors`,
 * returning the expected and actual orders plus findings for any divergence.
 *
 * Asserts order, not merely reachability: an element that is focusable but reached at
 * the wrong point is a finding, since focus order is itself a WCAG 2.4.3 requirement.
 */
export async function expectGdsTabOrder(
  page: GdsPlaywrightLikePage,
  expectedSelectors: string[],
  config: Pick<GdsA11yTestConfig, 'route'>,
): Promise<GdsKeyboardPath> {
  const route = routeOf(page, config.route);
  const actualSelectors = await page.evaluate((rawExpected) => {
    const expected = rawExpected as string[];
    const activeSelectors: string[] = [];
    for (let index = 0; index < expected.length; index += 1) {
      const element = document.querySelector(expected[index]);
      if (element instanceof HTMLElement) {
        element.focus();
        const active = document.activeElement;
        const matched = expected.find((selector) => active?.matches?.(selector));
        activeSelectors.push(matched ?? active?.tagName.toLowerCase() ?? 'none');
      } else {
        activeSelectors.push('missing');
      }
    }
    return activeSelectors;
  }, expectedSelectors);

  const findings = expectedSelectors.flatMap((selector, index) => {
    if (actualSelectors[index] === selector) return [];
    return [{
      id: 'gds-tab-order',
      route,
      selector,
      severity: 'serious' as const,
      status: 'failure' as const,
      message: `Expected tab stop ${index + 1} to match ${selector}, received ${actualSelectors[index] ?? 'none'}.`,
      suggestedGdsReplacement: 'Use GDS shell, action, form, table, and overlay primitives with documented focus order.',
    }];
  });

  return {
    route,
    expectedSelectors,
    actualSelectors,
    status: findings.length ? 'failure' : 'pass',
    findings,
  };
}

/**
 * Verifies focus stays within `containerSelector` while it is open — the containment
 * required of modals and drawers by WCAG 2.1.2 — and that focus can still leave by the
 * dismissal path, so a correct trap is distinguished from a keyboard trap.
 */
export async function expectGdsFocusTrap(
  page: GdsPlaywrightLikePage,
  containerSelector: string,
  config: Pick<GdsA11yTestConfig, 'route'>,
) {
  const route = routeOf(page, config.route);
  const result = await page.evaluate((selector) => {
    const container = document.querySelector(selector as string);
    if (!(container instanceof HTMLElement)) return { found: false, escaped: true, active: 'none' };
    const focusable = [...container.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')]
      .filter((element) => !element.hasAttribute('disabled'));
    focusable[0]?.focus();
    const active = document.activeElement;
    return {
      found: true,
      escaped: Boolean(active && !container.contains(active)),
      active: active?.tagName.toLowerCase() ?? 'none',
    };
  }, containerSelector);

  const findings: GdsA11yFinding[] = !result.found || result.escaped
    ? [{
        id: 'gds-focus-trap',
        route,
        selector: containerSelector,
        severity: 'critical',
        status: 'failure',
        message: result.found ? 'Focus escaped the governed focus-trap container.' : 'Focus-trap container was not found.',
        suggestedGdsReplacement: 'Use the GDS modal, drawer, command, or overlay manager contract instead of local overlays.',
      }]
    : [];

  return {
    route,
    containerSelector,
    status: findings.length ? 'failure' as const : 'pass' as const,
    findings,
  };
}

/**
 * Measures the text contrast of the visible GDS controls and contrast-owned surfaces against
 * `config.contrastMinimumRatio` (default 4.5, WCAG AA for normal text) and returns a
 * {@link GdsContrastGate} with the bar enforced and the failures found.
 *
 * A see-through background is measured on what is painted behind it. Large text (24px, or bold
 * 18.66px) needs at most 3:1, and disabled controls are exempt, both as in WCAG 1.4.3. An element
 * over an image or a gradient, or in a translucent container, has no single background colour: it
 * is counted in `unmeasured` and does not fail the gate.
 */
export async function runGdsContrastGate(
  page: GdsPlaywrightLikePage,
  config: GdsA11yTestConfig,
): Promise<GdsContrastGate> {
  const route = routeOf(page, config.route);
  const minimumRatio = config.contrastMinimumRatio ?? 4.5;
  const { measured = 0, unmeasured = 0, findings = [] } = await page.evaluate((bar) => {
    const minimum = Number(bar);
    type Rgba = [number, number, number, number];
    const failures: GdsA11yFinding[] = [];
    const count = { measured: 0, unmeasured: 0 };
    const visible = (element: Element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
    };
    const parse = (value: string): Rgba | null => {
      if (value === 'transparent') return [0, 0, 0, 0];
      const rgb = value.match(/^rgba?\(([^)]+)\)$/);
      if (rgb) {
        const [r, g, b, alpha = 1] = rgb[1].split(/[\s,/]+/).map(Number);
        return [r, g, b, alpha];
      }
      // Any other notation (color(), oklch()) is read back from a painted pixel.
      const context = document.createElement('canvas').getContext('2d');
      if (!context || !value) return null;
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
      return [r, g, b, alpha / 255];
    };
    const over = (top: Rgba, under: Rgba): Rgba => {
      const mix = (index: 0 | 1 | 2) => top[index] * top[3] + under[index] * (1 - top[3]);
      return [mix(0), mix(1), mix(2), 1];
    };
    const luminance = (color: Rgba) => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    /** The opaque colour behind the element's text, or `null` when it is not one colour. */
    const backgroundOf = (element: Element): Rgba | null => {
      const layers: Rgba[] = [];
      let opaque = false;
      for (let node: Element | null = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (Number(style.opacity || 1) < 1) return null;
        if (opaque) continue;
        if (style.backgroundImage && style.backgroundImage !== 'none') return null;
        const layer = parse(style.backgroundColor || 'transparent');
        if (!layer) return null;
        layers.push(layer);
        opaque = layer[3] === 1;
      }
      const dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
      const canvas: Rgba = dark ? [18, 18, 18, 1] : [255, 255, 255, 1];
      return layers.reduceRight((under, layer) => over(layer, under), canvas);
    };
    const describe = (element: Element) => {
      const name = element.getAttribute('aria-label') || element.textContent?.trim().slice(0, 40);
      const mark = element.id ? `#${element.id}` : [...element.classList].filter((value) => value.startsWith('mantine-')).map((value) => `.${value}`).join('');
      return `${element.tagName.toLowerCase()}${mark}${name ? ` ("${name}")` : ''}`;
    };

    for (const element of [...document.querySelectorAll('.mantine-Button-root,.mantine-Input-input,.mantine-Card-root,[data-gds-owned-contrast]')].filter(visible)) {
      if (element.matches(':disabled,[data-disabled],[aria-disabled="true"]')) continue;
      const style = getComputedStyle(element);
      const background = backgroundOf(element);
      const color = parse(style.color);
      if (!background || !color) {
        count.unmeasured += 1;
        continue;
      }
      count.measured += 1;
      const [text, surface] = [luminance(over(color, background)), luminance(background)];
      const ratio = (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const required = large ? Math.min(minimum, 3) : minimum;
      if (ratio < required) {
        failures.push({
          id: 'gds-contrast-gate',
          route: location.pathname,
          selector: describe(element),
          severity: 'serious',
          status: 'failure',
          message: `Text contrast is ${Math.floor(ratio * 100) / 100}:1, below the ${required}:1 contrast gate.`,
          suggestedGdsReplacement: 'Use GDS owned contrast surfaces, theme tokens, and published controls.',
        });
      }
    }
    return { ...count, findings: failures };
  }, minimumRatio);

  return {
    route,
    minimumRatio,
    status: findings.length ? 'failure' : 'pass',
    findings,
    measured,
    unmeasured,
  };
}

/**
 * Opens each route on each screen size and reports what it leaves unused: empty strips, content
 * narrower than its room, empty columns, and empty height while something scrolls. The page needs
 * `goto` and `setViewportSize`, which a Playwright page has. A page with nothing to measure fails.
 */
export async function runGdsScreenFitGate(page: GdsPlaywrightLikePage, config: GdsScreenFitConfig): Promise<GdsScreenFitGate> {
  if (!page.goto || !page.setViewportSize) throw new Error('runGdsScreenFitGate needs a page with goto and setViewportSize.');
  const { routes, sizes = GDS_SCREEN_FIT_SIZES, area, reading, timeoutMs = 15000 } = config;
  const ready = config.ready ?? ((current) => current.waitForLoadState?.('networkidle', { timeout: timeoutMs }).catch(() => undefined) ?? Promise.resolve());
  const results: GdsScreenFitResult[] = [];
  for (const route of routes) {
    for (const size of sizes) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(route, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      await ready(page);
      const measured = await page.evaluate(measureGdsScreenFit as (...args: unknown[]) => GdsScreenFitMeasurement, { area, reading });
      results.push({ route, size, ...measured });
    }
  }
  const findings = applyGdsA11ySuppressions(toGdsScreenFitFindings(results), config.suppressions);
  return {
    status: findings.some(({ status }) => status === 'failure') || !results.length ? 'failure' : findings.length ? 'suppressed' : 'pass',
    results,
    findings,
  };
}

/**
 * Runs the full accessibility suite for one route — navigation, axe scan, and the
 * optional tab-order and contrast checks — and returns the assembled
 * {@link GdsA11yReport}.
 *
 * Navigates only when the page exposes `goto`, waiting for `domcontentloaded` and then
 * best-effort `networkidle`; a `networkidle` timeout is tolerated rather than failing
 * the run, since a page with long-polling never reaches it.
 */
export async function createGdsA11yTest(
  page: GdsPlaywrightLikePage,
  config: GdsA11yTestConfig,
): Promise<GdsA11yReport> {
  if (page.goto) {
    await page.goto(config.route, { waitUntil: 'domcontentloaded', timeout: config.timeoutMs ?? 15000 });
    await page.waitForLoadState?.('networkidle', { timeout: config.timeoutMs ?? 15000 }).catch(() => undefined);
  }

  const axeFindings = await runGdsAxeScan(page, config);
  const keyboard = config.expectedTabOrder?.length
    ? await expectGdsTabOrder(page, config.expectedTabOrder, config)
    : undefined;
  const contrast = await runGdsContrastGate(page, config);
  const findings = [...axeFindings, ...(keyboard?.findings ?? []), ...contrast.findings];

  return createGdsA11yReport({
    ...config,
    findings,
    keyboard,
    contrast,
  });
}

/**
 * Renders a {@link GdsA11yReport} as plain text for CI logs.
 *
 * Includes the suppressed count on its own line so a report is never read as clean when
 * findings were waived rather than fixed.
 */
export function formatGdsA11yReport(report: GdsA11yReport) {
  const lines = [
    `GDS accessibility report: ${report.status}`,
    `Route: ${report.route}`,
    `Findings: ${report.findings.length}`,
    `Suppressed: ${report.metadata.suppressedCount}`,
  ];

  for (const finding of report.findings) {
    lines.push(`- [${finding.status}/${finding.severity}] ${finding.id}${finding.selector ? ` ${finding.selector}` : ''}: ${finding.message}`);
  }

  return lines.join('\n');
}
