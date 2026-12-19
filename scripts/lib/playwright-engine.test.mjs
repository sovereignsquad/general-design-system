import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createCdpClient, evaluate, launchBrowser } from './browser-runtime.mjs';
import { RUNTIME_ENGINE_GATES, mediaOptions, modifiersOf, selectedRuntimeEngine } from './playwright-engine.mjs';

function playwrightChromiumAvailable() {
  try {
    const playwright = createRequire(import.meta.url)('playwright');
    return Boolean(playwright.chromium.executablePath());
  } catch {
    return false;
  }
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

describe.skipIf(!playwrightChromiumAvailable())('engine session through launchBrowser', () => {
  it('drives a page with the CDP methods the gates send', async () => {
    const previous = process.env.GDS_RUNTIME_ENGINE;
    process.env.GDS_RUNTIME_ENGINE = 'chromium';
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
      expect(await evaluate(client, 'location.reload()')).toBeUndefined();
      await expect(client.send('Network.enable')).rejects.toThrow(/has no chromium mapping/);
    } finally {
      await session.close();
      if (previous === undefined) delete process.env.GDS_RUNTIME_ENGINE;
      else process.env.GDS_RUNTIME_ENGINE = previous;
    }
  }, 60000);
});
