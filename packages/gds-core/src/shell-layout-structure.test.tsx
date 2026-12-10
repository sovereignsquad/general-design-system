import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { GdsLayoutStructure } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { DiscoveryShell } from './DiscoveryShell';
import { DocsShell } from './DocsShell';

const themeStructure = vi.hoisted(() => ({ current: null as GdsLayoutStructure | null }));

vi.mock('@sovereignsquad/gds-theme', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sovereignsquad/gds-theme')>();
  return {
    ...actual,
    useGdsLayoutStructure: () => themeStructure.current ?? actual.useGdsLayoutStructure(),
  };
});

afterEach(() => {
  themeStructure.current = null;
});

function renderShell(navigation?: 'sidebar' | 'sidebar-end' | 'drawer') {
  return renderWithGds(
    <DiscoveryShell header={<span>Brand</span>} sidebar={<a href="/x">Item</a>} mobileNavigationLabel="Open navigation" navigation={navigation}>
      <p>Body</p>
    </DiscoveryShell>,
  );
}

describe('DiscoveryShell navigation placement (#1072)', () => {
  it('places the sidebar at the inline start by default', () => {
    const { container } = renderShell();
    expect(container.querySelector('[data-gds-navigation="sidebar"]')).toBeTruthy();
    expect(container.querySelector('.mantine-AppShell-navbar')?.textContent).toContain('Item');
    expect(container.querySelector('.mantine-AppShell-aside')).toBeNull();
  });

  it('places the sidebar at the inline end, and the toggle controls it', () => {
    const { container } = renderShell('sidebar-end');
    const aside = container.querySelector('.mantine-AppShell-aside');
    expect(aside?.textContent).toContain('Item');
    expect(container.querySelector('.mantine-AppShell-navbar')).toBeNull();
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle.getAttribute('aria-controls')).toBe(aside?.id);
  });

  it('hides the navigation behind a toggle shown at every width, which Escape closes', () => {
    const { container } = renderShell('drawer');
    expect(container.querySelector('[data-gds-navigation="drawer"]')).toBeTruthy();
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle.className).not.toMatch(/hidden-from/);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggle);
  });

  it('follows the active theme when no placement prop is given', () => {
    themeStructure.current = { navigation: 'sidebar-end', headerAlign: 'start', contentWidth: 'full' };
    const { container } = renderShell();
    expect(container.querySelector('[data-gds-navigation="sidebar-end"]')).toBeTruthy();
  });
});

describe('DocsShell layout structure (#1072)', () => {
  function renderDocs(props: Partial<React.ComponentProps<typeof DocsShell>> = {}) {
    return renderWithGds(
      <DocsShell brand={<span>Brand</span>} primaryNavigation={<a href="/x">Item</a>} {...props}>
        <p>Body</p>
      </DocsShell>,
    );
  }

  it('reads header alignment and content width from the active theme', () => {
    themeStructure.current = { navigation: 'sidebar', headerAlign: 'center', contentWidth: 'narrow' };
    const { container } = renderDocs();
    expect(container.querySelector('[data-gds-docs-shell-header]')?.getAttribute('data-gds-header-align')).toBe('center');
    const content = container.querySelector<HTMLElement>('[data-gds-docs-shell-content]');
    expect(content?.style.getPropertyValue('--container-size')).toBe('var(--container-size-sm)');
  });

  it('lets props override the theme', () => {
    themeStructure.current = { navigation: 'sidebar', headerAlign: 'center', contentWidth: 'narrow' };
    const { container } = renderDocs({ headerAlign: 'start', contentWidth: 'full' });
    expect(container.querySelector('[data-gds-docs-shell-header]')?.getAttribute('data-gds-header-align')).toBe('start');
    expect(container.querySelector<HTMLElement>('[data-gds-docs-shell-content]')?.style.getPropertyValue('--container-size')).toBe('100%');
  });

  it('defaults to a start-aligned header and full-width content', () => {
    const { container } = renderDocs();
    expect(container.querySelector('[data-gds-docs-shell-header]')?.getAttribute('data-gds-header-align')).toBe('start');
    expect(container.querySelector<HTMLElement>('[data-gds-docs-shell-content]')?.style.getPropertyValue('--container-size')).toBe('100%');
  });
});
