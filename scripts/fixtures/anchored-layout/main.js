// One anchored DiscoveryShell per URL, rendered from the built packages for verify-anchored-layout-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, TextInput, VisuallyHidden } from '@mantine/core';
import { ChatThread, DiscoveryShell, GdsAnchoredLayout, GdsChatComposer, GdsMessageThread } from '@sovereignsquad/gds-core';
import { GdsProvider } from '@sovereignsquad/gds-theme';

const query = new URLSearchParams(window.location.search);
const count = Number(query.get('count') ?? 40);
const text = (index) => `Message ${index}: enough words to wrap on a narrow screen and to fill the scrolling part from side to side.`;
const numbers = Array.from({ length: count }, (_, index) => index + 1);

function Composer() {
  const [value, setValue] = useState('');
  return h(GdsChatComposer, { value, onChange: setValue, onSend: () => setValue(''), label: 'Message' });
}

const screens = {
  thread: () => h(GdsAnchoredLayout, { bottom: h(Composer) },
    h(GdsMessageThread, {
      ariaLabel: 'Messages',
      selfId: 'me',
      height: '100%',
      swipeActions: true,
      messages: numbers.map((index) => ({ id: String(index), senderId: index % 2 ? 'me' : 'ann', senderName: 'Ann', createdAt: '2026-01-01T10:00:00', content: text(index), actions: [{ id: 'copy', label: 'Copy', onSelect: () => {} }] })),
    })),
  chat: () => h(ChatThread, {
    placeholder: 'Message',
    onSend: () => {},
    messages: numbers.map((index) => ({ id: String(index), role: index % 2 ? 'user' : 'assistant', content: text(index) })),
  }),
  log: () => h(GdsAnchoredLayout, { followLatest: true, label: 'Log', bottom: h(Composer) },
    numbers.map((index) => h('p', { key: index }, text(index), h(VisuallyHidden, null, 'Read')))),
};

const shell = h(DiscoveryShell, {
  contentLayout: 'anchored',
  header: h(TextInput, { 'aria-label': 'Search', placeholder: 'Search' }),
  sidebar: h(Button, null, 'Home'),
  phoneNavigation: query.has('bar') ? 'bottom-bar' : undefined,
  footer: query.has('footer') ? h(Button, null, 'Tab') : undefined,
}, h(screens[query.get('screen') ?? 'thread']));

createRoot(document.getElementById('root')).render(h(GdsProvider, null, shell));
