// Loads every reference-site route under every theme preset in light and dark on the deployed site,
// and records status, h1 count, rendered scheme, horizontal overflow, console errors and geometry.
// Usage: node sweep.mjs <repo-root> <out-file>  (needs the built packages/gds-theme/dist and Playwright)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [repo, outFile] = process.argv.slice(2);
const { getGdsThemePresets } = await import(`${repo}/packages/gds-theme/dist/index.mjs`);
const B = 'https://sovereignsquad.github.io/general-design-system';
const app = readFileSync(`${repo}/apps/playground/src/App.tsx`, 'utf8');
const routes = [...new Set([...app.matchAll(/\bpath="(\/[^"]*)"/g)].map((m) => m[1]))].filter((x) => !/[:*]/.test(x)).sort();
const presets = getGdsThemePresets().map((p) => p.id);
const schemes = ['light', 'dark'];
const jobs = [];
for (const route of routes) for (const preset of presets) for (const scheme of schemes) jobs.push({ route, preset, scheme });

const TOKENS = ['--gds-radius-card', '--gds-radius-md', '--gds-space-md', '--gds-layout-header-height', '--gds-control-height-md', '--gds-font-family-body', '--gds-bg-page'];
let browser = await chromium.launch();
let relaunching = null;
async function liveBrowser() {
  if (browser.isConnected()) return browser;
  relaunching ??= chromium.launch().then((b) => { browser = b; relaunching = null; return b; });
  return relaunching;
}
const results = [];
let next = 0;
async function worker() {
  while (next < jobs.length) {
    const job = jobs[next++];
    job.attempts = (job.attempts ?? 0) + 1;
    const errors = [];
    let ctx;
    try {
      ctx = await (await liveBrowser()).newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(([p, sc]) => { try { localStorage.setItem('gds-reference-theme-selection', JSON.stringify({ preset: p, colorScheme: sc })); localStorage.removeItem('gds-reference-locale'); } catch {} }, [job.preset, job.scheme]);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 200)); });
      let status = 0;
      try {
        const res = await page.goto(`${B}${job.route === '/' ? '/' : `${job.route}/`}`, { waitUntil: 'networkidle', timeout: 60000 });
        status = res?.status() ?? 0;
        await page.waitForSelector('h1', { timeout: 15000 });
      } catch (e) { if (/has been closed/.test(String(e.message))) throw e; errors.push(`nav: ${String(e.message).slice(0, 120)}`); }
          const m = await page.evaluate((tokens) => {
      const cs = getComputedStyle(document.documentElement);
      const header = document.querySelector('header');
      const main = document.querySelector('main');
      const h1 = document.querySelector('h1');
      return {
        tokens: Object.fromEntries(tokens.map((t) => [t, cs.getPropertyValue(t).trim()])),
        renderedScheme: document.documentElement.getAttribute('data-mantine-color-scheme'),
        h1Count: document.querySelectorAll('h1').length,
        h1Font: h1 ? `${getComputedStyle(h1).fontFamily.split(',')[0]} ${getComputedStyle(h1).fontSize}` : null,
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : null,
        mainWidth: main ? Math.round(main.getBoundingClientRect().width) : null,
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      };
    }, TOKENS).catch((e) => ({ evalError: String(e.message).slice(0, 120) }));
      results.push({ ...job, status, ...m, errors });
    } catch (e) {
      if (/has been closed/.test(String(e.message)) && job.attempts < 4) { jobs.push(job); continue; }
      results.push({ ...job, status: 0, errors: [...errors, `job: ${String(e.message).slice(0, 160)}`] });
    } finally {
      await ctx?.close().catch(() => {});
    }
    if (results.length % 100 === 0) console.log(`progress ${results.length}/${jobs.length}`);
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
await browser.close();

const problems = results.filter((r) => r.status !== 200 || r.h1Count !== 1 || r.overflowX || r.errors.length || r.evalError || r.renderedScheme !== r.scheme);
const perRoute = routes.map((route) => {
  const light = results.filter((r) => r.route === route);
  const fp = new Set(light.map((r) => JSON.stringify([r.tokens?.['--gds-radius-card'], r.tokens?.['--gds-space-md'], r.tokens?.['--gds-layout-header-height'], r.tokens?.['--gds-control-height-md'], r.h1Font, r.headerHeight, r.mainWidth])));
  return { route, pages: light.length, distinctGeometries: fp.size };
});
const out = { base: B, measuredAt: new Date().toISOString(), routes: routes.length, presets: presets.length, schemes, pages: results.length, problems: problems.length, perRoute, problemRows: problems, results };
writeFileSync(outFile, JSON.stringify(out));
console.log(JSON.stringify({ pages: results.length, problems: problems.length, perRoute }, null, 0));
