// Google fonts, served from the app. Checked in Chrome, which can reach only the local server.
//
// 1. A plain HTML page with the files `gds-theme-fonts` copies: every font lane shows a sample of
//    every supported language in a web font, never in a device font; Chinese, Japanese and Korean
//    text uses the font of the page language; and a plain English page downloads one font file.
// 2. The built reference site: every locale's home page and one page per combination of preset font lanes ask no
//    other host for a font or stylesheet, and their headings, text, links and buttons show in web fonts.

import { spawnSync } from 'node:child_process';
import { copyFileSync, createReadStream, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

import { createCdpClient, evaluate, launchBrowser, startPreviewServer, wait, waitForReady } from './lib/browser-runtime.mjs';
import { SCRIPT_SAMPLES } from './lib/font-families.mjs';

const root = resolve(import.meta.dirname, '..');
const { createGdsFontStack, getGdsFontLanes, getGdsThemeFontLanes, getGdsLocaleIds, getGdsLocaleScripts, getGdsThemePresets } = await import(join(root, 'packages/gds-theme/dist/index.mjs'));
const lanes = getGdsFontLanes();
const scripts = getGdsLocaleScripts();
const locales = getGdsLocaleIds();
// One preset per combination of font lanes.
const presets = [...new Map(getGdsThemePresets().map(({ id }) => [Object.values(getGdsThemeFontLanes(id)).join(), id])).values()];
if ([lanes, scripts, locales, presets].some((list) => list.length === 0)) {
  console.error('The lane, script, locale or preset list is empty.');
  process.exit(1);
}

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const failures = [];
const fixture = mkdtempSync(join(tmpdir(), 'gds-fonts-fixture-'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2' };
const TEXT = '[data-gds-docs-shell-content] :is(h1, h2, h3, p, a, button)';
const LANGUAGE_FAMILY = { zh: 'Noto Sans SC', ja: 'Noto Sans JP', ko: 'Noto Sans KR' };

const escapeHtml = (text) => text.replace(/"/g, '&quot;');
const sample = (id, stack, text) => `<p data-sample="${id}" style="font-family:${escapeHtml(stack)}">${text}</p>`;
const page = (language, body, sheets = '') => `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><title>Fonts</title><link rel="stylesheet" href="styles.css">${sheets}</head><body style="font-family:var(--gds-font-family-body)">${body}</body></html>`;

function writeFixture() {
  const copied = spawnSync(process.execPath, [join(root, 'packages/gds-theme/bin/gds-theme-fonts.mjs'), fixture, '--languages', 'zh,ja,ko'], { encoding: 'utf8' });
  if (copied.status !== 0) throw new Error(`gds-theme-fonts failed: ${copied.stderr}`);
  copyFileSync(join(root, 'packages/gds-theme/styles.css'), join(fixture, 'styles.css'));
  const languageSheets = Object.keys(LANGUAGE_FAMILY).map((language) => `<link rel="stylesheet" href="fonts/${language}.css">`).join('');
  const samples = lanes.flatMap((lane) => scripts.flatMap((script) => [
    sample(`${lane.id} body ${script}`, createGdsFontStack(lane.body), SCRIPT_SAMPLES[script]),
    sample(`${lane.id} heading ${script}`, createGdsFontStack(lane.heading), SCRIPT_SAMPLES[script]),
  ]));
  writeFileSync(join(fixture, 'lanes.html'), page('en', samples.join('\n'), languageSheets));
  for (const language of Object.keys(LANGUAGE_FAMILY)) writeFileSync(join(fixture, `${language}.html`), page(language, `<p data-sample="${language}">直骨角</p>`, languageSheets));
  writeFileSync(join(fixture, 'english.html'), page('en', '<h1 data-sample="heading">Quick brown fox</h1><p data-sample="text">Jumps over the lazy dog.</p>', languageSheets));
}

function serveFixture() {
  const server = createServer((request, response) => {
    const file = join(fixture, decodeURIComponent(request.url.split('?')[0]));
    if (!file.startsWith(fixture) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  return new Promise((ready) => server.listen(0, '127.0.0.1', () => ready({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

/** The fonts Chrome draws each matching element with, by the element's label. */
async function platformFonts(client, selector) {
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root: node } = await client.send('DOM.getDocument', { depth: 0 });
  const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: node.nodeId, selector });
  return Promise.all(nodeIds.map(async (nodeId) => {
    const [{ fonts }, { attributes }] = await Promise.all([client.send('CSS.getPlatformFontsForNode', { nodeId }), client.send('DOM.getAttributes', { nodeId })]);
    const attribute = (name) => (attributes.includes(name) ? attributes[attributes.indexOf(name) + 1] : undefined);
    return { label: attribute('data-sample'), symbols: Number(attribute('data-symbols') ?? 0), fonts };
  }));
}

/** The fonts and stylesheets the page asked for, failed requests included. */
const fontRequests = (client) => evaluate(client, `performance.getEntriesByType('resource').map((entry) => entry.name)
  .filter((url) => /fonts\\.(googleapis|gstatic)\\.com|\\.(woff2?|ttf|otf|css)(\\?|$)/.test(url))`);

async function settleFonts(client) {
  for (let quiet = 0, last = -1; quiet < 3;) {
    await evaluate(client, 'document.fonts.ready.then(() => true)');
    const count = (await fontRequests(client)).length;
    quiet = count === last ? quiet + 1 : 0;
    last = count;
    await wait(100);
  }
}

let server;
let preview;
let session;
try {
  writeFixture();
  server = await serveFixture();
  preview = await startPreviewServer({ ownsPreviewServer: !process.env.GDS_A11Y_BASE_URL, baseUrl, verificationLabel: 'self-hosted fonts' });
  session = await launchBrowser({
    tmpPrefix: 'gds-self-hosted-fonts-',
    portBase: 9900,
    portRange: 200,
    windowSize: '1280,900',
    verificationLabel: 'self-hosted fonts',
    unrefBrowser: true,
    extraArgs: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--no-proxy-server'],
  });
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Page.enable');

  const open = async (url) => {
    await client.send('Page.navigate', { url });
    for (let attempt = 0; attempt < 100 && !(await evaluate(client, `location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`)); attempt += 1) await wait(50);
  };
  const checkRequests = async (label, origin) => {
    const outside = (await fontRequests(client)).filter((url) => new URL(url).origin !== origin);
    if (outside.length > 0) failures.push(`${label} asks another host for ${[...new Set(outside)].slice(0, 3).join(', ')}.`);
  };
  const checkDrawn = (label, drawn) => {
    if (drawn.fonts.length === 0) failures.push(`${label}: no text was drawn.`);
    for (const font of drawn.fonts.filter((entry) => !entry.isCustomFont)) failures.push(`${label}: ${font.glyphCount} characters show in the device font "${font.familyName}".`);
  };

  await open(`${server.url}/lanes.html`);
  await settleFonts(client);
  await checkRequests('The static page', server.url);
  const samples = await platformFonts(client, '[data-sample]');
  if (samples.length !== lanes.length * scripts.length * 2) failures.push(`The static page shows ${samples.length} samples, not ${lanes.length * scripts.length * 2}.`);
  for (const drawn of samples) checkDrawn(`Font lane ${drawn.label}`, drawn);

  for (const [language, family] of Object.entries(LANGUAGE_FAMILY)) {
    await open(`${server.url}/${language}.html`);
    await settleFonts(client);
    const [drawn] = await platformFonts(client, '[data-sample]');
    checkDrawn(`A page in ${language}`, drawn);
    if (drawn.fonts.some((font) => !font.familyName.startsWith(family))) failures.push(`A page in ${language} shows Han characters in ${drawn.fonts.map((font) => font.familyName).join(', ')}, not ${family}.`);
  }

  await open(`${server.url}/english.html`);
  await settleFonts(client);
  const downloads = (await fontRequests(client)).filter((url) => url.endsWith('.woff2'));
  if (downloads.length !== 1 || !downloads[0].endsWith('/inter-latin-wght-normal.woff2')) failures.push(`A plain English page downloads ${downloads.length} font files: ${downloads.map((url) => url.split('/').pop()).join(', ')}.`);

  const visits = [
    ...locales.map((locale) => ({ locale, preset: 'default', route: '/' })),
    ...presets.map((preset) => ({ locale: 'en', preset, route: '/install' })),
  ];
  await open(`${baseUrl}/`);
  for (const { locale, preset, route } of visits) {
    const label = `${route} in ${locale}, preset ${preset}`;
    await evaluate(client, `localStorage.setItem('gds-reference-locale', ${JSON.stringify(locale)}); localStorage.setItem('gds-reference-theme-selection', ${JSON.stringify(JSON.stringify({ preset, colorScheme: 'light' }))}); true`);
    await open('about:blank');
    await open(`${baseUrl}${route}`);
    if (!(await waitForReady(client))) failures.push(`${label} did not render.`);
    if ((await evaluate(client, 'document.documentElement.lang')) !== locale) failures.push(`${label} is not in ${locale}.`);
    await settleFonts(client);
    await checkRequests(label, new URL(baseUrl).origin);
    // Pictographs such as ☑ are no script's letters, and no text font has them all.
    await evaluate(client, `document.querySelectorAll('${TEXT}').forEach((element) => element.setAttribute('data-symbols', (element.textContent.match(/(?![ -~])\\p{S}/gu) ?? []).length))`);
    const drawn = await platformFonts(client, TEXT);
    if (drawn.length === 0) failures.push(`${label} has no text.`);
    const device = new Map();
    for (const { fonts, symbols } of drawn) {
      const deviceFonts = fonts.filter((entry) => !entry.isCustomFont);
      if (deviceFonts.reduce((sum, font) => sum + font.glyphCount, 0) <= symbols) continue;
      for (const font of deviceFonts) device.set(font.familyName, (device.get(font.familyName) ?? 0) + font.glyphCount);
    }
    for (const [family, count] of device) failures.push(`${label}: ${count} characters show in the device font "${family}".`);
  }
  await client.close();
} catch (error) {
  failures.push(error.message);
} finally {
  if (session) await session.close();
  if (preview) await preview.kill('SIGTERM');
  server?.close();
  rmSync(fixture, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`Self-hosted font verification failed (${failures.length}):`);
  for (const failure of failures.slice(0, 40)) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Self-hosted font verification passed: ${lanes.length} lanes in ${scripts.length} scripts on a static page, ${locales.length} locales and ${presets.length} font lane combinations on the reference site, with no host but the page's own.`);
process.exit(0);
