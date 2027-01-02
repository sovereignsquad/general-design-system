// The public surfaces of a consumer app under one theme at a time: window.gdsShow(theme, scheme)
// mounts it, and window.gdsShow(theme, scheme, true) mounts a storefront page instead. A theme is a
// brand built with a factory, a preset, or the default lane.
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ActionIcon, Anchor, Button, Drawer, Grid, GridCol, PasswordInput, Select, SimpleGrid, TextInput, Textarea, Title } from '@mantine/core';
import { GDS_DEFAULT_TYPOGRAPHY_AXIS, GdsProvider, createBrandTheme, createPublicBrandTheme, getGdsThemePresetDocument, getGdsThemePresets } from '@sovereignsquad/gds-theme/client';
import { DiscoveryShell, EditorialHero, FeatureBand, FilterChipGroup, GdsConsentBanner, GdsGrid, GdsProductArt, GdsProductArtGroup, MetadataText, PageBand, ProductCard, PublicShell, PublicSiteFooter, SectionTitle, SemanticButton } from '@sovereignsquad/gds-core/client';
import '@sovereignsquad/gds-theme/styles.css';

const noop = () => {};
const PHOTO = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>';
const fonts = { display: 'Georgia', body: 'Arial' };
const brand = (options) => {
  const { mantineTheme, cssVariables } = createBrandTheme(options);
  return { theme: mantineTheme, page: { light: cssVariables['--gds-bg-page'], dark: cssVariables['--gds-bg-page-dark'] } };
};
const role = (primary, page, text, rest = {}) => brand({ roles: { primary, page, text, ...rest } });
window.gdsOwnColours = { badge: { light: '#7a1f5c', dark: '#f3c6e2' }, ground: { light: '#d8ecff', dark: '#12263a' }, band: { light: '#e8d9c2', dark: '#2b2419' } };
const brands = {
  'white label': () => role('#0f766e', '#f7f3ea', '#1f2937', { accent: '#c2410c' }),
  'black label': () => role('#e8457f', '#fff7fa', '#2b1420', { accent: '#e8457f' }),
  'grey primary': () => role('#7a8a99', '#f4f4f4', '#111111'),
  'primary per scheme': () => role({ light: '#1d5c3a', dark: '#7fd1a0' }, '#faf7f0', '#1b2b20', { accent: '#b4552d' }),
  'dark page': () => role('#e0b040', '#101418', '#f4f1ea'),
  'five colours': () => brand({ brandColors: { navy: '#12304f', terracotta: '#a8492a', sage: '#4e6b4a', cream: '#f8f2e6', slate: '#4a5563' }, fonts }),
  'replaced page': () => brand({ roles: { primary: '#0f766e', page: '#f7f3ea', text: '#1f2937' }, cssVariables: { '--gds-bg-page': '#ece4d2' } }),
  'own badge, art ground and page band': () => role('#c8102e', '#f7f3ea', '#1f2937', { posterBadge: window.gdsOwnColours.badge, productArtGround: window.gdsOwnColours.ground, pageBand: window.gdsOwnColours.band }),
  'public brand': () => ({ theme: createPublicBrandTheme({ overrides: { primaryColor: 'teal' } }) }),
  'public brand, automatic label': () => ({ theme: createPublicBrandTheme({ overrides: { primaryColor: 'lime', autoContrast: true } }) }),
  harbor: () => ({ theme: createBrandTheme('harbor').mantineTheme }),
  ochre: () => ({ theme: createBrandTheme('ochre').mantineTheme }),
};
// Wide letter spacing in short captions, and a section heading that grows with the screen.
const growing = { ...GDS_DEFAULT_TYPOGRAPHY_AXIS, treatments: { overline: { tracking: '0.12em' } }, headings: { h2: { size: '3rem', minSize: '1.75rem', lineHeight: 1.05 } } };
brands['growing headings'] = () => brand({ roles: { primary: '#0f766e', page: '#f7f3ea', text: '#1f2937' }, axes: { type: growing } });
window.gdsThemes = ['default lane', ...Object.keys(brands), ...getGdsThemePresets().map(({ id }) => `preset ${id}`)];

const themeFor = (name, scheme) => {
  if (name === 'default lane') return {};
  if (!name.startsWith('preset ')) return brands[name]();
  return getGdsThemePresetDocument(name.slice('preset '.length), { colorScheme: scheme });
};

// The drawer covers the page, so it opens only after the page is measured.
const ProbeDrawer = () => {
  const [opened, setOpened] = useState(false);
  window.gdsOpenDrawer = () => flushSync(() => setOpened(true));
  return h(Drawer, { opened, onClose: noop, title: 'Title', transitionProps: { duration: 0 } }, 'Content');
};

const BRAND_LINE = 'Marmeladenhof';
const ProbeCard = ({ description }) => h(ProductCard, {
  eyebrow: 'Pantry', title: 'Fig jam', description, mediaFit: 'edge',
  media: h('div', { 'data-media': '', style: { height: 40 } }),
  primaryAction: h(Button, null, 'Add'),
});
const LONG = 'A description that takes more than one line in a narrow card, unlike the one beside it.';
const Storefront = () => h(PublicShell, {
  brand: 'Brand',
  hero: h(EditorialHero, { layout: 'poster', title: 'Title', badge: { value: 12, label: 'Products', outline: false } }),
  footer: h(PublicSiteFooter, { tone: 'inverse', meta: 'Meta' }, h(Title, { order: 2, size: 'h4' }, 'Heading'), 'Text ', h(Anchor, { href: '#a' }, 'Link')),
},
h(SectionTitle, null, 'Section'),
h('div', { 'data-probe': 'cards' },
  h(SimpleGrid, { cols: 2 }, h(ProbeCard, { description: 'Short.' }), h(ProbeCard, { description: LONG })),
  h(Grid, null, h(GridCol, { span: 6 }, h(ProbeCard, { description: 'Short.' })), h(GridCol, { span: 6 }, h(ProbeCard, { description: LONG })))),
h(PageBand, { eyebrow: 'Eyebrow', title: 'Band', description: 'Description' }, h(MetadataText, null, 'Metadata'), h('div', null, h(Anchor, { href: '#b' }, 'Link'))),
h('div', { 'data-probe': 'packs', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, 150px)' } },
  ...['box', 'jar', 'tin', 'pouch', 'bottle', 'bar'].map((shape) => h(GdsProductArt, { key: shape, shape, name: 'Tea', eyebrow: BRAND_LINE, detail: '220 g' }))),
// The width a banner gets in the gutters of a 320px and a 390px phone.
...[288, 358].flatMap((width) => [['Elutasítás', 'Analitika engedélyezése'], ['Ablehnen', 'Datenschutzeinstellungen akzeptieren']].map(([rejectLabel, acceptLabel]) => h('div', { key: `${width} ${acceptLabel}`, 'data-probe': 'consent', style: { width } },
  h(GdsConsentBanner, { description: 'Text', rejectLabel, acceptLabel, onAccept: noop, onReject: noop })))));

const style = document.head.appendChild(document.createElement('style'));
let root;
window.gdsShow = (name, scheme, storefront = false) => {
  if (root) flushSync(() => root.unmount());
  const { theme, page, css = '', htmlAttributes = {} } = themeFor(name, scheme);
  const measured = Boolean(page) || name.startsWith('preset ') || name.endsWith('automatic label');
  style.textContent = `${css}\n*, *::before, *::after { transition: none !important; }`;
  document.documentElement.removeAttribute('data-gds-theme-preset');
  for (const [attribute, value] of Object.entries(htmlAttributes)) document.documentElement.setAttribute(attribute, value);
  root = createRoot(document.getElementById('root'));
  flushSync(() => root.render(h(GdsProvider, { ...(theme ? { theme } : {}), forceColorScheme: scheme },
    storefront ? h(Storefront) : h(DiscoveryShell, { brand: 'Brand', safeArea: 'all' },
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
      h('div', { 'data-probe': 'poster' },
        h(EditorialHero, { layout: 'poster', title: 'Title', badge: { value: 12, label: 'Products' }, media: h(GdsProductArtGroup, { label: 'Products', products: [{ name: 'Olive oil', shape: 'bottle' }, { name: 'Fig jam', shape: 'jar' }, { name: 'Dark chocolate', shape: 'bar' }] }) }),
        h(FeatureBand, { variant: 'facts', ariaLabel: 'Facts', items: ['Donaudampfschifffahrtsgesellschaft', 'Delivery', 'Contact', 'Hours'].map((title) => ({ id: title, title, description: 'Value' })) }),
        h('div', { style: { width: 240 } }, h(GdsProductArt, { framed: true, name: 'Olive oil', shape: 'bottle' }))),
      h('div', { 'data-probe': 'poster-grid' }, h(EditorialHero, { layout: 'poster', title: 'Title', media: h(GdsGrid, { columns: 2 }, ...[1, 2].map((key) => h('img', { key, alt: 'Photo', src: PHOTO, style: { width: '100%' } }))) })),
      h('div', { 'data-probe': 'fields' }, ...[TextInput, PasswordInput, Select, Textarea].map((Field) => h(Field, { key: Field.displayName, 'aria-label': Field.displayName }))),
      h('div', { 'data-probe': 'action' }, h(SemanticButton, { action: 'add', label: 'Go', onAction: noop })),
      h(ProbeDrawer),
      h('div', { 'data-probe': 'footer' }, h(PublicSiteFooter, { meta: h('div', null, 'Meta') }, h('div', null, 'Block'))),
    ))));
  return page?.[scheme] ?? null;
};
