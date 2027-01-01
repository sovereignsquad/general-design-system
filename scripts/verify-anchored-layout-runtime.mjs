// An anchored layout keeps the message box at the bottom, and its way back to the latest message
// covers no message text. A swipe on a message opens its actions and moves neither.
//
// Builds scripts/fixtures/anchored-layout from the built packages and checks it in Chrome on a
// phone upright and sideways, a tablet and a desktop. On the touch sizes the keyboard is opened
// with a simulated visual viewport, which is not a phone: it does not show how a real keyboard or
// browser toolbar behaves.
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

const PORT = Number(process.env.GDS_ANCHORED_LAYOUT_PORT ?? 4192);
const outDir = mkdtempSync(join(tmpdir(), 'gds-anchored-'));
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/anchored-layout'),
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
  tmpPrefix: 'gds-anchored-chrome-',
  portBase: 9910,
  portRange: 80,
  windowSize: '390,844',
  verificationLabel: 'anchored-layout',
});
const failures = [];
let checks = 0;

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
})();`;

// What is on screen: the boxes, and the message text the way back would hide.
const PROBE = `(() => {
  const box = (node) => {
    if (!node) return null;
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    return style.visibility === 'hidden' || style.display === 'none' || rect.height === 0
      ? null
      : { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
  };
  const main = document.querySelector('main');
  const layout = document.querySelector('[data-gds-anchored-layout]');
  const scroller = layout.querySelector('[data-gds-message-viewport]');
  const view = scroller.getBoundingClientRect();
  const jump = box(layout.querySelector('[data-gds-jump-latest] button'));
  let covered = 0;
  let visibleText = 0;
  const walker = document.createTreeWalker(scroller, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    // Text for assistive technology only is clipped to a pixel.
    if (!node.textContent.trim() || node.parentElement.getBoundingClientRect().width <= 1) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      const top = Math.max(rect.top, view.top);
      const bottom = Math.min(rect.bottom, view.bottom);
      if (bottom - top < 1) continue;
      visibleText += 1;
      if (jump && rect.left < jump.right - 0.5 && rect.right > jump.left + 0.5 && top < jump.bottom - 0.5 && bottom > jump.top + 0.5) covered += 1;
    }
  }
  return {
    pageScroll: document.documentElement.scrollHeight - window.innerHeight,
    scrollY: window.scrollY,
    header: box(document.querySelector('header')),
    footer: box(document.querySelector('footer')),
    contentBottom: main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom),
    bottom: box(layout.querySelector('[data-gds-anchored-bottom]') ?? layout.querySelector('textarea')),
    scroller: box(scroller),
    scrollTop: scroller.scrollTop,
    scrollLeft: scroller.scrollLeft,
    menu: box(document.querySelector('[role="menu"]')),
    overflow: scroller.scrollHeight - scroller.clientHeight,
    fromEnd: scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight,
    jump,
    covered,
    visibleText,
  };
})()`;

// How far the focus ring of the message box is cut off by the scroll areas around it.
const RING_CUT = `(() => {
  const field = document.activeElement;
  const style = getComputedStyle(field);
  const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
  const box = field.getBoundingClientRect();
  let cut = 0;
  for (let node = field.parentElement; node && node !== document.body; node = node.parentElement) {
    if (getComputedStyle(node).overflowY === 'visible') continue;
    const edge = node.getBoundingClientRect();
    cut = Math.max(cut, edge.left - box.left + ring, box.right + ring - edge.right, box.bottom + ring - edge.bottom);
  }
  return { ring, cut };
})()`;

const SIZES = [
  { name: 'phone upright', width: 390, height: 844, touch: true, chrome: 'bar', keyboard: { height: 508, offsetTop: 100 } },
  { name: 'phone sideways', width: 844, height: 390, touch: true, chrome: 'footer', keyboard: { height: 200, offsetTop: 0 } },
  { name: 'tablet', width: 820, height: 1180, touch: true, chrome: 'footer', keyboard: { height: 760, offsetTop: 0 } },
  { name: 'desktop', width: 1440, height: 900, touch: false, chrome: 'footer' },
];
const near = (a, b) => Math.abs(a - b) <= 1;
const check = (label, passed, detail) => {
  checks += 1;
  if (!passed) failures.push(`${label}: ${detail}`);
};

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: SIMULATED_VIEWPORT });

  const open = async (query, { width, height, touch }) => {
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch });
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?sim&${query}` });
    await wait(100);
    if (!await waitForCondition(client, "document.querySelector('textarea')", { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
    await wait(600);
  };
  const probe = () => evaluate(client, PROBE);
  const run = async (expression, pause = 300) => {
    await evaluate(client, expression);
    await wait(pause);
  };
  const scrollUp = () => run("(() => { const s = document.querySelector('[data-gds-anchored-layout] [data-gds-message-viewport]'); s.scrollTop = (s.scrollHeight - s.clientHeight) / 2; })()");

  // The bottom block ends where the shell's content ends, above the footer, and nothing scrolls the page.
  const anchored = (label, state) => {
    check(label, state.pageScroll <= 1 && state.scrollY === 0, `the page scrolls by ${state.pageScroll}px`);
    check(label, state.overflow > 0, 'the messages do not scroll in their own area');
    check(label, state.bottom && near(state.bottom.bottom, state.contentBottom), `the message box ends at ${state.bottom?.bottom}px, the content at ${state.contentBottom}px`);
    check(label, !state.footer || state.bottom?.bottom <= state.footer.top + 1, `the message box ends at ${state.bottom?.bottom}px, under the footer at ${state.footer?.top}px`);
    check(label, !state.header || state.bottom?.top >= state.header.bottom - 1, `the message box starts at ${state.bottom?.top}px, under the header`);
    check(label, !state.header || state.scroller?.top >= state.header.bottom - 1, `the messages start at ${state.scroller?.top}px, under the header at ${state.header?.bottom}px`);
  };
  const clear = (label, state) => {
    check(label, Boolean(state.jump), 'no way back to the latest message');
    check(label, state.visibleText > 0, 'no message text on screen, so nothing was compared');
    check(label, state.covered === 0, `the way back covers ${state.covered} lines of message text`);
    check(label, !state.jump || state.jump.bottom <= state.bottom.top + 1, 'the way back overlaps the message box');
  };

  for (const size of SIZES) {
    for (const screen of ['thread', 'chat', 'log']) {
      const label = `${size.name}, ${screen}`;
      // A footer stands for the bottom bar where the screen is too wide for one.
      await open(`screen=${screen}&${size.chrome}`, size);
      let state = await probe();
      anchored(label, state);
      check(label, Boolean(state.footer), 'the bottom bar or footer is not shown');
      check(label, state.fromEnd <= 1 && !state.jump, `did not open at the end (${state.fromEnd}px away)`);

      // The page cannot be scrolled away from under the header and the bottom bar.
      await run('window.scrollTo(0, 80)');
      anchored(`${label}, page scrolled`, await probe());

      const before = state.bottom;
      await scrollUp();
      state = await probe();
      anchored(`${label}, reading back`, state);
      check(`${label}, reading back`, state.bottom && near(state.bottom.bottom, before.bottom), 'the message box moved with the messages');
      clear(`${label}, reading back`, state);

      await run("document.querySelector('[data-gds-jump-latest] button')?.click()");
      state = await probe();
      check(`${label}, back`, state.fromEnd <= 1 && !state.jump, `${state.fromEnd}px from the end after going back`);

      if (!size.keyboard) continue;
      const visibleBottom = size.keyboard.offsetTop + size.keyboard.height;
      await run("document.querySelector('[data-gds-anchored-layout] textarea').focus()", 50);
      await run(`window.__keyboard(${JSON.stringify(size.keyboard)})`, 1300);
      state = await probe();
      const up = `${label}, keyboard`;
      const { ring, cut } = await evaluate(client, RING_CUT);
      check(up, ring > 0 && cut <= 0.5, `${cut}px of the ${ring}px focus ring of the message box is cut off`);
      check(up, !state.footer, 'the bottom bar is still shown');
      // The shell leaves room for a focus ring, no more.
      check(up, state.bottom && state.bottom.bottom <= visibleBottom + 1 && state.bottom.bottom >= visibleBottom - 16, `the message box ends at ${state.bottom?.bottom}px, the keyboard starts at ${visibleBottom}px`);
      check(up, !state.header || state.bottom?.top >= state.header.bottom - 1, 'the message box is under the header');
      check(up, state.fromEnd <= 1, `the latest message is ${state.fromEnd}px out of view`);
      await scrollUp();
      clear(`${up}, reading back`, await probe());

      await run(`window.__keyboard(${JSON.stringify({ height: size.height, offsetTop: 0 })})`, 50);
      await run('document.activeElement.blur()', 1300);
      state = await probe();
      anchored(`${label}, keyboard closed`, state);
      check(`${label}, keyboard closed`, Boolean(state.footer), 'the bottom bar did not come back');
    }
  }

  // iOS leaves the page scrolled though it has nothing to scroll to; a taller page stands in for that.
  const [upright] = SIZES;
  await open(`screen=log&${upright.chrome}`, upright);
  const still = await probe();
  await run("document.body.insertAdjacentHTML('beforeend', '<div id=\"room\" style=\"height:calc(100vh + 80px)\"></div>'); window.scrollTo(0, 80)");
  check('left scrolled', await evaluate(client, 'window.scrollY') > 0, 'the stand-in did not scroll the page');
  const moved = await probe();
  for (const [part, edge] of [['header', 'bottom'], ['scroller', 'top'], ['bottom', 'bottom'], ['footer', 'top']]) {
    check('left scrolled', near(moved[part]?.[edge], still[part]?.[edge]), `the ${part} moved from ${still[part]?.[edge]}px to ${moved[part]?.[edge]}px with the page`);
  }
  await run(`Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: ${upright.height} }); document.dispatchEvent(new Event('visibilitychange'))`);
  check('left scrolled', await evaluate(client, 'window.scrollY') === 0, 'the page stayed scrolled, with an empty band above the bottom bar');

  // A swipe on a message, reading back, without and with the keyboard.
  const [phone] = SIZES;
  const swipe = async () => {
    const from = await evaluate(client, `(() => {
      const view = document.querySelector('[data-gds-message-viewport]').getBoundingClientRect();
      const middle = (view.top + view.bottom) / 2;
      const row = [...document.querySelectorAll('[data-gds-message-swipe]')].find((node) => node.getBoundingClientRect().bottom > middle);
      const box = row.getBoundingClientRect();
      return { x: box.right - 60, y: Math.min(box.bottom - 8, middle) };
    })()`);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (const step of [20, 50, 80]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x - step, y: from.y }] });
      await wait(30);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(300);
  };
  await open(`screen=thread&${phone.chrome}`, phone);
  await scrollUp();
  let before = await probe();
  await swipe();
  let state = await probe();
  anchored('swipe', state);
  check('swipe', Boolean(state.menu), 'the message actions did not open');
  check('swipe', near(state.scrollTop, before.scrollTop) && state.scrollLeft === 0, `the messages scrolled from ${before.scrollTop}px to ${state.scrollTop}px, ${state.scrollLeft}px sideways`);

  await open(`screen=thread&${phone.chrome}`, phone);
  await run("document.querySelector('[data-gds-anchored-layout] textarea').focus()", 50);
  await run(`window.__keyboard(${JSON.stringify(phone.keyboard)})`, 1300);
  await scrollUp();
  before = await probe();
  await swipe();
  state = await probe();
  check('swipe, keyboard', Boolean(state.menu), 'the message actions did not open');
  check('swipe, keyboard', near(state.scrollTop, before.scrollTop), `the messages scrolled from ${before.scrollTop}px to ${state.scrollTop}px`);
  // The menu takes the focus, so the phone closes its keyboard.
  await run(`window.__keyboard(${JSON.stringify({ height: phone.height, offsetTop: 0 })})`, 1300);
  state = await probe();
  anchored('swipe, keyboard closed', state);
  check('swipe, keyboard closed', state.menu && state.menu.top >= 0 && state.menu.bottom <= phone.height, `the message actions are at ${state.menu?.top}-${state.menu?.bottom}px`);

  await client.close();
} finally {
  await session.close();
  await new Promise((closed) => server.httpServer.close(closed));
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error('GDS anchored layout runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS anchored layout runtime verification passed (${checks} checks).`);
process.exit(0);
