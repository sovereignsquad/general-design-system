// An adaptive shell and its panes use the whole screen in both orientations: navigation at the bottom
// edge, in a rail or in a side bar, and one, two or three panes that leave no margin, scroll on their
// own and keep their place when the device turns. A board in them shows whole columns only.
// A page of sections of cards fills its width with card columns, and a sign-in page or a questionnaire
// sets its explanation beside the form.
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
// A page of sections: the card columns, the room they fill, and the tab of the current section.
const SECTIONS = `(() => {
  const content = document.querySelector('[data-gds-pane="content"]');
  const cards = [...content.querySelectorAll('[data-card]')].map((card) => card.getBoundingClientRect());
  const style = getComputedStyle(content);
  const strip = document.querySelector('[data-gds-tab-nav] > ul').getBoundingClientRect();
  const tab = document.querySelector('[data-gds-tab-nav] [aria-current]').getBoundingClientRect();
  return {
    columns: new Set(cards.map((card) => Math.round(card.left))).size,
    used: Math.max(...cards.map((card) => card.right)) - Math.min(...cards.map((card) => card.left)),
    room: content.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
    width: content.clientWidth,
    top: content.scrollTop,
    tabShown: tab.left >= strip.left - 1 && tab.right <= strip.right + 1 && tab.width >= 44 && tab.height >= 44,
  };
})()`;
const ENTRY = `(() => {
  const rect = (node) => node && node.getBoundingClientRect().toJSON();
  // The shell keeps room for focus rings around its content, outside the visible edge.
  const inside = (node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    const room = parseFloat(getComputedStyle(node).paddingLeft);
    return { left: left + room, top: top + room, right: right - room, bottom: bottom - room };
  };
  const part = (name) => document.querySelector('[data-gds-entry-part="' + name + '"]');
  const main = document.querySelector('[data-gds-anchored-content]');
  return {
    width: innerWidth,
    height: innerHeight,
    overX: document.documentElement.scrollWidth - innerWidth,
    overY: document.documentElement.scrollHeight - innerHeight,
    area: main ? inside(main) : { left: 0, top: 0, right: innerWidth, bottom: innerHeight },
    explanation: rect(part('explanation')),
    form: rect(part('form')),
    heading: rect(part('explanation').querySelector('h1, h2')),
    fields: [...part('form').querySelectorAll('input, button')].map(rect),
    texts: [...document.querySelectorAll('[data-gds-entry-body] > *')].map(rect),
  };
})()`;
// Answers every media query of a script with no, so only the stylesheet can place the parts.
const FROZEN = `if (location.search.includes('frozen')) window.matchMedia = (media) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });`;
// A headless browser has no mouse, which panning with the wheel asks for.
const MOUSE = `if (location.search.includes('pan')) { const ask = window.matchMedia.bind(window); window.matchMedia = (media) => ask(media === '(pointer: fine)' ? 'all' : media); }`;
const near = (a, b) => Math.abs(a - b) <= 1;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `${FROZEN}\n${MOUSE}` });

  const resize = async ({ width, height, touch = true }, pause = 400) => {
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: touch });
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
    await wait(pause);
  };
  const open = async (query, size, ready = '[data-gds-adaptive-nav]') => {
    await resize(size, 0);
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?${query}` });
    await wait(100);
    if (!await waitForCondition(client, `document.querySelector('${ready}')`, { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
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

  const desktop = SIZES.at(-1);
  // A page of sections: the choice on top on `stack`, beside the cards otherwise, and cards in every
  // column that fits.
  const CARD_COLUMNS = { 390: 1, 844: 2, 667: 1, 820: 2, 1180: 3, 1440: 4 };
  const sectioned = (label, state, size) => {
    if (size.layout !== 'stack') return filled(label, state, { ...size, panes: ['list', 'content'] });
    const [list, content] = state.panes;
    check(label, state.panes.length === 2 && content?.name === 'content', `shows ${state.panes.map((pane) => pane.name)}, not the sections above the content`);
    if (!content) return undefined;
    check(label, near(list.box.top, state.header.bottom) && near(list.box.bottom, content.box.top) && near(content.box.bottom, state.nav.top), `the sections end at ${list.box.bottom}px, the content runs from ${content.box.top}px to ${content.box.bottom}px`);
    check(label, [list, content].every((pane) => near(pane.box.width, state.width)), 'a part does not use the width');
    return check(label, state.overY <= 0 && state.overX <= 0, 'the page is larger than the screen');
  };
  for (const size of SIZES) {
    for (const extra of ['', '&frozen', '&locale=he&scheme=dark']) {
      const label = `${size.name}, sections${extra}`;
      await open(`screen=settings&section=help${extra}`, size);
      sectioned(label, await probe(), { ...size, rtl: extra.includes('he') });
      const cards = await run(SECTIONS);
      check(label, cards.columns === CARD_COLUMNS[size.width], `shows ${cards.columns} columns of cards, not ${CARD_COLUMNS[size.width]}`);
      check(label, near(cards.used, cards.room), `the cards use ${cards.used}px of ${cards.room}px`);
      check(label, cards.tabShown, 'the current section is scrolled out of the list');
    }
    const label = `${size.name}, switching sections`;
    const { width } = await run(SECTIONS);
    for (const id of ['privacy', 'language', 'devices', 'notifications', 'help']) {
      await run("document.querySelector('[data-gds-pane=\"content\"]').scrollTop = 200");
      await run(`document.querySelector('[href="#${id}"] span').click()`);
      await wait(80);
      const cards = await run(SECTIONS);
      check(label, near(cards.width, width), `the content is ${cards.width}px wide for ${id}, it was ${width}px`);
      check(label, near(cards.used, cards.room), `the cards of ${id} use ${cards.used}px of ${cards.room}px`);
      check(label, cards.top === 0, `${id} opens ${cards.top}px down`);
      check(label, cards.tabShown, `${id} is scrolled out of the list`);
    }
    await open('screen=settings&section=help&enlarged', size);
    const large = await probe();
    check(`${size.name}, sections, enlarged text`, large.overX <= 0 && large.panes.every((pane) => pane.over <= 0), 'something is wider than its place');
    check(`${size.name}, sections, enlarged text`, large.panes.map((pane) => pane.name).join() === 'list,content', `shows ${large.panes.map((pane) => pane.name)}`);
    await open('screen=settings&info&view=info', size);
    const about = await probe();
    const expected = { stack: 'info', split: 'list,info', full: 'list,content,info' }[size.layout];
    check(`${size.name}, sections, information`, about.panes.map((pane) => pane.name).join() === expected, `shows ${about.panes.map((pane) => pane.name)}, not ${expected}`);
  }
  await open('screen=settings&section=help', SIZES[1]);
  await resize(SIZES[0]);
  check('sections, turned upright', (await run(SECTIONS)).tabShown, 'the current section is scrolled out of the list');

  // An explanation and its form: one above the other on `stack`, side by side otherwise, to every edge.
  const entered = (label, state, { layout, rtl = false }) => {
    const { area, explanation, form } = state;
    check(label, state.overX <= 0, `the page is ${state.overX}px wider than the screen`);
    if (layout === 'stack') {
      check(label, near(explanation.top, area.top) && near(form.top, explanation.bottom) && form.bottom >= area.bottom - 1, `the explanation runs to ${explanation.bottom}px, the form from ${form.top}px to ${form.bottom}px`);
      check(label, [explanation, form].every((part) => near(part.left, area.left) && near(part.right, area.right)), 'a part does not use the width');
    } else {
      const [first, second] = rtl ? [form, explanation] : [explanation, form];
      check(label, near(first.left, area.left) && near(second.left, first.right) && near(second.right, area.right), `the parts run from ${first.left}px to ${first.right}px and from ${second.left}px to ${second.right}px`);
      check(label, [first, second].every((part) => near(part.top, area.top) && part.bottom >= area.bottom - 1), 'a part does not use the height');
    }
  };
  for (const size of SIZES) {
    for (const [name, query] of Object.entries({ 'sign-in': 'screen=signin', questionnaire: 'screen=questions', 'questionnaire in a shell': 'screen=questions&shell' })) {
      for (const extra of ['', '&frozen', '&locale=he&scheme=dark']) {
        const label = `${size.name}, ${name}${extra}`;
        await open(`${query}${extra}`, size, '[data-gds-entry]');
        const state = await run(ENTRY);
        entered(label, state, { ...size, rtl: extra.includes('he') });
        if (query.includes('shell')) continue;
        check(label, state.overY <= 0 && state.fields.every((field) => field.bottom <= state.height), `the form does not fit: the page scrolls by ${state.overY}px`);
      }
      await open(`${query}&enlarged`, size, '[data-gds-entry]');
      const large = await run(ENTRY);
      check(`${size.name}, ${name}, enlarged text`, large.overX <= 0 && large.fields.every((field) => field.left >= 0 && (field.right <= size.width || name !== 'sign-in')), 'something is wider than the screen');
      check(`${size.name}, ${name}, enlarged text`, large.explanation.top <= large.form.top && large.explanation.left <= large.form.left, 'the form comes before its explanation');
    }
    await open('screen=signin', size, '[data-gds-entry]');
    await run("for (const [side, value] of Object.entries({ left: '47px', right: '47px', top: '30px', bottom: '21px' })) document.documentElement.style.setProperty(`--gds-safe-area-inset-${side}`, value)");
    await wait(150);
    const inset = await run(ENTRY);
    entered(`${size.name}, sign-in, safe areas`, inset, size);
    check(`${size.name}, sign-in, safe areas`, inset.texts.every((text) => text.left >= 47 && text.right <= size.width - 47 && text.top >= 30 && text.bottom <= size.height - 21), 'text or a field is under a safe area');
  }
  await open('screen=questions&fields=30', desktop, '[data-gds-entry]');
  await run('scrollTo(0, 1e6)');
  await wait(100);
  const long = await run(ENTRY);
  check('a long form', long.overY > 0 && long.heading.top >= 0 && long.heading.bottom <= long.height, `the explanation is at ${long.heading.top}px when the page is at its end`);

  // Each pane scrolls on its own.
  const scrollTo = (name, top) => run(`(() => { const pane = document.querySelector('[data-gds-pane="${name}"]'); (pane.querySelector('[data-gds-anchored-scroll]') ?? pane).scrollTop = ${top}; })()`);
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

  for (const size of [SIZES[0], SIZES[1], SIZES[5]]) {
    for (const [query, ready, expected] of [
      ['screen=settings&section=devices', undefined, 'Skip to main c|Messages, 99+ new|Tasks, 3 new|Projects|Settings|Sections|Profile|Notifications|Privacy|Devices|Language|Billing|Help|Settings|Change'],
      ['screen=signin', '[data-gds-entry]', 'Skip to main c|English|Email|Password|Continue'],
      ['screen=questions', '[data-gds-entry]', 'About you|Your goals|Your week|Answer 1|Answer 2|Save & Next'],
    ]) {
      await open(query, size, ready);
      const stops = [];
      for (let step = 0; step < expected.split('|').length; step += 1) {
        await key('Tab');
        stops.push(await run("document.activeElement.getAttribute('aria-label') ?? document.activeElement.labels?.[0]?.textContent ?? document.activeElement.textContent.slice(0, 14)"));
      }
      check(`${size.name}, ${query}, focus order`, stops.map((stop) => stop || 'Password').join('|') === expected, stops.join(' > '));
    }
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

  // A board shows as many whole columns as are readable, filled to both edges; the rest is a scroll away.
  const BOARD = `(() => {
    const board = document.querySelector('[data-gds-kanban-orientation]');
    const viewport = board.querySelector('.mantine-ScrollArea-viewport');
    const style = getComputedStyle(viewport);
    const area = viewport.getBoundingClientRect();
    const rtl = style.direction === 'rtl';
    const start = area.left + parseFloat(style.paddingLeft);
    const end = area.right - parseFloat(style.paddingRight);
    const columns = [...board.querySelectorAll('[data-gds-kanban-column]')].map((column) => {
      const rect = column.getBoundingClientRect();
      return { left: rect.left - start, right: end - rect.right, shown: (Math.min(rect.right, area.right) - Math.max(rect.left, area.left)) / rect.width, folded: column.hasAttribute('data-gds-kanban-column-collapsed') };
    });
    const visible = columns.filter((column) => column.shown > 0.01);
    const text = board.querySelector('[data-gds-kanban-item-title]').getBoundingClientRect().width / parseFloat(getComputedStyle(document.documentElement).fontSize);
    const bar = board.querySelector('.mantine-ScrollArea-scrollbar[data-orientation="horizontal"]')?.getBoundingClientRect();
    return {
      count: visible.length,
      first: columns.indexOf(visible[0]),
      cut: visible.filter((column) => column.shown < 0.995).length,
      before: Math.min(...visible.map((column) => (rtl ? column.right : column.left))),
      after: Math.min(...visible.map((column) => (rtl ? column.left : column.right))),
      text,
      bar: bar?.height > 0 ? { bottom: bar.bottom, height: bar.height } : null,
      folded: visible.filter((column) => column.folded).length,
    };
  })()`;
  const whole = (label, state, count) => {
    check(label, state.count === count, `shows ${state.count} columns, not ${count}`);
    check(label, state.cut === 0, `${state.cut} columns are cut off`);
    check(label, near(state.before, 0) && near(state.after, 0), `${state.before}px are unused before the columns and ${state.after}px after them`);
    check(label, state.text >= 6, `a card title is ${state.text}rem wide`);
  };
  const boardSizes = [
    { name: 'smallest phone sideways', width: 568, height: 320, shown: 2, enlarged: 1 },
    { name: 'short phone sideways', width: 640, height: 360, shown: 3, enlarged: 1 },
    { ...SIZES[2], shown: 3, enlarged: 1 },
    { ...SIZES[1], shown: 4, enlarged: 1 },
    { ...SIZES[3], shown: 4, enlarged: 1 },
    { ...SIZES[4], shown: 3, enlarged: 1 },
    { ...SIZES[5], shown: 4, enlarged: 2 },
  ];
  for (const size of boardSizes) {
    for (const columns of [3, 4, 5]) {
      for (const options of ['', '&drag&fold', '&fill&drag&fold', '&locale=he']) {
        await open(`screen=board&columns=${columns}${options}`, size);
        const state = await run(BOARD);
        const label = `${size.name}, ${columns} columns${options}`;
        whole(label, state, Math.min(columns, size.shown));
        check(label, Boolean(state.bar) === (columns > size.shown), 'the horizontal scrollbar shows without need, or is missing');
        if (options.includes('fill') && state.bar) check(label, state.bar.bottom <= size.height, `the scrollbar ends at ${state.bar.bottom}px, under the screen`);
      }
      await open(`screen=board&columns=${columns}&enlarged`, size);
      whole(`${size.name}, ${columns} columns, enlarged text`, await run(BOARD), Math.min(columns, size.enlarged));
    }
  }

  // Scrolling stops at a column, and reaches the last one.
  const small = boardSizes[0];
  const viewport = "document.querySelector('[data-gds-kanban-orientation] .mantine-ScrollArea-viewport')";
  for (const [locale, sign] of [['en', 1], ['he', -1]]) {
    await open(`screen=board&columns=5&fill&locale=${locale}`, small);
    for (const [by, first] of [[150, 1], [9999, 3]]) {
      await run(`${viewport}.scrollBy({ left: ${sign * by}, behavior: 'instant' })`);
      await wait(400);
      const state = await run(BOARD);
      whole(`scrolled by ${by}px, ${locale}`, state, 2);
      check(`scrolled by ${by}px, ${locale}`, state.first === first, `the first column on screen is ${state.first + 1}, not ${first + 1}`);
    }
  }

  // The wheel over a header pans by less than a column at a time, and rests at a column.
  await open('screen=board&columns=5&fill&pan', { ...small, touch: false });
  const header = await run("(() => { const box = document.querySelector('[data-gds-kanban-column-header]').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + 8 }; })()");
  for (let step = 0; step < 3; step += 1) {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...header, deltaX: 0, deltaY: 60 });
    await wait(40);
  }
  await wait(700);
  const panned = await run(BOARD);
  whole('wheel over a header', panned, 2);
  check('wheel over a header', panned.first === 1, `the first column on screen is ${panned.first + 1}, not 2`);

  // A folded column is a strip, and its room goes to the others.
  await open('screen=board&columns=3&fold', small);
  await run("document.querySelector('[data-gds-kanban-column-toggle]').click()");
  await wait(300);
  const folded = await run(BOARD);
  whole('a folded column', folded, 3);
  check('a folded column', folded.folded === 1, `${folded.folded} columns are folded`);

  // Wherever a folded column sits on a board that overflows, every place scrolling stops at shows whole columns.
  for (const [size, options] of [[small, ''], [small, '&locale=he'], [small, '&enlarged'], [boardSizes[2], ''], [boardSizes[5], '']]) {
    for (const fold of [[0], [2], [4], [0, 1], [1, 3]]) {
      const label = `${size.name}${options}, column ${fold.map((index) => index + 1).join(' and ')} of 5 folded`;
      await open(`screen=board&columns=5&fill&fold${options}`, size);
      for (const index of fold) await run(`document.querySelectorAll('[data-gds-kanban-column-toggle]')[${index}].click()`);
      await wait(300);
      const end = await run(`${viewport}.scrollWidth - ${viewport}.clientWidth`);
      const seen = new Set();
      for (let to = 0; to < end + 90; to += 90) {
        await run(`${viewport}.scrollTo({ left: ${options.includes('he') ? -to : to}, behavior: 'instant' })`);
        await wait(120);
        const state = await run(BOARD);
        check(`${label}, scrolled to ${to}px`, state.cut === 0, `${state.cut} columns are cut off`);
        check(`${label}, scrolled to ${to}px`, near(state.before, 0) && near(state.after, 0), `${state.before}px are unused before the columns and ${state.after}px after them`);
        for (let index = state.first; index < state.first + state.count; index += 1) seen.add(index);
      }
      check(label, end > 0 && seen.size === 5, `scrolling by up to ${end}px shows ${seen.size} of 5 columns`);
    }
  }

  // A keyboard drag goes on to a column that was off screen, and the board rests at a column after it.
  await open('screen=board&columns=5&fill&drag', small);
  const cards = (column) => run(`document.querySelectorAll('[data-gds-kanban-column]')[${column}].querySelectorAll('[data-gds-kanban-card]').length`);
  const press = async (name, keyCode) => {
    for (const type of ['keyDown', 'keyUp']) await client.send('Input.dispatchKeyEvent', { type, key: name === 'Space' ? ' ' : name, code: name, windowsVirtualKeyCode: keyCode, ...(name === 'Space' && type === 'keyDown' ? { text: ' ' } : undefined) });
    await wait(400);
  };
  await run("document.querySelectorAll('[data-gds-kanban-column]')[1].querySelector('[data-gds-kanban-drag-handle]').focus()");
  await press('Space', 32);
  await press('ArrowRight', 39);
  await press('ArrowRight', 39);
  await press('Space', 32);
  await wait(300);
  check('keyboard drag', await cards(1) === 5 && await cards(3) === 7, `the columns hold ${await cards(1)} and ${await cards(3)} cards, not 5 and 7`);
  const dropped = await run(BOARD);
  whole('keyboard drag', dropped, 2);
  check('keyboard drag', dropped.first > 1, `the first column on screen is ${dropped.first + 1}, so the card is off screen`);

  // A pointer drag held at the edge scrolls on and drops in the column it reaches.
  await open('screen=board&columns=5&fill&drag', { ...small, touch: false });
  const grip = await run("(() => { const box = document.querySelector('[data-gds-kanban-drag-handle]').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()");
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...grip, button: 'left', clickCount: 1 });
  for (let x = grip.x; x < small.width - 30; x += 40) {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: grip.y, button: 'left', buttons: 1 });
    await wait(30);
  }
  await waitForCondition(client, `${viewport}.scrollLeft > 300`, { timeout: 5000 });
  const held = { x: small.width - 150, y: grip.y };
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...held, button: 'left', buttons: 1 });
  await wait(300);
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...held, button: 'left', clickCount: 1 });
  await wait(500);
  const counts = await Promise.all([0, 1, 2, 3, 4].map(cards));
  check('pointer drag', counts[0] === 5 && counts.slice(2).includes(7), `the columns hold ${counts} cards, so none reached a column that was off screen`);
  whole('pointer drag', await run(BOARD), 2);

  // A touch drag does the same: to the next column, and held at the edge to one that was off screen.
  const touch = (type, point) => client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
  for (const far of [false, true]) {
    await open('screen=board&columns=5&fill&drag', small);
    const from = await run("(() => { const box = document.querySelector('[data-gds-kanban-drag-handle]').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()");
    await touch('touchStart', from);
    for (let x = from.x; x < small.width - (far ? 30 : 150); x += 40) {
      await touch('touchMove', { x, y: from.y });
      await wait(30);
    }
    if (far) await waitForCondition(client, `${viewport}.scrollLeft > 300`, { timeout: 5000 });
    await touch('touchMove', { x: small.width - 150, y: from.y });
    await wait(300);
    await touch('touchEnd');
    await wait(500);
    const held = await Promise.all([0, 1, 2, 3, 4].map(cards));
    const label = far ? 'touch drag to a column off screen' : 'touch drag';
    check(label, held[0] === 5 && held.slice(far ? 2 : 1, far ? 5 : 2).includes(7), `the columns hold ${held} cards`);
    whole(label, await run(BOARD), 2);
  }

  // Upright, a phone stacks the columns.
  await open('screen=board&columns=5', SIZES[0]);
  check('phone upright, board', await run("document.querySelector('[data-gds-kanban-orientation]').dataset.gdsKanbanOrientation === 'stacked' && !document.querySelector('[data-gds-kanban-column-sizing]')"), 'the columns are not stacked');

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
