// One adaptive DiscoveryShell per URL, rendered from the built packages for verify-adaptive-layout-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NavLink, Text } from '@mantine/core';
import {
  CardTitle, DiscoveryShell, GdsAnchoredLayout, GdsChatComposer, GdsIcons, GdsMessageThread, GdsPaneButton, GdsPaneLayout,
  KanbanBoard, SidebarNav, SidebarNavItem, SidebarNavSection, useGdsPanes,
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

const panes = screen !== 'page';
createRoot(document.getElementById('root')).render(
  h(GdsProvider, {
    locale: query.get('locale') ?? 'en',
    defaultColorScheme: query.get('scheme') ?? 'light',
    accessibilityMode: { defaultEnabled: query.has('enlarged') },
  }, h(DiscoveryShell, {
    navigation: 'adaptive',
    contentLayout: panes ? 'anchored' : undefined,
    shellPadding: panes ? 0 : undefined,
    header: h(CardTitle, { order: 1 }, 'Workspace'),
    sidebar: navigation,
    footer: query.has('footer') ? h('button', { type: 'button' }, 'Tab') : undefined,
  }, screen === 'chat' ? h(Chat) : screen === 'board' ? h(Board) : many(60).map((index) => h(Text, { key: index }, `Paragraph ${index}`)))),
);
