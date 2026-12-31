import {
  GdsProvider,
  createPublicBrandTheme,
  getGdsThemePresetDocument,
  useGdsLocalePreference,
  useGdsThemePresetState,
  type GdsProviderProps,
} from '@sovereignsquad/gds-theme';
import { useMantineColorScheme } from '@mantine/core';
import { act } from '@testing-library/react';
import type { ReactElement } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryShell } from './DiscoveryShell';
import { ThemeToggle } from './ThemeToggle';

let root: Root | undefined;
const html = document.documentElement;

/** Renders `node` as a server does, then hydrates it after `prepare` has set up the browser. */
async function hydrate(node: ReactElement, prepare: () => void) {
  const host = document.createElement('div');
  host.innerHTML = renderToString(node);
  document.body.append(host);
  const server = host.innerHTML;
  prepare();
  const errors: string[] = [];
  vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(args.join(' ')); });
  await act(async () => {
    root = hydrateRoot(host, node, { onRecoverableError: (error) => { errors.push(String(error)); } });
  });
  return { host, server, errors };
}

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  for (const name of html.getAttributeNames()) html.removeAttribute(name);
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function Scheme() {
  const { colorScheme } = useMantineColorScheme();
  return <output>{colorScheme}</output>;
}
const variables = { '--gds-text-body': 'light-text', '--gds-text-body-dark': 'dark-text' };
const branded: GdsProviderProps['theme'] = { ...createPublicBrandTheme(), other: { gdsCssVariables: variables } };

describe('hydration (#1326)', () => {
  it('takes over a remembered dark scheme without a mismatch', async () => {
    const node = <GdsProvider theme={branded} colorSchemeStorageKey="scheme"><ThemeToggle /><Scheme /></GdsProvider>;
    const { host, errors } = await hydrate(node, () => {
      window.localStorage.setItem('scheme', 'dark');
      html.setAttribute('data-mantine-color-scheme', 'dark');
    });
    expect(errors).toEqual([]);
    expect(host.querySelector('output')).toHaveTextContent('dark');
    expect(html).toHaveAttribute('data-mantine-color-scheme', 'dark');
    expect(host.querySelector<HTMLElement>('[data-gds-provider-scope]')!.style.getPropertyValue('--gds-text-body')).toBe('dark-text');
    expect(window.localStorage.getItem('scheme')).toBe('dark');
  });

  it('takes over a remembered preset selection without a mismatch or losing it', async () => {
    function App() {
      const { selection } = useGdsThemePresetState({ storageKey: 'preset' });
      return <GdsProvider theme={selection.theme} defaultColorScheme={selection.colorScheme}><output>{`${selection.preset} ${selection.colorScheme}`}</output></GdsProvider>;
    }
    const { host, errors } = await hydrate(<App />, () => {
      window.localStorage.setItem('preset', JSON.stringify({ preset: 'mint', colorScheme: 'dark' }));
    });
    expect(errors).toEqual([]);
    expect(host.querySelector('output')).toHaveTextContent('mint dark');
    expect(JSON.parse(window.localStorage.getItem('preset')!)).toMatchObject({ preset: 'mint', colorScheme: 'dark' });
    expect(html).toHaveAttribute('data-gds-theme-preset', 'mint');
  });

  it('takes over a remembered locale without a mismatch', async () => {
    const supported = ['en', 'de'];
    function Locale() {
      return <output>{useGdsLocalePreference({ supported }).locale}</output>;
    }
    const { host, server, errors } = await hydrate(<Locale />, () => window.localStorage.setItem('gds-locale', 'de'));
    expect(server).toContain('en');
    expect(errors).toEqual([]);
    expect(host.querySelector('output')).toHaveTextContent('de');
  });

  it.each([
    ['with the theme of the preset document', getGdsThemePresetDocument('mint').theme],
    ['with a theme of its own', createPublicBrandTheme()],
  ])('keeps the shell of a preset with a rail on the right, %s', async (_name, theme) => {
    const node = <GdsProvider theme={theme}><DiscoveryShell sidebar={<a href="/x">Nav</a>} header="Header">Page</DiscoveryShell></GdsProvider>;
    const { host, errors } = await hydrate(node, () => {
      for (const [name, value] of Object.entries(getGdsThemePresetDocument('mint').htmlAttributes)) html.setAttribute(name, value);
    });
    expect(errors).toEqual([]);
    expect(host.querySelector('aside')).not.toBeNull();
    expect(host.querySelector('nav')).toBeNull();
  });
});
