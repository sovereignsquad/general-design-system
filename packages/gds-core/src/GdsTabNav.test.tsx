import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsTabNav } from './GdsTabNav';
import * as index from './index';
import * as client from './client';
import * as server from './server';

const items = [
  { href: '/events/7', label: 'Overview' },
  { href: '/events/7/vetting', label: 'Vetting' },
  { href: '/events/7/queue', label: 'Queue' },
  { href: '/events/7/analytics', label: 'Analytics' },
];

const current = () => screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current')).map((link) => link.textContent);

describe('GdsTabNav', () => {
  it('is a named list of links with one current page and no tab roles', () => {
    const { container } = renderWithGds(<GdsTabNav ariaLabel="Workspace" activeHref="/events/7/vetting" items={items} />);
    const nav = screen.getByRole('navigation', { name: 'Workspace' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(4);
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(current()).toEqual(['Vetting']);
    expect(screen.getByRole('link', { name: 'Vetting' })).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('link', { name: 'Queue' })).not.toHaveAttribute('data-active');
    expect(container.querySelector('[role="tab"], [role="tablist"]')).toBeNull();
  });

  it('gives a router link the address, the current mark and the styling hook', () => {
    function RouterLink({ href, children, ...rest }: ComponentProps<'a'>) {
      return <a {...rest} href={`/app${href}`}>{children}</a>;
    }
    renderWithGds(<GdsTabNav ariaLabel="Workspace" activeHref="/events/7" items={items} linkComponent={RouterLink} />);
    const link = screen.getByRole('link', { name: 'Overview' });
    expect(link).toHaveAttribute('href', '/app/events/7');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('data-gds-tab-nav-link');
  });

  it('marks nothing without an exact match, and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = <GdsTabNav ariaLabel="Workspace" activeHref="/events/7/" items={items} />;
    const { rerender } = renderWithGds(view);
    rerender(view);
    expect(current()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('/events/7/');
    warn.mockRestore();
  });

  it('marks both of two items with one address and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithGds(<GdsTabNav ariaLabel="Workspace" activeHref="/a" items={[{ href: '/a', label: 'One' }, { href: '/a', label: 'Two' }]} />);
    expect(current()).toEqual(['One', 'Two']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('fits the tabs on one row on request', () => {
    renderWithGds(<GdsTabNav ariaLabel="Workspace" activeHref="/events/7" items={items} overflow="fit" />);
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toHaveAttribute('data-gds-tab-nav', 'fit');
    const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');
    expect(css).toMatch(/\[data-gds-tab-nav='fit'\] li \{[^}]*min-width: min-content;\s*max-width: max-content;/);
  });

  it('renders nothing for no items', () => {
    renderWithGds(<GdsTabNav ariaLabel="Workspace" items={[]} />);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('is exported by every entry', () => {
    expect([index.GdsTabNav, client.GdsTabNav, server.GdsTabNav]).toEqual([GdsTabNav, GdsTabNav, GdsTabNav]);
  });

  it('is covered by the focus ring, preset repaint and forced-colours rules', () => {
    const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');
    expect(css.match(/\[data-gds-tab-nav-link\]:focus-visible/g)).toHaveLength(2);
    expect(css).toContain('html[data-gds-theme-preset] [data-gds-tab-nav-link]:where(:not([data-gds-fixed-tone]))');
    expect(css.slice(css.indexOf('@media (forced-colors: active) {\n  [data-gds-tab-nav-link]'))).toContain('border-bottom-color: Highlight');
    expect(css).toMatch(/\[data-gds-tab-nav-link\] \{[^}]*min-height: var\(--gds-control-height-md, 2\.75rem\)/);
  });
});
