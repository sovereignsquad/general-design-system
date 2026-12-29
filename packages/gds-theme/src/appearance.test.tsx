import React, { act } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { useMantineColorScheme } from '@mantine/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdsAccessibilityMode } from './accessibility-mode.client';
import { getGdsAppearanceScript, type GdsAppearanceScriptOptions } from './appearance';
import { GdsProvider } from './GdsProvider';

const root = document.documentElement;
const ROOT_ATTRIBUTES = ['data-gds-accessibility-mode', 'data-gds-text-size', 'data-mantine-color-scheme'];
const run = (options?: GdsAppearanceScriptOptions) => new Function(getGdsAppearanceScript(options))();
const painted = () => ROOT_ATTRIBUTES.map((name) => root.getAttribute(name));

function addViewportMeta(content: string) {
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = content;
  document.head.append(meta);
  return meta;
}

beforeEach(() => {
  window.localStorage.clear();
  ROOT_ATTRIBUTES.forEach((name) => root.removeAttribute(name));
});

afterEach(() => {
  document.head.querySelectorAll('meta[name="viewport"]').forEach((meta) => meta.remove());
  vi.restoreAllMocks();
});

describe('getGdsAppearanceScript', () => {
  it('paints the defaults on a device with no stored choice', () => {
    run();
    expect(painted()).toEqual([null, null, 'light']);
    run({ defaults: { accessibilityEnabled: true, textSize: 150, colorScheme: 'dark' } });
    expect(painted()).toEqual(['on', '150', 'dark']);
  });

  it('applies the stored mode, text size and colour scheme over the defaults', () => {
    window.localStorage.setItem('a11y', 'on');
    window.localStorage.setItem('a11y-text-size', '125');
    window.localStorage.setItem('scheme', 'dark');
    run({ accessibilityStorageKey: 'a11y', colorSchemeStorageKey: 'scheme' });
    expect(painted()).toEqual(['on', '125', 'dark']);
  });

  it('keeps a stored off over an enabled default and ignores values it does not know', () => {
    window.localStorage.setItem('gds-accessibility-mode', 'off');
    window.localStorage.setItem('scheme', 'sepia');
    run({ colorSchemeStorageKey: 'scheme', defaults: { accessibilityEnabled: true, colorScheme: 'auto' } });
    expect(painted()).toEqual([null, null, 'light']);
  });

  it('reads no colour scheme without a storage key', () => {
    window.localStorage.setItem('scheme', 'dark');
    run();
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('light');
  });

  it('paints a forced colour scheme over a stored choice and the default', () => {
    window.localStorage.setItem('scheme', 'dark');
    run({ colorSchemeStorageKey: 'scheme', forceColorScheme: 'light', defaults: { colorScheme: 'dark' } });
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('light');
    window.localStorage.setItem('scheme', 'light');
    run({ colorSchemeStorageKey: 'scheme', forceColorScheme: 'dark' });
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('dark');
  });

  it('falls back to the defaults when storage is blocked', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(() => run({ colorSchemeStorageKey: 'scheme', defaults: { accessibilityEnabled: true } })).not.toThrow();
    expect(painted()).toEqual(['on', '200', 'light']);
  });

  it('lifts the zoom lock only while the mode is on, keeping the original for the provider', () => {
    const locked = 'width=device-width, maximum-scale=1, user-scalable=no';
    const meta = addViewportMeta(locked);
    run();
    expect(meta.content).toBe(locked);
    run({ defaults: { accessibilityEnabled: true } });
    expect(meta.content).toBe('width=device-width');
    expect(meta.getAttribute('data-gds-viewport-locked')).toBe(locked);
  });

  it('cannot end its script element from a storage key', () => {
    const script = getGdsAppearanceScript({ accessibilityStorageKey: '</script><script>x', colorSchemeStorageKey: '\u2028' });
    expect(script).not.toContain('</script');
    expect(script).not.toContain('<script');
    expect(script).not.toContain('\u2028');
  });
});

function Probe() {
  const { setColorScheme, clearColorScheme, colorScheme } = useMantineColorScheme();
  const { setEnabled } = useGdsAccessibilityMode();
  return (
    <>
      <output data-testid="scheme">{colorScheme}</output>
      <button type="button" onClick={() => setColorScheme('dark')}>dark</button>
      <button type="button" onClick={() => clearColorScheme()}>clear</button>
      <button type="button" onClick={() => setEnabled(false)}>mode off</button>
    </>
  );
}

describe('GdsProvider stored appearance', () => {
  it('stores no colour scheme without a key', async () => {
    const setItem = vi.spyOn(window.localStorage, 'setItem');
    render(<GdsProvider><Probe /></GdsProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'dark' }));
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('dark');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('remembers the choice under colorSchemeStorageKey and removes it on clear', async () => {
    const view = render(<GdsProvider colorSchemeStorageKey="scheme"><Probe /></GdsProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'dark' }));
    expect(window.localStorage.getItem('scheme')).toBe('dark');
    view.unmount();
    root.removeAttribute('data-mantine-color-scheme');

    render(<GdsProvider colorSchemeStorageKey="scheme"><Probe /></GdsProvider>);
    expect(screen.getByTestId('scheme')).toHaveTextContent('dark');
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(window.localStorage.getItem('scheme')).toBeNull();
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('light');
  });

  it('lets forceColorScheme win over a stored choice', () => {
    window.localStorage.setItem('scheme', 'dark');
    render(<GdsProvider colorSchemeStorageKey="scheme" forceColorScheme="light"><Probe /></GdsProvider>);
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('light');
  });

  it('works when storage is blocked', async () => {
    for (const method of ['getItem', 'setItem'] as const) {
      vi.spyOn(window.localStorage, method).mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });
    }
    render(<GdsProvider colorSchemeStorageKey="scheme"><Probe /></GdsProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'dark' }));
    expect(root.getAttribute('data-mantine-color-scheme')).toBe('dark');
  });

  it('never applies a default that differs from the stored choice over the script', () => {
    window.localStorage.setItem('gds-accessibility-mode', 'on');
    window.localStorage.setItem('gds-accessibility-mode-text-size', '125');
    run();
    const seen: Array<string | null> = [];
    const set = root.setAttribute.bind(root);
    vi.spyOn(root, 'setAttribute').mockImplementation((name, value) => {
      if (name === 'data-gds-text-size') seen.push(value);
      set(name, value);
    });
    render(<GdsProvider accessibilityMode={{ defaultEnabled: true }}><Probe /></GdsProvider>);
    expect(seen).toEqual(['125']);
  });

  it('restores a viewport the script unlocked when the mode is turned off', async () => {
    const locked = 'width=device-width, user-scalable=no';
    const meta = addViewportMeta(locked);
    window.localStorage.setItem('gds-accessibility-mode', 'on');
    run();
    render(<GdsProvider><Probe /></GdsProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'mode off' }));
    expect(meta.content).toBe(locked);
    expect(painted().slice(0, 2)).toEqual([null, null]);
  });

  it('hydrates server markup without warnings when stored choices differ from the server', async () => {
    window.localStorage.setItem('scheme', 'dark');
    window.localStorage.setItem('gds-accessibility-mode', 'on');
    const app = (
      <GdsProvider colorSchemeStorageKey="scheme" defaultColorScheme="auto">
        <p>Page</p>
      </GdsProvider>
    );
    // A server has no window, so it can read neither storage nor the system scheme.
    vi.stubGlobal('window', undefined);
    const html = renderToString(app);
    vi.unstubAllGlobals();
    run({ colorSchemeStorageKey: 'scheme' });

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recovered: unknown[] = [];
    const hydrated = await act(async () => hydrateRoot(container, app, { onRecoverableError: (error) => recovered.push(error) }));
    expect(errors).not.toHaveBeenCalled();
    expect(recovered).toEqual([]);
    expect(painted()).toEqual(['on', '200', 'dark']);
    act(() => hydrated.unmount());
    container.remove();
  });
});
