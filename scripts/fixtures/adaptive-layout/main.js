// One adaptive DiscoveryShell per URL, rendered from the built packages for verify-adaptive-layout-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, Button, Card, NavLink, PasswordInput, Text, TextInput } from '@mantine/core';
import {
  AuthShell, CardTitle, DiscoveryShell, GdsAnchoredLayout, GdsChatComposer, GdsEntryLayout, GdsGrid, GdsIcons, GdsMessageThread, GdsPaneButton, GdsPaneLayout,
  GdsStack, GdsTabNav, GdsWizardStepper, KanbanBoard, SidebarNav, SidebarNavItem, SidebarNavSection, useGdsPanes,
} from '@sovereignsquad/gds-core';
import { GdsProvider } from '@sovereignsquad/gds-theme';

const query = new URLSearchParams(window.location.search);
const screen = query.get('screen') ?? 'chat';
const many = (count) => Array.from({ length: count }, (_, index) => index + 1);

const navigation = h(SidebarNav, null,
  h(SidebarNavSection, { label: 'Work' },
    h(SidebarNavItem, { href: '#chat', label: 'Messages', icon: h(GdsIcons.Message, { size: '1.25rem' }), count: 120, active: screen === 'chat' }),
    h(SidebarNavItem, { href: '#board', label: 'Tasks', icon: h(GdsIcons.List, { size: '1.25rem' }), count: 3, active: screen === 'board' }),
    h(SidebarNavItem, { href: '#projects', label: 'Projects', icon: h(GdsIcons.Dashboard, { size: '1.25rem' }) })),
  h(SidebarNavSection, { pushToBottom: true },
    h(SidebarNavItem, { href: '#settings', label: 'Settings', icon: h(GdsIcons.Settings, { size: '1.25rem' }) })));

function Composer() {
  const [value, setValue] = useState('');
  return h(GdsChatComposer, { value, onChange: setValue, onSend: () => setValue(''), label: 'Message' });
}

function Visible() {
  const { listVisible, infoVisible } = useGdsPanes();
  return h('output', { 'data-list-visible': listVisible, 'data-info-visible': infoVisible });
}

function Chat() {
  const [view, setView] = useState(query.get('view') ?? 'list');
  return h(GdsPaneLayout, {
    view,
    onViewChange: setView,
    label: 'Conversation',
    list: { label: 'Conversations', content: many(40).map((index) => h(NavLink, { key: index, component: 'button', label: `Conversation ${index}`, description: 'The latest message of this conversation', onClick: () => setView('content') })) },
    info: { label: 'Details', content: [h(Visible, { key: 'visible' }), h(GdsPaneButton, { key: 'back', to: 'content' }, 'Conversation'), ...many(90).map((index) => h(Text, { key: index }, `Detail ${index}: a line of text about the chosen conversation.`))] },
  }, h(GdsAnchoredLayout, { bottom: h(Composer) },
    h('div', { style: { display: 'flex', flexWrap: 'wrap' } }, h(GdsPaneButton, { to: 'list' }, 'Conversations'), h(GdsPaneButton, { to: 'info' }, 'Details')),
    h(GdsMessageThread, {
      ariaLabel: 'Messages', selfId: 'me',
      messages: many(80).map((index) => ({ id: String(index), senderId: index % 2 ? 'me' : 'ann', senderName: 'Ann', createdAt: '2026-01-01T10:00:00', content: `Message ${index}: enough words to wrap on a narrow screen.` })),
    })));
}

const COLUMNS = ['Planned', 'In progress', 'Waiting for reply', 'Ready to release', 'Done'];
const TITLES = ['Show settings cards in columns', 'Keep the scroll position of each pane', 'Move the navigation to the side'];

function Board() {
  const [columns, setColumns] = useState(COLUMNS.slice(0, Number(query.get('columns') ?? 3)).map((title) => ({
    id: title,
    title,
    items: many(6).map((index) => ({ id: `${title}-${index}`, title: TITLES[index % 3], description: 'Also when the device rotates' })),
  })));
  const move = (itemId, from, to, toIndex) => setColumns((current) => {
    const item = current.find((column) => column.id === from).items.find((entry) => entry.id === itemId);
    return current.map((column) => {
      const items = column.items.filter((entry) => entry.id !== itemId);
      if (column.id === to) items.splice(toIndex ?? items.length, 0, item);
      return { ...column, items };
    });
  });
  return h(GdsPaneLayout, {
    label: 'Board',
    info: query.has('alone') ? undefined : { label: 'Opened task', content: many(40).map((index) => h(Text, { key: index }, `Line ${index} of the opened task.`)) },
  }, h(KanbanBoard, {
    columns,
    columnSizing: query.get('sizing') ?? 'fit',
    columnWidth: query.get('column-width') ?? undefined,
    collapsible: query.has('fold'),
    dropOnCollapsed: query.has('fold'),
    fillHeight: query.has('fill'),
    stickyColumnHeaders: query.has('fill'),
    enableDrag: query.has('drag'),
    reorderable: query.has('drag'),
    columnPanZone: query.has('pan') ? 'header' : 'none',
    onMoveItem: query.has('drag') || query.has('move') ? move : undefined,
    onOpenItem: () => undefined,
  }));
}

const SECTIONS = { profile: 9, notifications: 2, privacy: 24, devices: 4, language: 1, billing: 6, help: 12 };

function Settings() {
  const [section, setSection] = useState(query.get('section') ?? 'profile');
  const [view, setView] = useState(query.get('view') ?? 'content');
  return h(GdsPaneLayout, {
    variant: 'sections',
    view,
    onViewChange: setView,
    contentKey: section,
    label: 'Settings',
    list: { label: 'Sections', content: h(GdsTabNav, { ariaLabel: 'Settings', activeHref: `#${section}`, items: Object.keys(SECTIONS).map((id) => ({ href: `#${id}`, label: h('span', { onClick: () => setSection(id) }, `${id[0].toUpperCase()}${id.slice(1)}`) })) }) },
    info: query.has('info') ? { label: 'About', content: [h(GdsPaneButton, { key: 'back', to: 'content' }, 'Settings'), h(Text, { key: 'about' }, 'What these settings change.')] } : undefined,
  }, h(GdsStack, { gap: 'md' },
    query.has('info') && h('div', null, h(GdsPaneButton, { to: 'list' }, 'Sections'), h(GdsPaneButton, { to: 'info' }, 'About')),
    h(CardTitle, { order: 2 }, section),
    h(GdsGrid, { columns: 'auto-fit', minColumnWidth: 'card' }, many(SECTIONS[section]).map((index) => h(Card, { key: index, withBorder: true, 'data-card': '' },
      h(CardTitle, { order: 3 }, `Setting ${index}`), h(Text, { size: 'sm' }, 'One short sentence about what this setting changes.'), h(Button, { variant: 'default' }, 'Change'))))));
}

const points = ['Your conversations on every device.', 'Files stay with the project they belong to.', 'Nothing is shared before you say so.'].map((point) => h(Text, { key: point }, point));

function SignIn() {
  return h(AuthShell, {
    title: 'Sign in',
    description: 'Use the address your invitation went to.',
    brand: h(Text, { fw: 700 }, 'Workspace'),
    headerActions: h(Button, { variant: 'default', size: 'sm' }, 'English'),
    explanation: query.has('plain') ? undefined : points,
    safeArea: 'all',
  }, h('form', { onSubmit: (event) => event.preventDefault() }, h(GdsStack, { gap: 'md' },
    h(TextInput, { label: 'Email', autoComplete: 'username' }), h(PasswordInput, { label: 'Password', autoComplete: 'current-password' }), h(Button, { type: 'submit' }, 'Continue'))));
}

function Questions() {
  const [step, setStep] = useState(0);
  const steps = ['About you', 'Your goals', 'Your week'].map((title, index) => ({ id: String(index), title }));
  const shell = query.has('shell');
  return h(GdsEntryLayout, {
    component: shell ? 'div' : 'main',
    height: shell ? 'parent' : 'screen',
    safeArea: shell ? undefined : 'all',
    explanation: [h(CardTitle, { key: 'title', order: shell ? 2 : 1 }, 'Three short questions'), ...points],
  }, h(GdsWizardStepper, { steps, activeStep: step, onStepChange: setStep, onSaveNext: () => setStep(Math.min(step + 1, 2)), titleOrder: 2, focusTitle: step > 0 },
    h(GdsStack, { gap: 'md' }, many(Number(query.get('fields') ?? 2)).map((index) => h(TextInput, { key: index, label: `Answer ${index}` })))));
}

// Pages for verify-screen-fit-runtime: some leave a part of the screen unused, and some hold text at a readable width.
const lines = many(60).map((index) => h(Text, { key: index }, `Paragraph ${index}: a line of text that is long enough to be read on a wide screen without an effort.`));
const reading = 'var(--gds-layout-reading-max-width)';
const FIT = {
  narrow: () => h(Box, { maw: '37rem', mx: 'auto' }, lines),
  'off-centre': () => h(Box, { maw: reading, ms: 'auto', 'data-gds-fit': 'reading' }, lines),
  reading: () => h(Box, { maw: reading, mx: 'auto', 'data-gds-fit': 'reading' }, lines),
  undeclared: () => h(Box, { maw: reading, mx: 'auto' }, lines),
  'empty-column': () => h(Box, { display: 'flex' }, h(Box, { w: 'var(--gds-layout-side-rail-width-compact)', flex: 'none' }), h(Box, { flex: 1 }, lines)),
  height: () => h(Box, { h: '16rem', style: { overflow: 'auto' } }, lines),
  short: () => h(Box, { maw: '20rem' }, 'Nothing to do today.'),
};

const panes = screen !== 'page' && !FIT[screen];
const bare = screen === 'signin' || (screen === 'questions' && !query.has('shell'));
const body = { chat: Chat, board: Board, settings: Settings, signin: SignIn, questions: Questions, ...FIT }[screen];
createRoot(document.getElementById('root')).render(
  h(GdsProvider, {
    locale: query.get('locale') ?? 'en',
    defaultColorScheme: query.get('scheme') ?? 'light',
    accessibilityMode: { defaultEnabled: query.has('enlarged') },
  }, bare ? h(body) : h(DiscoveryShell, {
    navigation: 'adaptive',
    contentLayout: panes ? 'anchored' : undefined,
    shellPadding: panes ? 0 : undefined,
    header: h(CardTitle, { order: 1 }, 'Workspace'),
    sidebar: navigation,
    footer: query.has('footer') ? h('button', { type: 'button' }, 'Tab') : undefined,
  }, body ? h(body) : many(60).map((index) => h(Text, { key: index }, `Paragraph ${index}`)))),
);
