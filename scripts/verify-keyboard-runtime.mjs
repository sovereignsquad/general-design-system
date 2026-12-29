// `DiscoveryShell keyboardBehavior` keeps a focused field and the header on screen while a
// phone keyboard is open.
//
// Builds scripts/fixtures/keyboard from the built packages and, in Chrome with an emulated touch
// screen, opens the keyboard two ways: as iOS and current Chrome report it (a shorter, offset
// visual viewport over an unchanged page, simulated) and as a browser that resizes the page does
// (a real window resize). A mouse, a pinch zoom and the default behaviour must change nothing.
// A simulation is not a phone: it does not show how a real keyboard or browser toolbar behaves.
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
const coreDist = join(ROOT, 'packages/gds-core/dist/index.mjs');
if (!existsSync(coreDist)) {
  console.error(`${coreDist} is missing; run npm run build first.`);
  process.exit(1);
}

// The React plugin is the reference site's dependency.
const playground = createRequire(join(ROOT, 'apps/playground/package.json'));
const { default: react } = await import(pathToFileURL(playground.resolve('@vitejs/plugin-react')).href);

const PORT = Number(process.env.GDS_KEYBOARD_PORT ?? 4191);
const outDir = mkdtempSync(join(tmpdir(), 'gds-keyboard-'));
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/keyboard'),
  base: '/',
  logLevel: 'warn',
  resolve: { dedupe: ['react', 'react-dom', '@mantine/core', '@mantine/hooks'] },
  plugins: [react()],
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
};
await build(config);
const server = await preview(config);

const session = await launchBrowser({
  tmpPrefix: 'gds-keyboard-chrome-',
  portBase: 9820,
  portRange: 80,
  windowSize: '390,844',
  verificationLabel: 'keyboard',
});
const failures = [];
let checks = 0;
const expect = (label, actual, expected) => {
  checks += 1;
  if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`${label}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
};

// Stands in for the visual viewport of a browser that lays the keyboard over the page.
const SIMULATED_VIEWPORT = `(() => {
  if (!location.search.includes('sim')) return;
  const state = {};
  const viewport = new EventTarget();
  const read = (name, get) => Object.defineProperty(viewport, name, { get });
  read('height', () => state.height ?? window.innerHeight);
  read('width', () => window.innerWidth);
  read('offsetTop', () => state.offsetTop ?? 0);
  read('offsetLeft', () => 0);
  read('scale', () => state.scale ?? 1);
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  window.__keyboard = (next) => { Object.assign(state, next); viewport.dispatchEvent(new Event('resize')); };
  window.__silentKeyboard = (next) => { Object.assign(state, next); };
})();`;

const PROBE = `(() => {
  const header = document.querySelector('header');
  const footer = document.querySelector('footer');
  const box = document.activeElement.getBoundingClientRect();
  const shown = (node) => Boolean(node) && getComputedStyle(node).visibility !== 'hidden';
  const headerBox = header.getBoundingClientRect();
  return {
    open: document.documentElement.getAttribute('data-gds-keyboard') === 'open',
    header: shown(header),
    headerTop: Math.round(headerBox.top),
    headerBottom: Math.round(headerBox.bottom),
    footer: shown(footer),
    footerBottom: footer ? Math.round(footer.getBoundingClientRect().bottom) : null,
    fieldTop: Math.round(box.top),
    fieldBottom: Math.round(box.bottom),
    focused: document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent,
  };
})()`;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  // A headless page without the window focus sends no focus events.
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: SIMULATED_VIEWPORT });

  const viewport = async (width, height, touch) => {
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch });
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
  };
  const open = async (query, { width = 390, height = 844, touch = true } = {}) => {
    await viewport(width, height, touch);
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?${query}` });
    await wait(100);
    if (!await waitForCondition(client, "document.querySelector('textarea')", { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
  };
  // Past the last late report and the shell's transitions.
  const settle = () => wait(1300);
  const focus = async (label) => {
    await evaluate(client, `document.querySelector('[aria-label="${label}"]').focus()`);
    await wait(50);
  };
  const keyboard = async (state) => {
    await evaluate(client, `window.__keyboard(${JSON.stringify(state)})`);
    await settle();
  };
  const probe = () => evaluate(client, PROBE);
  const within = (label, state, top, bottom) => {
    checks += 1;
    const from = state.header ? Math.max(top, state.headerBottom) : top;
    if (state.fieldTop < from - 1 || state.fieldBottom > bottom + 1) {
      failures.push(`${label}: the focused field spans ${state.fieldTop}-${state.fieldBottom}px, outside the visible ${from}-${bottom}px`);
    }
  };

  for (const large of [false, true]) {
    const label = large ? 'overlaid keyboard at 200% text' : 'overlaid keyboard';
    await open(`sim${large ? '&large' : ''}`);
    await focus('Message');
    await keyboard({ height: 508, offsetTop: 100 });
    let state = await probe();
    expect(`${label}: open, header, footer`, [state.open, state.header, state.footer], [true, true, false]);
    expect(`${label}: header follows the visible top`, state.headerTop, 100);
    within(label, state, 100, 608);

    await keyboard({ height: 250, offsetTop: 0, scale: 2 });
    expect(`${label}: pinch zoom changes nothing`, [(await probe()).open, (await probe()).headerTop], [true, 100]);
    await keyboard({ height: 508, offsetTop: 100, scale: 1 });

    // The viewport keeps its short report after the field is left.
    await evaluate(client, "document.querySelector('[data-probe]').focus({ preventScroll: true })");
    await wait(100);
    expect(`${label}: held for the tap on a button`, (await probe()).open, true);
    await settle();
    state = await probe();
    expect(`${label}: closed despite a stale report`, [state.open, state.headerTop, state.footer], [false, 0, true]);
  }

  // The reader is already at the end of the page, so it needs room before the field can move up.
  await open('sim');
  await wait(600);
  await focus('Message');
  await wait(2000);
  await keyboard({ height: 508, offsetTop: 100 });
  within('keyboard opened at the end of the page', await probe(), 100, 608);

  await open('sim');
  await focus('Message');
  await wait(2000);
  await evaluate(client, 'window.__silentKeyboard({ height: 508, offsetTop: 100 })');
  await settle();
  const late = await probe();
  expect('late change without an event', [late.open, late.headerTop, late.footer], [true, 100, false]);
  within('late change without an event', late, 100, 608);

  await open('sim&floor');
  await focus('Message');
  await keyboard({ height: 508, offsetTop: 100 });
  let state = await probe();
  expect('short theme header: keeps its floor at the visible top', [state.headerTop, state.headerBottom - state.headerTop], [100, 52]);
  within('short theme header', state, 100, 608);

  await open('sim');
  await focus('Message');
  await keyboard({ height: 800 });
  expect('a toolbar-sized change', (await probe()).open, false);

  await open('sim', { width: 844, height: 390 });
  await focus('Message');
  await keyboard({ height: 180, offsetTop: 0 });
  state = await probe();
  expect('landscape phone: header hidden', [state.open, state.header], [true, false]);
  within('landscape phone', state, 0, 180);
  await open('sim', { width: 844, height: 390 });
  await focus('Search');
  await keyboard({ height: 180, offsetTop: 0 });
  state = await probe();
  expect('landscape phone, field in the header: header stays', state.header, true);

  await open('sim&behavior=hide-bottom-bar');
  await focus('Message');
  await keyboard({ height: 508, offsetTop: 100 });
  state = await probe();
  expect('hide-bottom-bar', [state.open, state.footer, state.headerTop], [true, false, 0]);

  await open('sim&bar');
  await focus('Message');
  await keyboard({ height: 508 });
  expect('bottom navigation bar hidden', (await probe()).footer, false);

  await open('sim&reply');
  await focus('Reply');
  await keyboard({ height: 508 });
  state = await probe();
  expect('field in the footer: footer above the keyboard', [state.footer, state.footerBottom], [true, 508]);
  within('field in the footer', state, 0, 508);

  await open('sim&behavior=none');
  await focus('Message');
  await keyboard({ height: 508, offsetTop: 100 });
  state = await probe();
  expect('default behaviour', [state.open, state.footer, state.headerTop], [false, true, 0]);

  await open('sim', { touch: false });
  await focus('Message');
  await keyboard({ height: 508, offsetTop: 100 });
  state = await probe();
  expect('mouse', [state.open, state.footer, state.headerTop], [false, true, 0]);

  // A browser that resizes the page: no simulation.
  await open('resize');
  await focus('Message');
  await viewport(390, 508, true);
  await settle();
  state = await probe();
  expect('resized page: open, header, footer, focus', [state.open, state.header, state.footer, state.focused], [true, true, false, 'Message']);
  within('resized page', state, 0, 508);
  await viewport(390, 844, true);
  await settle();
  state = await probe();
  expect('resized page: closed', [state.open, state.footer], [false, true]);

  await client.close();
} finally {
  await session.close();
  await new Promise((closed) => server.httpServer.close(closed));
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error('GDS keyboard runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS keyboard runtime verification passed (${checks} checks).`);
process.exit(0);
