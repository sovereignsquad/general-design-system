import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ENGINE_URL_PREFIX, RUNTIME_ENGINE_GATES, createEngineClient, launchEngineSession, selectedRuntimeEngine } from './playwright-engine.mjs';

// WHATWG Fetch "bad ports": Node's fetch() rejects them ("bad port") before any request is
// made, so a DevTools endpoint on one of them is unreachable however long Chrome runs.
// https://fetch.spec.whatwg.org/#port-blocking
const FETCH_BLOCKED_PORTS = new Set([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102,
  103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465,
  512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993,
  995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668,
  6669, 6679, 6697, 10080,
]);

/** A random port in [portBase, portBase + portRange) that Node's fetch() can reach. */
export function pickDevToolsPort(portBase, portRange, random = Math.random) {
  const candidates = [];
  for (let port = portBase; port < portBase + portRange; port += 1) {
    if (!FETCH_BLOCKED_PORTS.has(port)) candidates.push(port);
  }
  if (candidates.length === 0) throw new Error(`No fetch-reachable port in ${portBase}-${portBase + portRange - 1}.`);
  return candidates[Math.floor(random() * candidates.length)];
}

// Shared headless-Chrome/CDP/preview-server helper for the verify-*-runtime.mjs
// scripts (forced-colors, theme-trust, accessibility). Previously each script
// carried its own copy of this logic; duplicating it let real bugs (an ENOTEMPTY
// cleanup crash, a missing stdout/stderr drain that risked a pipe-buffer
// deadlock) exist in some copies but not others, unnoticed until this module
// consolidated them.

// The browsers the runtime gates launch, in lookup order after CHROME_PATH. The reference site's
// browser support statement is generated from this list.
// `gates` is 'all' for a browser that runs every browser-driven gate, or the gates it runs. Firefox
// and WebKit are Playwright builds that the `runtime gates` CI jobs start through
// playwright-engine.mjs, so they have no executable paths.
export const RUNTIME_GATE_BROWSERS = [
  { name: 'Google Chrome', engine: 'Blink', gates: 'all', paths: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'] },
  { name: 'Chromium', engine: 'Blink', gates: 'all', paths: ['/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser'] },
  { name: 'Firefox (Playwright build)', engine: 'Gecko', gates: RUNTIME_ENGINE_GATES, paths: [] },
  { name: 'WebKit (Playwright build)', engine: 'WebKit', gates: RUNTIME_ENGINE_GATES, paths: [] },
];

export function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    ...RUNTIME_GATE_BROWSERS.flatMap((browser) => browser.paths.filter((path) => path.startsWith('/Applications/'))),
    ...RUNTIME_GATE_BROWSERS.flatMap((browser) => browser.paths.filter((path) => !path.startsWith('/Applications/'))),
  ].filter(Boolean);

  return candidates.find((candidate) => existsSync(candidate));
}

export async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function requestJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed ${response.status} for ${url}`);
  }
  return response.json();
}

/** Chrome's helper processes can outlive the main one, so the whole process group is ended. */
function endBrowserHelpers(browser) {
  if (process.platform === 'win32' || !browser.pid) return;
  try {
    process.kill(-browser.pid, 'SIGKILL');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

/** Runs `stop` when this process exits or is signalled, then lets the signal take its course. */
export function stopWithProcess(stop, host = process) {
  const onSignal = (signal) => {
    release();
    stop();
    if (host.listenerCount(signal) === 0) host.kill(host.pid, signal);
  };
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  const release = () => {
    host.off('exit', stop);
    for (const signal of signals) host.off(signal, onSignal);
  };
  host.once('exit', stop);
  for (const signal of signals) host.on(signal, onSignal);
  return release;
}

export async function disposeBrowser(browser, userDataDir) {
  // Wait for Chrome to actually exit before removing its profile dir, otherwise
  // the still-live process holds handles under Default/ and rmSync throws ENOTEMPTY.
  if (browser.exitCode === null && browser.signalCode === null) {
    await new Promise((resolve) => {
      const done = () => { clearTimeout(kill); resolve(); };
      const kill = setTimeout(() => { try { browser.kill('SIGKILL'); } catch {} }, 2000);
      browser.once('exit', done);
      browser.kill('SIGTERM');
    });
  }
  endBrowserHelpers(browser);
  try {
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 125 });
  } catch (error) {
    // A leftover /tmp profile directory is a cleanup nuisance, not a verification
    // failure — some environments still hold a file handle briefly after Chrome's
    // exit event fires, and this must never mask or crash before the real result.
    console.warn(`Warning: could not remove Chrome profile dir ${userDataDir}: ${error.message}`);
  }
}

export async function launchBrowser({
  tmpPrefix,
  portBase,
  portRange,
  windowSize,
  verificationLabel,
  unrefBrowser = false,
  extraArgs = [],
}) {
  const engine = selectedRuntimeEngine();
  if (engine) return launchEngineSession({ engine, windowSize });

  const chromePath = resolveChromePath();
  if (!chromePath) {
    throw new Error(`No Chrome/Chromium executable found. Set CHROME_PATH to run ${verificationLabel} runtime verification.`);
  }

  const userDataDir = mkdtempSync(join(tmpdir(), tmpPrefix));
  const port = pickDevToolsPort(portBase, portRange);
  let stderr = '';
  const browser = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-dev-shm-usage',
    `--window-size=${windowSize}`,
    `--remote-debugging-port=${port}`,
    '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${userDataDir}`,
    ...extraArgs,
    'about:blank',
  ], {
    stdio: ['ignore', 'ignore', 'pipe'],
    // A group of its own, so disposal reaches the helper processes.
    detached: process.platform !== 'win32',
  });
  // A detached browser misses the terminal's signals and would outlive a gate that is interrupted or exits early.
  const release = stopWithProcess(() => endBrowserHelpers(browser));
  browser.once('exit', () => { endBrowserHelpers(browser); release(); });
  if (unrefBrowser) {
    browser.unref();
  }

  browser.stderr.on('data', (chunk) => {
    stderr += String(chunk);
  });

  const versionUrl = `http://127.0.0.1:${port}/json/version`;
  const pagesUrl = `http://127.0.0.1:${port}/json/list`;

  for (let attempt = 0; attempt < 600; attempt += 1) {
    try {
      await requestJson(versionUrl);
      const pages = await requestJson(pagesUrl);
      const pageTarget = pages.find((page) => page.type === 'page' && page.webSocketDebuggerUrl);
      if (!pageTarget) throw new Error('Chrome page target is not ready.');
      return {
        browser,
        userDataDir,
        webSocketDebuggerUrl: pageTarget.webSocketDebuggerUrl,
        async close() {
          await disposeBrowser(browser, userDataDir);
        },
      };
    } catch {
      await wait(100);
    }
  }

  await disposeBrowser(browser, userDataDir);
  throw new Error(`Timed out waiting for Chrome DevTools endpoint.${stderr.trim() ? ` stderr: ${stderr.trim()}` : ''}`);
}

export function createCdpClient(webSocketDebuggerUrl) {
  if (webSocketDebuggerUrl.startsWith(ENGINE_URL_PREFIX)) return createEngineClient(webSocketDebuggerUrl);
  const socket = new WebSocket(webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result);
      }
    }
  });

  // A dying socket must fail its callers, not strand them: commands whose reply never comes
  // (context destroyed mid-command, browser crash) otherwise hang their awaiter forever —
  // observed as the render-coverage runner frozen at one cell with the process alive (#583).
  socket.addEventListener('close', () => {
    for (const { reject } of pending.values()) reject(new Error('DevTools socket closed before the command completed.'));
    pending.clear();
  });

  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          // A closed socket drops what is sent to it without an error.
          if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error(`DevTools socket is closed; ${method} was not sent.`));
          id += 1;
          socket.send(JSON.stringify({ id, method, params }));
          return new Promise((commandResolve, commandReject) => {
            pending.set(id, { resolve: commandResolve, reject: commandReject });
          });
        },
        close() {
          // Wait for the socket to actually close, matching disposeBrowser's
          // philosophy of not returning until cleanup has genuinely finished.
          // An ALREADY-closed socket resolves immediately: its 'close' event has fired and
          // will not fire again, and waiting for it hung the #583 runner's crash recovery.
          return new Promise((closed) => {
            if (socket.readyState === WebSocket.CLOSED) { closed(); return; }
            socket.addEventListener('close', () => closed(), { once: true });
            socket.close();
          });
        },
      });
    });
    socket.addEventListener('error', () => reject(new Error('Unable to connect to Chrome DevTools WebSocket.')));
  });
}

export async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text ?? 'Runtime evaluation failed.');
  }

  return result.result.value;
}

// Resolves true as soon as the page expression is truthy, false if the deadline passes first.
export async function waitForCondition(client, expression, { timeout = 5000, interval = 50 } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await evaluate(client, `!!(${expression})`)) return true;
    if (Date.now() >= deadline) return false;
    await wait(interval);
  }
}

const LAYOUT_STATE = `(() => {
  let size = 0;
  for (const el of document.querySelectorAll('body *')) size += (el.offsetWidth || 0) + (el.offsetHeight || 0);
  return { fonts: document.fonts.status, size };
})()`;

// Resolves true once no font is loading and every element keeps its size between two samples, false
// if the deadline passes first. Late fonts and measured components resize a page after its first paint.
export async function waitForSettledLayout(client, { timeout = 5000, interval = 150 } = {}) {
  const deadline = Date.now() + timeout;
  let previous = null;
  for (;;) {
    const { fonts, size } = await evaluate(client, LAYOUT_STATE);
    if (fonts === 'loaded' && size === previous) return true;
    if (Date.now() >= deadline) return false;
    previous = fonts === 'loaded' ? size : null;
    await wait(interval);
  }
}

// Poll until the page has actually rendered a governed surface with readable
// text, instead of relying on a fixed delay. In a DocsShell, only the route content counts: the
// page footer renders on every page before a lazily loaded route arrives, and a loading
// StateBlock directly in the content area is the route's Suspense fallback. The Theme Lab (/themes) route is
// heavy and can take longer than a flat wait to paint under CI load, which
// previously caused flaky "No visible governed surface found" failures.
export async function waitForReady(client, { timeout = 12000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const ready = await evaluate(client, `(() => {
      const visible = (el) => {
        if (!el) return false;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0;
      };
      const content = document.querySelector('[data-gds-docs-shell-content]');
      if (content && content.querySelector(':scope > [data-gds-state-block="loading"]')) return false;
      const scope = content ?? document;
      const outsideFooter = (el) => !el.closest('[data-gds-docs-shell-page-footer]');
      const surface = [...scope.querySelectorAll('.mantine-Card-root,.mantine-Paper-root,[data-gds-owned-contrast],[data-gds-local-contrast],[data-gds-anchored-layout],[data-gds-panes],[data-gds-entry]')].some((el) => outsideFooter(el) && visible(el));
      const footer = content?.querySelector('[data-gds-docs-shell-page-footer]');
      const text = ((content ?? document.body)?.innerText || '').length - (footer?.innerText.length ?? 0);
      return surface && text >= 120;
    })()`);
    if (ready) {
      // Webfonts change text metrics; measuring before they load reports layout that the
      // finished page never has.
      await evaluate(client, 'document.fonts.ready.then(() => true)');
      return true;
    }
    await wait(interval);
  }
  return false;
}

// `npm run preview` spawns `vite` as a grandchild, not a direct child — signaling
// the `npm` PID alone does not reliably reach it (npm's own signal-forwarding to
// a running script is not guaranteed across environments). Observed in practice:
// killing only the returned `npm` process left the real `vite preview` process
// alive and still bound to :4173, which a later verify-*-runtime.mjs run's own
// `startPreviewServer` would then race against — its `fetch` polling loop can
// end up hitting that stale, orphaned server instead of the one it just spawned,
// producing exactly the kind of intermittent "page rendered too little readable
// text" / "governed markers missing" failures a content bug would never explain
// (the failing route/theme/viewport combination differs between runs). Spawning
// detached and killing the whole process group (`process.kill(-pid, ...)`) reaches
// the vite grandchild too; waiting for the actual `exit` event — not just firing
// the signal — mirrors `disposeBrowser`'s existing philosophy below and ensures
// port 4173 is genuinely free before the caller's script (and its `finally` block)
// returns control to whatever runs next in the `verify:release` chain.
function killProcessGroup(server, signal) {
  return new Promise((resolve) => {
    if (server.exitCode !== null || server.signalCode !== null) {
      resolve();
      return;
    }
    const done = () => { clearTimeout(escalate); resolve(); };
    const escalate = setTimeout(() => {
      try { process.kill(-server.pid, 'SIGKILL'); } catch {}
      try { server.kill('SIGKILL'); } catch {}
    }, 3000);
    server.once('exit', done);
    try {
      process.kill(-server.pid, signal);
    } catch {
      // No process group (e.g. already reaped) — fall back to the direct PID.
      try { server.kill(signal); } catch { done(); }
    }
  });
}

export async function startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel }) {
  if (!ownsPreviewServer) {
    return null;
  }

  const server = spawn('npm', [
    'run',
    'preview',
    '--workspace=playground',
    '--',
    '--host',
    '127.0.0.1',
    '--port',
    '4173',
    '--strictPort',
  ], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });

  // Drain stdout/stderr: an unread pipe fills its OS buffer and blocks the
  // child process from writing further output, which can silently hang the
  // preview server once it logs enough.
  server.stdout.on('data', () => {});
  server.stderr.on('data', () => {});

  const handle = {
    pid: server.pid,
    kill: (signal = 'SIGTERM') => killProcessGroup(server, signal),
  };

  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/themes`);
      if (response.ok) {
        return handle;
      }
    } catch {
      await wait(125);
    }
  }

  await handle.kill('SIGTERM');
  throw new Error(`Timed out waiting for playground preview server. Run npm run build before ${verificationLabel} runtime verification.`);
}
