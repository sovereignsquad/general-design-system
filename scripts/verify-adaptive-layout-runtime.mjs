// An adaptive shell and its panes use the whole screen in both orientations: navigation at the bottom
// edge, in a rail or in a side bar, and one, two or three panes that leave no margin, scroll on their
// own and keep their place when the device turns.
//
// Builds scripts/fixtures/adaptive-layout from the built packages and checks it in Chrome on phones,
// a tablet and a desktop. Safe areas are set as token values, which is not a phone with a camera.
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

const PORT = Number(process.env.GDS_ADAPTIVE_LAYOUT_PORT ?? 4193);
const outDir = mkdtempSync(join(tmpdir(), 'gds-adaptive-'));
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/adaptive-layout'),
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
  tmpPrefix: 'gds-adaptive-chrome-',
  portBase: 9820,
  portRange: 80,
  windowSize: '390,844',
  verificationLabel: 'adaptive-layout',
});
const failures = [];
let checks = 0;
const check = (label, passed, detail) => {
  checks += 1;
  if (!passed) failures.push(`${label}: ${detail}`);
};

const SIZES = [
  { name: 'phone upright', width: 390, height: 844, layout: 'stack' },
  { name: 'phone sideways', width: 844, height: 390, layout: 'split' },
  { name: 'small phone sideways', width: 667, height: 375, layout: 'split' },
  { name: 'tablet upright', width: 820, height: 1180, layout: 'split' },
  { name: 'tablet sideways', width: 1180, height: 820, layout: 'full' },
  { name: 'desktop', width: 1440, height: 900, layout: 'full', touch: false },
];
const PANES_BY_LAYOUT = {
  chat: { list: { stack: ['list'], split: ['list', 'content'], full: ['list', 'content', 'info'] },
    content: { stack: ['content'], split: ['list', 'content'], full: ['list', 'content', 'info'] },
    info: { stack: ['info'], split: ['list', 'info'], full: ['list', 'content', 'info'] } },
  board: { content: { stack: ['content'], split: ['content'], full: ['content', 'info'] } },
};
const RAIL = 72;
const SIDE_BAR = 240;

// What is on screen: the navigation, the panes, and how much of the width and height they leave.
const PROBE = `(() => {
  const box = (node) => {
    if (!node) return null;
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    return style.visibility === 'hidden' || style.display === 'none' || rect.height === 0
      ? null
      : { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height };
  };
  const nav = document.querySelector('[data-gds-adaptive-nav]');
  const meet = (a, b) => a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const items = [...nav.querySelectorAll('.gds-navlink')].map((item) => {
    const icon = box(item.querySelector('svg'));
    const pill = box(item.querySelector('[data-gds-count-badge]'));
    const label = item.querySelector('.gds-navlink-label').getBoundingClientRect();
    const body = item.querySelector('.gds-navlink-body').getBoundingClientRect();
    return { name: item.getAttribute('aria-label'), box: box(item), icon, pill, label: body.width <= 1 ? null : label.toJSON(), covered: meet(pill, icon) || (body.width > 1 && meet(pill, label)) };
  });
  const panes = [...document.querySelectorAll('[data-gds-pane]')].map((pane) => ({ name: pane.dataset.gdsPane, box: box(pane), over: pane.scrollWidth - pane.clientWidth, scrolls: pane.scrollHeight > pane.clientHeight + 1 })).filter((pane) => pane.box);
  const to = (name) => box(document.querySelector('[data-gds-pane-to="' + name + '"]'));
  return {
    width: innerWidth,
    height: innerHeight,
    overX: document.documentElement.scrollWidth - innerWidth,
    overY: document.documentElement.scrollHeight - innerHeight,
    header: box(document.querySelector('header')),
    nav: box(nav),
    footer: box(document.querySelector('footer')),
    items,
    panes,
    toList: to('list'),
    toInfo: to('info'),
    listVisible: document.querySelector('output')?.dataset.listVisible,
    infoVisible: document.querySelector('output')?.dataset.infoVisible,
  };
})()`;
const SCROLLS = `Object.fromEntries([...document.querySelectorAll('[data-gds-pane]')].map((pane) => {
  const part = pane.querySelector('[data-gds-anchored-scroll]') ?? pane;
  return [pane.dataset.gdsPane, part.scrollTop];
}))`;
// Answers every media query of a script with no, so only the stylesheet can place the parts.
const FROZEN = `if (location.search.includes('frozen')) window.matchMedia = (media) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });`;
const near = (a, b) => Math.abs(a - b) <= 1;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: FROZEN });

  const resize = async ({ width, height, touch = true }, pause = 400) => {
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch });
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    await wait(pause);
  };
  const open = async (query, size) => {
    await resize(size, 0);
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?${query}` });
    await wait(100);
    if (!await waitForCondition(client, "document.querySelector('[data-gds-adaptive-nav]')", { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
    await wait(500);
  };
  const run = (expression) => evaluate(client, expression);
  const probe = () => run(PROBE);

  const placed = (label, state, { layout, rtl = false, inset = 0 }) => {
    const { nav, header, width, height } = state;
    check(label, state.overX <= 0, `the page is ${state.overX}px wider than the screen`);
    check(label, Boolean(nav), 'no navigation on screen');
    if (!nav) return;
    if (layout === 'stack') {
      check(label, near(nav.bottom, height) && near(nav.left, 0) && near(nav.width, width), `the navigation is at ${JSON.stringify(nav)}, not along the bottom edge`);
    } else {
      const expected = (layout === 'split' ? RAIL : SIDE_BAR) + inset;
      check(label, near(rtl ? width - nav.right : nav.left, 0) && near(nav.top, header.bottom) && near(nav.bottom, height), `the navigation is at ${JSON.stringify(nav)}, not along the side`);
      check(label, near(nav.width, expected), `the navigation is ${nav.width}px wide, not ${expected}px`);
      const settings = state.items.at(-1).box;
      check(label, settings.bottom >= height - 24, `Settings ends at ${settings.bottom}px, not at the bottom`);
    }
    for (const item of state.items) {
      check(`${label}, ${item.name}`, !item.covered, 'the count covers the icon or the label');
      check(`${label}, ${item.name}`, item.box.height >= 44 && item.box.width >= 44, `the item is ${item.box.width}x${item.box.height}px`);
      check(`${label}, ${item.name}`, item.box.left >= nav.left - 1 && item.box.right <= nav.right + 1, 'the item is cut off');
      check(`${label}, ${item.name}`, Boolean(item.label) === (layout !== 'split'), 'the label shows in the rail only, or not at all');
    }
  };
  // The panes cover everything the header and the navigation leave, side by side.
  const filled = (label, state, { layout, panes, rtl = false }) => {
    check(label, state.overY <= 0, `the page scrolls by ${state.overY}px`);
    check(label, state.panes.map((pane) => pane.name).join() === panes.join(), `shows ${state.panes.map((pane) => pane.name)}, not ${panes}`);
    const row = [...state.panes].sort((a, b) => (rtl ? b.box.right - a.box.right : a.box.left - b.box.left));
    check(label, row.map((pane) => pane.name).join() === panes.join(), `the panes are in the order ${row.map((pane) => pane.name)}`);
    const start = (box) => (rtl ? state.width - box.right : box.left);
    const end = (box) => (rtl ? state.width - box.left : box.right);
    let edge = layout === 'stack' ? 0 : end(state.nav);
    for (const pane of row) {
      check(`${label}, ${pane.name}`, near(start(pane.box), edge), `${start(pane.box) - edge}px are unused before it`);
      check(`${label}, ${pane.name}`, near(pane.box.top, state.header.bottom) && near(pane.box.bottom, layout === 'stack' ? state.nav.top : state.height), `it runs from ${pane.box.top}px to ${pane.box.bottom}px`);
      check(`${label}, ${pane.name}`, pane.over <= 0, `its content is ${pane.over}px wider than it`);
      edge = end(pane.box);
    }
    check(label, near(edge, state.width), `${state.width - edge}px are unused at the end`);
  };
  const controls = (label, state, panes) => {
    check(label, !panes.includes('content') || Boolean(state.toList) === !panes.includes('list'), 'the way back to the list shows beside the list, or is missing');
    check(label, !panes.includes('content') || Boolean(state.toInfo) === !panes.includes('info'), 'the way to the details shows beside them, or is missing');
  };

  for (const size of SIZES) {
    for (const [screen, views] of Object.entries(PANES_BY_LAYOUT)) {
      for (const [view, byLayout] of Object.entries(views)) {
        const label = `${size.name}, ${screen}, ${view}`;
        const panes = byLayout[size.layout];
        await open(`screen=${screen}&view=${view}`, size);
        const state = await probe();
        placed(label, state, size);
        filled(label, state, { ...size, panes });
        if (screen !== 'chat') continue;
        controls(label, state, panes);
        check(label, state.listVisible === String(panes.includes('list')) && state.infoVisible === String(panes.includes('info')), `reports list ${state.listVisible}, information ${state.infoVisible}`);
      }
    }

    await open('screen=chat&view=content&frozen', size);
    const frozen = await probe();
    placed(`${size.name}, before scripts measure`, frozen, size);
    filled(`${size.name}, before scripts measure`, frozen, { ...size, panes: PANES_BY_LAYOUT.chat.content[size.layout] });
    controls(`${size.name}, before scripts measure`, frozen, PANES_BY_LAYOUT.chat.content[size.layout]);

    await open('screen=page', size);
    placed(`${size.name}, page`, await probe(), size);
    const end = await run(`(() => { scrollTo(0, 1e6); const last = [...document.querySelectorAll('main p')].at(-1).getBoundingClientRect(); return { scrollY, bottom: last.bottom, edge: ${size.layout === 'stack'} ? document.querySelector('[data-gds-adaptive-nav]').getBoundingClientRect().top : innerHeight }; })()`);
    check(`${size.name}, page`, end.scrollY > 0 && end.bottom <= end.edge, `the page ends at ${end.bottom}px, under the edge at ${end.edge}px`);

    await open('screen=chat&view=content&footer', size);
    const footer = await probe();
    check(`${size.name}, footer`, Boolean(footer.footer) === (size.layout === 'stack') && Boolean(footer.nav) === (size.layout !== 'stack'), 'the footer does not take the place of the navigation in the bottom bar only');
  }

  // Each pane scrolls on its own.
  const scrollTo = (name, top) => run(`(() => { const pane = document.querySelector('[data-gds-pane="${name}"]'); (pane.querySelector('[data-gds-anchored-scroll]') ?? pane).scrollTop = ${top}; })()`);
  const desktop = SIZES.at(-1);
  await open('screen=chat&view=content', desktop);
  await scrollTo('list', 300);
  check('scrolling', JSON.stringify(await run(SCROLLS)) === JSON.stringify({ list: 300, content: 0, info: 0 }), `scrolling the list gives ${JSON.stringify(await run(SCROLLS))}`);

  // Turned and turned back, a device keeps the scroll positions, the draft and the focus.
  for (const [from, to] of [[SIZES[0], SIZES[1]], [SIZES[3], SIZES[4]]]) {
    const label = `${from.name} turned`;
    await open('screen=chat&view=content', from);
    for (const [name, top] of [['list', 200], ['content', 400], ['info', 120]]) await scrollTo(name, top);
    await run("document.querySelector('textarea').focus()");
    await client.send('Input.insertText', { text: 'Draft' });
    await wait(200);
    const before = await run(SCROLLS);
    await resize(to);
    const turned = await run(SCROLLS);
    const turnedState = await probe();
    filled(label, turnedState, { ...to, panes: PANES_BY_LAYOUT.chat.content[to.layout] });
    check(label, Object.values(turned).every((top) => top > 0), `the panes went to ${JSON.stringify(turned)} from ${JSON.stringify(before)}`);
    const kept = () => run("document.activeElement.tagName === 'TEXTAREA' && document.activeElement.value");
    check(label, await kept() === 'Draft', 'the draft or the focus is gone');
    await resize(from);
    const back = await run(SCROLLS);
    check(`${label} back`, Object.keys(before).every((name) => Math.abs(back[name] - before[name]) <= 2), `the panes are at ${JSON.stringify(back)}, they were at ${JSON.stringify(before)}`);
    check(`${label} back`, await kept() === 'Draft', 'the draft or the focus is gone');
  }

  // Focus: the navigation before the panes, in every class, and into the pane that opens.
  const key = async (name, shift = false) => {
    for (const type of ['keyDown', 'keyUp']) await client.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: name === 'Tab' ? 9 : 13, modifiers: shift ? 8 : 0, ...(name === 'Enter' && type === 'keyDown' ? { text: '\r' } : undefined) });
    await wait(60);
  };
  for (const size of [SIZES[0], SIZES[1], SIZES[4]]) {
    await open('screen=chat&view=list', size);
    const stops = [];
    for (let step = 0; step < 8; step += 1) {
      await key('Tab');
      stops.push(await run("document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent.slice(0, 14)"));
    }
    check(`${size.name}, focus order`, stops.join('|') === 'Skip to main c|Messages, 99+ new|Tasks, 3 new|Projects|Settings|Conversations|Conversation 1|Conversation 2', stops.join(' > '));
    await key('Enter');
    await wait(200);
    const focused = await run("document.activeElement.dataset.gdsPane ?? document.activeElement.textContent.slice(0, 14)");
    check(`${size.name}, opening an item`, focused === (size.layout === 'stack' ? 'content' : 'Conversation 2'), `the focus is on ${focused}`);
    if (size.layout !== 'stack') continue;
    await run("document.querySelector('[data-gds-pane-to=\"list\"]').focus()");
    await key('Enter');
    await wait(200);
    const returned = await run('document.activeElement.dataset.gdsPane');
    check(`${size.name}, back to the list`, returned === 'list', `the focus is on ${returned}`);
  }

  // Right to left, safe areas and the dark scheme keep the arrangement.
  for (const size of SIZES) {
    const panes = PANES_BY_LAYOUT.chat.content[size.layout];
    await open('screen=chat&view=content&scheme=dark&locale=he', size);
    const state = await probe();
    placed(`${size.name}, right to left`, state, { ...size, rtl: true });
    filled(`${size.name}, right to left`, state, { ...size, panes, rtl: true });

    await open('screen=chat&view=content', size);
    await run("for (const [side, value] of Object.entries({ left: '47px', right: '47px', bottom: '21px' })) document.documentElement.style.setProperty(`--gds-safe-area-inset-${side}`, value)");
    await wait(200);
    const inset = await probe();
    // The gutter of the navigation absorbs a part of the inset.
    const gutter = await run("parseFloat(getComputedStyle(document.querySelector('[data-gds-adaptive-nav]')).paddingInlineEnd)");
    const label = `${size.name}, safe areas`;
    if (size.layout !== 'stack') placed(label, { ...inset, items: inset.items.map((item) => ({ ...item, box: { ...item.box, bottom: item.box.bottom + 21 } })) }, { ...size, inset: 47 - gutter });
    check(label, inset.items.every((item) => item.box.left >= 47 && item.box.right <= size.width - (size.layout === 'stack' ? 47 : 0) && item.box.bottom <= size.height - 21), 'an item is under a safe area');
    check(label, inset.panes.every((pane) => pane.box.right <= size.width - 47 + 1 && pane.box.bottom <= size.height - 21 + 1), 'a pane is under a safe area');
  }

  // Twice the text size: fewer panes, and everything still on screen.
  for (const size of SIZES) {
    await open('screen=chat&view=content&enlarged', size);
    const state = await probe();
    const label = `${size.name}, enlarged text`;
    check(label, state.overX <= 0, `the page is ${state.overX}px wider than the screen`);
    check(label, Boolean(state.nav) && state.panes.some((pane) => pane.name === 'content'), 'the navigation or the content is missing');
    check(label, state.panes.every((pane) => pane.over <= 0), 'the content of a pane is wider than it');
    check(label, state.items.every((item) => !item.covered), 'a count covers an icon or a label');
    controls(label, state, state.panes.map((pane) => pane.name));
  }

  await client.close();
} finally {
  await session.close();
  await new Promise((closed) => server.httpServer.close(closed));
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error('GDS adaptive layout runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS adaptive layout runtime verification passed (${checks} checks).`);
process.exit(0);
