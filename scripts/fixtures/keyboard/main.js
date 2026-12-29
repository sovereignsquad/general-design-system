// One DiscoveryShell per URL, rendered from the built packages for verify-keyboard-runtime.
import '@sovereignsquad/gds-theme/styles.css';
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, Button, TextInput } from '@mantine/core';
import { DiscoveryShell, GdsChatComposer } from '@sovereignsquad/gds-core';
import { GdsProvider } from '@sovereignsquad/gds-theme';

const query = new URLSearchParams(window.location.search);
const field = (label) => h(TextInput, { 'aria-label': label, placeholder: label });

// A theme whose header is below the shell's 3.25rem floor.
if (query.has('floor')) document.head.append(Object.assign(document.createElement('style'), { textContent: ':root { --gds-layout-header-height: 40px !important; }' }));

const shell = h(DiscoveryShell, {
  keyboardBehavior: query.get('behavior') ?? 'fit',
  header: field('Search'),
  sidebar: h(Button, null, 'Home'),
  phoneNavigation: query.has('bar') ? 'bottom-bar' : undefined,
  footer: query.has('reply') ? field('Reply') : query.has('bar') ? undefined : h(Button, null, 'Tab'),
},
h(Box, { h: 1200 }),
h(GdsChatComposer, { value: '', onChange: () => {}, onSend: () => {}, label: 'Message' }),
h(Button, { 'data-probe': 'after' }, 'After'));

createRoot(document.getElementById('root')).render(
  h(GdsProvider, { accessibilityMode: query.has('large') ? { defaultEnabled: true } : undefined }, shell),
);
