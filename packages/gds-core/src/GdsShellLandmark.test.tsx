import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { AuthShell } from './AuthShell';
import { DiscoveryShell } from './DiscoveryShell';
import { DocsShell } from './DocsShell';
import { GdsAdminDashboardTemplate } from './GdsPageTemplates';
import { PartnerDiscoveryShell } from './PartnerDiscovery';
import { PublicShell } from './PublicShell';

const renderWithProvider = (ui: ReactNode) => render(<MantineProvider>{ui}</MantineProvider>);
const LINK = 'Skip to main content';
const mains = () => screen.queryAllByRole('main');
const focusables = () => Array.from(document.body.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex]'));

const shells: Array<[string, ReactNode]> = [
  ['PublicShell', <PublicShell brand="Brand" navItems={[{ id: 'a', label: 'Alpha', href: '/a' }]}>Body</PublicShell>],
  ['DiscoveryShell', <DiscoveryShell sidebar={<a href="/a">Alpha</a>}>Body</DiscoveryShell>],
  ['DocsShell', <DocsShell brand="Brand" primaryNavigation={<a href="/a">Alpha</a>}>Body</DocsShell>],
  ['AuthShell', <AuthShell title="Sign in"><button type="button">Go</button></AuthShell>],
  ['PartnerDiscoveryShell', <PartnerDiscoveryShell logo="Logo" navItems={[]}>Body</PartnerDiscoveryShell>],
];

describe('shell skip link and main landmark', () => {
  it.each(shells)('%s renders one main and a skip link as the first focusable element', (_name, shell) => {
    renderWithProvider(shell);
    expect(mains()).toHaveLength(1);
    const link = screen.getByRole('link', { name: LINK });
    expect(focusables()[0]).toBe(link);
    expect(link.getAttribute('href')).toBe(`#${mains()[0].id}`);
  });

  it('moves focus to the main content and drops the tab stop on blur', () => {
    renderWithProvider(<DiscoveryShell sidebar="nav">Body</DiscoveryShell>);
    const main = screen.getByRole('main');
    expect(main.hasAttribute('tabindex')).toBe(false);
    fireEvent.click(screen.getByRole('link', { name: LINK }));
    expect(document.activeElement).toBe(main);
    fireEvent.blur(main);
    expect(main.hasAttribute('tabindex')).toBe(false);
  });

  it('adds neither a second main nor a second skip link to a nested shell or page template', () => {
    renderWithProvider(
      <DiscoveryShell sidebar="nav">
        <PublicShell brand="Inner">
          <GdsAdminDashboardTemplate title="Dashboard" />
        </PublicShell>
      </DiscoveryShell>,
    );
    expect(mains()).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: LINK })).toHaveLength(1);
  });

  it.each([
    ['inside the shell', <DiscoveryShell sidebar="nav"><main id="own">Own</main></DiscoveryShell>],
    ['around the shell', <main id="own"><AuthShell title="Sign in">Body</AuthShell></main>],
    ['beside the shell', <><PublicShell brand="B">Body</PublicShell><main id="own">Own</main></>],
  ])('gives the landmark to a main the application renders %s', async (_where, ui) => {
    renderWithProvider(ui);
    await waitFor(() => expect(mains()).toHaveLength(1));
    expect(mains()[0].id).toBe('own');
  });

  it('takes the landmark back when the application main unmounts', async () => {
    const { rerender } = renderWithProvider(<DiscoveryShell sidebar="nav"><main id="own">Own</main></DiscoveryShell>);
    await waitFor(() => expect(mains()[0].id).toBe('own'));
    rerender(<MantineProvider><DiscoveryShell sidebar="nav">Body</DiscoveryShell></MantineProvider>);
    await waitFor(() => expect(mains()[0].hasAttribute('data-gds-main')).toBe(true));
    expect(mains()).toHaveLength(1);
  });

  it('focuses the application main inside the shell', async () => {
    renderWithProvider(<DiscoveryShell sidebar="nav"><main id="own">Own</main></DiscoveryShell>);
    await waitFor(() => expect(mains()).toHaveLength(1));
    fireEvent.click(screen.getByRole('link', { name: LINK }));
    expect(document.activeElement?.id).toBe('own');
  });

  it('omits the link when skipLink is false', () => {
    renderWithProvider(<PublicShell brand="B" skipLink={false}>Body</PublicShell>);
    expect(screen.queryByRole('link', { name: LINK })).toBeNull();
    expect(mains()).toHaveLength(1);
  });

  it('keeps a page template as the main landmark outside a shell', () => {
    renderWithProvider(<GdsAdminDashboardTemplate title="Dashboard" />);
    expect(mains()).toHaveLength(1);
  });
});
