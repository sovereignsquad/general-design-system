// The public surfaces of an app that brings its own brand theme (#1324). Checked in Chrome.
//
// Builds scripts/fixtures/consumer-theme from the built packages. For the default lane, brands
// from every `createBrandTheme` form and `createPublicBrandTheme`, and every preset, in light and
// dark, on a phone and a desktop, it fails when:
//
// - a brand's `page` colour is not the colour painted behind the app;
// - the filled `EditorialHero` action does not have the fill and label of a filled `Button`;
// - the `FeatureBand` icon and step do not carry a tint of that fill;
// - the selected `FilterChipGroup` chip, or its neighbour, has a label below 4.5:1;
// - a filled button with a measured label colour is below 4.5:1 under the pointer;
// - a short `ProductCard` status is cut off, or the card overflows; the description does not have the whole
//   width of the card, or the band or rule of its header stops before the edges of the card (#1360);
// - a grid in the poster hero has no usable width, the fields of a form have different corners, or a short
//   label stands away from the icon of its button (#1360);
// - a long word runs out of its column in the facts band;
// - a drawn product pack has no usable width;
// - the poster badge, the product art ground or the page band does not take the colour a theme sets for it, or the
//   badge text is below 4.5:1 on it;
// - the title row and the content of a drawer have different colours;
// - with reduced motion and a phone's safe area, the skip link shows without the focus, or is out
//   of view or under the safe area with it;
// - on a storefront page (#1348): a word breaks in a consent button that could be wider, or the two are not equally wide;
//   the actions of cards in a row are not level, or edge media leaves a gap; the brand line of a drawn
//   pack breaks or leaves the front of the pack; a badge without an outline has one; the page band or
//   the inverse footer does not reach both sides of the window, moves its content off the edges of the
//   shell, or has text below 4.5:1; the footer ends above the bottom of a short page; a section
//   heading does not take the size and line height of the theme.
//
// Needs the packages built first (npm run build).
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build, preview } from 'vite';
import { createCdpClient, evaluate, launchBrowser, waitForCondition } from './lib/browser-runtime.mjs';

const ROOT = process.cwd();
for (const name of ['gds-theme', 'gds-core']) {
  const entry = join(ROOT, `packages/${name}/dist/client.mjs`);
  if (!existsSync(entry)) {
    console.error(`${entry} is missing; run npm run build first.`);
    process.exit(1);
  }
}

// The React plugin is the reference site's dependency.
const playground = createRequire(join(ROOT, 'apps/playground/package.json'));
const { default: react } = await import(pathToFileURL(playground.resolve('@vitejs/plugin-react')).href);

const PORT = Number(process.env.GDS_CONSUMER_THEME_PORT ?? 4191);
const SAFE_AREA_TOP = 62;
const outDir = mkdtempSync(join(tmpdir(), 'gds-consumer-theme-'));
const config = {
  configFile: false,
  root: join(ROOT, 'scripts/fixtures/consumer-theme'),
  base: '/',
  logLevel: 'warn',
  resolve: { dedupe: ['react', 'react-dom', '@mantine/core', '@mantine/hooks'] },
  plugins: [react()],
  // The fixture is one bundle of every shell; its size is not a shipped budget.
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
};
await build(config);
const server = await preview(config);

const HELPERS = `
  const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const flatten = (...colors) => {
    context.clearRect(0, 0, 1, 1);
    for (const color of colors) { context.fillStyle = '#000'; context.fillStyle = color; context.fillRect(0, 0, 1, 1); }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  // Colours of every ancestor from the root down, painted over white.
  const paints = (element) => element ? [...paints(element.parentElement), getComputedStyle(element).backgroundColor] : ['#fff'];
  const resolve = (value) => {
    const span = document.querySelector('[data-gds-provider-scope]').appendChild(document.createElement('span'));
    span.style.color = value;
    const color = getComputedStyle(span).color;
    span.remove();
    return color;
  };
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
  const probe = (name) => document.querySelector('[data-probe="' + name + '"]');
  const labelRatio = (element) => contrast(flatten(...paints(element), getComputedStyle(element).color), flatten(...paints(element)));
`;

const MEASURE = (page, own) => `(() => {
  ${HELPERS}
  const problems = [];
  const page = ${JSON.stringify(page)};
  if (page) {
    for (const selector of ['body', '[data-gds-provider-scope]']) {
      const seen = getComputedStyle(document.querySelector(selector)).backgroundColor;
      if (!near(flatten(seen), flatten(page))) problems.push(selector + ' is painted ' + seen + ', the brand page is ' + page);
    }
  }
  const reference = getComputedStyle(probe('buttons').querySelector('[data-reference]'));
  const fill = reference.backgroundColor;
  // A preset paints its primary; a theme without one paints Mantine's.
  const primary = document.documentElement.hasAttribute('data-gds-theme-preset') ? 'var(--gds-vibe-primary)' : 'var(--mantine-primary-color-filled)';
  const actions = [...probe('hero').querySelectorAll('a, button')];
  if (actions.length !== 3) problems.push('expected 3 hero actions, found ' + actions.length);
  for (const action of [actions[0], actions[2]]) {
    const seen = getComputedStyle(action);
    if (seen.backgroundColor !== fill || seen.backgroundImage !== reference.backgroundImage || seen.color !== reference.color) problems.push('hero action "' + action.textContent + '" is ' + seen.color + ' on ' + seen.backgroundColor + ', a filled button is ' + reference.color + ' on ' + fill);
  }
  if (labelRatio(actions[1]) < 4.5) problems.push('second hero action has a label at ' + labelRatio(actions[1]).toFixed(2) + ':1');
  const tint = (weight) => flatten('#fff', resolve('color-mix(in srgb, ' + primary + ' ' + weight + ', var(--gds-bg-card))'));
  const marks = { icon: probe('features').querySelector('.mantine-ThemeIcon-root'), step: [...probe('features').querySelectorAll('p')].find((node) => node.textContent === 'Step 1') };
  for (const [name, mark] of Object.entries(marks)) {
    const seen = getComputedStyle(mark).backgroundColor;
    const expected = tint(document.documentElement.getAttribute('data-mantine-color-scheme') === 'dark' ? '15%' : '10%');
    if (!near(flatten(...paints(mark)), expected)) problems.push('feature ' + name + ' is ' + seen + ', expected a tint of ' + primary);
    if (labelRatio(mark) < 4.5) problems.push('feature ' + name + ' has a label at ' + labelRatio(mark).toFixed(2) + ':1');
  }
  for (const chip of probe('chips').querySelectorAll('[role="radio"]')) {
    const ratio = labelRatio(chip);
    if (ratio < 4.5) problems.push('filter chip "' + chip.textContent + '" has a label at ' + ratio.toFixed(2) + ':1');
  }
  const status = probe('product').querySelector('.mantine-Badge-label');
  if (status.scrollWidth > status.clientWidth) problems.push('product status is cut to ' + status.clientWidth + 'px of ' + status.scrollWidth + 'px');
  const card = probe('product').firstElementChild;
  if (card.scrollWidth > card.clientWidth) problems.push('product card overflows by ' + (card.scrollWidth - card.clientWidth) + 'px');
  const close = (a, b) => Math.abs(a - b) <= 1;
  const inner = { left: card.getBoundingClientRect().left + card.clientLeft, right: card.getBoundingClientRect().left + card.clientLeft + card.clientWidth };
  const padding = parseFloat(getComputedStyle(card).paddingLeft);
  const description = [...card.querySelectorAll('p')].find((node) => node.textContent.startsWith('A box of vegetables')).getBoundingClientRect();
  if (!close(description.width, inner.right - inner.left - 2 * padding)) problems.push('the product description is ' + description.width.toFixed(0) + 'px wide in ' + (inner.right - inner.left - 2 * padding).toFixed(0) + 'px');
  const header = card.querySelector('[data-gds-card-header]');
  const band = getComputedStyle(header);
  if (parseFloat(band.borderBottomWidth) > 0 || !near(flatten(...paints(header)), flatten(...paints(card)))) {
    const { left, right } = header.getBoundingClientRect();
    if (!close(left, inner.left) || !close(right, inner.right)) problems.push('the card header spans ' + (left - inner.left).toFixed(0) + '..' + (right - inner.left).toFixed(0) + 'px of ' + card.clientWidth + 'px');
  }
  const side = probe('poster-grid').querySelector('[data-gds-poster-media]');
  const grid = side.firstElementChild.getBoundingClientRect().width;
  if (grid < side.clientWidth * 0.6) problems.push('a grid in the poster hero is ' + grid.toFixed(0) + 'px wide in ' + side.clientWidth + 'px');
  const corners = [...probe('fields').querySelectorAll('.mantine-Input-input')].map((field) => getComputedStyle(field).borderRadius);
  if (corners.length !== 4 || new Set(corners).size > 1) problems.push('the fields have corners of ' + corners.join(', '));
  const action = probe('action').querySelector('button');
  const label = [...action.querySelectorAll('span')].filter((node) => node.textContent === 'Go' && !node.closest('[aria-hidden]')).at(-1).getBoundingClientRect();
  const icon = action.querySelector('svg').getBoundingClientRect();
  const edges = action.getBoundingClientRect();
  if (label.left - icon.right < 2 || label.left - icon.right > 16) problems.push('a short button label is ' + (label.left - icon.right).toFixed(0) + 'px from its icon');
  if (Math.abs((icon.left - edges.left) - (edges.right - label.right)) > 10) problems.push('the icon and the label are off the centre of the button');
  for (const fact of probe('poster').querySelectorAll('[data-gds-facts] :is(dl > div, dt)')) {
    if (fact.scrollWidth > fact.clientWidth) problems.push('fact "' + fact.textContent + '" overflows by ' + (fact.scrollWidth - fact.clientWidth) + 'px');
  }
  for (const pack of probe('poster').querySelectorAll('[data-gds-product-pack]')) {
    const { width } = pack.getBoundingClientRect();
    const least = pack.parentElement.clientWidth / (pack.parentElement.dataset.gdsProductArt === 'framed' ? 4 : 6);
    if (width < least) problems.push('the drawn ' + pack.dataset.gdsProductPack + ' is ' + Math.round(width) + 'px wide in ' + pack.parentElement.clientWidth + 'px');
  }
  const own = ${JSON.stringify(own)};
  if (own) {
    const badge = probe('poster').querySelector('[data-gds-poster-badge]');
    const ground = getComputedStyle(probe('poster').querySelector('[data-gds-product-art="framed"]')).backgroundColor;
    if (!near(flatten(getComputedStyle(badge).backgroundColor), flatten(own.badge))) problems.push('the poster badge is ' + getComputedStyle(badge).backgroundColor + ', the theme sets ' + own.badge);
    if (labelRatio(badge) < 4.5) problems.push('the poster badge has text at ' + labelRatio(badge).toFixed(2) + ':1');
    if (!near(flatten(ground), flatten(own.ground))) problems.push('the product art ground is ' + ground + ', the theme sets ' + own.ground);
  }
  if (probe('footer').querySelector('p div')) problems.push('footer puts block content in a paragraph');
  return problems;
})()`;

const STOREFRONT = (growing, ownBand) => `(() => {
  ${HELPERS}
  const problems = [];
  const close = (a, b) => Math.abs(a - b) <= 1;
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const textOf = (element) => { const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT); const nodes = []; while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode); return nodes; };
  const boxes = (node, start, end) => { const range = document.createRange(); range.setStart(node, start); range.setEnd(node, end); return [...range.getClientRects()].filter((box) => box.width > 0); };
  const brokenWords = (element) => textOf(element).flatMap((node) => [...node.data.matchAll(/\\S+/g)].filter((word) => new Set(boxes(node, word.index, word.index + word[0].length).map((box) => Math.round(box.top))).size > 1).map((word) => word[0]));

  if (document.documentElement.scrollWidth > innerWidth) problems.push('the storefront page scrolls sideways by ' + (document.documentElement.scrollWidth - innerWidth) + 'px');
  for (const banner of all('[data-probe="consent"]')) {
    const buttons = all('button', banner);
    const where = ' in a banner of ' + banner.clientWidth + 'px';
    // A word longer than a button of the whole width has nowhere to go, as in a wide monospace.
    const row = banner.querySelector('[data-gds-consent-actions]');
    const room = row.clientWidth - 2 * parseFloat(getComputedStyle(row).paddingLeft);
    for (const word of buttons.filter((button) => button.offsetWidth < room - 1).flatMap(brokenWords)) problems.push('"' + word + '" breaks' + where);
    const [first, second] = buttons.map((button) => button.getBoundingClientRect());
    if (!close(first.width, second.width)) problems.push('consent buttons of ' + first.width.toFixed(0) + 'px and ' + second.width.toFixed(0) + 'px' + where);
    for (const box of [first, second]) if (box.right > banner.getBoundingClientRect().right) problems.push('a consent button leaves' + where);
  }
  const cards = all('[data-gds-product-card]');
  for (let index = 0; index < cards.length; index += 2) {
    const [a, b] = [cards[index], cards[index + 1]].map((card) => card.querySelector('button').getBoundingClientRect().bottom);
    if (!close(a, b)) problems.push('the actions of two cards in a row are ' + Math.abs(a - b).toFixed(0) + 'px apart');
  }
  for (const card of cards) {
    const [outer, media] = [card.getBoundingClientRect(), card.querySelector('[data-media]').getBoundingClientRect()];
    if (!close(media.left - outer.left, card.clientLeft) || !close(outer.right - media.right, card.clientLeft) || !close(media.top - outer.top, card.clientTop)) problems.push('edge media leaves a gap in its card');
  }
  for (const pack of all('[data-probe="packs"] [data-gds-product-pack]')) {
    const line = pack.querySelector('[data-gds-product-line]');
    const front = pack.querySelector('[data-part="body"]').getBoundingClientRect();
    if (brokenWords(line).length) problems.push('the brand line of the ' + pack.dataset.gdsProductPack + ' breaks');
    const [box] = boxes(textOf(line)[0], 0, textOf(line)[0].length);
    const inset = Math.min(box.left - front.left, front.right - box.right) / front.width;
    if (inset < 0.05) problems.push('the brand line of the ' + pack.dataset.gdsProductPack + ' is ' + (inset * 100).toFixed(1) + '% from the edge');
  }
  const badge = getComputedStyle(document.querySelector('[data-gds-poster-badge]'));
  if (!/^rgba\\(.*, 0\\)$/.test(badge.borderTopColor)) problems.push('a badge without an outline has one in ' + badge.borderTopColor);

  const edge = document.querySelector('main h2').getBoundingClientRect().left;
  const band = document.querySelector('[data-gds-page-band]');
  const footer = document.querySelector('[data-gds-site-footer]');
  const ground = ${JSON.stringify(ownBand)} ?? 'color-mix(in srgb, var(--gds-bg-brand) 10%, var(--gds-bg-page))';
  if (!near(flatten(getComputedStyle(band).backgroundColor), flatten('#fff', resolve(ground)))) problems.push('the page band is ' + getComputedStyle(band).backgroundColor + ', expected ' + ground);
  for (const [name, root] of [['page band', band], ['inverse footer', footer]]) {
    for (const node of textOf(root)) {
      const ratio = labelRatio(node.parentElement);
      if (ratio < 4.5) problems.push('"' + node.data.trim() + '" in the ' + name + ' is at ' + ratio.toFixed(2) + ':1');
    }
    const [start] = boxes(textOf(root)[0], 0, 1);
    if (Math.abs(start.left - edge) > 2) problems.push('the content of the ' + name + ' is ' + (start.left - edge).toFixed(0) + 'px off the edge of the shell');
  }
  const title = getComputedStyle(document.querySelector('main h2'));
  const ratio = parseFloat(title.lineHeight) / parseFloat(title.fontSize);
  if (Math.abs(ratio - ${growing ? 1.05 : 1.2}) > 0.01) problems.push('the section heading has a line height of ' + ratio.toFixed(2));
  if (${growing}) {
    const expected = innerWidth >= 1200 ? 48 : 28 + (innerWidth - 360) * 20 / 840;
    if (Math.abs(parseFloat(title.fontSize) - expected) > 0.2) problems.push('the growing heading is ' + title.fontSize + ' on a ' + innerWidth + 'px screen, expected ' + expected.toFixed(1) + 'px');
  }
  return problems;
})()`;

/** Scrolls a full-width ground into view; returns its colour and a point near each side of the window. */
const GROUND = (selector) => `(async () => {
  ${HELPERS}
  const element = document.querySelector('${selector}');
  element.scrollIntoView({ block: 'center', behavior: 'instant' });
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const { top, height } = element.getBoundingClientRect();
  const y = Math.round(top + height / 2) + scrollY;
  return { colour: flatten(getComputedStyle(element).backgroundColor), points: [{ x: 1, y }, { x: document.documentElement.clientWidth - 2, y }] };
})()`;

const PIXEL = (data) => `(async () => {
  const image = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
  const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  context.drawImage(image, 0, 0);
  return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
})()`;

const SHORT_PAGE = `(() => {
  const [main, footer] = ['main', '[data-gds-shell-footer]'].map((selector) => document.querySelector(selector));
  for (const child of main.children) if (child !== footer) child.style.display = 'none';
  const gap = innerHeight - footer.getBoundingClientRect().bottom;
  return Math.abs(gap) > 1 ? ['the inverse footer ends ' + gap.toFixed(0) + 'px above the bottom of a short page'] : [];
})()`;

const DRAWER = `(async () => {
  window.gdsOpenDrawer();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const paint = (part) => {
    const element = document.querySelector('.mantine-Drawer-' + part);
    if (!element) return null;
    const { backgroundColor, backgroundImage } = getComputedStyle(element);
    return backgroundColor + ' ' + backgroundImage;
  };
  const [header, content] = [paint('header'), paint('content')];
  if (!header || !content) return ['the drawer did not open'];
  return header === content && content.endsWith(' none') ? [] : ['the drawer title row is ' + header + ', its content is ' + content];
})()`;

const BUTTONS = `document.querySelectorAll('[data-probe="buttons"] button:not([data-label-as-set])')`;

const POINT = (index) => `(async () => {
  const button = ${BUTTONS}[${index}];
  button.scrollIntoView({ block: 'center', behavior: 'instant' });
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const box = button.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
})()`;

const HOVERED = (index) => `(() => {
  ${HELPERS}
  const button = ${BUTTONS}[${index}];
  return { hovered: button.matches(':hover') && matchMedia('(hover: hover)').matches, ratio: labelRatio(button), name: button.textContent + ' ' + button.className.match(/mantine-(\\w+)-root/)[1], fill: getComputedStyle(button).backgroundColor };
})()`;

const SKIP_LINK = `(() => {
  const link = document.querySelector('.gds-skip-link');
  const box = () => { const { top, bottom, left, right } = link.getBoundingClientRect(); return { top, bottom, left, right }; };
  link.blur();
  const rest = box();
  link.focus({ preventScroll: true });
  const focused = box();
  link.blur();
  return { rest, focused, height: innerHeight, width: innerWidth, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
})()`;

// Headless Chrome reports no pointer, so `@media (hover: hover)` rules would never apply.
const HOVER_POINTER = ['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'];
const session = await launchBrowser({ tmpPrefix: 'gds-consumer-theme-', portBase: 11600, portRange: 200, windowSize: '1280,900', verificationLabel: 'consumer theme', unrefBrowser: true, extraArgs: HOVER_POINTER });
const failures = [];
let checked = 0;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  if (!(await waitForCondition(client, `typeof window.gdsShow === 'function'`, { timeout: 20000 }))) throw new Error('The fixture never finished loading.');
  const themes = await evaluate(client, 'window.gdsThemes');
  const ownColours = await evaluate(client, 'window.gdsOwnColours');
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const theme of themes) {
      for (const scheme of ['light', 'dark']) {
        const name = `${theme}, ${scheme}, ${width}px`;
        checked += 1;
        const page = await evaluate(client, `window.gdsShow(${JSON.stringify(theme)}, '${scheme}')`);
        await evaluate(client, 'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))');
        const own = theme === 'own badge, art ground and page band' ? { badge: ownColours.badge[scheme], ground: ownColours.ground[scheme], band: ownColours.band[scheme] } : null;
        const problems = await evaluate(client, MEASURE(page, own));
        // Colours under the pointer do not depend on the width.
        if (width > 600) {
          const count = await evaluate(client, `${BUTTONS}.length`);
          for (let index = 0; index < count; index += 1) {
            const { x, y } = await evaluate(client, POINT(index));
            await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
            const seen = await evaluate(client, HOVERED(index));
            if (!seen.hovered) problems.push(`${seen.name} never took the pointer`);
            else if (seen.ratio < 4.5) problems.push(`${seen.name} under the pointer has a label at ${seen.ratio.toFixed(2)}:1 on ${seen.fill}`);
          }
          await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
        }
        await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        for (const top of [0, SAFE_AREA_TOP]) {
          await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top } });
          const { rest, focused, reduced, ...view } = await evaluate(client, SKIP_LINK);
          if (!reduced) problems.push('reduced motion is off');
          if (rest.bottom > 0) problems.push(`the skip link shows ${rest.bottom.toFixed(0)}px without the focus, safe area ${top}px`);
          if (focused.top < top || focused.left < 0 || focused.right > view.width || focused.bottom > view.height) problems.push(`the focused skip link is at ${JSON.stringify(focused)}, safe area ${top}px`);
        }
        await client.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
        await client.send('Emulation.setEmulatedMedia', { features: [] });
        problems.push(...await evaluate(client, DRAWER));
        await evaluate(client, `window.gdsShow(${JSON.stringify(theme)}, '${scheme}', true)`);
        await evaluate(client, 'document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))');
        problems.push(...await evaluate(client, STOREFRONT(theme === 'growing headings', own?.band ?? null)));
        for (const [part, selector] of [['page band', '[data-gds-page-band]'], ['inverse footer', '[data-gds-shell-footer]']]) {
          const { colour, points } = await evaluate(client, GROUND(selector));
          for (const { x, y } of points) {
            const { data } = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x, y, width: 1, height: 1, scale: 1 } });
            const seen = await evaluate(client, PIXEL(data));
            if (!seen.every((value, index) => Math.abs(value - colour[index]) <= 2)) problems.push(`the ${part} is rgb(${seen}) at x ${x}, expected rgb(${colour})`);
          }
        }
        problems.push(...await evaluate(client, SHORT_PAGE));
        failures.push(...problems.map((problem) => `${name}: ${problem}`));
      }
    }
  }
  await client.close();
} finally {
  await session.close();
  await server.close();
  rmSync(outDir, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Consumer theme verification failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Consumer theme verification passed: page, hero, features, chips, hovered buttons, product card, facts, poster badge, poster grid, fields, button icon, drawer, skip link and storefront parts in ${checked} theme, scheme and width combinations.`);
process.exit(0);
