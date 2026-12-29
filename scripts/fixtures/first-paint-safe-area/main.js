// One shell per URL, rendered from the built packages for verify-first-paint-safe-area-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Group } from '@mantine/core';
import { AuthShell, DiscoveryShell, PublicFlowShell, PublicShell } from '@sovereignsquad/gds-core';
import { GdsProvider } from '@sovereignsquad/gds-theme';

const query = new URLSearchParams(window.location.search);
const view = query.get('view') ?? 'discovery';
const safeArea = query.get('safeArea') ?? undefined;
const bar = query.has('bar');

const probe = (name, label = name, props = {}) => h(Button, { 'data-probe': name, ...props }, label);
const full = (name) => probe(name, name, { fullWidth: true });
const ends = (name) => h(Group, { justify: 'space-between', wrap: 'nowrap', w: '100%' }, probe(`${name}-start`), probe(`${name}-end`));
const navItems = [{ id: 'home', label: 'Home', href: '#home' }, { id: 'more', label: 'More', href: '#more' }];

const views = {
  discovery: () => h(DiscoveryShell, {
    safeArea,
    header: ends('header'),
    sidebar: full('nav'),
    footer: bar ? undefined : ends('footer'),
    phoneNavigation: bar ? 'bottom-bar' : 'drawer',
  }, full('content')),
  public: () => h(PublicShell, {
    safeArea,
    brand: probe('brand'),
    actions: probe('action'),
    footer: full('footer'),
    navItems,
    mobileNavigationMode: bar ? 'bottom-tab' : 'sheet',
    mobileNavigation: bar ? undefined : ends('sheet'),
  }, full('content')),
  auth: () => h(AuthShell, { safeArea, title: 'Sign in' }, full('content')),
  flow: () => h(PublicFlowShell, { safeArea, stage: { id: 'one', title: 'Stage', status: 'ready', body: full('content') } }),
};

createRoot(document.getElementById('root')).render(
  h(GdsProvider, { locale: query.get('locale') ?? 'en', colorSchemeStorageKey: 'gds-verify-scheme' }, views[view]()),
);
