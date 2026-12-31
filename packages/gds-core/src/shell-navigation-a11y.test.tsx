import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { PublicShell } from './PublicShell';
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
  document.documentElement.style.removeProperty('scroll-padding-bottom');
});

const bottomPadding = () => document.documentElement.style.getPropertyValue('scroll-padding-bottom');
const shell = (props: Partial<React.ComponentProps<typeof DiscoveryShell>>) => (
  <DiscoveryShell header={<span>Brand</span>} sidebar={<a href="/x">Item</a>} {...props}>
    <p>Body</p>
  </DiscoveryShell>
);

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
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).toBe(
      'calc(calc(calc(4.5rem * var(--mantine-scale)) + var(--gds-safe-area-inset-top, 0px)) + var(--gds-space-xs, 0.5rem))',
    );
    unmount();
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).toBe('10px');
  });
});

describe('DiscoveryShell bottom scroll padding (WCAG 2.4.11)', () => {
  it('matches the phone bottom bar while it is shown and restores the page value', () => {
    emulatePhone();
    document.documentElement.style.setProperty('scroll-padding-bottom', '10px');
    const { rerender, unmount } = renderWithGds(shell({ phoneNavigation: 'bottom-bar' }));
    expect(bottomPadding()).toContain('--gds-layout-bottom-bar-height');
    expect(bottomPadding()).toContain('safe-area-inset-bottom');
    rerender(shell({ phoneNavigation: 'drawer' }));
    expect(bottomPadding()).toBe('10px');
    rerender(shell({ phoneNavigation: 'bottom-bar' }));
    unmount();
    expect(bottomPadding()).toBe('10px');
  });

  it('matches a footer, and is unset when no bar is shown', () => {
    const { rerender } = renderWithGds(shell({ phoneNavigation: 'bottom-bar' }));
    expect(bottomPadding()).toBe('');
    rerender(shell({ footer: <span>Footer</span> }));
    expect(bottomPadding()).toBe(
      'calc(calc(var(--gds-layout-footer-height, 68px) + env(safe-area-inset-bottom, 0px)) + var(--gds-space-xs, 0.5rem))',
    );
  });
});

describe('shell footer safe area', () => {
  const footerElement = () => document.querySelector<HTMLElement>('.mantine-AppShell-footer');
  const reservedHeights = () => Array.from(document.querySelectorAll('style'), (tag) => tag.textContent).join('');
  const expectOneInset = (barHeight: string) => {
    expect(reservedHeights()).toContain(`--app-shell-footer-height:calc(${barHeight} + env(safe-area-inset-bottom, 0px))`);
    expect(footerElement()?.style.height).toBe('var(--app-shell-footer-height)');
  };

  it('counts the inset once for the phone bottom bar and a footer', () => {
    emulatePhone();
    const { rerender } = renderWithGds(shell({ phoneNavigation: 'bottom-bar' }));
    expectOneInset('var(--gds-layout-bottom-bar-height, 64px)');
    rerender(shell({ footer: <span>Footer</span> }));
    expectOneInset('var(--gds-layout-footer-height, 68px)');
  });

  it('counts the inset once for the public shell footer', () => {
    emulatePhone();
    renderWithGds(
      <PublicShell brand="Brand" mobileNavigation={<a href="/x">Item</a>} mobileNavigationMode="sheet">
        <p>Body</p>
      </PublicShell>,
    );
    expectOneInset('var(--gds-layout-footer-height, 68px)');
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

describe('PublicShell scroll padding (#1326)', () => {
  const topPadding = () => document.documentElement.style.getPropertyValue('scroll-padding-top');
  const publicShell = (props: Partial<React.ComponentProps<typeof PublicShell>> = {}) => <PublicShell brand="Brand" {...props}>Body</PublicShell>;

  it('stops in-page jumps below the header and restores the page value', () => {
    document.documentElement.style.setProperty('scroll-padding-top', '10px');
    const { unmount } = renderWithGds(publicShell());
    expect(topPadding()).toContain('--gds-layout-header-height-tall');
    expect(topPadding()).toContain('--gds-safe-area-inset-top');
    expect(bottomPadding()).toBe('');
    unmount();
    expect(topPadding()).toBe('10px');
  });

  it('clears the phone bar and the navigation footer', () => {
    emulatePhone();
    const navItems = [{ id: 'a', label: 'A', href: '/a' }];
    const { rerender } = renderWithGds(publicShell({ navItems, mobileNavigationMode: 'bottom-tab' }));
    expect(bottomPadding()).toContain('--gds-layout-bottom-bar-height');
    rerender(publicShell({ mobileNavigation: <a href="/a">A</a>, mobileNavigationMode: 'sheet' }));
    expect(bottomPadding()).toContain('--gds-layout-footer-height');
  });

  it('leaves the document alone in a bounded shell', () => {
    renderWithGds(publicShell({ contentVerticalAlign: 'center', contentFill: 'container' }));
    expect(topPadding()).toBe('');
  });
});
