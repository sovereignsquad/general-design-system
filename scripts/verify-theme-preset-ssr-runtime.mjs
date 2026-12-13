// A preset applied as a fixed theme is complete on the server-rendered first paint (#1093).
//
// For every registered preset in both colour schemes, renders a document with react-dom/server
// from the built packages: `getGdsThemePresetDocument`'s attributes on <html>, its `css` in
// <head>, packages/gds-theme/styles.css, and a probe inside `GdsProvider` with the document's
// theme. Chrome loads it with script execution disabled, so nothing a client effect would write
// is present. Fails when <html> lacks the preset attribute, or when any variable
// `getGdsVibeThemeCssVariables(preset, scheme)` returns computes differently on the probe.
//
// Needs the packages built first (npm run build).
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { createCdpClient, evaluate, launchBrowser, wait } from './lib/browser-runtime.mjs';

const ROOT = process.cwd();
const gdsStyles = join(ROOT, 'packages/gds-theme/styles.css');
const mantineStyles = join(ROOT, 'node_modules/@mantine/core/styles.css');
const themeDist = join(ROOT, 'packages/gds-theme/dist/index.mjs');

for (const path of [gdsStyles, mantineStyles, themeDist]) {
  if (!existsSync(path)) {
    console.error(`${path} is missing; run npm run build first.`);
    process.exit(1);
  }
}

const theme = await import(themeDist);
const { GdsProvider, getGdsThemePresetDocument, getGdsThemePresets, getGdsVibeThemeCssVariables } = theme;

const failures = [];
const measured = [];
const normalize = (value) => value.replace(/\s+/g, ' ').trim();

function renderDocument(presetId, colorScheme) {
  const document = getGdsThemePresetDocument(presetId, { colorScheme });
  const markup = renderToString(
    h('html', document.htmlAttributes,
      h('head', null,
        h('link', { rel: 'stylesheet', href: `file://${mantineStyles}` }),
        h('link', { rel: 'stylesheet', href: `file://${gdsStyles}` }),
        h('style', { dangerouslySetInnerHTML: { __html: document.css } })),
      h('body', null,
        h(GdsProvider, { theme: document.theme, defaultColorScheme: colorScheme },
          h('div', { id: 'gds-probe' }, 'probe')))),
  );
  return { document, html: `<!doctype html>${markup}` };
}

// Chrome substitutes var() inside a computed custom property, so each expected value is resolved
// the same way on a detached reference element before comparing.
const MEASURE = (expected) => `(() => {
  const probe = document.getElementById('gds-probe');
  if (!probe) return null;
  const expected = ${JSON.stringify(expected)};
  const reference = document.createElement('div');
  reference.style.display = 'none';
  for (const [p, v] of Object.entries(expected)) reference.style.setProperty(p, v);
  document.body.appendChild(reference);
  const probeStyle = getComputedStyle(probe);
  const referenceStyle = getComputedStyle(reference);
  const values = Object.fromEntries(Object.keys(expected).map((p) => [p, [probeStyle.getPropertyValue(p), referenceStyle.getPropertyValue(p)]]));
  reference.remove();
  return {
    preset: document.documentElement.getAttribute('data-gds-theme-preset'),
    scheme: document.documentElement.getAttribute('data-mantine-color-scheme'),
    values,
  };
})()`;

const READY = `document.readyState === 'complete' && getComputedStyle(document.documentElement).getPropertyValue('--gds-radius-pill').trim() !== ''`;
async function untilReady(client, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluate(client, READY)) return true;
    await wait(100);
  }
  return false;
}

const workDir = mkdtempSync(join(tmpdir(), 'gds-preset-ssr-'));
const session = await launchBrowser({
  tmpPrefix: 'gds-preset-ssr-',
  portBase: 9540,
  portRange: 200,
  windowSize: '1280,900',
  verificationLabel: 'theme preset SSR',
  unrefBrowser: true,
});

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  for (const { id } of getGdsThemePresets()) {
    for (const scheme of ['light', 'dark']) {
      const label = `${id} ${scheme}`;
      const { html } = renderDocument(id, scheme);
      const file = join(workDir, `${id}-${scheme}.html`);
      writeFileSync(file, html);
      const expected = getGdsVibeThemeCssVariables(id, scheme);
      const properties = Object.keys(expected);

      // Evaluate is CDP-side and still runs; page scripts do not.
      await client.send('Emulation.setScriptExecutionDisabled', { value: true });
      await client.send('Page.navigate', { url: `file://${file}` });
      if (!(await untilReady(client))) {
        failures.push(`${label}: the document never loaded styles.css.`);
        continue;
      }
      const m = await evaluate(client, MEASURE(expected));
      if (!m) {
        failures.push(`${label}: the server-rendered probe is missing.`);
        continue;
      }
      if (m.preset !== id) failures.push(`${label}: <html data-gds-theme-preset> is "${m.preset}".`);
      if (m.scheme !== scheme) failures.push(`${label}: <html data-mantine-color-scheme> is "${m.scheme}".`);
      const wrong = properties.filter((p) => normalize(m.values[p][0]) !== normalize(m.values[p][1]));
      for (const p of wrong.slice(0, 5)) failures.push(`${label}: ${p} computes to "${normalize(m.values[p][0])}", expected "${normalize(m.values[p][1])}".`);
      if (wrong.length > 5) failures.push(`${label}: ${wrong.length - 5} more variable(s) differ.`);
      measured.push(`${label}: ${properties.length - wrong.length}/${properties.length}`);
    }
  }
  await client.close();
} finally {
  await session.close();
  rmSync(workDir, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Theme preset first-paint verification failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Theme preset first-paint verification passed (variables matching, script execution disabled):\n  ${measured.join('\n  ')}`);
process.exit(0);
