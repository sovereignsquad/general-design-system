// The whole-screen layouts leave no part of the screen unused: no empty strip at a side or between
// columns, no content narrower than its room, no empty column and no empty height while something
// scrolls. The rules are in A11Y_CI_PACKAGE.md, "Screen fit".
//
// Runs measureGdsScreenFit of @sovereignsquad/gds-a11y, the function consumers run on their own pages,
// over scripts/fixtures/adaptive-layout on phones, a tablet and a desktop. Pages that leave space
// unused on purpose have to fail with the fault they are built for.
//
// Needs the packages built first (npm run build).
import { createCdpClient, evaluate, launchBrowser, waitForCondition, waitForSettledLayout } from './lib/browser-runtime.mjs';
import { ADAPTIVE_SIZES as SIZES, serveAdaptiveFixture } from './lib/adaptive-fixture.mjs';
import { measureGdsScreenFit } from '../packages/gds-a11y/dist/index.mjs';

const PORT = Number(process.env.GDS_SCREEN_FIT_PORT ?? 4195);
const fixture = await serveAdaptiveFixture(PORT);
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
const VARIED = ['screen=chat&view=content', 'screen=board&fill', 'screen=settings&section=help', 'screen=signin', 'screen=questions&shell'];
const HELD = ['screen=reading', 'screen=short', 'screen=page'];
// Each leaves space unused from some width on; narrower screens have none to spare.
// `signin&plain` is a form in the middle with nothing beside it.
const UNUSED = { narrow: [700, 'narrow'], undeclared: [1000, 'narrow'], 'off-centre': [1000, 'off-centre'], 'empty-column': [0, 'empty-column'], height: [0, 'height'], 'signin&plain': [600, 'strip'] };
// A box of 16rem fills a lower screen.
const LOWEST = 420;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  const measure = async (query, { width, height, touch = true }, area) => {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    await client.send('Page.navigate', { url: `${fixture.url}?${query}` });
    if (!await waitForCondition(client, `location.search === ${JSON.stringify(`?${query}`)} && document.querySelector('main')?.innerText.trim()`, { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
    await waitForSettledLayout(client, { interval: 60 });
    return evaluate(client, `(${measureGdsScreenFit})(${JSON.stringify({ area })})`);
  };
  const fits = async (query, size) => {
    const { issues, parts } = await measure(query, size);
    checks += parts.length;
    for (const { fault, selector, message } of issues) failures.push(`${size.name}, ${query}: ${fault}, ${selector}: ${message}`);
  };

  for (const size of SIZES) {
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
}

if (failures.length) {
  console.error('GDS screen fit runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS screen fit runtime verification passed (${checks} checks).`);
process.exit(0);
