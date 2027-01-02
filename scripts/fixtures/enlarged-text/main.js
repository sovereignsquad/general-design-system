// One shell per URL, rendered from the built packages for verify-enlarged-text-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Group, TextInput } from '@mantine/core';
import { AppShell } from '@sovereignsquad/gds-admin';
import {
  DiscoveryShell, DocsPageShell, DocsShell, GdsActionIcon, GdsAnchoredLayout, GdsChatComposer, GdsContextSwitcher,
  GdsIcons, GdsMessageThread, GdsSidePanelLayout, OverlayManagerProvider, PublicShell,
} from '@sovereignsquad/gds-core';
import { GdsProvider } from '@sovereignsquad/gds-theme';

const query = new URLSearchParams(window.location.search);
const size = Number(query.get('size') ?? 100);
const rtl = query.has('rtl');
const words = rtl
  ? { name: 'בית הספר לשייט של הנמל הצפוני', body: 'מספיק מילים כדי לשבור שורה במסך צר ולמלא את החלק הנגלל.' }
  : { name: 'North harbour sailing school', body: 'Enough words to wrap on a narrow screen and to fill the scrolling part.' };

const action = (icon, label) => h(GdsActionIcon, { key: label, variant: 'subtle', size: 'var(--gds-control-height-md)', 'aria-label': label, 'data-probe': label }, h(GdsIcons[icon], { 'aria-hidden': true }));
const actions = () => [action('Search', 'Search'), action('Notifications', 'Notifications'), action('Help', 'Help'), action('Settings', 'Settings')];
const contexts = [
  { id: 'a', label: words.name },
  { id: 'b', label: 'South', unread: true, count: 4, countLabel: 'new messages' },
  { id: 'c', label: 'West', unread: true, count: 8, countLabel: 'new messages' },
];
const switcher = () => h(GdsContextSwitcher, { presentation: 'button', breakpoint: 'lg', items: contexts, value: 'a', onChange: () => {} });
const content = () => Array.from({ length: 12 }, (_, index) => h('p', { key: index }, words.body));
const sidebar = () => h(Button, null, 'Home');

function Composer() {
  const [value, setValue] = useState('');
  return h(GdsChatComposer, { value, onChange: setValue, onSend: () => setValue(''), label: 'Message' });
}

const thread = () => h(GdsAnchoredLayout, { bottom: h(Composer) }, h(GdsMessageThread, {
  ariaLabel: 'Messages',
  selfId: 'me',
  height: '100%',
  messages: Array.from({ length: 30 }, (_, index) => ({ id: String(index), senderId: index % 2 ? 'me' : 'ann', senderName: 'Ann', createdAt: '2026-01-01T10:00:00', content: words.body })),
}));

const screens = {
  discovery: () => h(DiscoveryShell, {
    safeArea: 'all',
    header: h(Group, { justify: 'space-between', wrap: 'nowrap', gap: 'inline-gap-tight' }, switcher(), h(Group, { wrap: 'nowrap', gap: 'inline-gap-2xtight' }, actions())),
    sidebar: sidebar(),
  }, content()),
  // A row the application laid out itself, with a search field that takes the room left.
  own: () => h(DiscoveryShell, {
    header: h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
      h(TextInput, { 'aria-label': 'Find', placeholder: 'Find', 'data-probe': 'Find' }), actions()),
    sidebar: sidebar(),
  }, content()),
  admin: () => h(AppShell, { logoText: words.name, headerContext: words.body, headerActions: actions(), primaryNavigation: sidebar() }, content()),
  docs: () => h(DocsShell, { brand: words.name, actions: actions(), primaryNavigation: sidebar() }, content()),
  public: () => h(PublicShell, { brand: words.name, actions: actions(), navItems: [{ id: 'home', label: 'Home', href: '#home' }, { id: 'more', label: 'More', href: '#more' }], mobileNavigationMode: 'bottom-tab' }, content()),
  guide: () => h(DocsShell, { brand: words.name, actions: actions(), primaryNavigation: sidebar() },
    h(DocsPageShell, { title: words.name, lead: words.body, pageNavigation: true }, ['a', 'b', 'c'].map((id) => h('section', { key: id }, h('h2', { id }, words.name), content())))),
  panel: () => h(DiscoveryShell, { contentLayout: 'anchored', header: switcher(), sidebar: sidebar() },
    h(GdsSidePanelLayout, { id: 'info', title: 'Details', fillHeight: true, opened: query.has('open'), dockFrom: query.get('dock') ?? undefined, onClose: () => {}, panel: content() }, thread())),
};

createRoot(document.getElementById('root')).render(h(GdsProvider, {
  locale: rtl ? 'he' : 'en',
  forceColorScheme: query.has('dark') ? 'dark' : 'light',
  accessibilityMode: { defaultEnabled: size > 100, defaultTextSize: size > 100 ? size : undefined },
  safeAreaSides: query.get('sides') ?? undefined,
}, h(OverlayManagerProvider, null, h(screens[query.get('screen') ?? 'discovery']))));
