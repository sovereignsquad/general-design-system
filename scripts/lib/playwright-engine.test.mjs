import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createCdpClient, evaluate, launchBrowser } from './browser-runtime.mjs';
import { RUNTIME_ENGINE_GATES, mediaOptions, modifiersOf, selectedRuntimeEngine } from './playwright-engine.mjs';

function installedEngines() {
  let playwright;
  try {
    playwright = createRequire(import.meta.url)('playwright');
  } catch {
    return [];
  }
  return ['chromium', 'firefox', 'webkit'].filter((engine) => {
    try {
      return existsSync(playwright[engine].executablePath());
    } catch {
      return false;
    }
  });
}

describe('selectedRuntimeEngine', () => {
  it('keeps the CDP Chrome path when GDS_RUNTIME_ENGINE is unset', () => {
    expect(selectedRuntimeEngine({})).toBeNull();
  });

  it('accepts chromium, firefox and webkit', () => {
    for (const engine of ['chromium', 'firefox', 'webkit']) {
      expect(selectedRuntimeEngine({ GDS_RUNTIME_ENGINE: engine })).toBe(engine);
    }
  });

  it('rejects an unknown engine instead of falling back to Chrome', () => {
    expect(() => selectedRuntimeEngine({ GDS_RUNTIME_ENGINE: 'safari' })).toThrow(/must be one of/);
  });
});

describe('RUNTIME_ENGINE_GATES', () => {
  it('names only runtime gates that package.json defines and verify:release runs', () => {
    const { scripts } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../package.json'), 'utf8'));
    expect(RUNTIME_ENGINE_GATES.length).toBeGreaterThan(0);
    for (const gate of RUNTIME_ENGINE_GATES) {
      expect(scripts[gate], gate).toMatch(/^node scripts\/verify-[a-z-]+-runtime\.mjs$/);
      expect(scripts['verify:release'], gate).toContain(`npm run ${gate} `);
    }
  });
});

describe('CDP parameter mapping', () => {
  it('maps CDP modifier bits to Playwright key names', () => {
    expect(modifiersOf(0)).toEqual([]);
    expect(modifiersOf(2)).toEqual(['Control']);
    expect(modifiersOf(8 | 1)).toEqual(['Alt', 'Shift']);
  });

  it('maps emulated media features to page.emulateMedia options', () => {
    expect(mediaOptions({ media: '', features: [{ name: 'prefers-color-scheme', value: 'dark' }] }))
      .toEqual({ media: null, colorScheme: 'dark' });
    expect(mediaOptions({ features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'forced-colors', value: 'active' }] }))
      .toEqual({ reducedMotion: 'reduce', forcedColors: 'active' });
  });

  it('fails on a media feature it cannot emulate', () => {
    expect(() => mediaOptions({ features: [{ name: 'prefers-contrast', value: 'more' }] })).toThrow(/no Playwright mapping/);
  });
});

describe.each(installedEngines())('%s engine session through launchBrowser', (engine) => {
  it('drives a page with the CDP methods the gates send', async () => {
    const previous = process.env.GDS_RUNTIME_ENGINE;
    process.env.GDS_RUNTIME_ENGINE = engine;
    const session = await launchBrowser({ tmpPrefix: 'gds-engine-test-', portBase: 9000, portRange: 10, windowSize: '800,600', verificationLabel: 'engine-test' });
    try {
      const client = await createCdpClient(session.webSocketDebuggerUrl);
      await client.send('Page.navigate', { url: 'data:text/html,<style>@media (prefers-color-scheme: dark){body{color:rgb(1,2,3)}}</style><button id=a>A</button><input id=b>' });
      await client.send('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      expect(await evaluate(client, 'getComputedStyle(document.body).color')).toBe('rgb(1, 2, 3)');
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab' });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab' });
      expect(await evaluate(client, 'document.activeElement.id')).toBe('a');
      await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      expect(await evaluate(client, 'innerWidth')).toBe(390);
      await evaluate(client, 'document.getElementById("b").focus()');
      await client.send('Input.insertText', { text: 'gds' });
      expect(await evaluate(client, 'document.getElementById("b").value')).toBe('gds');
      // Chromium refuses a page-started reload of a data: URL, so this step loads over HTTP.
      const server = createServer((request, response) => { response.setHeader('content-type', 'text/html'); response.end('<p>served</p>'); });
      await new Promise((done) => server.listen(0, '127.0.0.1', done));
      try {
        await client.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
        await evaluate(client, 'window.beforeReload = true');
        expect(await evaluate(client, 'location.reload()')).toBeUndefined();
        expect(await evaluate(client, 'window.beforeReload')).toBeUndefined();
      } finally {
        server.closeAllConnections();
        await new Promise((done) => server.close(done));
      }
      await expect(client.send('Network.enable')).rejects.toThrow(new RegExp(`has no ${engine} mapping`));
    } finally {
      await session.close();
      if (previous === undefined) delete process.env.GDS_RUNTIME_ENGINE;
      else process.env.GDS_RUNTIME_ENGINE = previous;
    }
  }, 60000);

  it('returns from a page whose load event never comes, and fails on one that cannot be reached', async () => {
    const previous = process.env.GDS_RUNTIME_ENGINE;
    process.env.GDS_RUNTIME_ENGINE = engine;
    const session = await launchBrowser({ tmpPrefix: 'gds-engine-test-', portBase: 9000, portRange: 10, windowSize: '800,600', verificationLabel: 'engine-test' });
    const server = createServer((request, response) => {
      if (request.url !== '/') return;
      response.setHeader('content-type', 'text/html');
      response.end('<p>shown</p><img src="/never" alt="">');
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${server.address().port}/`;
    try {
      const client = await createCdpClient(session.webSocketDebuggerUrl);
      await client.send('Page.navigate', { url });
      expect(await evaluate(client, 'document.querySelector("p").textContent + " " + document.readyState')).toBe('shown interactive');
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
      await expect(client.send('Page.navigate', { url })).rejects.toThrow();
    } finally {
      server.closeAllConnections();
      server.close();
      await session.close();
      if (previous === undefined) delete process.env.GDS_RUNTIME_ENGINE;
      else process.env.GDS_RUNTIME_ENGINE = previous;
    }
  }, 60000);

  it('clips a screenshot in page coordinates on a scrolled page', async () => {
    const previous = process.env.GDS_RUNTIME_ENGINE;
    process.env.GDS_RUNTIME_ENGINE = engine;
    const session = await launchBrowser({ tmpPrefix: 'gds-engine-test-', portBase: 9000, portRange: 10, windowSize: '800,600', verificationLabel: 'engine-test' });
    try {
      const client = await createCdpClient(session.webSocketDebuggerUrl);
      await client.send('Page.navigate', { url: 'data:text/html,<body style="margin:0;background:rgb(255,255,255)"><div style="height:1500px"></div><div id=box style="width:40px;height:20px;background:rgb(200,0,0)"></div><div style="height:1500px"></div></body>' });
      const box = await evaluate(client, 'document.getElementById("box").scrollIntoView({ block: "center" }); const r = document.getElementById("box").getBoundingClientRect(); ({ x: r.left + scrollX, y: r.top + scrollY, scrollY })');
      expect(box.scrollY).toBeGreaterThan(0);
      const shot = await client.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: 40, height: 20, scale: 1 } });
      const { data } = await sharp(Buffer.from(shot.data, 'base64')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([...data.subarray(0, 3)]).toEqual([200, 0, 0]);
    } finally {
      await session.close();
      if (previous === undefined) delete process.env.GDS_RUNTIME_ENGINE;
      else process.env.GDS_RUNTIME_ENGINE = previous;
    }
  }, 60000);
});
