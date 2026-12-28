// Overlays are opaque: page content never shows through a dialog or a dropdown (#1036).
//
// In every preset and both colour schemes, on the reference site's own demos:
// - the dialog opened by "Open dialog" in the Modals entry (/patterns/feedback);
// - the dropdown of the Status select in the Forms entry (/patterns/operations).
// Each overlay's computed background colour must be fully opaque. A preset gradient may still
// paint on top of it; the colour under it is what stops the page showing through.

import { createCdpClient, launchBrowser, startPreviewServer, wait, waitForReady, evaluate } from './lib/browser-runtime.mjs';

const { getGdsVibeThemes } = await import(new URL('../packages/gds-theme/dist/tokens.mjs', import.meta.url).href);
const presets = getGdsVibeThemes().map((theme) => theme.id);
if (presets.length === 0) {
  console.error('FAIL no presets resolved; this gate must not pass vacuously.');
  process.exit(1);
}

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const failures = [];
let measured = 0;

const OVERLAYS = [
  {
    label: 'dialog',
    route: '/patterns/feedback',
    open: `(() => {
      const button = [...document.querySelectorAll('#entry-modals button')].find((b) => b.textContent.trim() === 'Open dialog');
      if (!button) return false;
      button.click();
      return true;
    })()`,
    element: `document.querySelector('.gds-overlay-content[role="dialog"], [role="dialog"].mantine-Modal-content')`,
  },
  {
    label: 'select dropdown',
    route: '/patterns/operations',
    open: `(() => {
      const input = document.querySelector('#entry-forms input[aria-label="Status"]');
      if (!input) return false;
      input.click();
      return true;
    })()`,
    element: `[...document.querySelectorAll('.mantine-Select-dropdown, .mantine-Combobox-dropdown')].find((el) => el.getBoundingClientRect().height > 0)`,
  },
];

const alphaOf = (color) => {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return color === 'transparent' ? 0 : 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length === 4 ? Number(parts[3]) : 1;
};

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'overlay-opacity' });
const session = await launchBrowser({ tmpPrefix: 'gds-overlay-opacity-', portBase: 9700, portRange: 100, verificationLabel: 'overlay-opacity', unrefBrowser: true });

async function openWithPreset(client, route, preset, scheme) {
  await client.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await client.send('Page.navigate', { url: `${baseUrl}${route}` });
  await wait(200);
  await waitForReady(client);
  await evaluate(client, `localStorage.setItem('gds-reference-theme-selection', JSON.stringify({ preset: '${preset}', colorScheme: '${scheme}', primaryColor: 'blue', focusRing: true, editorialSerif: false, fontLane: 'inter' })); location.reload();`);
  await wait(300);
  await waitForReady(client);
  for (let i = 0; i < 50; i += 1) {
    if (await evaluate(client, `document.documentElement.getAttribute('data-gds-theme-preset') === '${preset}'`)) return true;
    await wait(100);
  }
  return false;
}

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const overlay of OVERLAYS) {
    for (const preset of presets) {
      for (const scheme of ['light', 'dark']) {
        const label = `${overlay.label} · ${preset} ${scheme}`;
        if (!(await openWithPreset(client, overlay.route, preset, scheme))) {
          failures.push(`${label}: the preset never applied on ${overlay.route}.`);
          continue;
        }
        // The demo entry can mount after the page reports ready.
        let opened = false;
        for (let i = 0; i < 50 && !opened; i += 1) {
          opened = await evaluate(client, overlay.open);
          if (!opened) await wait(100);
        }
        if (!opened) {
          failures.push(`${label}: could not find the control that opens it on ${overlay.route}.`);
          continue;
        }
        let background = null;
        for (let i = 0; i < 30 && !background; i += 1) {
          await wait(100);
          background = await evaluate(client, `(() => { const el = ${overlay.element}; return el ? getComputedStyle(el).backgroundColor : null; })()`);
        }
        if (!background) {
          failures.push(`${label}: the overlay did not open.`);
          continue;
        }
        measured += 1;
        if (alphaOf(background) < 1) failures.push(`${label}: background ${background} is not opaque.`);
      }
    }
  }
  await client.close();
} finally {
  await session.close();
  await server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`Overlay opacity failed (${failures.length}):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Overlay opacity passed: ${measured} overlays (dialog and select dropdown) across ${presets.length} presets x 2 schemes have an opaque background.`);
process.exit(0);
