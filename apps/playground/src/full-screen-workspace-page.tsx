import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  BodyText,
  CardTitle,
  DetailFactsTable,
  DiscoveryShell,
  GdsAnchoredLayout,
  GdsChatComposer,
  GdsDocumentTitle,
  GdsDocumentTitleProvider,
  GdsGrid,
  GdsIcons,
  GdsInline,
  GdsMessageThread,
  GdsPaneButton,
  GdsPaneLayout,
  GdsStack,
  GdsTabNav,
  GdsThreadList,
  KanbanBoard,
  MetadataText,
  SectionPanel,
  SidebarNav,
  SidebarNavItem,
  SidebarNavSection,
  useGdsLayoutClass,
  type GdsPaneName,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { getSiteRouteLabel } from './site-copy';
import { publicSiteRoutes } from './site-routes';

const LIVE_PROOFS = publicSiteRoutes.find((route) => route.id === 'live-proofs')!;

const DEMO_THREADS = [
  { id: 'layout', title: 'Layout review', preview: 'Rotate the device and look again.', timestamp: '2026-11-14T08:08:00', unread: true },
  { id: 'navigation', title: 'Navigation', preview: 'The navigation bar moves to the side.', timestamp: '2026-11-13T16:40:00', unread: true },
  { id: 'keyboard', title: 'Keyboard and focus', preview: 'Focus follows the open pane.', timestamp: '2026-11-12T10:15:00' },
];

const DEMO_MESSAGES = [
  { id: 'm1', senderId: 'ada', senderName: 'Design lead', content: 'This screen shows as many columns as fit. An upright phone shows one column.', createdAt: '2026-11-13T09:12:00' },
  { id: 'm2', senderId: 'ada', senderName: 'Design lead', content: 'Hold the phone sideways or a tablet upright, and the list stays beside the conversation.', createdAt: '2026-11-13T09:13:00' },
  { id: 'm3', senderId: 'you', senderName: 'You', content: 'And on a desktop?', createdAt: '2026-11-13T09:20:00' },
  { id: 'm4', senderId: 'lee', senderName: 'Engineering lead', content: 'The details fill the third column, and the navigation shows text labels.', createdAt: '2026-11-13T09:21:00' },
  { id: 'm5', senderId: 'you', senderName: 'You', content: 'Do I lose my scroll position when I rotate the device?', createdAt: '2026-11-13T09:24:00' },
  { id: 'm6', senderId: 'lee', senderName: 'Engineering lead', content: 'No. Each column keeps its own scroll position, and the message box keeps your text.', createdAt: '2026-11-13T09:25:00' },
  { id: 'm7', senderId: 'ada', senderName: 'Design lead', content: 'Rotate the device and look again.', createdAt: '2026-11-14T08:08:00' },
];

const DEMO_COLUMNS = [
  { id: 'planned', title: 'Planned', items: [{ id: 'cards', title: 'Show settings cards in columns', description: 'Two or three columns beside the section list' }, { id: 'entry', title: 'Show the explanation beside the form', description: 'For sign-in pages and questionnaires' }] },
  { id: 'active', title: 'In progress', items: [{ id: 'panes', title: 'Keep the scroll position of each pane', description: 'Also when the device rotates' }] },
  { id: 'done', title: 'Done', items: [{ id: 'bar', title: 'Move the navigation to the side', description: 'On an upright phone it is at the bottom edge' }] },
];
const DEMO_TASKS = DEMO_COLUMNS.flatMap((column) => column.items.map((item) => ({ ...item, column: column.title })));

function LayoutFacts() {
  const layoutClass = useGdsLayoutClass();
  return <DetailFactsTable facts={[{ id: 'class', label: 'Layout class of your screen', value: layoutClass }]} />;
}

function Messages() {
  const [view, setView] = useState<GdsPaneName>('list');
  const [selected, setSelected] = useState('layout');
  const [text, setText] = useState('');
  const [messages, setMessages] = useState(DEMO_MESSAGES);
  const thread = DEMO_THREADS.find((item) => item.id === selected)!;
  return (
    <GdsPaneLayout
      view={view}
      onViewChange={setView}
      label="Conversation"
      list={{
        label: 'Conversations',
        content: (
          <GdsThreadList
            ariaLabel="Conversations"
            threads={DEMO_THREADS}
            selectedId={selected}
            onSelect={(id) => {
              setSelected(id);
              setView('content');
            }}
          />
        ),
      }}
      info={{
        label: 'Details',
        content: (
          <GdsStack gap="sm">
            <GdsPaneButton to="content">Conversation</GdsPaneButton>
            <CardTitle order={2}>Details</CardTitle>
            <LayoutFacts />
          </GdsStack>
        ),
      }}
    >
      <GdsAnchoredLayout
        bottom={(
          <GdsChatComposer
            value={text}
            onChange={setText}
            onSend={(message) => {
              setMessages((current) => [
                ...current,
                { id: `sent-${current.length}`, senderId: 'you', senderName: 'You', content: message.text, createdAt: new Date().toISOString() },
              ]);
              setText('');
            }}
          />
        )}
      >
        <GdsStack gap="sm">
          <GdsInline>
            <GdsPaneButton to="list">Conversations</GdsPaneButton>
            <GdsPaneButton to="info">Details</GdsPaneButton>
          </GdsInline>
          <CardTitle order={2}>{thread.title}</CardTitle>
          <GdsMessageThread ariaLabel={thread.title} selfId="you" messages={messages} />
        </GdsStack>
      </GdsAnchoredLayout>
    </GdsPaneLayout>
  );
}

function Tasks() {
  const [view, setView] = useState<GdsPaneName>('content');
  const [opened, setOpened] = useState('panes');
  const task = DEMO_TASKS.find((item) => item.id === opened)!;
  return (
    <GdsPaneLayout
      view={view}
      onViewChange={setView}
      label="Task board"
      info={{
        label: 'Task details',
        content: (
          <GdsStack gap="sm">
            <GdsPaneButton to="content">Task board</GdsPaneButton>
            <CardTitle order={2}>{task.title}</CardTitle>
            <MetadataText>{task.column}</MetadataText>
            <BodyText>{task.description}</BodyText>
          </GdsStack>
        ),
      }}
    >
      <KanbanBoard
        columns={DEMO_COLUMNS}
        columnSizing="fit"
        fillHeight
        stickyColumnHeaders
        openItemId={opened}
        onOpenItem={(id) => {
          setOpened(id);
          setView('info');
        }}
      />
    </GdsPaneLayout>
  );
}

const HELP_SECTIONS = [
  {
    id: 'layout',
    label: 'Layout',
    cards: [
      { title: 'Upright phone', text: 'One column. The navigation is at the bottom edge.' },
      { title: 'Phone held sideways', text: 'Two columns. The navigation is a narrow strip of icons.' },
      { title: 'Upright tablet', text: 'Two columns, as on a phone held sideways, with more height.' },
      { title: 'Tablet held sideways', text: 'Three columns. The navigation shows text labels.' },
      { title: 'Desktop computer', text: 'Three columns, and as many cards in a row as fit.' },
      { title: 'Large text', text: 'Enlarged text gets fewer columns, so lines stay readable.' },
    ],
  },
  {
    id: 'keyboard',
    label: 'Keyboard',
    cards: [
      { title: 'Order', text: 'Focus goes from the navigation to the list, then to the content.' },
      { title: 'Scrolling', text: 'Focus a column, then scroll it with the arrow keys.' },
    ],
  },
  {
    id: 'sections',
    label: 'Sections',
    cards: [
      { title: 'One width', text: 'Every section has the same width, whether it scrolls or not.' },
      { title: 'Own address', text: 'Each section has its own address, so you can share it or go back to it.' },
      { title: 'Opens at the top', text: 'A section always opens at its first card.' },
    ],
  },
];

function SectionLink({ href, ...props }: { href: string }) {
  return <Link {...props} to={{ search: href }} />;
}

function Help({ section }: { section: string | null }) {
  const current = HELP_SECTIONS.find((item) => item.id === section) ?? HELP_SECTIONS[0];
  return (
    <GdsPaneLayout
      variant="sections"
      contentKey={current.id}
      label="Help"
      list={{
        label: 'Sections',
        content: (
          <GdsTabNav
            ariaLabel="Help"
            activeHref={`?help=${current.id}`}
            linkComponent={SectionLink}
            items={HELP_SECTIONS.map((item) => ({ href: `?help=${item.id}`, label: item.label }))}
          />
        ),
      }}
    >
      <GdsStack gap="sm">
        <CardTitle order={2}>{current.label}</CardTitle>
        <GdsGrid columns="auto-fit" minColumnWidth="card">
          {current.cards.map((card) => (
            <SectionPanel key={card.title} title={card.title} divided={false}>
              <BodyText>{card.text}</BodyText>
            </SectionPanel>
          ))}
        </GdsGrid>
      </GdsStack>
    </GdsPaneLayout>
  );
}

/** Navigation and panes that arrange themselves for the screen. */
export function FullScreenWorkspacePage() {
  const { locale } = useGdsTranslation();
  const [params, setParams] = useSearchParams();
  const help = params.get('help');
  const [opened, setScreen] = useState<'messages' | 'tasks'>('messages');
  const screen = help === null ? opened : 'help';
  const open = (next: 'messages' | 'tasks') => {
    setScreen(next);
    setParams({});
  };
  return (
    <GdsDocumentTitleProvider suffix="General Design System">
      <GdsDocumentTitle title="Full-Screen Workspace" />
      <DiscoveryShell
        navigation="adaptive"
        contentLayout="anchored"
        shellPadding={0}
        header={<CardTitle order={1}>Full-Screen Workspace</CardTitle>}
        sidebar={(
          <SidebarNav>
            <SidebarNavSection>
              <SidebarNavItem
                component="button"
                icon={<GdsIcons.Message size="1.25rem" aria-hidden="true" />}
                label="Messages"
                count={DEMO_THREADS.filter((item) => item.unread).length}
                countLabel="unread"
                active={screen === 'messages'}
                onClick={() => open('messages')}
              />
              <SidebarNavItem
                component="button"
                icon={<GdsIcons.Kanban size="1.25rem" aria-hidden="true" />}
                label="Tasks"
                active={screen === 'tasks'}
                onClick={() => open('tasks')}
              />
              <SidebarNavItem
                component={Link}
                to={{ search: `?help=${HELP_SECTIONS[0].id}` }}
                icon={<GdsIcons.Help size="1.25rem" aria-hidden="true" />}
                label="Help"
                active={screen === 'help'}
              />
            </SidebarNavSection>
            <SidebarNavSection pushToBottom>
              <SidebarNavItem
                component={Link}
                to={LIVE_PROOFS.path}
                icon={<GdsIcons.Eye size="1.25rem" aria-hidden="true" />}
                label={getSiteRouteLabel(LIVE_PROOFS.id, LIVE_PROOFS.label, locale)}
              />
            </SidebarNavSection>
          </SidebarNav>
        )}
      >
        {screen === 'help' ? <Help section={help} /> : screen === 'messages' ? <Messages /> : <Tasks />}
      </DiscoveryShell>
    </GdsDocumentTitleProvider>
  );
}
