// A rendered link takes the link role. Checked in a browser against the built playground.
//
// For every theme preset in the light and dark scheme, on each route below:
// - every visible `Anchor` that is not text-tone navigation (`data-gds-link-tone="text"`) and has
//   no inline colour computes the colour `--gds-vibe-link` resolves to at that element;
// - that colour reaches 4.5:1 against the surface behind the link. Translucent layers are
//   composited down to the first opaque background; a layer painted with a background image
//   (the preset surface gradient) is measured as the preset card colour (`--gds-bg-card`);
// - every such link inside running text (`p` or a Mantine `Text`), and every `GdsInlineLink`, is
//   underlined at rest;
// - a plain `Text` with no colour of its own still inherits its parent's colour.
// A route that renders fewer link-tone anchors, or fewer in-text links, than its floor fails, so
// the gate cannot pass on a page with nothing to measure.

import {
  createCdpClient, evaluate, launchBrowser, startPreviewServer, wait, waitForCondition, waitForReady,
} from './lib/browser-runtime.mjs';

const { getGdsThemePresets } = await import('../packages/gds-theme/dist/index.mjs');

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const MIN_LINK_CONTRAST = 4.5;

const presets = getGdsThemePresets().map((preset) => preset.id);
if (presets.length === 0) {
  console.error('No theme presets found — refusing to pass vacuously.');
  process.exit(1);
}

const routes = [
  { route: '/systems', minLinks: 10, minInline: 0 },
  { route: '/install', minLinks: 5, minInline: 3 },
];

const measure = `(() => {
  const parse = (value) => {
    const srgb = value.match(/color\\(srgb ([^)]+)\\)/);
    if (srgb) {
      const parts = srgb[1].split(/[ /]+/).filter(Boolean).map(Number);
      return { r: parts[0] * 255, g: parts[1] * 255, b: parts[2] * 255, a: parts.length > 3 ? parts[3] : 1 };
    }
    const m = value.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const lum = ({ r, g, b }) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const resolveColor = (host, value) => {
    const probe = document.createElement('span');
    probe.style.color = value;
    host.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  };
  const surfaceBehind = (element) => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none' && !style.backgroundImage.startsWith('url(')) {
        const card = parse(resolveColor(node, 'var(--gds-bg-card)'));
        if (card) { layers.push({ ...card, a: 1 }); break; }
      }
      const color = parse(style.backgroundColor);
      if (color && color.a > 0) { layers.push(color); if (color.a >= 0.999) break; }
    }
    let result = { r: 255, g: 255, b: 255, a: 1 };
    if (document.documentElement.getAttribute('data-mantine-color-scheme') === 'dark') result = parse(resolveColor(document.body, 'var(--gds-bg-page)')) ?? result;
    for (const layer of layers.reverse()) result = over(layer, result);
    return result;
  };
  const visible = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0; };
  const failures = [];
  const anchors = [...document.querySelectorAll('.mantine-Anchor-root')].filter(visible)
    .filter((el) => !el.closest('[data-gds-fixed-tone]') && el.getAttribute('data-gds-link-tone') !== 'text' && !/(^|;)\\s*color\\s*:/.test(el.getAttribute('style') || ''));
  let inline = 0;
  for (const el of anchors) {
    const name = (el.textContent || '').trim().slice(0, 40) || el.getAttribute('aria-label') || el.tagName;
    const actual = getComputedStyle(el).color;
    const expected = resolveColor(el.parentElement, 'var(--gds-vibe-link)');
    if (actual !== expected) failures.push('"' + name + '" computes ' + actual + ', the link role resolves to ' + expected);
    const fg = parse(actual);
    if (!fg) { failures.push('"' + name + '" computes an unreadable colour ' + actual); continue; }
    const bg = surfaceBehind(el);
    if (ratio(over(fg, bg), bg) < ${MIN_LINK_CONTRAST}) failures.push('"' + name + '" link colour ' + actual + ' is ' + ratio(over(fg, bg), bg).toFixed(2) + ':1 on its surface');
    const inText = el.hasAttribute('data-gds-inline-link') || el.parentElement?.closest('p, .mantine-Text-root:not(.mantine-Anchor-root)');
    if (inText && el.getAttribute('data-underline') !== 'never') {
      inline += 1;
      if (!getComputedStyle(el).textDecorationLine.includes('underline')) failures.push('"' + name + '" sits in running text without an underline at rest');
    }
  }
  const plain = [...document.querySelectorAll('.mantine-Text-root:not(.mantine-Anchor-root):not([data-dimmed])')].filter(visible)
    .find((el) => !el.getAttribute('style') && !el.closest('[data-gds-fixed-tone], [data-gds-owned-contrast], [data-gds-local-contrast], a'));
  if (plain && getComputedStyle(plain).color !== getComputedStyle(plain.parentElement).color) {
    failures.push('a plain Text no longer inherits its parent colour (' + getComputedStyle(plain).color + ' vs ' + getComputedStyle(plain.parentElement).color + ')');
  }
  return { preset: document.documentElement.getAttribute('data-gds-theme-preset'), scheme: document.documentElement.getAttribute('data-mantine-color-scheme'), links: anchors.length, inline, failures };
})()`;

async function verifyCase(client, { route }, preset, scheme) {
  await client.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await client.send('Page.navigate', { url: `${baseUrl}${route}` });
  await wait(300);
  await waitForReady(client);
  await evaluate(client, `localStorage.setItem('gds-reference-theme-selection', JSON.stringify({ preset: ${JSON.stringify(preset)}, colorScheme: ${JSON.stringify(scheme)}, primaryColor: 'blue', focusRing: true, editorialSerif: false, fontLane: 'inter' })); location.reload();`);
  await wait(400);
  await waitForReady(client);
  // Applying the preset starts colour transitions, and a computed colour is read mid-fade until they end.
  await waitForCondition(client, `document.documentElement.getAttribute('data-gds-theme-preset') === ${JSON.stringify(preset)} && !document.getAnimations().some((animation) => animation instanceof CSSTransition && animation.playState === 'running')`);
  return evaluate(client, measure);
}

const previewServer = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'link-color' });
const browserSession = await launchBrowser({ tmpPrefix: 'gds-link-color-', portBase: 10100, portRange: 300, windowSize: '1280,900', verificationLabel: 'link-color', unrefBrowser: true });
const failures = [];
let cases = 0;
let measured = 0;

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  for (const config of routes) {
    for (const preset of presets) {
      for (const scheme of ['light', 'dark']) {
        cases += 1;
        let result = await verifyCase(client, config, preset, scheme);
        for (let attempt = 2; attempt <= 3 && (result.failures.length || result.links < config.minLinks); attempt++) {
          await wait(600);
          result = await verifyCase(client, config, preset, scheme);
        }
        const problems = [...result.failures];
        if (result.preset !== preset) problems.push(`page rendered preset ${result.preset}`);
        if (result.scheme !== scheme) problems.push(`page rendered scheme ${result.scheme}`);
        if (result.links < config.minLinks) problems.push(`only ${result.links} link-tone anchors rendered (floor ${config.minLinks})`);
        if (result.inline < config.minInline) problems.push(`only ${result.inline} links in running text rendered (floor ${config.minInline})`);
        measured += result.links;
        if (problems.length) failures.push({ route: config.route, preset, scheme, problems });
      }
    }
  }
  await client.close();
} finally {
  await browserSession.close();
  await previewServer?.kill('SIGTERM');
}

if (failures.length) {
  console.error('GDS link colour runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure.route} ${failure.preset}/${failure.scheme}: ${failure.problems.slice(0, 6).join('; ')}${failure.problems.length > 6 ? `; +${failure.problems.length - 6} more` : ''}`);
  process.exit(1);
}

console.log(`GDS link colour runtime verification passed: ${measured} links in ${cases} route/preset/scheme cases (${presets.length} presets, light and dark) take the link role, reach ${MIN_LINK_CONTRAST}:1 and are underlined in running text, at ${baseUrl}.`);
process.exit(0);
