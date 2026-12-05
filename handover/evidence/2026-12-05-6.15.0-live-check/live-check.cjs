// Checks the deployed reference site against a release: /install version, /releases order,
// and the machine-translation notice in every locale at desktop and phone widths.
// Usage: node live-check.cjs <repo-root> <version> [out-dir]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const [root, version, outDir = __dirname] = process.argv.slice(2);
const base = 'https://sovereignsquad.github.io/general-design-system';
const locales = ['en', 'ar', 'de', 'es', 'fr', 'he', 'hu', 'it', 'ja', 'ko', 'ru', 'zh'];
const source = 'This page was machine-translated from English and has not yet been checked by a fluent speaker of this language. Some wording may be wrong.';
const expected = (locale) => {
  const pack = fs.readFileSync(path.join(root, `apps/playground/src/generated-site-phrases/${locale}.ts`), 'utf8');
  const line = pack.split('\n').find((l) => l.includes(JSON.stringify(source)));
  return line ? JSON.parse(line.trim().replace(/,$/, '').split('": ').slice(1).join('": ')) : null;
};
const widths = [['desktop', { viewport: { width: 1280, height: 900 } }], ['phone', devices['iPhone 13']]];

(async () => {
  const browser = await chromium.launch();
  const rows = [];
  for (const [width, options] of widths) {
    for (const locale of locales) {
      const context = await browser.newContext(options);
      await context.addInitScript((l) => localStorage.setItem('gds-reference-locale', l), locale);
      const page = await context.newPage();
      await page.goto(`${base}/install?v=${Date.now()}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      const text = await page.evaluate(() => document.body.innerText);
      const link = page.locator('a[href*="issues/new?title=Translation"]');
      const links = await link.count();
      const sentence = locale === 'en' ? null : expected(locale);
      rows.push({
        width, locale,
        version: text.includes(version),
        notice: links === 1,
        linkTarget: links ? await link.first().getAttribute('target') : null,
        sentence: sentence ? text.includes(sentence) : null,
        overflowX: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      });
      if (['en', 'de', 'ar', 'zh'].includes(locale)) await page.screenshot({ path: path.join(outDir, 'screenshots', `install-${width}-${locale}.png`) });
      if (locale === 'en') {
        await page.goto(`${base}/releases?v=${Date.now()}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1500);
        const releases = await page.evaluate(() => document.body.innerText);
        const first = releases.match(/\b\d+\.\d+\.\d+ \(/);
        rows.push({ width, page: '/releases', firstListedRelease: first && first[0].slice(0, -2) });
        await page.screenshot({ path: path.join(outDir, 'screenshots', `releases-${width}-en.png`) });
      }
      await context.close();
    }
  }
  await browser.close();
  const result = { checkedAt: new Date().toISOString(), site: base, version, rows };
  fs.writeFileSync(path.join(outDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  const failed = rows.filter((r) => r.locale && (!r.version || r.overflowX || (r.locale === 'en' ? r.notice : !r.notice || r.sentence !== true || r.linkTarget !== '_blank')));
  const releaseRows = rows.filter((r) => r.page === '/releases' && r.firstListedRelease !== version);
  console.log(`${rows.length} checks, ${failed.length + releaseRows.length} failed`);
  process.exit(failed.length + releaseRows.length ? 1 : 0);
})();
