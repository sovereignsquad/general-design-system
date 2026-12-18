// Every keyboard focus indicator renders the canonical focus role. Checked in a browser against
// the built playground.
//
// For every theme preset in the light and dark scheme, a button, a Mantine NavLink, a Mantine
// Tabs tab, a guided-tour button and a Mantine input are placed in the page and reached with the
// Tab key (CDP key events, so :focus-visible matches). Each must compute:
// - an outline whose colour is what `var(--gds-focus-ring-color)` resolves to at that element,
//   and whose width, offset and style are those of GDS_DEFAULT_FOCUS_RING;
// - for the input, a border in that same colour.
// The resolved colour must not be transparent. A case where fewer elements were reached than
// placed fails, so the gate cannot pass without measuring.

import {
  createCdpClient, evaluate, launchBrowser, startPreviewServer, wait, waitForReady,
} from './lib/browser-runtime.mjs';

const { getGdsThemePresets, GDS_DEFAULT_FOCUS_RING } = await import('../packages/gds-theme/dist/index.mjs');

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const route = '/foundations';

const presets = getGdsThemePresets().map((preset) => preset.id);
if (presets.length === 0 || !GDS_DEFAULT_FOCUS_RING) {
  console.error('No theme presets or no default focus ring found — refusing to pass vacuously.');
  process.exit(1);
}

const TARGETS = [
  { id: 'gds-focus-probe-button', html: '<button id="gds-focus-probe-button" type="button">Button</button>' },
  { id: 'gds-focus-probe-navlink', html: '<a id="gds-focus-probe-navlink" class="mantine-NavLink-root" href="#gds-focus-probe">Nav link</a>' },
  { id: 'gds-focus-probe-tab', html: '<button id="gds-focus-probe-tab" class="mantine-Tabs-tab" type="button">Tab</button>' },
  { id: 'gds-focus-probe-tour', html: '<button id="gds-focus-probe-tour" class="gds-tour-btn" type="button">Tour</button>' },
  { id: 'gds-focus-probe-input', html: '<input id="gds-focus-probe-input" class="mantine-Input-input" value="Input">', border: true },
];

async function open(client, preset, scheme) {
  await client.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await client.send('Page.navigate', { url: `${baseUrl}${route}` });
  await wait(300);
  await waitForReady(client);
  await evaluate(client, `localStorage.setItem('gds-reference-theme-selection', JSON.stringify({ preset: ${JSON.stringify(preset)}, colorScheme: ${JSON.stringify(scheme)}, primaryColor: 'blue', focusRing: true, editorialSerif: false, fontLane: 'inter' })); location.reload();`);
  await wait(400);
  await waitForReady(client);
  return evaluate(client, `(() => {
    document.getElementById('gds-focus-probe')?.remove();
    const host = document.createElement('div');
    host.id = 'gds-focus-probe';
    host.innerHTML = '<button id="gds-focus-probe-start" type="button">start</button>' + ${JSON.stringify(TARGETS.map((target) => target.html).join(''))};
    (document.querySelector('main') ?? document.body).prepend(host);
    document.getElementById('gds-focus-probe-start').focus();
    return { preset: document.documentElement.getAttribute('data-gds-theme-preset'), scheme: document.documentElement.getAttribute('data-mantine-color-scheme') };
  })()`);
}

const READ = `(() => {
  const el = document.activeElement;
  const probe = document.createElement('span');
  probe.style.color = 'var(--gds-focus-ring-color)';
  el.parentElement.appendChild(probe);
  const ring = getComputedStyle(probe).color;
  probe.remove();
  const cs = getComputedStyle(el);
  return { id: el.id, ring, color: cs.outlineColor, width: cs.outlineWidth, offset: cs.outlineOffset, style: cs.outlineStyle, border: cs.borderTopColor };
})()`;

const previewServer = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'focus-ring-preset' });
const browserSession = await launchBrowser({ tmpPrefix: 'gds-focus-preset-', portBase: 10500, portRange: 300, windowSize: '1280,900', verificationLabel: 'focus-ring-preset', unrefBrowser: true });
const failures = [];
let measured = 0;

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  for (const preset of presets) {
    for (const scheme of ['light', 'dark']) {
      const problems = [];
      const page = await open(client, preset, scheme);
      if (page.preset !== preset) problems.push(`page rendered preset ${page.preset}`);
      if (page.scheme !== scheme) problems.push(`page rendered scheme ${page.scheme}`);
      for (const target of TARGETS) {
        await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        const state = await evaluate(client, READ);
        if (state.id !== target.id) {
          problems.push(`Tab reached #${state.id || '(none)'} instead of #${target.id}`);
          break;
        }
        measured += 1;
        if (/rgba\([^)]*,\s*0\)|transparent/.test(state.ring)) problems.push(`#${target.id}: the focus role resolves to ${state.ring}`);
        if (state.color !== state.ring) problems.push(`#${target.id}: outline ${state.color}, focus role ${state.ring}`);
        if (state.width !== GDS_DEFAULT_FOCUS_RING.width) problems.push(`#${target.id}: outline width ${state.width}, expected ${GDS_DEFAULT_FOCUS_RING.width}`);
        if (state.offset !== GDS_DEFAULT_FOCUS_RING.offset) problems.push(`#${target.id}: outline offset ${state.offset}, expected ${GDS_DEFAULT_FOCUS_RING.offset}`);
        if (state.style !== GDS_DEFAULT_FOCUS_RING.style) problems.push(`#${target.id}: outline style ${state.style}, expected ${GDS_DEFAULT_FOCUS_RING.style}`);
        if (target.border && state.border !== state.ring) problems.push(`#${target.id}: focus border ${state.border}, focus role ${state.ring}`);
      }
      if (problems.length) failures.push({ preset, scheme, problems });
    }
  }
  await client.close();
} finally {
  await browserSession.close();
  await previewServer?.kill('SIGTERM');
}

if (failures.length) {
  console.error('GDS focus ring preset runtime verification failed:');
  for (const failure of failures) console.error(`- ${failure.preset}/${failure.scheme}: ${failure.problems.slice(0, 6).join('; ')}${failure.problems.length > 6 ? `; +${failure.problems.length - 6} more` : ''}`);
  process.exit(1);
}

console.log(`GDS focus ring preset runtime verification passed: ${measured} focused elements across ${presets.length} presets in light and dark render the canonical focus role (${GDS_DEFAULT_FOCUS_RING.width} ${GDS_DEFAULT_FOCUS_RING.style}, offset ${GDS_DEFAULT_FOCUS_RING.offset}) at ${baseUrl}.`);
process.exit(0);
