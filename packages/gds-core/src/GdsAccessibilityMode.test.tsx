import { GdsProvider, type GdsAccessibilityModeSettings } from '@sovereignsquad/gds-theme';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryShell } from './DiscoveryShell';
import { GdsAccessibilityModeSwitch } from './GdsAccessibilityModeSwitch.client';

const LOCKED = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
const OPEN = 'width=device-width, initial-scale=1, viewport-fit=cover';
const ATTRIBUTE = 'data-gds-accessibility-mode';

function viewport(content = LOCKED) {
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = content;
  document.head.appendChild(meta);
  return meta;
}

const app = (settings?: GdsAccessibilityModeSettings) => (
  <GdsProvider accessibilityMode={settings}>
    <GdsAccessibilityModeSwitch />
  </GdsProvider>
);
const toggle = () => screen.getByRole('switch', { name: /^Accessibility mode/ }) as HTMLInputElement;

afterEach(() => {
  window.localStorage.clear();
  document.head.querySelectorAll('meta[name="viewport"]').forEach((meta) => meta.remove());
});

describe('accessibility mode', () => {
  it('is off by default and leaves a zoom lock in place', () => {
    const meta = viewport();
    render(app());
    expect(toggle().checked).toBe(false);
    expect(meta.content).toBe(LOCKED);
    expect(document.documentElement.hasAttribute(ATTRIBUTE)).toBe(false);
  });

  it('lifts the zoom lock while on and restores it when turned off', () => {
    const meta = viewport();
    const onChange = vi.fn();
    render(app({ onChange }));
    fireEvent.click(toggle());
    expect(meta.content).toBe(OPEN);
    expect(document.documentElement.getAttribute(ATTRIBUTE)).toBe('on');
    fireEvent.click(toggle());
    expect(meta.content).toBe(LOCKED);
    expect(document.documentElement.hasAttribute(ATTRIBUTE)).toBe(false);
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('keeps the zoom lock lifted when the application rewrites the viewport', async () => {
    const meta = viewport();
    render(app({ defaultEnabled: true }));
    await act(async () => { meta.content = 'width=device-width, maximum-scale=1'; });
    await waitFor(() => expect(meta.content).toBe('width=device-width'));
    fireEvent.click(toggle());
    expect(meta.content).toBe('width=device-width, maximum-scale=1');
  });

  it('remembers the choice on the device, over the default', () => {
    const first = render(app());
    fireEvent.click(toggle());
    first.unmount();
    expect(window.localStorage.getItem('gds-accessibility-mode')).toBe('on');
    render(app());
    expect(toggle().checked).toBe(true);
  });

  it('shares the outer provider with a nested one', () => {
    render(
      <GdsProvider accessibilityMode={{ defaultEnabled: true }}>
        <GdsProvider applyDocumentColorScheme={false}>
          <GdsAccessibilityModeSwitch />
        </GdsProvider>
      </GdsProvider>,
    );
    expect(toggle().checked).toBe(true);
  });

  it('scales the pixel tokens of a shell only while on', () => {
    const { container } = render(
      <GdsProvider>
        <GdsAccessibilityModeSwitch />
        <DiscoveryShell sidebar="nav">Body</DiscoveryShell>
      </GdsProvider>,
    );
    const styles = () => Array.from(container.ownerDocument.querySelectorAll('style')).map((node) => node.textContent).join('');
    expect(styles()).not.toContain('var(--gds-text-scale)');
    fireEvent.click(toggle());
    expect(styles()).toContain('calc(var(--gds-layout-header-height, 60px) * var(--gds-text-scale))');
  });
});
