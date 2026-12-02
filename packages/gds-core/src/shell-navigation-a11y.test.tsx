import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { DiscoveryShell } from './DiscoveryShell';
import { DocsShell } from './DocsShell';

const realMatchMedia = window.matchMedia;
function emulatePhone() {
  window.matchMedia = ((query: string) => ({
    matches: /max-width/.test(query),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = realMatchMedia;
  document.documentElement.style.removeProperty('scroll-padding-top');
});

describe('DiscoveryShell mobile navigation', () => {
  it('exposes aria-expanded and aria-controls on the toggle, and Escape closes the drawer and refocuses the toggle', () => {
    emulatePhone();
    renderWithGds(
      <DiscoveryShell header={<span>Brand</span>} sidebar={<a href="/x">Item</a>} mobileNavigationLabel="Open navigation">
        <p>Body</p>
      </DiscoveryShell>,
    );
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const navbarId = toggle.getAttribute('aria-controls');
    expect(navbarId && document.getElementById(navbarId)).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggle);
  });

  it('offsets fragment jumps by the header height while mounted and restores the page value afterwards', () => {
    document.documentElement.style.setProperty('scroll-padding-top', '10px');
    const { unmount } = renderWithGds(
      <DiscoveryShell header={<span>Brand</span>} sidebar={<span>Nav</span>} headerHeight={72}>
        <p>Body</p>
      </DiscoveryShell>,
    );
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).toBe('calc(72px + var(--gds-space-xs, 0.5rem))');
    unmount();
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).toBe('10px');
  });
});

describe('DocsShell inline-collapse navigation', () => {
  it('toggles aria-expanded and closes on Escape', () => {
    renderWithGds(
      <DocsShell brand="GDS" mobileNavigationMode="inline-collapse" mobileNavigation={<a href="/y">Install</a>}>
        <p>Body</p>
      </DocsShell>,
    );
    const toggle = screen.getAllByRole('button', { name: 'Open docs navigation' })[0];
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggle);
  });
});
