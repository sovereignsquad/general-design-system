// GdsProse in a real browser (#819): every covered element takes its size, weight, colour and spacing
// from tokens, the page does not scroll sideways at 320px, a table stays a table for assistive
// technology, and a Button or GdsBadge inside prose looks as it does outside.

import { createCdpClient, evaluate, launchBrowser, startPreviewServer, wait, waitForReady } from './lib/browser-runtime.mjs';

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const failures = [];

const IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='300'/%3E";
const FIXTURE = [
  '<p id="first">First</p>',
  ...[1, 2, 3, 4, 5, 6].map((level) => `<h${level}>Heading ${level}</h${level}>`),
  '<p>A <a href="#x">link</a>, <strong>strong</strong>, <em>emphasis</em> and <code>inline_code_without_a_place_to_break_the_line</code>.</p>',
  '<ul><li>One<ul><li>Nested</li></ul></li><li><input type="checkbox" checked disabled aria-label="Done"> Task</li></ul>',
  '<ol><li>First step</li></ol>',
  '<blockquote><p>Quote</p></blockquote>',
  '<pre><code>npm run build -- --a-very-long-option-name=with-a-very-long-value-in-it</code></pre>',
  '<hr>',
  '<table><caption>Roles</caption><thead><tr><th>Role</th><th>Token</th><th>Use</th></tr></thead><tbody><tr><td>Body</td><td>--gds-text-body</td><td>Paragraphs</td></tr></tbody></table>',
  `<figure><picture><img src="${IMAGE}" alt="Plan"></picture><figcaption>Figure</figcaption></figure>`,
  '<video></video>',
  '<p id="last">Last</p>',
].join('');

const heading = (level, size, line) => [`h${level}`, { 'font-size': size, 'line-height': line, 'font-weight': 'var(--gds-weight-bold)', color: 'var(--gds-text-primary)', 'font-family': 'var(--gds-font-family-display)', 'margin-top': 'var(--gds-space-lg)', 'margin-bottom': 'var(--gds-space-xs)' }];
const EXPECTED = [
  ['#last', { 'font-size': 'var(--gds-font-size-md)', 'line-height': 'var(--gds-line-height-md)', color: 'var(--gds-text-body)', 'font-family': 'var(--gds-font-family-body)' }],
  ['#first', { 'margin-bottom': 'var(--gds-space-md)' }],
  heading(1, 'min(var(--gds-font-size-3xl), var(--gds-heading-max-size))', 'var(--gds-line-height-3xl)'),
  heading(2, 'min(var(--gds-font-size-2xl), var(--gds-heading-max-size))', 'var(--gds-line-height-2xl)'),
  heading(3, 'var(--gds-font-size-xl)', 'var(--gds-line-height-sm)'),
  heading(4, 'var(--gds-font-size-lg)', 'var(--gds-line-height-sm)'),
  heading(5, 'var(--gds-font-size-md)', 'var(--gds-line-height-md)'),
  heading(6, 'var(--gds-font-size-sm)', 'var(--gds-line-height-md)'),
  ['a', { color: 'LINK', 'text-decoration-line': 'underline' }],
  ['strong', { 'font-weight': 'var(--gds-weight-bold)' }],
  ['em', { 'font-style': 'italic', 'font-size': 'var(--gds-font-size-md)' }],
  [':scope > ul', { 'padding-left': 'var(--gds-space-lg)', 'margin-bottom': 'var(--gds-space-md)' }],
  ['li > ul', { 'padding-left': 'var(--gds-space-lg)', 'margin-top': 'var(--gds-space-2xs)' }],
  ['li:has(> input)', { 'list-style-type': 'none', 'margin-top': 'var(--gds-space-2xs)' }],
  ['li input', { width: 'var(--gds-space-md)', height: 'var(--gds-space-md)' }],
  ['ol', { 'padding-left': 'var(--gds-space-lg)', 'margin-bottom': 'var(--gds-space-md)' }],
  ['blockquote', { color: 'var(--gds-text-meta)', 'padding-left': 'var(--gds-space-md)', 'border-left-color': 'var(--gds-border-card)', 'margin-bottom': 'var(--gds-space-md)' }],
  ['p > code', { 'font-family': 'var(--gds-font-family-mono)', 'font-size': 'var(--gds-font-size-sm)', 'border-top-left-radius': 'var(--gds-radius-sm)', 'border-top-color': 'var(--gds-border-card)', 'padding-left': 'var(--gds-space-2xs)' }],
  ['pre', { 'font-family': 'var(--gds-font-family-mono)', 'font-size': 'var(--gds-font-size-sm)', 'border-top-left-radius': 'var(--gds-radius-md)', 'padding-top': 'var(--gds-space-sm)', 'margin-bottom': 'var(--gds-space-md)' }],
  ['hr', { 'margin-top': 'var(--gds-space-lg)', 'border-top-color': 'var(--gds-border-card)' }],
  ['table', { 'margin-bottom': 'var(--gds-space-md)', 'font-size': 'var(--gds-font-size-md)' }],
  ['caption', { color: 'var(--gds-text-meta)', 'font-size': 'var(--gds-font-size-sm)', 'padding-top': 'var(--gds-space-2xs)' }],
  ['th', { 'font-weight': 'var(--gds-weight-semibold)', 'padding-left': 'var(--gds-space-xs)', 'border-top-color': 'var(--gds-border-card)' }],
  ['td', { 'padding-top': 'var(--gds-space-2xs)', color: 'var(--gds-text-body)', 'border-top-color': 'var(--gds-border-card)' }],
  ['figure', { 'margin-left': '0px', 'margin-bottom': 'var(--gds-space-md)' }],
  ['figcaption', { color: 'var(--gds-text-meta)', 'font-size': 'var(--gds-font-size-sm)' }],
];

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'prose' });
const session = await launchBrowser({ tmpPrefix: 'gds-prose-', portBase: 9900, portRange: 90, windowSize: '1280,900', verificationLabel: 'prose', unrefBrowser: true });
let measured = 0;

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  const width = (px) => client.send('Emulation.setDeviceMetricsOverride', { width: px, height: 900, deviceScaleFactor: 1, mobile: px < 600 });
  await width(1280);
  await client.send('Page.navigate', { url: `${baseUrl}/foundations#typography` });
  if (!(await waitForReady(client))) failures.push('/foundations did not render.');
  let found = false;
  for (let i = 0; i < 50 && !found; i += 1) {
    found = await evaluate(client, `Boolean(document.querySelector('[data-gds-typography-system-reference] .gds-prose'))`);
    if (!found) await wait(200);
  }
  if (!found) failures.push('No GdsProse specimen on /foundations.');
  else {
    await evaluate(client, `(() => {
      const prose = document.querySelector('[data-gds-typography-system-reference] .gds-prose');
      prose.setAttribute('data-prose-fixture', '');
      prose.innerHTML = ${JSON.stringify(FIXTURE)};
      const still = document.createElement('style');
      still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
      document.head.append(still);
    })()`);

    for (const scheme of ['light', 'dark']) {
      const result = await evaluate(client, `(() => {
        document.documentElement.setAttribute('data-mantine-color-scheme', '${scheme}');
        const prose = document.querySelector('[data-prose-fixture]');
        const wrong = [];
        let count = 0;
        for (const [selector, styles] of ${JSON.stringify(EXPECTED)}) {
          const element = prose.querySelector(selector);
          if (!element) { wrong.push(selector + ' is missing'); continue; }
          // The expected value is read from the same kind of element, outside the prose rules.
          const probe = document.createElement('div');
          probe.style.cssText = 'position:absolute;box-sizing:content-box;border-style:solid';
          for (const [name, declared] of Object.entries(styles)) {
            // A preset paints every anchor with its own link colour.
            const value = declared === 'LINK' ? (document.documentElement.dataset.gdsThemePreset ? 'var(--gds-vibe-link)' : 'var(--gds-text-link)') : declared;
            for (const [, token] of value.matchAll(/var\\((--[a-z0-9-]+)\\)/g)) {
              if (!getComputedStyle(element).getPropertyValue(token).trim()) wrong.push(selector + ': ' + token + ' has no value');
            }
            probe.style.setProperty(name, value);
          }
          prose.parentElement.append(probe);
          const actual = getComputedStyle(element);
          const expected = getComputedStyle(probe);
          for (const name of Object.keys(styles)) {
            count += 1;
            if (actual.getPropertyValue(name) !== expected.getPropertyValue(name)) {
              wrong.push(selector + ' ' + name + ': ' + actual.getPropertyValue(name) + ', token says ' + expected.getPropertyValue(name));
            }
          }
          probe.remove();
        }
        return { wrong, count };
      })()`);
      measured += result.count;
      for (const entry of result.wrong) failures.push(`${scheme}: ${entry}`);

      const nested = await evaluate(client, `(() => {
        const prose = document.querySelector('[data-prose-fixture]');
        const sources = { Button: document.querySelector('.mantine-Button-root'), GdsBadge: document.querySelector('.mantine-Badge-root') };
        const wrong = [];
        for (const [name, source] of Object.entries(sources)) {
          if (!source) { wrong.push('No ' + name + ' on the page to compare'); continue; }
          const link = source.cloneNode(true);
          const samples = [[name, source.cloneNode(true)]];
          if (name === 'Button') {
            const anchor = document.createElement('a');
            for (const attribute of link.attributes) anchor.setAttribute(attribute.name, attribute.value);
            anchor.href = '#x';
            anchor.append(...link.childNodes);
            samples.push(['Button as a link', anchor]);
          }
          for (const [label, sample] of samples) {
            const outside = document.createElement('div');
            const inside = document.createElement('div');
            outside.append(sample.cloneNode(true));
            inside.append(sample);
            prose.before(outside);
            prose.children[1].after(inside);
            const pairs = [[outside.firstChild, inside.firstChild], ...[...outside.firstChild.querySelectorAll('*')].map((node, i) => [node, inside.firstChild.querySelectorAll('*')[i]])];
            for (const [a, b] of pairs) {
              const before = getComputedStyle(a);
              const after = getComputedStyle(b);
              for (const property of before) {
                if (/^--|origin$/.test(property)) continue;
                if (before.getPropertyValue(property) !== after.getPropertyValue(property)) {
                  wrong.push(label + ' ' + a.tagName.toLowerCase() + ' ' + property + ': ' + before.getPropertyValue(property) + ' outside, ' + after.getPropertyValue(property) + ' inside');
                }
              }
            }
            outside.remove();
            inside.remove();
          }
        }
        return wrong;
      })()`);
      for (const entry of nested) failures.push(`${scheme}: ${entry}`);
    }

    await width(320);
    await wait(500);
    const narrow = await evaluate(client, `(() => {
      const prose = document.querySelector('[data-prose-fixture]');
      const box = prose.getBoundingClientRect();
      return {
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        wide: [...prose.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > box.right + 1).map((el) => el.tagName.toLowerCase()),
      };
    })()`);
    if (narrow.page > 0) failures.push(`320px: the page scrolls sideways by ${narrow.page}px.`);
    if (narrow.wide.length) failures.push(`320px: wider than the prose: ${[...new Set(narrow.wide)].join(', ')}.`);

    const { nodes } = await client.send('Accessibility.getFullAXTree');
    if (!nodes.some((node) => node.role?.value === 'table' && node.name?.value === 'Roles')) failures.push('320px: the table has no table role named by its caption.');
  }
  await client.close();
} finally {
  await session.close();
  await server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`verify:prose-runtime failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`verify:prose-runtime passed: ${measured} values from tokens in light and dark, Button and GdsBadge unchanged inside prose, no sideways scroll at 320px, table role kept.`);
process.exit(0);
