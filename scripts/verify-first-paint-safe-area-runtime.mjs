// The saved appearance is painted before the application runs, and `safeArea="all"` keeps shell
// controls out of the safe-area insets.
//
// Builds scripts/fixtures/first-paint-safe-area from the built packages with the script of
// `getGdsAppearanceScript` in its <head>, then in Chrome:
//   - with the application bundle blocked, reads <html> and the computed font size and page
//     background for each stored combination, and with storage throwing;
//   - with the bundle loaded, records every value <html> takes, so a flip back is caught;
//   - sets inset values and measures every probe in each shell, left to right and right to left.
//
// Needs the packages built first (npm run build).
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build, preview } from 'vite';
import { createCdpClient, evaluate, launchBrowser, wait, waitForCondition } from './lib/browser-runtime.mjs';

const ROOT = process.cwd();
const themeDist = join(ROOT, 'packages/gds-theme/dist/server.mjs');
if (!existsSync(themeDist)) {
  console.error(`${themeDist} is missing; run npm run build first.`);
  process.exit(1);
}
const { getGdsAppearanceScript } = await import(themeDist);

// The React plugin is the reference site's dependency.
const playground = createRequire(join(ROOT, 'apps/playground/package.json'));
const { default: react } = await import(pathToFileURL(playground.resolve('@vitejs/plugin-react')).href);

const PORT = Number(process.env.GDS_FIRST_PAINT_PORT ?? 4187);
const outDir = mkdtempSync(join(tmpdir(), 'gds-first-paint-'));
const script = getGdsAppearanceScript({ colorSchemeStorageKey: 'gds-verify-scheme' });
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/first-paint-safe-area'),
  base: '/',
  logLevel: 'warn',
  resolve: { dedupe: ['react', 'react-dom', '@mantine/core', '@mantine/hooks'] },
  plugins: [react(), { name: 'gds-appearance', transformIndexHtml: () => [{ tag: 'script', children: script, injectTo: 'head' }] }],
  // The fixture is one bundle of every shell; its size is not a shipped budget.
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
};
await build(config);
const server = await preview(config);
const base = `http://127.0.0.1:${PORT}/`;

const session = await launchBrowser({
  tmpPrefix: 'gds-first-paint-chrome-',
  portBase: 9900,
  portRange: 80,
  windowSize: '844,390',
  verificationLabel: 'first-paint-safe-area',
});
const failures = [];
let checks = 0;
const expect = (label, actual, expected) => {
  checks += 1;
  if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`${label}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
};

const PAINT = `({
  mode: document.documentElement.getAttribute('data-gds-accessibility-mode'),
  size: document.documentElement.getAttribute('data-gds-text-size'),
  scheme: document.documentElement.getAttribute('data-mantine-color-scheme'),
  fontSize: getComputedStyle(document.documentElement).fontSize,
  dark: (() => { const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/[\\d.]+/g).map(Number); return r + g + b < 200; })(),
  zoomLocked: document.querySelector('meta[name="viewport"]').content.includes('user-scalable'),
})`;
const paint = (mode, size, scheme, fontSize, dark) => ({ mode, size, scheme, fontSize, dark, zoomLocked: mode === null });

const PAINT_CASES = [
  { name: 'nothing stored', stored: {}, expected: paint(null, null, 'light', '16px', false) },
  { name: 'stored dark', stored: { 'gds-verify-scheme': 'dark' }, expected: paint(null, null, 'dark', '16px', true) },
  { name: 'stored mode on', stored: { 'gds-accessibility-mode': 'on' }, expected: paint('on', '200', 'light', '32px', false) },
  {
    name: 'stored mode, size and scheme',
    stored: { 'gds-accessibility-mode': 'on', 'gds-accessibility-mode-text-size': '150', 'gds-verify-scheme': 'dark' },
    expected: paint('on', '150', 'dark', '24px', true),
  },
  { name: 'stored mode off', stored: { 'gds-accessibility-mode': 'off', 'gds-verify-scheme': 'light' }, expected: paint(null, null, 'light', '16px', false) },
];

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Network.enable');

  const viewport = (width, height) => client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const open = async (query, ready) => {
    await client.send('Page.navigate', { url: `${base}?${query}` });
    await wait(100);
    if (!await waitForCondition(client, ready, { timeout: 15000 })) failures.push(`${query}: the page did not become ready`);
  };
  const store = (entries) => evaluate(client, `(() => { localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(entries)})) localStorage.setItem(k, v); return true; })()`);
  const blockBundle = (blocked) => client.send('Network.setBlockedURLs', { urls: blocked ? ['*/assets/*.js'] : [] });
  const onNewDocument = async (source) => (await client.send('Page.addScriptToEvaluateOnNewDocument', { source })).identifier;
  const removeOnNewDocument = (identifier) => client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  const parsed = "document.readyState === 'complete'";
  const mounted = "document.querySelector('[data-probe]') && document.fonts.status === 'loaded'";

  await viewport(844, 390);
  await open('view=auth', mounted);

  for (const testCase of PAINT_CASES) {
    await store(testCase.stored);
    await blockBundle(true);
    await open('view=auth', parsed);
    expect(`${testCase.name}, before the app runs`, await evaluate(client, PAINT), testCase.expected);
    expect(`${testCase.name}, app blocked`, await evaluate(client, "document.getElementById('root').childElementCount"), 0);

    await blockBundle(false);
    const recorder = await onNewDocument(`
      window.__seen = [];
      new MutationObserver(() => {
        const root = document.documentElement;
        const state = ['data-gds-accessibility-mode', 'data-gds-text-size', 'data-mantine-color-scheme'].map((n) => root.getAttribute(n)).join('|');
        if (window.__seen.at(-1) !== state) window.__seen.push(state);
      }).observe(document, { attributes: true, subtree: true });
    `);
    await open('view=auth', mounted);
    await wait(150);
    const settled = [testCase.expected.mode, testCase.expected.size, testCase.expected.scheme].join('|');
    // A state without a scheme precedes the script.
    const seen = await evaluate(client, 'window.__seen');
    expect(`${testCase.name}, no other appearance while loading`, seen.filter((state) => state !== settled && !state.endsWith('|')), []);
    expect(`${testCase.name}, after the app runs`, await evaluate(client, PAINT), testCase.expected);
    await removeOnNewDocument(recorder);
  }

  const blockStorage = await onNewDocument("Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });");
  await blockBundle(true);
  await open('view=auth', parsed);
  expect('storage blocked, before the app runs', await evaluate(client, PAINT), paint(null, null, 'light', '16px', false));
  await blockBundle(false);
  await open('view=auth', mounted);
  expect('storage blocked, after the app runs', await evaluate(client, PAINT), paint(null, null, 'light', '16px', false));
  await removeOnNewDocument(blockStorage);
  await open('view=auth', mounted);
  await store({});

  const insets = { top: 0, right: 34, bottom: 21, left: 60 };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const setInsets = (value) => evaluate(client, `(() => {
    let style = document.getElementById('gds-insets');
    if (!style) { style = document.head.appendChild(document.createElement('style')); style.id = 'gds-insets'; }
    style.textContent = 'html:root {${Object.entries(value).map(([side, px]) => `--gds-safe-area-inset-${side}: ${px}px !important;`).join('')}}';
    return new Promise((done) => setTimeout(() => done(true), 450));
  })()`);
  const measure = () => evaluate(client, `[...document.querySelectorAll('[data-probe], [data-gds-tab-bar] a')].flatMap((node) => {
    const box = node.getBoundingClientRect();
    if (!box.width || getComputedStyle(node).visibility === 'hidden' || box.right <= 0 || box.left >= window.innerWidth) return [];
    return [{ name: node.dataset.probe ?? node.textContent, left: Math.round(box.left), right: Math.round(window.innerWidth - box.right) }];
  })`);

  const layouts = [
    { name: 'discovery', query: 'view=discovery', width: 844 },
    { name: 'discovery phone', query: 'view=discovery', width: 667, drawer: true },
    { name: 'discovery bottom bar', query: 'view=discovery&bar=1', width: 667 },
    { name: 'public', query: 'view=public', width: 844 },
    { name: 'public sheet', query: 'view=public', width: 667 },
    { name: 'public tab bar', query: 'view=public&bar=1', width: 667 },
    { name: 'auth', query: 'view=auth', width: 667 },
    { name: 'public flow', query: 'view=flow', width: 667 },
  ];
  for (const layout of layouts) {
    for (const locale of ['en', 'ar']) {
      const label = `${layout.name} ${locale === 'ar' ? 'rtl' : 'ltr'}`;
      await viewport(layout.width, 390);
      const load = async (safeArea) => {
        await open(`${layout.query}&locale=${locale}${safeArea ? `&safeArea=${safeArea}` : ''}`, mounted);
        if (layout.drawer) {
          await evaluate(client, "document.querySelector('header button[aria-controls]').click()");
          await wait(400);
        }
        await setInsets(none);
        return measure();
      };

      const unset = await load();
      await setInsets(insets);
      // Without the opt-in nothing moves sideways.
      expect(`${label}, default safe area`, await measure(), unset);

      const zero = await load('all');
      expect(`${label}, safeArea="all" without insets`, zero, unset);
      await setInsets(insets);
      const padded = await measure();
      expect(`${label}, probes`, padded.map((probe) => probe.name), zero.map((probe) => probe.name));
      if (!padded.length) failures.push(`${label}: no probe was measured`);
      padded.forEach((probe, index) => {
        for (const side of ['left', 'right']) {
          checks += 1;
          const inset = insets[side];
          // At least the inset; never the inset on top of the element's own padding (8px or more).
          const most = zero[index][side] + Math.max(0, inset - 8);
          if (probe[side] < inset) failures.push(`${label}: ${probe.name} is ${probe[side]}px from the ${side} edge, inside the ${inset}px inset`);
          else if (probe[side] > Math.max(most, inset)) failures.push(`${label}: ${probe.name} is ${probe[side]}px from the ${side} edge (${zero[index][side]}px without insets): padded twice`);
        }
      });
    }
  }

  await client.close();
} finally {
  await session.close();
  await new Promise((closed) => server.httpServer.close(closed));
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error('GDS first-paint and safe-area runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS first-paint and safe-area runtime verification passed (${checks} checks).`);
process.exit(0);
