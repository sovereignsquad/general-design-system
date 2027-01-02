import { GdsProvider } from '@sovereignsquad/gds-theme';
import type { ReactNode } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryShell, type DiscoveryShellProps } from './DiscoveryShell';
import { DocsPageShell } from './DocsPageShell';
import { DocsShell } from './DocsShell';
import { PublicShell } from './PublicShell';

const styles = () => Array.from(document.querySelectorAll('style')).map((node) => node.textContent).join('\n');
const headerHeight = () => /--app-shell-header-height:\s*([^;]+);/.exec(styles())?.[1] ?? '';
const header = () => document.querySelector('header') as HTMLElement;
const originalMatchMedia = window.matchMedia;

let contentHeight = 0;
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => contentHeight);
  window.innerHeight = 900;
});
afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.matchMedia = originalMatchMedia;
});

const app = (shell: ReactNode, enlarged = true) => (
  <GdsProvider accessibilityMode={{ defaultEnabled: enlarged }}>{shell}</GdsProvider>
);
const discovery = (props?: Partial<DiscoveryShellProps>) => <DiscoveryShell header="Brand" sidebar="Nav" {...props}>Page</DiscoveryShell>;

const phoneWidth = () => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('max-width'), media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
};

const screenWidth = (width: number) => {
  window.matchMedia = ((query: string) => {
    const [, limit, unit] = /max-width: ([\d.]+)(em|px)/.exec(query) ?? [];
    return { matches: limit !== undefined && width <= Number(limit) * (unit === 'em' ? 16 : 1), media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false };
  }) as unknown as typeof window.matchMedia;
};

describe('columns beside the content with enlarged text (#1221)', () => {
  const toggle = () => document.querySelector('header button[aria-expanded]');
  const page = <DocsPageShell title="Page" sideRail={<p>Rail</p>} pageNavigation>Text</DocsPageShell>;
  const rail = () => [...document.querySelectorAll('p')].some((node) => node.textContent === 'Rail');

  it('folds the sidebar into the drawer at twice the width with text at 200%', () => {
    screenWidth(1440);
    const { unmount } = render(app(discovery()));
    expect(toggle()).not.toBeNull();
    expect(toggle()).not.toHaveClass('mantine-hidden-from-sm');
    unmount();
    screenWidth(1920);
    render(app(discovery()));
    expect(toggle()).toBeNull();
  });

  it('keeps the breakpoint outside the mode', () => {
    screenWidth(1440);
    render(app(discovery(), false));
    expect(toggle()).toHaveClass('mantine-hidden-from-sm');
  });

  it('shows one desktop toggle, never both', () => {
    screenWidth(1440);
    const { unmount } = render(app(discovery({ desktopCollapsible: true })));
    expect(document.querySelectorAll('header button[aria-expanded]')).toHaveLength(1);
    unmount();
    screenWidth(1920);
    render(app(discovery({ desktopCollapsible: true })));
    expect(document.querySelectorAll('header button[aria-expanded]')).toHaveLength(1);
  });

  it('drops the rail of a docs page until both columns have room', () => {
    screenWidth(1920);
    render(app(page));
    expect(rail()).toBe(false);
  });

  it('keeps the rail outside the mode', () => {
    screenWidth(1920);
    render(app(page, false));
    expect(rail()).toBe(true);
  });
});

describe('enlarged shell header (#1304)', () => {
  it.each([
    ['DiscoveryShell', discovery()],
    ['PublicShell', <PublicShell key="p" brand="Brand">Page</PublicShell>],
  ])('%s: grows to hold its rows in accessibility mode only', (_name, shell) => {
    contentHeight = 210;
    const { unmount } = render(app(shell));
    expect(headerHeight()).toContain('210px');
    expect(header().style.position).toBe('');
    unmount();
    render(app(shell, false));
    expect(headerHeight()).not.toContain('210px');
  });

  it.each([
    ['DiscoveryShell', discovery()],
    ['PublicShell', <PublicShell key="p" brand="Brand">Page</PublicShell>],
  ])('%s: scrolls away with the page once it takes more than a third of the screen', (_name, shell) => {
    contentHeight = 301;
    render(app(shell));
    expect(header().style.position).toBe('absolute');
    window.innerHeight = 1200;
    fireEvent(window, new Event('resize'));
    expect(header().style.position).toBe('');
  });

  it('leaves no room for a scrolled away header above a focused field', () => {
    contentHeight = 500;
    render(app(discovery()));
    expect(document.documentElement.style.getPropertyValue('scroll-padding-top')).not.toContain('500px');
  });

  it('stays in place in an anchored shell, whose page does not scroll', () => {
    contentHeight = 500;
    render(app(discovery({ contentLayout: 'anchored' })));
    expect(header().style.position).toBe('');
  });

  it('shows only the toggle of a tall header while the navigation covers the page', () => {
    phoneWidth();
    contentHeight = 500;
    render(app(discovery({ sidebarOpened: true })));
    expect(headerHeight()).not.toContain('500px');
    expect(header().style.position).toBe('');
    expect(header().querySelector<HTMLElement>('.gds-shell-header-content')?.style.visibility).toBe('hidden');
  });

  it('keeps a tall header whole and in place while the navigation is open when the toggle is the app\'s own', () => {
    phoneWidth();
    contentHeight = 500;
    render(app(discovery({ sidebarOpened: true, hideMobileNavigationToggle: true })));
    expect(headerHeight()).toContain('500px');
    expect(header().style.position).toBe('');
    expect(header().querySelector<HTMLElement>('.gds-shell-header-content')?.style.visibility).toBe('');
  });

  it('gives the brand and the actions of DocsShell a row each instead of cutting them off', () => {
    const { container, unmount } = render(app(<DocsShell brand="Brand" primaryNavigation="Nav">Page</DocsShell>));
    const part = (name: string) => container.querySelector<HTMLElement>(`[data-gds-docs-shell-${name}]`)?.style;
    expect(part('header')?.flexWrap).toBe('wrap');
    expect(part('brand')?.whiteSpace).toBe('');
    expect(part('actions')?.overflow).toBe('');
    unmount();
    const plain = render(app(<DocsShell brand="Brand" primaryNavigation="Nav">Page</DocsShell>, false));
    expect(plain.container.querySelector<HTMLElement>('[data-gds-docs-shell-header]')?.style.display).toBe('grid');
  });
});
