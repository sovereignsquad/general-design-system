import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { createCdpClient, disposeBrowser, pickDevToolsPort, stopWithProcess, waitForCondition, waitForSettledLayout } from './browser-runtime.mjs';

describe('pickDevToolsPort (#967)', () => {
  it('never returns a port Node fetch() refuses', () => {
    const picked = new Set();
    for (let i = 0; i < 300; i += 1) picked.add(pickDevToolsPort(9800, 300, () => i / 300));
    expect(picked.has(10080)).toBe(false);
    expect(Math.min(...picked)).toBe(9800);
    expect(Math.max(...picked)).toBe(10099);
  });

  it('fails clearly when the whole range is blocked', () => {
    expect(() => pickDevToolsPort(10080, 1)).toThrow('No fetch-reachable port in 10080-10080.');
  });

  it('Node fetch() rejects port 10080, the reason it is excluded', async () => {
    const response = await fetch('http://127.0.0.1:10080/').catch((error) => error);
    expect(String(response.cause?.message ?? response.message)).toContain('bad port');
  });
});

describe('createCdpClient', () => {
  it('rejects a command sent after the socket closed', async () => {
    class ClosingSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      constructor() {
        super();
        queueMicrotask(() => this.dispatchEvent(new Event('open')));
      }
      send() {}
    }
    const created = [];
    vi.stubGlobal('WebSocket', class extends ClosingSocket { constructor() { super(); created.push(this); } });
    try {
      const client = await createCdpClient('ws://127.0.0.1:1/devtools');
      created[0].readyState = 3;
      await expect(client.send('Page.enable')).rejects.toThrow('Page.enable was not sent');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('waitForCondition (#1140)', () => {
  const clientReturning = (values) => ({ send: async () => ({ result: { value: values.shift() ?? false } }) });

  it('resolves true once the condition holds after earlier misses', async () => {
    await expect(waitForCondition(clientReturning([false, false, true]), 'ready', { interval: 1 })).resolves.toBe(true);
  });

  it('resolves false when the deadline passes', async () => {
    await expect(waitForCondition(clientReturning([]), 'ready', { timeout: 5, interval: 1 })).resolves.toBe(false);
  });
});

describe('waitForSettledLayout', () => {
  const clientReturning = (values) => {
    const samples = [...values];
    return { samples, send: async () => ({ result: { value: samples.length > 1 ? samples.shift() : samples[0] } }) };
  };
  const loaded = (size) => ({ fonts: 'loaded', size });

  it('waits for the fonts and for two equal sizes', async () => {
    const client = clientReturning([{ fonts: 'loading', size: 1 }, loaded(1), loaded(2), loaded(2), loaded(3)]);
    await expect(waitForSettledLayout(client, { interval: 1 })).resolves.toBe(true);
    expect(client.samples).toEqual([loaded(3)]);
  });

  it('resolves false when a font never loads', async () => {
    await expect(waitForSettledLayout(clientReturning([{ fonts: 'loading', size: 1 }]), { timeout: 5, interval: 1 })).resolves.toBe(false);
  });
});

describe.skipIf(process.platform === 'win32')('disposeBrowser', () => {
  it('ends the helper processes before removing the profile', async () => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'gds-dispose-'));
    // The parent exits on SIGTERM; its helper ignores it and keeps writing into the profile.
    const script = `(trap '' TERM; while :; do mkdir -p "$0/Default"; sleep 0.01; done) & echo ready; wait`;
    const browser = spawn('sh', ['-c', script, userDataDir], { detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
    await new Promise((resolve) => browser.stdout.once('data', resolve));
    await disposeBrowser(browser, userDataDir);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(existsSync(userDataDir)).toBe(false);
  });
});

describe('stopWithProcess', () => {
  const host = () => Object.assign(new EventEmitter(), { pid: 1, kill: vi.fn() });

  it('stops the browser on an interrupt and then re-raises it', () => {
    const process_ = host();
    const stop = vi.fn();
    stopWithProcess(stop, process_);
    process_.emit('SIGINT', 'SIGINT');
    expect(stop).toHaveBeenCalledTimes(1);
    expect(process_.kill).toHaveBeenCalledWith(1, 'SIGINT');
    expect(process_.listenerCount('exit')).toBe(0);
  });

  it('leaves a signal to the script that handles it, and listens no more once released', () => {
    const process_ = host();
    const stop = vi.fn();
    process_.on('SIGTERM', () => {});
    stopWithProcess(stop, process_);
    process_.emit('SIGTERM', 'SIGTERM');
    expect(process_.kill).not.toHaveBeenCalled();
    stopWithProcess(stop, process_)();
    process_.emit('exit');
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
