// Usage: node live-check.cjs [baseUrl] > result.json
const { chromium } = require('playwright');

const base = (process.argv[2] ?? 'https://sovereignsquad.github.io/general-design-system').replace(/\/$/, '');
const navLabels = {
  ar: ['الحوكمة'],
  de: ['Grundlagen', 'Governance'],
  es: ['Fundamentos', 'Gobernanza'],
  fr: ['Fondements'],
  hu: ['Irányítás'],
  it: ['Fondamenti', 'Governance'],
  ru: ['Основы'],
};
const pageChecks = [
  { locale: 'hu', path: '/patterns/public', text: 'Irányítási szabályok' },
  { locale: 'de', path: '/governance', text: 'Diese Seite wurde maschinell aus dem Englischen übersetzt. Falsche Formulierungen werden sofort nach der Meldung korrigiert.' },
  { locale: 'hu', path: '/governance', text: 'Ezt az oldalt géppel fordították angolból. A hibás megfogalmazást a bejelentést követően azonnal kijavítjuk.' },
];

async function pageText(browser, locale, path) {
  const context = await browser.newContext();
  await context.addInitScript((l) => localStorage.setItem('gds-reference-locale', l), locale);
  const page = await context.newPage();
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const text = await page.evaluate(() => document.body.innerText);
  const reportLink = await page.evaluate(() => Boolean(document.querySelector('a[href*="Translation%20error"]')));
  await context.close();
  return { text, reportLink };
}

(async () => {
  const browser = await chromium.launch();
  const result = { base, checkedAt: new Date().toISOString(), nav: {}, pages: [] };
  let ok = true;
  for (const [locale, labels] of Object.entries(navLabels)) {
    const { text, reportLink } = await pageText(browser, locale, '/');
    const found = Object.fromEntries(labels.map((label) => [label, text.includes(label)]));
    result.nav[locale] = { found, reportLink };
    ok &&= reportLink && Object.values(found).every(Boolean);
  }
  for (const check of pageChecks) {
    const { text } = await pageText(browser, check.locale, check.path);
    const found = text.includes(check.text);
    result.pages.push({ ...check, found });
    ok &&= found;
  }
  await browser.close();
  result.pass = ok;
  console.log(JSON.stringify(result, null, 2));
  process.exit(ok ? 0 : 1);
})();
