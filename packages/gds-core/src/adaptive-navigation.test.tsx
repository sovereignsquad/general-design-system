import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { gdsLayoutClassQuery, type GdsLayoutClass } from './breakpoints';
import { DiscoveryShell, type DiscoveryShellProps } from './DiscoveryShell';
import { GdsIcons } from './icons';
import { SidebarNav, SidebarNavItem, SidebarNavSection } from './SidebarNav';

const original = window.matchMedia;
function layoutClass(value: GdsLayoutClass) {
  window.matchMedia = ((query: string) => ({
    matches: query === gdsLayoutClassQuery.full ? value === 'full' : query === gdsLayoutClassQuery.split ? value !== 'stack' : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
afterEach(() => { window.matchMedia = original; });

const navigation = (
  <SidebarNav>
    <SidebarNavSection label="Work">
      <SidebarNavItem href="/messages" label="Messages" icon={<GdsIcons.Message />} count={120} active />
      <SidebarNavItem href="/tasks" label="Tasks" icon={<GdsIcons.List />} count={0} />
    </SidebarNavSection>
    <SidebarNavSection pushToBottom>
      <SidebarNavItem href="/settings" label="Settings" icon={<GdsIcons.Settings />} />
    </SidebarNavSection>
  </SidebarNav>
);
const shell = (props: Partial<DiscoveryShellProps> = {}) => <DiscoveryShell navigation="adaptive" header="Brand" sidebar={navigation} {...props}>Page</DiscoveryShell>;

describe('DiscoveryShell navigation="adaptive"', () => {
  it.each(['stack', 'split', 'full'] as const)('renders the same navigation once, before the content, on %s', (value) => {
    layoutClass(value);
    const { container } = renderWithGds(shell());
    const nav = container.querySelector('[data-gds-adaptive-nav]')!;
    expect(container.querySelectorAll('[data-gds-adaptive-nav]')).toHaveLength(1);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Skip to main content', expect.stringContaining('Messages'), 'Tasks', 'Settings']);
    expect(nav.compareDocumentPosition(screen.getByRole('main')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(nav as HTMLElement).getByRole('navigation', { name: 'Primary navigation' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the navigation element when the class changes', () => {
    layoutClass('stack');
    const { container, rerender } = renderWithGds(shell());
    const nav = container.querySelector('[data-gds-adaptive-nav]');
    layoutClass('full');
    rerender(shell());
    expect(container.querySelector('[data-gds-adaptive-nav]')).toBe(nav);
  });

  it('puts a footer in the bottom bar instead, still before the content', () => {
    const { container } = renderWithGds(shell({ footer: 'Tabs' }));
    expect(container.querySelector('[data-gds-navigation]')).toHaveAttribute('data-gds-bar', 'footer');
    expect(container.querySelector('[data-gds-adaptive-footer]')).toHaveTextContent('Tabs');
  });

  it('clears the side safe areas unless asked not to', () => {
    expect(renderToString(<GdsProvider>{shell()}</GdsProvider>)).toContain('safe-area-inset-left');
    expect(renderToString(<GdsProvider>{shell({ safeArea: 'vertical' })}</GdsProvider>)).not.toContain('safe-area-inset-left');
  });

  it('hydrates without a mismatch on a wide screen', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const page = <GdsProvider>{shell()}</GdsProvider>;
    const container = document.createElement('div');
    document.body.append(container);
    container.innerHTML = renderToString(page);
    layoutClass('full');
    let root: Root | undefined;
    act(() => { root = hydrateRoot(container, page); });
    expect(errors).not.toHaveBeenCalled();
    act(() => root?.unmount());
    container.remove();
    errors.mockRestore();
  });

  it('changes nothing for a shell that does not ask for it', () => {
    const { container } = renderWithGds(shell({ navigation: undefined }));
    expect(container.querySelector('[data-gds-adaptive-nav], [data-gds-bar], [data-gds-nav-list]')).toBeNull();
    expect(container.querySelector('[data-gds-sidebar-style]')).not.toBeNull();
  });
});

describe('SidebarNavItem count', () => {
  it('joins the accessible name after the label and caps the number', () => {
    renderWithGds(<SidebarNavItem href="/" label="Messages" count={120} countLabel="unread" />);
    expect(screen.getByRole('link', { name: 'Messages, 99+ unread' })).toBeTruthy();
  });

  it('shows and says nothing at zero', () => {
    const { container } = renderWithGds(<SidebarNavItem href="/" label="Messages" count={0} />);
    expect(screen.getByRole('link', { name: 'Messages' })).toBeTruthy();
    expect(container.querySelector('[data-gds-count-badge]')).toBeNull();
  });

  it('takes its own place in an icon rail, where a badge has none', () => {
    const { container } = renderWithGds(
      <DiscoveryShell sidebarStyle="rail" sidebar={<><SidebarNavItem href="/a" label="Messages" icon={<GdsIcons.Message />} count={3} /><SidebarNavItem href="/b" label="Tasks" icon={<GdsIcons.List />} badge="New" /></>}>Page</DiscoveryShell>,
    );
    const pill = container.querySelector('[data-gds-count-badge]')!;
    expect(pill.closest('.mantine-NavLink-section')).toHaveAttribute('data-position', 'right');
    expect(pill.closest('a')).toHaveStyle({ flexDirection: 'column' });
    expect(screen.queryByText('New')).toBeNull();
  });
});
