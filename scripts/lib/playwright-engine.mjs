import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

// Runs the runtime gates in Firefox and WebKit, which have no Chrome DevTools protocol. A session
// launched here is addressed by a `gds-engine:` URL; createCdpClient resolves it to a client whose
// send() maps the CDP methods the gates use onto Playwright's page API. Methods with no mapping
// throw, so a gate that needs one fails instead of passing without the step.

export const ENGINE_URL_PREFIX = 'gds-engine:';
export const RUNTIME_ENGINES = ['chromium', 'firefox', 'webkit'];

// The runtime gates run in every engine. The rest stay Chrome-only: rendering and theme-trust
// measure phone layouts through CDP device emulation (mobile viewport, device scale factor),
// which Playwright fixes at context creation and Firefox does not support; site-navigation's
// fragment-link checks depend on CDP Page.navigate returning before the navigation commits;
// forced-colors, theme-preset-ssr and theme-geometry use CDP-only emulation.
export const RUNTIME_ENGINE_GATES = [
  'verify:link-color-runtime',
  'verify:focus-ring-preset-runtime',
  'verify:card-surface-runtime',
  'verify:overlay-opacity-runtime',
  'verify:word-wrap-runtime',
  'verify:input-zoom-guard-runtime',
  'verify:button-variants-runtime',
];

const sessions = new Map();
const NAVIGATION_TIMEOUT_MS = 15000;
// WebKit can start the navigation such an expression requests after the gate's next expression has
// already read the old document, so the expression returns once the new document has loaded.
const NAVIGATING_EXPRESSION = /\blocation\.(?:reload|assign|replace)\s*\(|\blocation\.href\s*=(?!=)/;

/** The engine named by GDS_RUNTIME_ENGINE; unset means the CDP-driven Chrome path. */
export function selectedRuntimeEngine(env = process.env) {
  const engine = env.GDS_RUNTIME_ENGINE;
  if (!engine) return null;
  if (!RUNTIME_ENGINES.includes(engine)) {
    throw new Error(`GDS_RUNTIME_ENGINE must be one of ${RUNTIME_ENGINES.join(', ')}; got "${engine}".`);
  }
  return engine;
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    throw new Error('GDS_RUNTIME_ENGINE needs the playwright package: npm install --no-save playwright, then npx playwright install <engine>.');
  }
}

function parseWindowSize(windowSize) {
  const [width, height] = String(windowSize ?? '1280,900').split(',').map(Number);
  return { width: width || 1280, height: height || 900 };
}

export async function launchEngineSession({ engine, windowSize }) {
  const playwright = loadPlaywright();
  const browser = await playwright[engine].launch();
  const viewport = parseWindowSize(windowSize);
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const id = randomUUID();
  sessions.set(id, { engine, browser, context, page, viewport });
  return {
    engine,
    webSocketDebuggerUrl: `${ENGINE_URL_PREFIX}${id}`,
    async close() {
      sessions.delete(id);
      await browser.close().catch(() => {});
    },
  };
}

const MODIFIER_KEYS = [[1, 'Alt'], [2, 'Control'], [4, 'Meta'], [8, 'Shift']];

export function modifiersOf(bits = 0) {
  return MODIFIER_KEYS.filter(([bit]) => bits & bit).map(([, key]) => key);
}

export function mediaOptions({ media, features = [] }) {
  const options = {};
  if (media !== undefined) options.media = media === '' ? null : media;
  for (const { name, value } of features) {
    if (name === 'prefers-color-scheme') options.colorScheme = value || null;
    else if (name === 'prefers-reduced-motion') options.reducedMotion = value || null;
    else if (name === 'forced-colors') options.forcedColors = value || null;
    else throw new Error(`Emulation.setEmulatedMedia feature "${name}" has no Playwright mapping.`);
  }
  return options;
}

function isNavigationTeardown(error) {
  return /Execution context was destroyed|navigation|Target closed|has been closed/i.test(error.message);
}

/** A CDP-shaped client over the session's Playwright page. */
export function createEngineClient(url) {
  const session = sessions.get(url.slice(ENGINE_URL_PREFIX.length));
  if (!session) throw new Error(`No runtime engine session for ${url}.`);
  const { page, engine } = session;

  const handlers = {
    'Page.enable': async () => ({}),
    'Runtime.enable': async () => ({}),
    'Page.bringToFront': async () => { await page.bringToFront(); return {}; },
    'Page.navigate': async ({ url: target }) => {
      try {
        await page.goto(target, { waitUntil: 'commit' });
        // A late load event is not a failure: the gate's readiness check decides, as over CDP.
        await page.waitForLoadState('load', { timeout: NAVIGATION_TIMEOUT_MS }).catch((error) => {
          if (error.name !== 'TimeoutError') throw error;
        });
      } catch (error) {
        // CDP returns once navigation starts; a redirect the page makes itself is not a failure.
        if (!/interrupted by another navigation/i.test(error.message)) throw error;
      }
      return { frameId: 'main' };
    },
    'Runtime.evaluate': async ({ expression }) => {
      const navigates = NAVIGATING_EXPRESSION.test(expression);
      const loaded = navigates ? page.waitForEvent('load', { timeout: NAVIGATION_TIMEOUT_MS }).catch(() => {}) : null;
      try {
        const value = await page.evaluate(expression);
        await loaded;
        return { result: { value } };
      } catch (error) {
        // CDP reports an expression torn down by the navigation it started as an undefined result.
        if (isNavigationTeardown(error)) {
          await loaded;
          return { result: { value: undefined } };
        }
        return { exceptionDetails: { text: error.message } };
      }
    },
    'Emulation.setEmulatedMedia': async (params) => { await page.emulateMedia(mediaOptions(params)); return {}; },
    'Emulation.setDeviceMetricsOverride': async ({ width, height }) => {
      await page.setViewportSize({ width, height });
      return {};
    },
    'Emulation.clearDeviceMetricsOverride': async () => { await page.setViewportSize(session.viewport); return {}; },
    'Input.dispatchKeyEvent': async ({ type, key, modifiers }) => {
      const held = modifiersOf(modifiers).filter((modifier) => modifier !== key);
      if (type === 'keyDown' || type === 'rawKeyDown') {
        for (const modifier of held) await page.keyboard.down(modifier);
        await page.keyboard.down(key);
      } else if (type === 'keyUp') {
        await page.keyboard.up(key);
        for (const modifier of held.reverse()) await page.keyboard.up(modifier);
      } else if (type === 'char') {
        await page.keyboard.insertText(key);
      } else {
        throw new Error(`Input.dispatchKeyEvent type "${type}" has no Playwright mapping.`);
      }
      return {};
    },
    'Input.insertText': async ({ text }) => { await page.keyboard.insertText(text); return {}; },
    'Input.dispatchMouseEvent': async ({ type, x, y, button = 'left' }) => {
      if (type === 'mouseMoved') await page.mouse.move(x, y);
      else if (type === 'mousePressed') { await page.mouse.move(x, y); await page.mouse.down({ button }); }
      else if (type === 'mouseReleased') { await page.mouse.move(x, y); await page.mouse.up({ button }); }
      else throw new Error(`Input.dispatchMouseEvent type "${type}" has no Playwright mapping.`);
      return {};
    },
    'Page.captureScreenshot': async ({ clip }) => {
      // CDP clips in page coordinates; Playwright does so only for a full-page capture.
      const buffer = await page.screenshot({ type: 'png', ...(clip ? { fullPage: true, clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height } } : {}) });
      return { data: buffer.toString('base64') };
    },
  };

  return Promise.resolve({
    engine,
    async send(method, params = {}) {
      const handler = handlers[method];
      if (!handler) throw new Error(`${method} has no ${engine} mapping in scripts/lib/playwright-engine.mjs.`);
      return handler(params);
    },
    async close() {},
  });
}
