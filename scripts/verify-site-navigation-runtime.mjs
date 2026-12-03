// Readers can reach and find everything on the reference site, checked in a browser against the
// built playground:
//
// - links: every internal link rendered on every route stays under the site base path, lands on
//   a declared route, and its #fragment names an element on the landing page;
// - reach: every declared route is linked from the shell navigation, or is a sub-page linked
//   from the page of the navigation entry it sits under;
// - first visit: no dialog opens on its own and the page starts at the top;
// - dialogs: no route opens a dialog on its own;
// - scroll: a new page starts at the top, Back returns to the position it was left at, and a
//   #fragment link scrolls to its target and moves focus to it;
// - search: Ctrl+K opens site search, and each query in SEARCH_EXPECTATIONS returns the expected
//   destination among its first three results; Enter on a result lands on it.
// - headings: every route renders exactly one h1.
// - page navigation: on a phone, /install's section list starts collapsed, opens, and its link
//   lands below the header; Back to top appears after the first screen, is at least 44px tall,
//   returns to the top and focuses the h1.

import {
  createCdpClient,
  launchBrowser as launchChromeBrowser,
  startPreviewServer,
  wait,
  waitForReady,
  evaluate,
} from './lib/browser-runtime.mjs';
import { readFileSync } from 'node:fs';
import { patternRoutes } from './lib/pattern-routes.mjs';

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const basePath = new URL(baseUrl).pathname.replace(/\/$/, '');

// Query -> an href the first three results must include.
const SEARCH_EXPECTATIONS = [
  ['table', '/patterns/data#entry-simple-data-tables'],
  ['date picker', '/patterns/operations#entry-forms'],
  ['dialog', '/patterns/feedback#entry-modals'],
  ['changelog', '/releases'],
  ['tokens', '/foundations'],
  ['button', '/components#entry-buttons'],
  ['map', '/patterns/public#entry-gds-map'],
  ['Next.js', '/install#server-components'],
  ['server components', '/install#server-components'],
  ['troubleshooting', '/install#when-something-fails'],
  ['GdsProvider', '/install#add-provider'],
  ['license', '/install#supported-versions'],
  ['licence', '/install#supported-versions'],
  ['GdsModal', '/components#component-GdsModal'],
];

// Every search result that names a #fragment must reach it, like any link on the site.
const searchIndexHrefs = JSON.parse(
  readFileSync(new URL('../apps/playground/src/generated-site-search-index.ts', import.meta.url), 'utf8')
    .split('siteSearchIndex: GdsSearchItem[] = ')[1].replace(/;\s*$/, ''),
).map((item) => item.href).filter((href) => href.includes('#'));

const routes = patternRoutes();
if (routes.length === 0) {
  console.error('No routes declared — refusing to pass vacuously.');
  process.exit(1);
}
const declared = new Set(routes);

const problems = [];
const stats = { pages: 0, links: 0, targets: 0, journeys: 0, queries: 0 };

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'site-navigation' });
const browserSession = await launchChromeBrowser({
  tmpPrefix: 'gds-site-navigation-',
  portBase: 9400,
  portRange: 100,
  windowSize: '1280,900',
  verificationLabel: 'site-navigation',
  unrefBrowser: true,
});

const LINKS_EXPRESSION = `(() => [...document.querySelectorAll('a[href]')]
  .map((a) => ({
    href: a.getAttribute('href'),
    resolved: a.href,
    inNav: Boolean(a.closest('nav')),
  }))
  .filter((l) => { try { return new URL(l.resolved).origin === location.origin; } catch { return false; } }))()`;

// The text each page renders, whatever source it comes from (site copy, package components,
// registries), uses no internal shorthand or tracker numbers. Release notes (the /releases page
// and any GdsReleaseNotes) cite issues by design.
// Export names such as getGdsVibeThemes or VibeThemeScope are not matched.
const PLAIN_LANGUAGE_EXEMPT = new Set(['/releases']);
const PLAIN_LANGUAGE_EXPRESSION = `(() => {
  const banned = [
    [/\\bSSOT\\b/, 'SSOT'],
    [/\\bruntime lanes?\\b/i, 'runtime lane'],
    [/(?<![A-Za-z])VibeThemes?(?![A-Za-z])/, 'VibeTheme'],
    [/\\bGH-\\d+\\b/, 'a GH- tracker number'],
    [/\\b(?:issues?|epic) #?\\d{2,4}\\b/i, 'an issue number'],
    [/(?:^|[\\s(,])#[1-9]\\d{2,3}(?![\\w])/, 'a #NNN tracker number'],
  ];
  const root = document.querySelector('[data-gds-docs-shell-content]') ?? document.body;
  // Release notes (GdsReleaseNotes, also rendered as a demo) cite issues by design.
  const releaseLines = new Set([...root.querySelectorAll('[data-gds-release-notes]')].flatMap((el) => el.innerText.split('\\n')));
  const hits = [];
  for (const line of root.innerText.split('\\n').filter((l) => !releaseLines.has(l))) {
    for (const [pattern, label] of banned) {
      if (pattern.test(line)) { hits.push({ label, line: line.trim().slice(0, 100) }); break; }
    }
  }
  return hits.slice(0, 5);
})()`;

// Static hosting serves each route as a directory, so `/install/` and `/install` are one page.
const sitePath = (pathname) => {
  if (!(pathname.startsWith(`${basePath}/`) || pathname === basePath)) return null;
  const path = pathname.slice(basePath.length) || '/';
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
};

async function open(client, path) {
  await client.send('Page.navigate', { url: `${baseUrl}${path}` });
  const ready = await waitForReady(client);
  await wait(300);
  return ready;
}

// Waits for an in-page navigation away from `from.href` to commit, then for the page to render.
// The router renders a lazily loaded route inside a transition: the URL changes first and the
// old page stays on screen until the new one commits. A new page sets document.title
// (DocsPageShell), so after the URL moves to another path, wait for the title to change before
// reading the page. A hash-only move stays on the same page and keeps its title.
async function settle(client, from) {
  const fromHref = from?.href;
  if (fromHref) {
    // A plain link loads a new document, which ends the evaluation; that counts as moved.
    const moved = await evaluate(client, `new Promise((resolve) => {
      const deadline = Date.now() + 8000;
      const poll = () => {
        if (location.href !== ${JSON.stringify(fromHref)}) resolve(true);
        else if (Date.now() > deadline) resolve(false);
        else setTimeout(poll, 25);
      };
      poll();
    })`).catch((error) => (/navigated|closed|context/i.test(error.message) ? true : Promise.reject(error)));
    if (!moved) throw new Error(`location stayed on ${fromHref}`);
    const rendered = await evaluate(client, `new Promise((resolve) => {
      const fromPath = new URL(${JSON.stringify(fromHref)}).pathname;
      const deadline = Date.now() + 15000;
      const poll = () => {
        if (location.pathname === fromPath || document.title !== ${JSON.stringify(from.title)}) resolve(true);
        else if (Date.now() > deadline) resolve(false);
        else setTimeout(poll, 25);
      };
      poll();
    })`).catch((error) => (/navigated|closed|context/i.test(error.message) ? true : Promise.reject(error)));
    if (!rendered) throw new Error(`the page for ${await evaluate(client, 'location.pathname')} did not render within 15 s (document.title unchanged)`);
  }
  await wait(300);
  return waitForReady(client);
}
const here = (client) => evaluate(client, '({ href: location.href, title: document.title })');

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // ── First visit: no dialog, top of page ────────────────────────────────────
  if (!(await open(client, '/'))) problems.push('/: page did not render readable content.');
  await wait(1500);
  const first = await evaluate(client, `({
    dialogs: [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getBoundingClientRect().height > 0).length,
    scrollY: Math.round(window.scrollY),
  })`);
  if (first.dialogs > 0) problems.push(`/ first visit: ${first.dialogs} dialog(s) opened without the reader asking.`);
  if (first.scrollY !== 0) problems.push(`/ first visit: page starts scrolled to ${first.scrollY}px, not the top.`);

  // ── Reach: every declared route is in the shell navigation, or is a sub-page linked from
  // the page of a navigation entry it sits under (/patterns -> /patterns/data).
  const linkedPaths = (links, navOnly) => new Set(links
    .filter((l) => !navOnly || l.inNav)
    .map((l) => sitePath(new URL(l.resolved).pathname))
    .filter(Boolean));
  const navPaths = linkedPaths(await evaluate(client, LINKS_EXPRESSION), true);
  const reachable = new Set(navPaths);
  for (const parent of navPaths) {
    if (parent === '/' || !routes.some((route) => route.startsWith(`${parent}/`))) continue;
    if (!(await open(client, parent))) continue;
    for (const path of linkedPaths(await evaluate(client, LINKS_EXPRESSION), false)) {
      if (path.startsWith(`${parent}/`)) reachable.add(path);
    }
  }
  for (const route of routes) {
    if (!reachable.has(route)) problems.push(`${route}: not linked from the site navigation or from the page of the section it belongs to.`);
  }

  // ── Links: collect from every route ────────────────────────────────────────
  const destinations = new Map(); // site path -> { from: Set, fragments: Map<id, from> }
  for (const route of routes) {
    if (!(await open(client, route))) {
      problems.push(`${route}: page did not render readable content.`);
      continue;
    }
    stats.pages += 1;
    const pageHeadings = await evaluate(client, `[...document.querySelectorAll('h1')].map((heading) => heading.textContent.trim())`);
    if (pageHeadings.length !== 1) problems.push(`${route}: ${pageHeadings.length} h1 headings (${pageHeadings.join(' | ')}); a page has exactly one.`);
    const openDialogs = await evaluate(client, `[...document.querySelectorAll('[role="dialog"]')]
      .filter((dialog) => dialog.getBoundingClientRect().height > 0)
      .map((dialog) => dialog.getAttribute('aria-label') || document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent?.trim() || 'unnamed')`);
    if (openDialogs.length) problems.push(`${route}: ${openDialogs.length} dialog(s) open without the reader asking (${openDialogs.join(' | ')}).`);
    if (!PLAIN_LANGUAGE_EXEMPT.has(route)) {
      for (const hit of await evaluate(client, PLAIN_LANGUAGE_EXPRESSION)) problems.push(`${route}: renders ${hit.label}: "${hit.line}"`);
    }
    for (const link of await evaluate(client, LINKS_EXPRESSION)) {
      stats.links += 1;
      const url = new URL(link.resolved);
      const path = sitePath(url.pathname);
      if (path === null) {
        problems.push(`${route}: link "${link.href}" leaves the site base path ${basePath}/.`);
        continue;
      }
      if (!destinations.has(path)) destinations.set(path, { from: route, fragments: new Map() });
      const fragment = decodeURIComponent(url.hash.slice(1));
      if (fragment && !destinations.get(path).fragments.has(fragment)) destinations.get(path).fragments.set(fragment, route);
    }
  }

  for (const href of searchIndexHrefs) {
    const [path, fragment] = href.split('#');
    if (!destinations.has(path)) destinations.set(path, { from: 'the search index', fragments: new Map() });
    if (!destinations.get(path).fragments.has(fragment)) destinations.get(path).fragments.set(fragment, 'the search index');
  }

  for (const [path, { from, fragments }] of destinations) {
    if (!(await open(client, path))) {
      problems.push(`${path} (linked from ${from}): page did not render readable content.`);
      continue;
    }
    const landed = sitePath(await evaluate(client, 'location.pathname'));
    if (!declared.has(landed)) {
      problems.push(`${path} (linked from ${from}): lands on ${landed}, which is not a declared route.`);
      continue;
    }
    if (fragments.size === 0) continue;
    // Targets inside lazily rendered sections can appear after the route content; wait as
    // GdsRouteScroll does (3 s) before reporting one missing.
    const missing = await evaluate(client, `new Promise((resolve) => {
      const ids = ${JSON.stringify([...fragments.keys()])};
      const deadline = Date.now() + 3000;
      const poll = () => {
        const left = ids.filter((id) => !document.getElementById(id));
        if (left.length === 0 || Date.now() > deadline) resolve(left);
        else setTimeout(poll, 100);
      };
      poll();
    })`);
    stats.targets += fragments.size;
    for (const id of missing) problems.push(`${path}#${id} (linked from ${fragments.get(id)}): no element with that id.`);
  }

  // ── Scroll journeys ─────────────────────────────────────────────────────────
  const journey = async (label, fn) => {
    stats.journeys += 1;
    try {
      const failure = await fn();
      if (failure) problems.push(`scroll: ${label}: ${failure}`);
    } catch (error) {
      problems.push(`scroll: ${label}: ${error.message}`);
    }
  };
  const clickLink = (selector) => evaluate(client, `(() => {
    const link = document.querySelector(${JSON.stringify(selector)});
    if (!link) return false;
    link.click();
    return true;
  })()`);

  await open(client, '/components');
  await journey('a new page starts at the top', async () => {
    await evaluate(client, 'window.scrollTo(0, 1500)');
    await wait(300);
    const from = await here(client);
    if (!(await clickLink(`nav a[href="${basePath}/install"]`))) return 'no navigation link to /install';
    await settle(client, from);
    const y = await evaluate(client, 'Math.round(window.scrollY)');
    return y === 0 ? null : `/install opened at ${y}px`;
  });
  await journey('Back returns to the position the page was left at', async () => {
    const from = await here(client);
    await evaluate(client, 'history.back()');
    await settle(client, from);
    const state = await evaluate(client, `new Promise((resolve) => {
      const deadline = Date.now() + 3000;
      const poll = () => {
        const y = Math.round(window.scrollY);
        if (Math.abs(y - 1500) <= 2 || Date.now() > deadline) resolve({ path: location.pathname, y });
        else setTimeout(poll, 50);
      };
      poll();
    })`);
    if (sitePath(state.path) !== '/components') return `Back landed on ${state.path}`;
    return Math.abs(state.y - 1500) <= 2 ? null : `Back restored ${state.y}px, expected 1500px`;
  });
  await journey('a #fragment link scrolls to its target and focuses it', async () => {
    const from = await here(client);
    const href = await evaluate(client, `(() => {
      const a = [...document.querySelectorAll('a[href*="#entry-"]')].find((l) => new URL(l.href).pathname !== location.pathname);
      if (!a) return null;
      a.click();
      return a.getAttribute('href');
    })()`);
    if (!href) return 'no cross-page #entry- link on /components';
    await settle(client, from);
    await wait(600);
    const id = decodeURIComponent(new URL(href, baseUrl).hash.slice(1));
    const state = await evaluate(client, `(() => {
      const target = document.getElementById(${JSON.stringify(id)});
      const header = document.querySelector('header');
      return { found: Boolean(target), top: target ? Math.round(target.getBoundingClientRect().top) + 0 : null, headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : 0, focused: document.activeElement === target };
    })()`);
    if (!state.found) return `${href}: target missing`;
    if (state.top < state.headerBottom - 2) return `${href}: target sits ${state.top}px from the top, under the ${state.headerBottom}px header`;
    if (state.top > state.headerBottom + 200) return `${href}: target sits ${state.top}px from the top of the viewport`;
    return state.focused ? null : `${href}: focus did not move to the target`;
  });

  // An A–Z link opens its page as a new document, deep in a scrolled list. The new page must go to
  // its #fragment, not to a scroll position saved by the previous document (#1043).
  await open(client, '/components');
  await journey('a #fragment link deep in a scrolled page lands on its target', async () => {
    const from = await here(client);
    const href = await evaluate(client, `(() => {
      const links = [...document.querySelectorAll('table a[href*="#entry-"]')].filter((l) => new URL(l.href).pathname !== location.pathname);
      const a = links[Math.floor(links.length * 0.6)];
      if (!a) return null;
      a.scrollIntoView({ block: 'center' });
      if (window.scrollY < 2000) return 'shallow';
      a.click();
      return a.getAttribute('href');
    })()`);
    if (!href) return 'no cross-page #entry- link in the /components A–Z table';
    if (href === 'shallow') return 'the chosen A–Z link sits less than 2000px down /components, so the journey proves nothing';
    await settle(client, from);
    const id = decodeURIComponent(new URL(href, baseUrl).hash.slice(1));
    // A plain link loads a new document; an evaluation that the load interrupts returns nothing,
    // so read again once the new document is ready.
    let top;
    for (let attempt = 0; attempt < 5 && top === undefined; attempt += 1) {
      if (attempt > 0) { await wait(500); await waitForReady(client); }
      top = await evaluate(client, `new Promise((resolve) => {
      const deadline = Date.now() + 4000;
      const poll = () => {
        const target = document.getElementById(${JSON.stringify(id)});
        // + 0 turns -0 into 0, which CDP returns by value (-0 comes back as unserializableValue).
        const header = document.querySelector('header');
        const headerBottom = header ? Math.round(header.getBoundingClientRect().bottom) : 0;
        // Relative to the header's bottom edge: 0 means the target starts right below it.
        const top = target ? Math.round(target.getBoundingClientRect().top) - headerBottom + 0 : null;
        if ((top !== null && top >= -2 && top <= 200) || Date.now() > deadline) resolve(top);
        else setTimeout(poll, 50);
      };
      poll();
    })`).catch(() => undefined);
    }
    if (top === undefined) return `${href}: the new page never answered`;
    if (top === null) return `${href}: target missing`;
    return top >= -2 && top <= 200 ? null : `${href}: target sits ${top}px from the bottom of the header (negative is under it)`;
  });

  // ── Page navigation on a phone ─────────────────────────────────────────────
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await open(client, '/install');
  await wait(800);
  await journey('on a phone, the section list opens and its link lands below the header', async () => {
    const state = await evaluate(client, `(() => {
      const details = document.querySelector('nav[data-gds-page-contents] details');
      if (!details) return { found: false };
      const wasOpen = details.open;
      details.querySelector('summary').click();
      return { found: true, wasOpen, links: details.querySelectorAll('a').length };
    })()`);
    if (!state.found) return '/install renders no section list';
    if (state.wasOpen) return 'the section list starts open on a phone';
    if (state.links < 2) return `the section list has ${state.links} link(s)`;
    await wait(300);
    const href = await evaluate(client, `(() => {
      const links = document.querySelectorAll('nav[data-gds-page-contents] a');
      const a = links[1];
      a.click();
      return a.getAttribute('href');
    })()`);
    await wait(800);
    const id = decodeURIComponent(href.slice(href.indexOf('#') + 1));
    const top = await evaluate(client, `(() => {
      const el = document.getElementById(${JSON.stringify(id)});
      const header = document.querySelector('header');
      return el ? Math.round(el.getBoundingClientRect().top - (header ? header.getBoundingClientRect().bottom : 0)) + 0 : null;
    })()`);
    if (top === null) return `${href}: target missing`;
    return top >= -2 && top <= 200 ? null : `${href}: target sits ${top}px from the bottom of the header`;
  });
  await journey('on a phone, Back to top returns to the top and focuses the h1', async () => {
    await evaluate(client, 'window.scrollTo(0, window.innerHeight * 3)');
    await wait(500);
    const button = await evaluate(client, `(() => {
      const button = document.querySelector('[data-gds-back-to-top] button');
      return button ? Math.round(button.getBoundingClientRect().height) : null;
    })()`);
    if (button === null) return 'no Back to top button after scrolling three screens';
    if (button < 44) return `Back to top is ${button}px tall, under the 44px target floor`;
    await evaluate(client, `document.querySelector('[data-gds-back-to-top] button').click()`);
    const state = await evaluate(client, `new Promise((resolve) => {
      const deadline = Date.now() + 3000;
      const poll = () => {
        const y = Math.round(window.scrollY);
        if (y === 0 || Date.now() > deadline) resolve({ y, focus: document.activeElement?.tagName ?? null });
        else setTimeout(poll, 50);
      };
      poll();
    })`);
    if (state.y !== 0) return `the page stayed at ${state.y}px`;
    return state.focus === 'H1' ? null : `focus is on ${state.focus}, not the h1`;
  });
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // ── Search ─────────────────────────────────────────────────────────────────
  await open(client, '/');
  for (const [query, expected] of SEARCH_EXPECTATIONS) {
    stats.queries += 1;
    await evaluate(client, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await wait(200);
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', code: 'KeyK', modifiers: 2, windowsVirtualKeyCode: 75 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK', modifiers: 2, windowsVirtualKeyCode: 75 });
    const opened = await evaluate(client, `new Promise((resolve) => {
      const deadline = Date.now() + 4000;
      const poll = () => {
        const input = document.querySelector('[data-gds-site-search] input[role="combobox"], [role="dialog"] input[role="combobox"]');
        if (input && document.querySelector('[role="dialog"]') && !/Loading/.test(document.querySelector('[role="dialog"]').innerText)) resolve(true);
        else if (Date.now() > deadline) resolve(false);
        else setTimeout(poll, 50);
      };
      poll();
    })`);
    if (!opened) {
      problems.push(`search "${query}": Ctrl+K did not open a loaded search dialog.`);
      continue;
    }
    await evaluate(client, `(() => {
      const input = document.querySelector('[role="dialog"] input[role="combobox"]');
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await client.send('Input.insertText', { text: query });
    await wait(200);
    const top = await evaluate(client, `[...document.querySelectorAll('[role="dialog"] [role="option"]')].slice(0, 3).map((o) => o.getAttribute('data-gds-search-href'))`);
    if (!top.includes(expected)) {
      problems.push(`search "${query}": first results ${JSON.stringify(top)} do not include ${expected}.`);
      continue;
    }
    const index = top.indexOf(expected);
    for (let i = 0; i < index; i += 1) {
      await client.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
    }
    const from = await here(client);
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    try {
      await settle(client, from);
    } catch {
      // Landing on the page already open leaves the location unchanged; the check below reports it.
    }
    await wait(600);
    const landed = await evaluate(client, `({ path: location.pathname + location.hash, dialog: Boolean(document.querySelector('[role="dialog"] input[role="combobox"]')) })`);
    const want = `${basePath}${expected}`;
    if (decodeURI(landed.path) !== want) problems.push(`search "${query}": Enter landed on ${landed.path}, expected ${want}.`);
    if (landed.dialog) problems.push(`search "${query}": the dialog stayed open after choosing a result.`);
  }

  await client.close();
} finally {
  await browserSession.close();
  await server?.kill('SIGTERM');
}

if (problems.length > 0) {
  console.error(`Site navigation failed (${problems.length}):`);
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log(
  `Site navigation passed: ${routes.length} routes reachable from the navigation; ${stats.links} links on ${stats.pages} pages `
  + `resolve to declared routes, with ${stats.targets} #fragment targets present; no route opens a dialog on its own; `
  + `${stats.journeys} scroll journeys and ${stats.queries} search queries behave as declared.`,
);
process.exit(0);
