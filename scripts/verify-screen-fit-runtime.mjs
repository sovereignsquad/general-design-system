// The whole-screen layouts and ordinary pages leave no part of the screen unused: no empty strip at a side or between
// columns, no content narrower than its room, no empty column and no empty height while something
// scrolls. The rules are in A11Y_CI_PACKAGE.md, "Screen fit".
//
// Runs measureGdsScreenFit of @sovereignsquad/gds-a11y, the function consumers run on their own pages,
// over scripts/fixtures/adaptive-layout on phones, a tablet and a desktop. Pages that leave space
// unused on purpose have to fail with the fault they are built for.
//
// Needs the packages built first (npm run build).
import { join } from 'node:path';
import { preview } from 'vite';
import { createCdpClient, evaluate, launchBrowser, waitForCondition, waitForSettledLayout } from './lib/browser-runtime.mjs';
import { ADAPTIVE_SIZES as SIZES, serveAdaptiveFixture } from './lib/adaptive-fixture.mjs';
import { measureGdsScreenFit } from '../packages/gds-a11y/dist/index.mjs';

const PORT = Number(process.env.GDS_SCREEN_FIT_PORT ?? 4195);
const fixture = await serveAdaptiveFixture(PORT);
const SITE_PORT = PORT + 1;
const site = await preview({ root: join(process.cwd(), 'apps/playground'), configFile: false, base: '/general-design-system/', logLevel: 'warn', preview: { port: SITE_PORT, strictPort: true, host: '127.0.0.1' } });
const session = await launchBrowser({
  tmpPrefix: 'gds-screen-fit-chrome-',
  portBase: 9740,
  portRange: 80,
  windowSize: '390,844',
  verificationLabel: 'screen-fit',
});
const failures = [];
let checks = 0;

const LAYOUTS = [
  'screen=chat&view=list', 'screen=chat&view=content', 'screen=chat&view=info',
  'screen=board&fill', 'screen=board&fill&columns=5', 'screen=board&alone&fill',
  'screen=settings&section=help', 'screen=settings&section=language', 'screen=settings&section=billing&info',
  'screen=signin', 'screen=questions', 'screen=questions&shell', 'screen=questions&fields=12',
];
// One page per layout is enough to see that right to left and enlarged text keep it.
const VARIED = ['screen=chat&view=content', 'screen=board&fill', 'screen=settings&section=help', 'screen=signin', 'screen=questions&shell', 'screen=admin'];
const SITE = ['', 'patterns/public', 'components', 'live-proofs', 'live-proofs/shop-page', 'releases'];
const HELD = ['screen=article', 'screen=article&rail', 'screen=admin', 'screen=reading', 'screen=short', 'screen=page'];
// Each leaves space unused from some width on; narrower screens have none to spare.
// `signin&plain` is a form in the middle with nothing beside it.
const UNUSED = { narrow: [700, 'narrow'], undeclared: [1000, 'narrow'], 'off-centre': [1000, 'off-centre'], 'empty-column': [0, 'empty-column'], height: [0, 'height'], 'signin&plain': [600, 'strip'] };
// A box of 16rem fills a lower screen.
const LOWEST = 420;
const PUBLIC_WIDTH = 1140;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  const measure = async (query, { width, height, touch = true }, area, base = `${fixture.url}?`) => {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    await client.send('Page.navigate', { url: `${base}${query}` });
    if (!await waitForCondition(client, `location.href === ${JSON.stringify(new URL(`${base}${query}`).href)} && document.readyState === 'complete' && document.querySelector('main${base.includes('general-design-system') ? ' h1' : ''}')?.innerText.trim()`, { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
    await waitForSettledLayout(client, { interval: 60 });
    return evaluate(client, `(${measureGdsScreenFit})(${JSON.stringify({ area })})`);
  };
  const fits = async (query, size) => {
    const { issues, parts } = await measure(query, size);
    checks += parts.length;
    for (const { fault, selector, message } of issues) failures.push(`${size.name}, ${query}: ${fault}, ${selector}: ${message}`);
  };

  /** One gutter, and not less: the text of the page `edges` keeps it, and a bleeding part reaches the edge. */
  const keepsGutter = async (query, { name }, gutter) => {
    const marks = await evaluate(client, `(() => {
      const main = document.querySelector('main');
      const nav = [...document.querySelectorAll('nav')].map((bar) => bar.getBoundingClientRect()).find(({ width, height }) => width && height > innerHeight / 2);
      const rtl = document.dir === 'rtl';
      const page = { left: nav && !rtl ? nav.right : 0, right: nav && rtl ? nav.left : document.documentElement.clientWidth };
      const sides = (element, edge) => { const at = element.getBoundingClientRect(); return [at.left - edge.left, edge.right - at.right]; };
      return [
        ...[...main.querySelectorAll('[data-inset]')].map((text) => ({ what: text.textContent, want: ${gutter}, sides: sides(text, text.closest('[data-edge]')?.getBoundingClientRect() ?? page) })),
        ...[...main.querySelectorAll('[data-edge="bleed"]')].map((part) => ({ what: 'a bleeding part', want: 0, sides: sides(part, page) })),
      ];
    })()`);
    checks += marks.length;
    const expected = query.endsWith('public') ? 8 : 7;
    if (marks.length !== expected) failures.push(`${name}, ${query}: ${marks.length} of ${expected} marks found`);
    for (const { what, want, sides } of marks) {
      // A card has a border of up to 2px.
      if (sides.some((side) => Math.abs(side - want) > 2)) failures.push(`${name}, ${query}: "${what}" stands ${sides.map(Math.round).join('px and ')}px from its edges, expected ${want}px`);
    }
  };

  for (const size of SIZES) {
    for (const path of SITE) {
      // A public page is held at the width of its container, so a wider screen leaves room beside it.
      if (path.endsWith('shop-page') && size.width > PUBLIC_WIDTH) continue;
      const { issues, parts } = await measure(path, size, undefined, `http://127.0.0.1:${SITE_PORT}/general-design-system/`);
      checks += parts.length;
      for (const { fault, selector, message } of issues) failures.push(`${size.name}, site /${path}: ${fault}, ${selector}: ${message}`);
    }
    for (const query of ['screen=edges', 'screen=edges&locale=he', 'screen=edges&public']) {
      // A public page wider than its content stands in the middle.
      if (query.endsWith('public') && size.width > PUBLIC_WIDTH) continue;
      await measure(query, size);
      await keepsGutter(query, size, 16);
    }
    for (const query of [...LAYOUTS, ...HELD]) await fits(query, size);
    for (const query of VARIED) for (const extra of ['&locale=he', '&enlarged']) await fits(`${query}${extra}`, size);
    for (const [screen, [from, fault]] of Object.entries(UNUSED)) {
      if (size.width < from || (fault === 'height' && size.height < LOWEST)) continue;
      const { issues } = await measure(`screen=${screen}`, size);
      checks += 1;
      if (!issues.some((issue) => issue.fault === fault)) failures.push(`${size.name}, ${screen}: the page leaves space unused and was not reported as ${fault}: ${JSON.stringify(issues)}`);
    }
  }
  const { issues } = await measure('screen=page', SIZES[0], '.not-there');
  checks += 1;
  if (issues[0]?.fault !== 'not-measured') failures.push('a page without the area passes');

  await client.close();
} finally {
  await session.close();
  await fixture.close();
  await new Promise((closed) => site.httpServer.close(closed));
}

if (failures.length) {
  console.error('GDS screen fit runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS screen fit runtime verification passed (${checks} checks).`);
process.exit(0);
