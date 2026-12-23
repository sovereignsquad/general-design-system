// The theme lanes a consumer selects through `GdsProvider theme={...}`, without the preset runtime.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** A light page colour outside the GDS roles, painted by the consumer. */
export const CUSTOM_CANVAS = '#f7f5ef';

const SAMPLE_BRAND = {
  brandColors: { navy: '#0b2040', terracotta: '#a8492c', sage: '#4f6b45', cream: CUSTOM_CANVAS, slate: '#5b6472' },
  fonts: { display: 'Georgia', body: 'system-ui' },
};

/** `canvas: true` lanes paint their own `--gds-bg-page` role as the page. */
export function themeLanes(theme) {
  return [
    { id: 'gdsTheme', theme: theme.gdsTheme },
    { id: 'gdsDarkPublicTheme', theme: theme.gdsDarkPublicTheme },
    { id: 'createPublicBrandTheme', theme: theme.createPublicBrandTheme({ flatSurfaces: true, overrides: { primaryColor: 'blue' } }) },
    { id: 'createPublicBrandTheme canvas', theme: theme.createPublicBrandTheme({ canvas: CUSTOM_CANVAS }), canvas: true },
    { id: 'createBrandTheme', theme: theme.createBrandTheme(SAMPLE_BRAND).mantineTheme, canvas: true },
    { id: 'createBrandTheme harbor', theme: theme.createBrandTheme('harbor').mantineTheme, canvas: true },
  ];
}

/** Server-renders the GDS secondary-text surfaces for one lane and scheme. */
export function renderLane(lane, scheme) {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { AppShell, Card, Paper, Text } = require('@mantine/core');
  const { GdsProvider } = require('@sovereignsquad/gds-theme/client');
  const core = require('@sovereignsquad/gds-core');
  const h = React.createElement;
  const probe = (id, ...children) => h('div', { 'data-probe': id }, ...children);
  const content = [
    probe('FormField', h(core.FormField, { key: 'f', label: 'Label', description: 'Description' }, h('input', {}))),
    probe('MetadataText', h(core.MetadataText, {}, 'Metadata')),
    probe('SidebarNavSection', h(core.SidebarNavSection, { label: 'Section' }, null)),
    probe('ReportingSection', h(core.ReportingSection, { title: 'Report', description: 'Report description' })),
    probe('PublicNav', h(core.PublicNav, { items: [{ id: 'a', label: 'Inactive', href: '#a' }] })),
    probe('Text', h(Text, {}, 'Body text')),
    probe('Card', h(Card, {}, h(Text, { c: 'dimmed' }, 'Card secondary'))),
    probe('Paper', h(Paper, {}, h(Text, { c: 'dimmed' }, 'Paper secondary'))),
  ];
  return renderToStaticMarkup(
    h(GdsProvider, { theme: lane.theme, forceColorScheme: scheme },
      h(AppShell, {}, h(AppShell.Main, {},
        h('div', { style: lane.canvas ? { background: 'var(--gds-bg-page)' } : undefined }, ...content)))),
  );
}
