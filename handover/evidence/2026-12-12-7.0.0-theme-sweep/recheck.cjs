// Reloads each page sweep.mjs flagged, with longer timeouts.
// Usage: node recheck.cjs <sweep-result.json>
const { chromium } = require('playwright');
const d = require(require('path').resolve(process.argv[2]));
(async () => {
  const b = await chromium.launch();
  for (const r of d.problemRows) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(([p, s]) => { localStorage.setItem('gds-reference-theme-selection', JSON.stringify({ preset: p, colorScheme: s })); }, [r.preset, r.scheme]);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
    const t0 = Date.now();
    const res = await page.goto(`${d.base}${r.route === '/' ? '/' : r.route + '/'}`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('h1', { timeout: 30000 });
    const o = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, scheme: document.documentElement.getAttribute('data-mantine-color-scheme'), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
    console.log(r.route, r.preset, r.scheme, res.status(), JSON.stringify(o), `${Date.now() - t0}ms`, errs.length ? errs : 'no errors');
    await ctx.close();
  }
  await b.close();
})();
