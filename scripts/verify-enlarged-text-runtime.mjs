// With enlarged text every header action stays on screen, a filled side panel layout keeps its
// height, and the context switcher keeps its name on one line. With `safeAreaSides="camera"` only
// the camera side of a phone held sideways keeps its inset.
//
// A page with a sidebar and a rail keeps a readable line: both fold away until the text has room.
//
// Builds scripts/fixtures/enlarged-text from the built packages and checks it in Chrome at phone
// and desktop sizes, with text at 100, 150 and 200%, left to right in light and right to left in
// dark. Insets and rotation are emulated: this does not show what a real phone reports.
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

const PORT = Number(process.env.GDS_ENLARGED_TEXT_PORT ?? 4194);
const outDir = mkdtempSync(join(tmpdir(), 'gds-enlarged-text-'));
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/enlarged-text'),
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
  tmpPrefix: 'gds-enlarged-text-chrome-',
  portBase: 9990,
  portRange: 80,
  windowSize: '390,844',
  verificationLabel: 'enlarged-text',
});
const failures = [];
let checks = 0;
const check = (label, passed, detail) => {
  checks += 1;
  if (!passed) failures.push(`${label}: ${detail}`);
};

// WCAG 2.5.5 target size, the floor of the md control height.
const TARGET = 44;
const VIEWPORTS = [[320, 568], [390, 844], [844, 390], [1280, 800]];
const TEXT_SIZES = [100, 150, 200];
const DIRECTIONS = [{ name: 'light', query: '' }, { name: 'dark, right to left', query: '&rtl&dark' }];

const HEADER = `(() => {
  const header = document.querySelector('header');
  const box = header.getBoundingClientRect();
  const row = header.querySelector('.gds-shell-header-content');
  const controls = [...header.querySelectorAll('button, input')].filter((node) => node.checkVisibility({ visibilityProperty: true }));
  const boxes = controls.map((node) => node.getBoundingClientRect());
  const name = (node) => node.getAttribute('aria-label') ?? node.textContent;
  const inside = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5;
  const context = header.querySelector('[data-gds-context-name]');
  let contextLines = 0;
  if (context) {
    const range = document.createRange();
    range.selectNodeContents(context);
    contextLines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  }
  const clipped = [...header.querySelectorAll('*')].filter((node) => !node.closest('[data-gds-context-switcher]')
    && [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
    && node.getBoundingClientRect().width > 1 && getComputedStyle(node).overflow !== 'visible'
    && (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)).map((node) => node.textContent);
  return {
    out: controls.filter((node, index) => !inside(boxes[index])).map(name),
    covered: controls.filter((node, index) => {
      const r = boxes[index];
      const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      return !hit || !(node.contains(hit) || hit.contains(node));
    }).map(name),
    overlapping: boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(() => name(controls[i]))),
    small: controls.filter((node, index) => node.dataset.probe && node.tagName === 'BUTTON' && Math.min(boxes[index].width, boxes[index].height) < ${TARGET}).map(name),
    probes: header.querySelectorAll('[data-probe]').length,
    scrolls: row.scrollWidth - row.clientWidth,
    clipped,
    pageScrollsSideways: document.documentElement.scrollWidth - innerWidth,
    contentTop: document.querySelector('main p').getBoundingClientRect().top - box.bottom,
    height: box.height,
    fixed: getComputedStyle(header).position === 'fixed',
    contextLines,
    contextWidth: context?.getBoundingClientRect().width,
    count: header.querySelector('[data-gds-context-total] [data-gds-count-badge]')?.textContent.trim(),
  };
})()`;

const PANEL = `(() => {
  const layout = document.querySelector('[data-gds-side-panel-layout]').getBoundingClientRect();
  const field = document.querySelector('main textarea').getBoundingClientRect();
  const docked = document.querySelector('[data-gds-side-panel-docked]')?.getBoundingClientRect();
  return {
    page: document.documentElement.scrollHeight - innerHeight,
    bottom: layout.bottom - innerHeight,
    field: field.bottom - innerHeight,
    fieldWidth: field.width,
    docked: docked ? { share: docked.width / layout.width, bottom: docked.bottom - innerHeight } : null,
  };
})()`;

// Least width of the running text, in its own size: about 18 characters on a phone, 30 beside a column.
const LINE = { phone: 9, wide: 15 };
const COLUMNS = `(() => {
  const text = document.querySelector('article p');
  const toggle = document.querySelector('header button[aria-expanded]');
  const nav = document.querySelector('nav.mantine-AppShell-navbar')?.getBoundingClientRect();
  return {
    line: Math.min(...[...document.querySelectorAll('article p')].filter((node) => node.checkVisibility()).map((node) => node.getBoundingClientRect().width)) / parseFloat(getComputedStyle(text).fontSize),
    sidebar: Boolean(nav && nav.width && nav.left < innerWidth && nav.right > 0),
    toggle: Boolean(toggle?.checkVisibility()),
    contents: [...document.querySelectorAll('[data-gds-page-contents]')].filter((node) => node.checkVisibility()).length,
    pageScrollsSideways: document.documentElement.scrollWidth - innerWidth,
  };
})()`;

const SIDES = `(() => {
  const probes = [...document.querySelectorAll('header button, main p')].filter((node) => node.checkVisibility());
  const boxes = probes.map((node) => node.getBoundingClientRect());
  return {
    left: Math.min(...boxes.map((r) => r.left)),
    right: innerWidth - Math.max(...boxes.map((r) => r.right)),
    mark: document.documentElement.getAttribute('data-gds-safe-area-camera'),
  };
})()`;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');

  const viewport = (width, height, angle = 0) => client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
    screenOrientation: { type: angle === 0 ? 'portraitPrimary' : angle === 90 ? 'landscapePrimary' : 'landscapeSecondary', angle },
  });
  const insets = (values) => client.send('Emulation.setSafeAreaInsetsOverride', { insets: values });
  const open = async (query) => {
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?${query}` });
    await wait(80);
    if (!await waitForCondition(client, `location.search === '?${query}' && document.querySelector('main') && document.fonts.status === 'loaded'`, { timeout: 15000 })) throw new Error(`${query}: the page did not become ready`);
    await wait(250);
  };

  for (const [width, height] of VIEWPORTS) {
    await viewport(width, height);
    for (const size of TEXT_SIZES) {
      for (const direction of DIRECTIONS) {
        for (const screen of ['discovery', 'own', 'admin', 'docs', 'public']) {
          const label = `${screen} header at ${width}x${height}, text ${size}%, ${direction.name}`;
          await open(`screen=${screen}&size=${size}${direction.query}`);
          const state = await evaluate(client, HEADER);
          check(label, state.probes >= 4, `${state.probes} probes found`);
          // At 100% the header stays on one row, which holds this many controls from 390px.
          if (size > 100 || width >= 390) {
            check(label, state.out.length === 0, `not in view: ${state.out.join(', ')}`);
            check(label, state.covered.length === 0, `cannot be pressed: ${state.covered.join(', ')}`);
            check(label, state.overlapping.length === 0, `overlap another control: ${state.overlapping.join(', ')}`);
          }
          check(label, state.small.length === 0, `smaller than ${TARGET}px: ${state.small.join(', ')}`);
          check(label, state.pageScrollsSideways <= 0, `the page scrolls sideways by ${state.pageScrollsSideways}px`);
          check(label, state.contentTop >= 0, `the content starts ${-state.contentTop}px under the header`);
          if (size > 100) {
            check(label, state.scrolls <= 0, `the header scrolls sideways by ${state.scrolls}px`);
            check(label, state.clipped.length === 0, `text cut off: ${state.clipped.join(' / ')}`);
            check(label, !state.fixed || state.height <= height / 2, `${state.height}px stay on screen`);
          }
          if (screen === 'discovery' && width < 1200) {
            check(label, state.contextLines === 1, `the name of the context takes ${state.contextLines} lines`);
            if (size > 100) check(label, state.contextWidth >= TARGET, `the name of the context has ${state.contextWidth}px`);
            check(label, state.count === '12', `the unread count is ${state.count}`);
          }
        }
      }
    }
  }

  // A header too tall to stay on screen scrolls away, and leaves the open navigation the screen.
  await viewport(320, 568);
  await open('screen=admin&size=200');
  await evaluate(client, 'window.scrollTo(0, document.documentElement.scrollHeight)');
  await wait(150);
  check('tall header', await evaluate(client, "document.querySelector('header').getBoundingClientRect().bottom <= 0"), 'it stays on screen while the page scrolls');
  await evaluate(client, 'window.scrollTo(0, 0)');
  await evaluate(client, "document.querySelector('header button[aria-expanded]').click()");
  await wait(500);
  const navigation = await evaluate(client, `(() => {
    const nav = document.querySelector('[data-gds-mobile-navbar-open]').getBoundingClientRect();
    const toggle = document.querySelector('header button[aria-expanded]').getBoundingClientRect();
    return { height: nav.height, bottom: nav.bottom, toggle: toggle.top >= 0 && toggle.bottom <= nav.top + 1 };
  })()`);
  check('tall header, navigation open', navigation.height >= 568 / 2, `the navigation has ${navigation.height}px`);
  check('tall header, navigation open', navigation.toggle, 'its toggle is not above it');
  // Wide enough at twice the text size for the sidebar to stand beside the content.
  await viewport(1600, 300);
  await open('screen=admin&size=200');
  const beside = await evaluate(client, `(() => {
    const nav = document.querySelector('nav').getBoundingClientRect();
    return { height: nav.height, below: nav.top - document.querySelector('header').getBoundingClientRect().bottom };
  })()`);
  check('tall header, sidebar', beside.height >= 300 && Math.abs(beside.below) <= 1, `the sidebar has ${beside.height}px, ${beside.below}px below the header`);

  for (const width of [375, 1280, 1440, 1920]) {
    await viewport(width, 900);
    for (const size of TEXT_SIZES) {
      for (const direction of DIRECTIONS) {
        const label = `page with a sidebar and a rail at ${width}px, text ${size}%, ${direction.name}`;
        await open(`screen=guide&size=${size}${direction.query}`);
        const state = await evaluate(client, COLUMNS);
        const least = width < 768 ? LINE.phone : LINE.wide;
        check(label, state.line >= least, `a line of text is ${state.line} times its size wide, less than ${least}`);
        check(label, state.sidebar !== state.toggle, state.toggle ? 'the sidebar and its toggle both show' : 'neither the sidebar nor its toggle shows');
        check(label, state.contents === 1, `${state.contents} lists of the sections show`);
        check(label, state.pageScrollsSideways <= 0, `the page scrolls sideways by ${state.pageScrollsSideways}px`);
        if (state.toggle) {
          await evaluate(client, "document.querySelector('header button[aria-expanded]').click()");
          await wait(400);
          check(label, (await evaluate(client, COLUMNS)).sidebar, 'the toggle does not open the navigation');
        }
      }
    }
  }

  for (const [width, height] of VIEWPORTS) {
    await viewport(width, height);
    for (const size of TEXT_SIZES) {
      for (const direction of DIRECTIONS) {
        const label = `filled panel layout at ${width}x${height}, text ${size}%, ${direction.name}`;
        await open(`screen=panel&size=${size}${direction.query}`);
        const state = await evaluate(client, PANEL);
        check(label, state.page <= 1, `the page scrolls by ${state.page}px`);
        check(label, state.bottom <= 1 && state.field <= 1, `the message box ends ${state.field}px below the screen`);
      }
    }
  }
  await viewport(700, 844);
  await open('screen=panel&size=200&open&dock=xs');
  const docked = await evaluate(client, PANEL);
  check('docked panel', docked.docked && docked.docked.share <= 0.51 && docked.docked.bottom <= 1, `takes ${JSON.stringify(docked.docked)} of the layout`);
  check('docked panel', docked.page <= 1 && docked.field <= 1, `the message box ends ${docked.field}px below the screen`);

  const INSET = 59;
  const clear = (value) => value >= INSET - 1;
  for (const direction of DIRECTIONS) {
    const at = (sides) => open(`screen=discovery${sides}${direction.query}`);
    await insets({ left: INSET, right: INSET, bottom: 21 });
    await viewport(844, 390, 90);
    await at('');
    const both = await evaluate(client, SIDES);
    check(`both sides, ${direction.name}`, clear(both.left) && clear(both.right) && both.mark === null, JSON.stringify(both));
    await at('&sides=camera');
    const left = await evaluate(client, SIDES);
    check(`camera on the left, ${direction.name}`, clear(left.left) && !clear(left.right) && left.right > 0, JSON.stringify(left));
    // Turned over without a reload: the size of the screen stays the same.
    await viewport(844, 390, 270);
    await wait(700);
    const right = await evaluate(client, SIDES);
    check(`camera on the right, ${direction.name}`, clear(right.right) && !clear(right.left) && right.left > 0, JSON.stringify(right));
    await insets({ left: INSET, right: 20 });
    await at('&sides=camera');
    const unequal = await evaluate(client, SIDES);
    check(`unequal insets, ${direction.name}`, clear(unequal.left) && unequal.right >= 19 && unequal.mark === null, JSON.stringify(unequal));
    await insets({ top: INSET, bottom: 34 });
    await viewport(390, 844);
    await at('&sides=camera');
    check(`upright, ${direction.name}`, (await evaluate(client, SIDES)).mark === null, 'a side is marked');
  }

  await client.close();
} finally {
  await session.close();
  await new Promise((closed) => server.httpServer.close(closed));
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error('GDS enlarged-text runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`GDS enlarged-text runtime verification passed (${checks} checks).`);
process.exit(0);
