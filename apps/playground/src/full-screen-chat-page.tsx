import { useState } from 'react';
import { Link } from 'react-router';
import {
  CardTitle,
  DiscoveryShell,
  GdsAnchoredLayout,
  GdsChatComposer,
  GdsDocumentTitle,
  GdsDocumentTitleProvider,
  GdsMessageThread,
  SidebarNavItem,
} from '@sovereignsquad/gds-core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { getSiteRouteLabel } from './site-copy';
import { publicSiteRoutes } from './site-routes';

const NAVIGATION_ROUTES = ['components', 'patterns', 'live-proofs'];

const DEMO_MESSAGES = [
  { id: 'm1', senderId: 'ada', senderName: 'Design lead', content: 'This screen has four parts: a header, the messages, the message box and the bottom bar.', createdAt: '2026-11-13T09:12:00' },
  { id: 'm2', senderId: 'ada', senderName: 'Design lead', content: 'Only the messages scroll.', createdAt: '2026-11-13T09:13:00' },
  { id: 'm3', senderId: 'you', senderName: 'You', content: 'What happens when I scroll up?', createdAt: '2026-11-13T09:20:00' },
  { id: 'm4', senderId: 'lee', senderName: 'Engineering lead', content: 'The other three parts stay where they are, and a button takes you back to the latest message.', createdAt: '2026-11-13T09:21:00' },
  { id: 'm5', senderId: 'you', senderName: 'You', content: 'What happens when the keyboard opens?', createdAt: '2026-11-13T09:24:00' },
  { id: 'm6', senderId: 'lee', senderName: 'Engineering lead', content: 'The message box moves up and sits on the keyboard. The header stays visible.', createdAt: '2026-11-13T09:25:00' },
  { id: 'm7', senderId: 'lee', senderName: 'Engineering lead', content: 'The bottom bar comes back when the keyboard closes.', createdAt: '2026-11-13T09:26:00' },
  { id: 'm8', senderId: 'ada', senderName: 'Design lead', content: 'Turn the phone sideways and try it again. The header hides there while you type, because the screen is short.', createdAt: '2026-11-14T08:05:00' },
  { id: 'm9', senderId: 'you', senderName: 'You', content: 'I will also write a longer message, one that needs several lines, to see how the message box grows.', createdAt: '2026-11-14T08:07:00' },
  { id: 'm10', senderId: 'ada', senderName: 'Design lead', content: 'Good idea. After a few lines the box stops growing and scrolls instead.', createdAt: '2026-11-14T08:08:00' },
  { id: 'm11', senderId: 'system', senderName: 'System', system: true, content: 'Demo conversation. What you write stays on this page and is gone after a reload.', createdAt: '2026-11-14T08:10:00' },
];

/** The anchored screen on its own: header, scrolling messages, message box and bottom bar. */
export function FullScreenChatPage() {
  const { locale } = useGdsTranslation();
  const [text, setText] = useState('');
  const [messages, setMessages] = useState(DEMO_MESSAGES);
  const navigation = publicSiteRoutes
    .filter((route) => NAVIGATION_ROUTES.includes(route.id))
    .map((route) => (
      <SidebarNavItem
        key={route.id}
        action={route.action}
        label={getSiteRouteLabel(route.id, route.label, locale)}
        component={Link}
        to={route.path}
      />
    ));

  return (
    <GdsDocumentTitleProvider suffix="General Design System">
      <GdsDocumentTitle title="Full-Screen Chat" />
      <DiscoveryShell
        contentLayout="anchored"
        phoneNavigation="bottom-bar"
        header={<CardTitle order={1}>Full-Screen Chat</CardTitle>}
        sidebar={navigation}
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
          <GdsMessageThread ariaLabel="Demo conversation" selfId="you" height="100%" messages={messages} />
        </GdsAnchoredLayout>
      </DiscoveryShell>
    </GdsDocumentTitleProvider>
  );
}
