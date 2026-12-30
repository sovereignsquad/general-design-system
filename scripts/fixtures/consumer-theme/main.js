// The public surfaces of a consumer app under one theme at a time: window.gdsShow(theme, scheme)
// mounts it. A theme is a brand built with a factory, a preset, or the default lane.
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ActionIcon, Button } from '@mantine/core';
import { GdsProvider, createBrandTheme, createPublicBrandTheme, getGdsThemePresetDocument, getGdsThemePresets } from '@sovereignsquad/gds-theme/client';
import { DiscoveryShell, EditorialHero, FeatureBand, FilterChipGroup, ProductCard, PublicSiteFooter } from '@sovereignsquad/gds-core/client';
import '@sovereignsquad/gds-theme/styles.css';

const noop = () => {};
const fonts = { display: 'Georgia', body: 'Arial' };
const brand = (options) => {
  const { mantineTheme, cssVariables } = createBrandTheme(options);
  return { theme: mantineTheme, page: { light: cssVariables['--gds-bg-page'], dark: cssVariables['--gds-bg-page-dark'] } };
};
const role = (primary, page, text, rest = {}) => brand({ roles: { primary, page, text, ...rest } });
const brands = {
  'white label': () => role('#0f766e', '#f7f3ea', '#1f2937', { accent: '#c2410c' }),
  'black label': () => role('#e8457f', '#fff7fa', '#2b1420', { accent: '#e8457f' }),
  'grey primary': () => role('#7a8a99', '#f4f4f4', '#111111'),
  'primary per scheme': () => role({ light: '#1d5c3a', dark: '#7fd1a0' }, '#faf7f0', '#1b2b20', { accent: '#b4552d' }),
  'dark page': () => role('#e0b040', '#101418', '#f4f1ea'),
  'five colours': () => brand({ brandColors: { navy: '#12304f', terracotta: '#a8492a', sage: '#4e6b4a', cream: '#f8f2e6', slate: '#4a5563' }, fonts }),
  'replaced page': () => brand({ roles: { primary: '#0f766e', page: '#f7f3ea', text: '#1f2937' }, cssVariables: { '--gds-bg-page': '#ece4d2' } }),
  'public brand': () => ({ theme: createPublicBrandTheme({ overrides: { primaryColor: 'teal' } }) }),
  'public brand, automatic label': () => ({ theme: createPublicBrandTheme({ overrides: { primaryColor: 'lime', autoContrast: true } }) }),
  harbor: () => ({ theme: createBrandTheme('harbor').mantineTheme }),
  ochre: () => ({ theme: createBrandTheme('ochre').mantineTheme }),
};
window.gdsThemes = ['default lane', ...Object.keys(brands), ...getGdsThemePresets().map(({ id }) => `preset ${id}`)];

const themeFor = (name, scheme) => {
  if (name === 'default lane') return {};
  if (!name.startsWith('preset ')) return brands[name]();
  return getGdsThemePresetDocument(name.slice('preset '.length), { colorScheme: scheme });
};

const style = document.head.appendChild(document.createElement('style'));
let root;
window.gdsShow = (name, scheme) => {
  if (root) flushSync(() => root.unmount());
  const { theme, page, css = '', htmlAttributes = {} } = themeFor(name, scheme);
  const measured = Boolean(page) || name.startsWith('preset ') || name.endsWith('automatic label');
  style.textContent = `${css}\n*, *::before, *::after { transition: none !important; }`;
  document.documentElement.removeAttribute('data-gds-theme-preset');
  for (const [attribute, value] of Object.entries(htmlAttributes)) document.documentElement.setAttribute(attribute, value);
  root = createRoot(document.getElementById('root'));
  flushSync(() => root.render(h(GdsProvider, { ...(theme ? { theme } : {}), forceColorScheme: scheme },
    h(DiscoveryShell, { brand: 'Brand', safeArea: 'all' },
      h('div', { 'data-probe': 'hero' }, h(EditorialHero, {
        title: 'Title',
        media: h('div', null, 'Media'),
        actions: [{ label: 'Open the first page', href: '#first' }, { label: 'Second', variant: 'secondary', onClick: noop }],
      }), h(EditorialHero, { title: 'Title', media: h('div', null, 'Media'), actions: [{ label: 'Press', onClick: noop }] })),
      h('div', { 'data-probe': 'features' },
        h(FeatureBand, { items: [{ id: 'icon', title: 'Icon', icon: '*' }] }),
        h(FeatureBand, { variant: 'process', items: [{ id: 'step', title: 'Step' }] })),
      h('div', { 'data-probe': 'chips' }, h(FilterChipGroup, { ariaLabel: 'Filter', value: 'a', onChange: noop, options: [{ value: 'a', label: 'Selected' }, { value: 'b', label: 'Other' }] })),
      h('div', { 'data-probe': 'buttons' },
        h('div', { 'data-gds-primary-action-slot': '' }, h(Button, { 'data-reference': '', ...(measured ? {} : { 'data-label-as-set': '' }) }, 'Primary')),
        // Only a brand built from roles or five colours measures the label of its other filled controls.
        page ? h(ActionIcon, { variant: 'filled', 'aria-label': 'Primary' }, '*') : null,
        ...['yellow', 'orange', 'lime', 'cyan'].map((color) => h(Button, { key: color, color, autoContrast: true }, color))),
      h('div', { 'data-probe': 'product', style: { width: 280 } }, h(ProductCard, {
        title: 'Weekly delivery of vegetables', description: 'A box of vegetables from local growers.', icon: '*', status: 'Active', secondaryActions: [{ label: 'Edit' }],
      })),
      h('div', { 'data-probe': 'footer' }, h(PublicSiteFooter, { meta: h('div', null, 'Meta') }, h('div', null, 'Block'))),
    ))));
  return page?.[scheme] ?? null;
};
