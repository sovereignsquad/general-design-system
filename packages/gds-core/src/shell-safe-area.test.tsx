import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { describe, expect, it } from 'vitest';
import { AuthShell } from './AuthShell';
import { BottomTabBar } from './BottomTabBar';
import { DiscoveryShell } from './DiscoveryShell';
import { PublicFlowShell } from './PublicFlowShell';
import { PublicShell } from './PublicShell';

// jsdom drops `max()` values, so the assertions read the server markup.
const markup = (node: ReactElement) => renderToStaticMarkup(<MemoryRouter><GdsProvider>{node}</GdsProvider></MemoryRouter>);
const sideInset = /padding-(left|right):max\([^;"]*var\(--gds-safe-area-inset-(left|right), 0px\)/;
const stage = { id: 'one', title: 'Stage', status: 'ready' as const, body: 'Body' };
const shells = (safeArea?: 'vertical' | 'all') => [
  ['DiscoveryShell', <DiscoveryShell key="d" safeArea={safeArea} header="Brand" sidebar="Nav" footer="Foot">Page</DiscoveryShell>],
  ['PublicShell', <PublicShell key="p" safeArea={safeArea} brand="Brand" footer="Foot">Page</PublicShell>],
  ['AuthShell', <AuthShell key="a" safeArea={safeArea} title="Sign in">Form</AuthShell>],
  ['PublicFlowShell', <PublicFlowShell key="f" safeArea={safeArea} stage={stage} />],
] as const;

describe('shell safe areas', () => {
  it.each(shells())('%s applies no side inset by default', (_name, shell) => {
    expect(markup(shell)).not.toMatch(/safe-area-inset-(left|right)/);
  });

  it.each(shells('vertical'))('%s applies no side inset with vertical', (_name, shell) => {
    expect(markup(shell)).not.toMatch(/safe-area-inset-(left|right)/);
  });

  it.each(shells('all'))('%s keeps its own padding or the side inset, whichever is larger', (_name, shell) => {
    expect(markup(shell)).toMatch(sideInset);
  });

  it('pads the DiscoveryShell header, navigation, main region and footer', () => {
    const html = markup(<DiscoveryShell safeArea="all" header="Brand" sidebar="Nav" footer="Foot">Page</DiscoveryShell>);
    const container = document.createElement('div');
    container.innerHTML = html.replace(/ style="/g, ' data-style="');
    for (const region of ['header > div', 'nav', 'main', 'footer > div']) {
      expect(container.querySelector(region)?.getAttribute('data-style'), region).toContain('safe-area-inset-left');
    }
    expect(container.querySelector('.gds-skip-link')).toHaveAttribute('data-gds-safe-area', 'all');
  });

  it('keeps AuthShell and PublicFlowShell unpadded until asked for the top and bottom insets', () => {
    for (const safeArea of [undefined, 'vertical'] as const) {
      const html = markup(<><AuthShell safeArea={safeArea} title="Sign in">Form</AuthShell><PublicFlowShell safeArea={safeArea} stage={stage} /></>);
      expect(html.includes('safe-area-inset-top')).toBe(safeArea === 'vertical');
    }
  });

  it('clears the side insets of BottomTabBar with all', () => {
    expect(markup(<BottomTabBar safeArea="all" items={[{ id: 'a', label: 'A', href: '/a' }]} />)).toMatch(sideInset);
  });
});
