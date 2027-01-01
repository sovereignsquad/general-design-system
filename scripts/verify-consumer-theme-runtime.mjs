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
// - a short `ProductCard` status is cut off, or the card overflows;
// - a long word runs out of its column in the facts band;
// - a drawn product pack has no usable width;
// - the poster badge or the product art ground does not take the colour a theme sets for it, or the
//   badge text is below 4.5:1 on it;
// - the title row and the content of a drawer have different colours;
// - with reduced motion and a phone's safe area, the skip link shows without the focus, or is out
//   of view or under the safe area with it.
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
  const label = probe('product').querySelector('.mantine-Badge-label');
  if (label.scrollWidth > label.clientWidth) problems.push('product status is cut to ' + label.clientWidth + 'px of ' + label.scrollWidth + 'px');
  const card = probe('product').firstElementChild;
  if (card.scrollWidth > card.clientWidth) problems.push('product card overflows by ' + (card.scrollWidth - card.clientWidth) + 'px');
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
        const own = theme === 'own badge and art ground' ? { badge: ownColours.badge[scheme], ground: ownColours.ground[scheme] } : null;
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
console.log(`Consumer theme verification passed: page, hero, features, chips, hovered buttons, product status, facts, poster badge, drawer and skip link in ${checked} theme, scheme and width combinations.`);
process.exit(0);
