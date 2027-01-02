// The governed focus ring must exist before hydration — before applyDocumentRuntime() sets
// data-gds-theme-preset client-side.
//
// Fixture: plain HTML linking only the published stylesheet, no data-gds-theme-preset, no JS.
// Tabs through a native a/button/input, the two Mantine classes in the coverage contract
// (.mantine-NavLink-root, .mantine-Tabs-tab), a guided-tour button and a route tab. Each must compute the width,
// offset and style of GDS_DEFAULT_FOCUS_RING, in the colour `var(--gds-focus-ring-color)` resolves
// to, which with no preset is the body text colour (`--gds-vibe-focus` -> `--gds-vibe-text`).
//
// Keyboard focus via CDP Input events, not element.focus() — :focus-visible only matches keyboard interaction.

import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeFocusRing } from './lib/focus-ring-diagnosis.mjs';
import {
  createCdpClient,
  launchBrowser,
  waitForCondition,
  evaluate,
} from './lib/browser-runtime.mjs';

const ROOT = process.cwd();
const { GDS_DEFAULT_FOCUS_RING } = await import(join(ROOT, 'packages/gds-theme/dist/index.mjs'));
if (!GDS_DEFAULT_FOCUS_RING) {
  console.error('GDS_DEFAULT_FOCUS_RING is not exported by the built gds-theme — refusing to pass vacuously.');
  process.exit(1);
}
const stylesheet = join(ROOT, 'packages/gds-theme/styles.css');

const FIXTURE = `<!doctype html>
<html>
<head><link rel="stylesheet" href="file://${stylesheet}"></head>
<body>
  <a id="plain-a" href="#x">anchor</a>
  <button id="plain-button">button</button>
  <input id="plain-input" value="input">
  <a id="navlink" class="mantine-NavLink-root" href="#y">nav link</a>
  <button id="tab" class="mantine-Tabs-tab">tab</button>
  <button id="tour" class="gds-tour-btn">tour</button>
  <a id="tab-nav-link" data-gds-tab-nav-link href="#z">route tab</a>
</body>
</html>`;

const EXPECTED_IDS = ['plain-a', 'plain-button', 'plain-input', 'navlink', 'tab', 'tour', 'tab-nav-link'];

const dir = mkdtempSync(join(tmpdir(), 'gds-focus-fixture-'));
const fixturePath = join(dir, 'fixture.html');
writeFileSync(fixturePath, FIXTURE);

const session = await launchBrowser({
  tmpPrefix: 'gds-focus-ring-',
  portBase: 9640,
  portRange: 200,
  windowSize: '1024,768',
  verificationLabel: 'focus-ring',
  unrefBrowser: true,
});

const failures = [];
try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.navigate', { url: `file://${fixturePath}` });
  if (!await waitForCondition(client, "document.readyState === 'complete' && [...document.styleSheets].some((sheet) => sheet.href)", { timeout: 15000 })) throw new Error('the stylesheet of the fixture did not load');

  const attr = await evaluate(client, `document.documentElement.hasAttribute('data-gds-theme-preset')`);
  if (attr) failures.push('fixture unexpectedly carries data-gds-theme-preset — this gate must test the PRE-hydration state.');

  const seen = [];
  for (let i = 0; i < EXPECTED_IDS.length; i += 1) {
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const state = await evaluate(client, `(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      const resolve = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.appendChild(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      };
      return { id: el.id, width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset, ring: resolve('var(--gds-focus-ring-color)'), text: resolve('var(--gds-vibe-text)') };
    })()`);
    seen.push(state.id);
    const { width, offset, style } = GDS_DEFAULT_FOCUS_RING;
    const before = failures.length;
    if (state.style !== style || state.width !== width) {
      failures.push(`#${state.id}: computed outline is ${state.width} ${state.style}; the default ring is ${width} ${style}.`);
    }
    if (state.offset !== offset) {
      failures.push(`#${state.id}: outline-offset is ${state.offset}, expected ${offset}.`);
    }
    if (state.color !== state.ring || state.ring !== state.text) {
      failures.push(`#${state.id}: outline colour ${state.color}, focus role ${state.ring}, body text ${state.text}; all three must match before hydration.`);
    }
    if (failures.length > before) failures.push(`#${state.id}: ${await describeFocusRing(client)}`);
  }

  for (const id of EXPECTED_IDS) {
    if (!seen.includes(id)) failures.push(`#${id} was never reached by keyboard Tab — fixture or focusability regression.`);
  }

  await client.close();
} finally {
  await session.close();
  rmSync(dir, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error('Pre-hydration focus-ring verification failed:');
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}

console.log(
  `Pre-hydration focus-ring verification passed: ${EXPECTED_IDS.length} elements `
  + `(native a/button/input, NavLink/Tabs.Tab classes and a tour button) all carry the default `
  + `${GDS_DEFAULT_FOCUS_RING.width} ${GDS_DEFAULT_FOCUS_RING.style} ring in the canonical focus role with no theme attribute and no JS.`,
);
process.exit(0);
