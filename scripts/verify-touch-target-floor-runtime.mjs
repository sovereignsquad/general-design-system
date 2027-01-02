// Counts interactive elements below the 44px touch-target floor (GDS_MIN_TARGET_PX,
// packages/gds-theme/src/axes.ts) on every route, on a touch screen, where GDS controls grow to that
// floor. Dense xs/sm controls (GDS_CONTROL_HEIGHT_EXCEPTIONS) and marked controls are excepted.
// Fails when a route cannot be measured or the count is over `touchTargetFloorViolations` in
// audit/budgets.json.
// `--pointer fine` counts with a mouse instead: it prints the count and neither writes nor fails.
// Output: audit/touch-target-floor.json

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createCdpClient, launchBrowser as launchChromeBrowser, startPreviewServer as startChromePreviewServer,
  wait, waitForReady, waitForSettledLayout, evaluate, disposeBrowser,
} from './lib/browser-runtime.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const fail = (msg) => { console.error(`FAIL ${msg}`); process.exit(1); };

const { GDS_MIN_TARGET_PX, GDS_CONTROL_HEIGHT_EXCEPTIONS } = await import(join(ROOT, 'packages/gds-theme/dist/index.js'));
const { patternRoutes } = await import(join(ROOT, 'scripts/lib/pattern-routes.mjs'));

const routes = patternRoutes();
if (!routes.length) fail('No routes resolved; the gate cannot measure vacuously.');
if (!GDS_MIN_TARGET_PX) fail('GDS_MIN_TARGET_PX did not resolve from the built gds-theme package.');

const baseUrl = process.env.GDS_TOUCH_TARGET_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system';
const fine = process.argv[process.argv.indexOf('--pointer') + 1] === 'fine';
const budget = JSON.parse(readFileSync(join(ROOT, 'audit/budgets.json'), 'utf8')).budgets.touchTargetFloorViolations.value;
const ownsPreviewServer = !process.env.GDS_TOUCH_TARGET_BASE_URL;

const MEASURE = (minTarget) => `(() => {
  const MIN_TARGET = ${minTarget};
  const EXEMPT_SIZES = new Set(${JSON.stringify(Object.keys(GDS_CONTROL_HEIGHT_EXCEPTIONS ?? {}))});

  const visible = (el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && s.clipPath !== 'inset(50%)' && r.width > 0 && r.height > 0;
  };

  // The element with an ::after stretched over more than the element itself.
  const boxesOf = (el) => {
    const boxes = [el.getBoundingClientRect()];
    const after = getComputedStyle(el, '::after');
    const own = getComputedStyle(el);
    if (after.content === 'none' || after.position !== 'absolute' || after.pointerEvents === 'none' || own.overflow !== 'visible') return boxes;
    const host = own.position === 'static' ? el.offsetParent : el;
    const box = host?.getBoundingClientRect();
    if (!box) return boxes;
    const scale = box.width / host.offsetWidth;
    const edge = (side) => (Number.parseFloat(after[side]) || 0) * scale;
    return [...boxes, { left: box.left + edge('left'), top: box.top + edge('top'), right: box.right - edge('right'), bottom: box.bottom - edge('bottom') }];
  };
  // What takes the press: the control, the labels of a checkbox or radio, the box a field is drawn in.
  const target = (el) => {
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? el.closest('.mantine-Input-wrapper') : null;
    const parts = /^(checkbox|radio)$/.test(el.type) ? [el, ...(el.labels ?? [])] : field ? [el, field] : [el];
    const boxes = parts.flatMap(boxesOf);
    return {
      width: Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left)),
      height: Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top)),
    };
  };

  const INTERACTIVE = 'button, a[href], input:not([type=hidden]), select, textarea, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"]';
  const rows = [];
  for (const el of document.querySelectorAll(INTERACTIVE)) {
    if (!visible(el)) continue;
    const r = target(el);
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w >= MIN_TARGET && h >= MIN_TARGET) continue;

    // WCAG 2.5.8's inline-text-link exception: a link inside a run of body text, sized by its
    // own text metrics rather than as a discrete control, is exempt from the target-size rule.
    const inlineInText = el.tagName === 'A' && el.parentElement
      // Headings and phrasing elements are runs of text too: an issue reference in a release
      // heading ("Saved views (#42)") or in bold text sits in its line like one in a paragraph.
      && ['P', 'SPAN', 'LI', 'TD', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'STRONG', 'EM', 'B', 'I', 'SMALL', 'DD', 'DT', 'FIGCAPTION', 'BLOCKQUOTE'].includes(el.parentElement.tagName)
      && getComputedStyle(el).display.startsWith('inline');
    if (inlineInText) continue;

    // Exempt if this control opted out (data-gds-target-exception) or is a Mantine control
    // at a documented xs/sm size step (GDS_CONTROL_HEIGHT_EXCEPTIONS).
    const exceptionMarker = el.getAttribute('data-gds-target-exception');
    const mantineSize = el.getAttribute('data-size');
    if (exceptionMarker) continue;
    if (mantineSize && EXEMPT_SIZES.has(mantineSize)) continue;

    rows.push({
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 60),
      label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 50),
      w, h,
      // Recorded so a finding can be classified as a discrete target or an inline link
      // without re-running the sweep: these are the two inputs the WCAG 2.5.8 exception
      // above reads, and a violation that survives it must be explainable by one of them.
      parent: el.parentElement ? el.parentElement.tagName.toLowerCase() : null,
      display: getComputedStyle(el).display,
    });
  }
  return rows;
})()`;

// The first line of a label beside its box, and the text of a field of one line in its middle.
const MISALIGNED = (min) => `(() => {
  const middle = (r) => r.top + r.height / 2;
  const off = [];
  for (const box of document.querySelectorAll('.gds-choice-box')) {
    const label = box.parentElement.querySelector('.gds-choice-label > label');
    if (!label || !label.textContent.trim() || !box.getBoundingClientRect().height) continue;
    const text = document.createRange();
    text.selectNodeContents(label);
    const by = Math.round(middle(box.getBoundingClientRect()) - middle(text.getClientRects()[0]));
    if (Math.abs(by) > 2) off.push(label.textContent.trim().slice(0, 50) + ': box ' + by + 'px from its label');
  }
  for (const field of document.querySelectorAll('textarea')) {
    const style = getComputedStyle(field);
    const height = field.offsetHeight;
    if (!height || height > ${min} || field.closest('[aria-hidden="true"]')) continue;
    const by = Math.round(parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth) + parseFloat(style.lineHeight) / 2 - height / 2);
    if (Math.abs(by) > 2) off.push((field.getAttribute('aria-label') || field.placeholder || 'textarea') + ': text ' + by + 'px from the middle of its field');
  }
  return off;
})()`;

const previewServer = await startChromePreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'touch-target-floor' });
const browserSession = await launchChromeBrowser({
  tmpPrefix: 'gds-touch-target-', portBase: 9800, portRange: 200, windowSize: '1280,900', verificationLabel: 'touch-target-floor',
});
const client = await createCdpClient(browserSession.webSocketDebuggerUrl);

const findings = [];
let totalUnexempt = 0;
const skipped = [];
const misaligned = [];

try {
  await client.send('Page.enable');
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: !fine });
  for (const route of routes) {
    try {
      await client.send('Page.navigate', { url: `${baseUrl.replace(/\/$/, '')}${route}` });
      await wait(300);
      if (!(await waitForReady(client))) throw new Error('the page did not render');
      await waitForSettledLayout(client);
      if (!fine && !(await evaluate(client, `matchMedia('(pointer: coarse)').matches`))) throw new Error('the browser does not emulate a touch screen');
      const rows = await evaluate(client, MEASURE(GDS_MIN_TARGET_PX));
      totalUnexempt += rows.length;
      for (const row of rows) findings.push({ route, ...row });
      for (const line of await evaluate(client, MISALIGNED(GDS_MIN_TARGET_PX))) misaligned.push(`${route} ${line}`);
    } catch (error) {
      skipped.push({ route, reason: String(error).slice(0, 200) });
    }
  }
} finally {
  await client.close?.();
  await disposeBrowser(browserSession.browser, browserSession.userDataDir);
  await previewServer?.kill?.('SIGTERM');
}

const report = {
  pointer: 'coarse',
  minTargetPx: GDS_MIN_TARGET_PX,
  routesSwept: routes.length,
  routesSkipped: skipped,
  totalUnexemptViolations: totalUnexempt,
  findings: findings.slice(0, 500),
  findingsTruncated: findings.length > 500,
};

if (!fine) writeFileSync(join(ROOT, 'audit/touch-target-floor.json'), JSON.stringify(report, null, 2));

console.log(`Touch-target floor, ${fine ? 'mouse' : 'touch screen'}`);
console.log(`  routes swept          ${routes.length - skipped.length}/${routes.length}`);
console.log(`  unexempt violations   ${totalUnexempt}  (below ${GDS_MIN_TARGET_PX}px, no recorded exception)`);
if (findings.length > 500) console.log(`  findings truncated to 500 of ${findings.length}`);
if (skipped.length) fail(`${skipped.length} route(s) not measured:\n${skipped.map((s) => `  ${s.route}: ${s.reason}`).join('\n')}`);
if (misaligned.length) fail(`${misaligned.length} control(s) out of line:\n${misaligned.slice(0, 20).map((line) => `  ${line}`).join('\n')}`);
if (fine) process.exit(0);
if (totalUnexempt > budget) fail(`${totalUnexempt} targets are below ${GDS_MIN_TARGET_PX}px; the budget is ${budget}. audit/touch-target-floor.json lists them.`);
console.log(`\nWithin the budget of ${budget}.${totalUnexempt < budget ? ' Lower it in audit/budgets.json to the measured count.' : ''}`);
process.exit(0);
