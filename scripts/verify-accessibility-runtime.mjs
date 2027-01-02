import {
  createCdpClient,
  launchBrowser as launchChromeBrowser,
  startPreviewServer as startChromePreviewServer,
  wait,
  waitForReady,
  evaluate,
} from './lib/browser-runtime.mjs';

const baseUrl = process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system';
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const routes = ['/themes', '/patterns/public', '/components', '/install'];
const localizedHeaderRoutes = ['/?locale=ru', '/?locale=de', '/?locale=he', '/?locale=ar'];
const cases = [
  { preset: 'default', scheme: 'light' },
  { preset: 'default', scheme: 'dark' },
  { preset: 'partner-discovery', scheme: 'light' },
  { preset: 'partner-discovery', scheme: 'dark' },
  { preset: 'cosmic', scheme: 'light' },
  { preset: 'cosmic', scheme: 'dark' },
];

async function launchBrowser() {
  return launchChromeBrowser({
    tmpPrefix: 'gds-a11y-chrome-',
    portBase: 9333,
    portRange: 500,
    windowSize: '390,844',
    verificationLabel: 'accessibility',
  });
}

async function startPreviewServer() {
  return startChromePreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'accessibility' });
}

function absoluteUrl(route) {
  return `${baseUrl.replace(/\/$/, '')}${route}`;
}

async function verifyCase(client, route, testCase) {
  await client.send('Page.navigate', { url: absoluteUrl(route) });
  await wait(300);
  await waitForReady(client);

  await evaluate(client, `
    localStorage.setItem('gds-reference-theme-selection', JSON.stringify({
      preset: '${testCase.preset}',
      colorScheme: '${testCase.scheme}',
      primaryColor: 'blue',
      focusRing: true,
      editorialSerif: false,
      fontLane: 'inter'
    }));
    location.reload();
  `);
  await wait(400);
  await waitForReady(client);
  // A key press makes the focus calls below keyboard focus, which :focus-visible asks for.
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });

  return evaluate(client, `(() => {
    const failures = [];
    const html = document.documentElement;
    const body = document.body;
    const interactiveSelector = 'a[href],button,input,select,textarea,[role="button"],[tabindex]:not([tabindex="-1"])';
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
    };
    const labelText = (element) => {
      const explicit = element.getAttribute('aria-labelledby');
      if (explicit) {
        return explicit.split(/\\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
      }
      if ('labels' in element && element.labels?.length) {
        return [...element.labels].map((label) => label.textContent || '').join(' ');
      }
      return '';
    };
    const nameOf = (element) => [
      element.getAttribute('aria-label'),
      labelText(element),
      element.getAttribute('title'),
      element.textContent,
      element.value,
    ].filter(Boolean).join(' ').trim();

    if ((body.innerText || '').trim().length < 200) failures.push('Page rendered too little readable text.');
    if (document.querySelector('.vite-error-overlay,[data-nextjs-dialog]')) failures.push('Development error overlay is visible.');
    if (html.getAttribute('data-gds-theme-preset') !== '${testCase.preset}') failures.push('Theme preset did not apply.');
    if (html.getAttribute('data-mantine-color-scheme') !== '${testCase.scheme}') failures.push('Color scheme did not apply.');
    if (document.documentElement.scrollWidth > window.innerWidth + 2) failures.push('Horizontal page overflow detected.');

    const header = document.querySelector('[data-gds-docs-shell-header]');
    const brand = document.querySelector('[data-gds-docs-shell-brand]');
    const actions = document.querySelector('[data-gds-docs-shell-actions]');
    if (!header) failures.push('DocsShell governed header marker is missing.');
    if (!brand) failures.push('DocsShell governed brand marker is missing.');
    if (!actions) failures.push('DocsShell governed actions marker is missing.');

    if (header && brand && actions) {
      const headerRect = header.getBoundingClientRect();
      const brandRect = brand.getBoundingClientRect();
      const actionsRect = actions.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const brandStyle = getComputedStyle(brand);
      const visibleActionControls = [...actions.querySelectorAll(interactiveSelector)].filter(visible);

      if (headerRect.left < -1 || headerRect.right > viewportWidth + 1) failures.push('DocsShell header is clipped by the viewport.');
      if (actionsRect.width <= 0 || actionsRect.right > viewportWidth + 1 || actionsRect.left < -1) failures.push('DocsShell header actions are clipped by the viewport.');
      const inlineOverlap = Math.max(brandRect.left, actionsRect.left) < Math.min(brandRect.right, actionsRect.right) - 1;
      const blockOverlap = Math.max(brandRect.top, actionsRect.top) < Math.min(brandRect.bottom, actionsRect.bottom) - 1;
      if (inlineOverlap && blockOverlap) failures.push('DocsShell brand overlaps header actions.');
      if (brandStyle.whiteSpace !== 'nowrap' || brandStyle.overflow !== 'hidden') failures.push('DocsShell brand does not enforce localized no-wrap overflow protection.');

      for (const control of visibleActionControls) {
        const rect = control.getBoundingClientRect();
        if (rect.left < -1 || rect.right > viewportWidth + 1) {
          failures.push('DocsShell header action control is clipped by the viewport: ' + control.outerHTML.slice(0, 100));
          break;
        }
      }
    }

    const unnamed = [...document.querySelectorAll(interactiveSelector)]
      .filter(visible)
      .filter((element) => !element.hasAttribute('aria-hidden'))
      .filter((element) => !nameOf(element))
      .slice(0, 6)
      .map((element) => element.outerHTML.slice(0, 120));
    if (unnamed.length) failures.push('Interactive elements without accessible names: ' + unnamed.join(' | '));

    // The ring is read while the control has keyboard focus. Without focus no :focus rule applies.
    const ringOn = (element) => {
      const style = getComputedStyle(element);
      return style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 1 && style.outlineColor !== 'rgba(0, 0, 0, 0)';
    };
    const focusable = [...document.querySelectorAll(interactiveSelector)].filter(visible);
    const focusFailures = [];
    let focusedCount = 0;
    for (const element of focusable) {
      element.focus({ preventScroll: true });
      // Disabled controls and the contents of an inert or closed region take no focus.
      if (document.activeElement !== element) continue;
      focusedCount += 1;
      // A see-through native input leaves the ring to what stands for it: the label around it, or the part next to it.
      const drawn = getComputedStyle(element).opacity === '0' ? [element.closest('label'), element.parentElement, element.nextElementSibling] : [element];
      if (!element.matches(':focus-visible') || !drawn.some((part) => part && ringOn(part))) focusFailures.push(nameOf(element) || element.tagName.toLowerCase());
    }
    if (focusedCount < 5) failures.push('Only ' + focusedCount + ' controls took focus; the focus ring was not measured.');
    if (focusFailures.length) failures.push(focusFailures.length + ' focusable controls without a visible focus ring: ' + focusFailures.slice(0, 6).join(', '));

    const pageHeadings = document.querySelectorAll('h1').length;
    if (pageHeadings !== 1) failures.push('Expected one h1, found ' + pageHeadings + '.');
    const numericHeadings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .map((element) => (element.textContent || '').trim())
      .filter((text) => text && /^[\\d\\s\\p{P}\\p{S}]+$/u.test(text));
    if (numericHeadings.length) failures.push('Headings holding only digits and punctuation: ' + numericHeadings.slice(0, 6).join(' | '));

    const themedRoots = [...document.querySelectorAll('[data-gds-preview-root]')];
    if (location.pathname.endsWith('/themes') && themedRoots.length === 0) failures.push('Theme preview roots missing from theme explorer.');

    return {
      route: '${route}',
      preset: '${testCase.preset}',
      scheme: '${testCase.scheme}',
      interactiveCount: focusable.length,
      failures,
    };
  })()`);
}

const previewServer = await startPreviewServer();
const browserSession = await launchBrowser();
const failures = [];

try {
  const client = await createCdpClient(browserSession.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  // A headless window has no focus of its own, and a control in it never matches :focus.
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });

  for (const route of routes) {
    for (const testCase of cases) {
      // Retry transient render misses; genuine violations fail every attempt.
      let result = await verifyCase(client, route, testCase);
      for (let attempt = 2; attempt <= 3 && result.failures.length; attempt++) {
        await wait(600);
        result = await verifyCase(client, route, testCase);
      }
      if (result.failures.length) {
        failures.push(result);
      }
    }
  }

  for (const route of localizedHeaderRoutes) {
    let result = await verifyCase(client, route, { preset: 'default', scheme: 'light' });
    for (let attempt = 2; attempt <= 3 && result.failures.length; attempt++) {
      await wait(600);
      result = await verifyCase(client, route, { preset: 'default', scheme: 'light' });
    }
    if (result.failures.length) {
      failures.push(result);
    }
  }

  await client.close();
} finally {
  await browserSession.close();
  await previewServer?.kill('SIGTERM');
}

if (failures.length) {
  console.error('GDS accessibility runtime verification failed:');
  for (const failure of failures) {
    console.error(`- ${failure.route} ${failure.preset}/${failure.scheme}: ${failure.failures.join('; ')}`);
  }
  process.exit(1);
}

console.log(`GDS accessibility runtime verification passed for ${(routes.length * cases.length) + localizedHeaderRoutes.length} route/theme and localized header cases at ${baseUrl}.`);
// Exit explicitly: orphaned preview-server/browser child handles keep the event loop alive
// under CI and would hang verify:release until the job timeout. The OS reaps the orphans.
process.exit(0);
