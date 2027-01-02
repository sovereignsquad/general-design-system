// No route breaks a word that would have fitted on its line, at 390px and 320px.
//
// A word split across lines reads as two words ("Boo k"). A split is a defect only when the
// whole word, measured unbroken in the element's own font, fits in the element's width:
// then a layout squeezed it. A word longer than its line must break, and breaks at a hyphen,
// slash, dash, comma or semicolon are ordinary line-break opportunities. Inside code, any
// punctuation is a break opportunity.
//
// Text that is aria-hidden, invisible or boxless is skipped.
//
// Long labels: the button, badge and switch specimens and the home page's checkbox take each shipped
// language's longest messages and its longest word, at 320px in accessibility mode at 200%. None may be
// clipped, run off the screen or squeeze the checkbox box.

import {
  createCdpClient,
  launchBrowser as launchChromeBrowser,
  startPreviewServer,
  wait,
  waitForReady,
  evaluate,
} from './lib/browser-runtime.mjs';
import { patternRoutes } from './lib/pattern-routes.mjs';
import * as locales from '../packages/gds-core/dist/locales/index.mjs';

const baseUrl = process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system';
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const WIDTHS = [390, 320];

const AUDIT_EXPRESSION = `(() => {
  const found = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;top:0';
  document.body.appendChild(probe);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || el.closest('[aria-hidden="true"]')) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue;
    const inCode = Boolean(el.closest('code, pre'));
    const words = /\\S{3,}/g;
    for (let m = words.exec(node.textContent); m; m = words.exec(node.textContent)) {
      const word = m[0];
      if (/[-\\/\\u2013\\u2014,;]/.test(word) || (inCode && /[^A-Za-z0-9]/.test(word))) continue;
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + word.length);
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
      if (lines.size < 2) continue;
      probe.style.font = style.font;
      probe.style.letterSpacing = style.letterSpacing;
      probe.style.textTransform = style.textTransform;
      probe.textContent = word;
      const available = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (probe.getBoundingClientRect().width > available + 0.5) continue;
      const entry = el.closest('[id^="entry-"]');
      found.push({ word, tag: el.tagName.toLowerCase(), entry: entry ? entry.id : null, width: Math.round(available) });
    }
  }
  probe.remove();
  return found;
})()`;

const LABEL_LOCALES = ['en', 'hu', 'es', 'fr', 'de', 'it', 'ru', 'zh', 'ja', 'ko', 'ar', 'he'];

/** The two longest messages of a pack that take no placeholder and fit a label, and the one with the longest word. */
function longLabels(locale) {
  const messages = Object.values(locales[locale] ?? {})
    .filter((message) => typeof message === 'string' && message.length <= 90 && !message.includes('{'))
    .sort((a, b) => b.length - a.length);
  const longestWord = (message) => Math.max(...message.split(/[\s\-/\u2013\u2014,;]+/).map((word) => word.length));
  const wordiest = [...messages].sort((a, b) => longestWord(b) - longestWord(a))[0];
  return [...new Set([...messages.slice(0, 2), wordiest])].filter(Boolean);
}

/** The specimens to relabel on each route: the root element, the labels in it and how many there must be. */
const LABEL_TARGETS = [
  { route: '/patterns/feedback', root: '[data-gds-button-wrap-reference]', labels: '.mantine-Button-label, .mantine-Badge-label, .mantine-Switch-label', min: 8 },
  { route: '/', root: 'main', labels: '.mantine-Checkbox-label', min: 1 },
];

const labelAudit = ({ root: rootSelector, labels: labelSelector, min }, locale, labels) => `(() => {
  const specimens = document.querySelector(${JSON.stringify(rootSelector)});
  if (!specimens) return ['the label specimens are missing'];
  const root = document.documentElement;
  root.setAttribute('data-gds-accessibility-mode', 'on');
  root.setAttribute('data-gds-text-size', '200');
  root.setAttribute('lang', ${JSON.stringify(locale)});
  // A browser may have no hyphenation dictionary for a language: labels must fit without one.
  if (!document.querySelector('[data-no-hyphens]')) document.head.insertAdjacentHTML('beforeend', '<style data-no-hyphens>* { hyphens: manual !important; }</style>');
  specimens.setAttribute('dir', ${JSON.stringify(['ar', 'he'].includes(locale) ? 'rtl' : 'ltr')});
  const labels = ${JSON.stringify(labels)};
  const targets = specimens.querySelectorAll(${JSON.stringify(labelSelector)});
  const found = [];
  if (targets.length < ${min}) found.push('only ' + targets.length + ' specimen labels');
  // Every label takes every message, so what the check covers does not depend on the order of the specimens.
  for (const text of labels) {
    for (const label of targets) {
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) node.textContent = text;
    }
    for (const label of targets) {
      const box = label.closest('.mantine-Button-root, .mantine-Badge-root') ?? label;
      // A loading button slides its label out under the spinner.
      if (box.hasAttribute('data-loading')) continue;
      const name = (box.className.toString().match(/mantine-(?:Button|Badge|Switch|Checkbox)-[a-z]+/)?.[0] ?? box.tagName) + ' "' + text + '"';
      for (const el of box === label ? [label] : [box, label]) {
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
          found.push(name + ' clips its label (' + el.scrollWidth + 'x' + el.scrollHeight + ' in ' + el.clientWidth + 'x' + el.clientHeight + ')');
          break;
        }
      }
      for (const section of box.querySelectorAll('[data-position]')) {
        if (section.scrollWidth > section.clientWidth + 1) found.push(name + ' squeezes its icon under the label');
      }
      const rect = box.getBoundingClientRect();
      if (rect.left < -0.5 || rect.right > root.clientWidth + 0.5) found.push(name + ' runs off the screen');
    }
    for (const inner of specimens.querySelectorAll('.mantine-Checkbox-inner:has(~ * .mantine-Checkbox-label)')) {
      const control = inner.querySelector('input').getBoundingClientRect();
      if (inner.getBoundingClientRect().width < control.width - 0.5) found.push('a long label squeezes the checkbox box');
    }
  }
  return found;
})()`;

const routes = patternRoutes();
if (routes.length === 0) {
  console.error('No routes declared — refusing to pass vacuously.');
  process.exit(1);
}

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'word-wrap' });
const browserSession = await launchChromeBrowser({
  tmpPrefix: 'gds-word-wrap-',
  portBase: 9300,
  portRange: 100,
  windowSize: '390,844',
  verificationLabel: 'word-wrap',
  unrefBrowser: true,
});

const problems = [];
let sweeps = 0;

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  for (const width of WIDTHS) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 2, mobile: true });
    for (const route of routes) {
      await client.send('Page.navigate', { url: `${baseUrl.replace(/\/$/, '')}${route}` });
      if (!(await waitForReady(client))) {
        problems.push(`${route} at ${width}px: page did not render readable content.`);
        continue;
      }
      await wait(250);
      const found = await evaluate(client, AUDIT_EXPRESSION);
      sweeps += 1;
      for (const f of found) {
        problems.push(`${route} at ${width}px: "${f.word}" in <${f.tag}>${f.entry ? ` (${f.entry})` : ''} breaks mid-word though it fits in ${f.width}px.`);
      }
    }
  }
  await client.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const locale of LABEL_LOCALES) {
    const labels = longLabels(locale);
    for (const target of LABEL_TARGETS) {
      await client.send('Page.navigate', { url: `${baseUrl.replace(/\/$/, '')}${target.route}` });
      // Twenty-four full loads in a row: allow for a slow one.
      if (labels.length === 0 || !(await waitForReady(client, { timeout: 45000 }))) {
        problems.push(`${target.route} (${locale}): no labels or no rendered page.`);
        continue;
      }
      await wait(250);
      for (const problem of await evaluate(client, labelAudit(target, locale, labels))) problems.push(`${target.route} (${locale}): ${problem}.`);
    }
  }
  await client.close();
} finally {
  await browserSession.close();
  await server?.kill('SIGTERM');
}

if (problems.length > 0) {
  console.error(`Word wrap failed (${problems.length}):`);
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log(`Word wrap passed: ${routes.length} routes at ${WIDTHS.join('px and ')}px (${sweeps} sweeps); no word that fits its line breaks mid-word. Long labels in ${LABEL_LOCALES.length} languages at 200% are not clipped.`);
process.exit(0);
