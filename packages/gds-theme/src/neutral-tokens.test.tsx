import React from 'react';
import { render } from '@testing-library/react';
import { Card, Paper } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { GdsProvider } from './GdsProvider';
import { resolveGdsNeutralVariables } from './neutral-tokens';
import { gdsTheme } from './theme';
import { mergeGdsThemeOverrides } from './merge-theme-overrides';

const themed = (gdsCssVariables: Record<string, string>) => mergeGdsThemeOverrides(gdsTheme, { other: { gdsCssVariables } });
const mantineStyles = () => Array.from(document.querySelectorAll('style')).map((node) => node.textContent ?? '').join('\n');
const block = (scheme: 'light' | 'dark') => mantineStyles().split(`[data-mantine-color-scheme="${scheme}"]`)[1]?.split('}')[0] ?? '';

describe('neutral tokens', () => {
  it('resolves nothing for a theme without them', () => {
    expect(resolveGdsNeutralVariables({ '--gds-bg-page': '#eeeeee' })).toBeUndefined();
  });

  it('paints only the schemes that set a value', () => {
    const resolved = resolveGdsNeutralVariables({ '--gds-neutral-page': '#eee9dc', '--gds-neutral-ink': '#1a1916' })!({} as never);
    expect(resolved.light['--mantine-color-body']).toBe('#eee9dc');
    expect(resolved.light['--mantine-color-default-color']).toBe('#1a1916');
    expect(resolved.dark).toEqual({});
  });

  it('writes the Mantine variables and marks the root for a panel paint', () => {
    const { unmount } = render(
      <GdsProvider theme={themed({ '--gds-neutral-page': '#eee9dc', '--gds-neutral-panel': '#f7f4ea' })}>
        <Paper>panel</Paper>
        <Card>card</Card>
      </GdsProvider>,
    );
    expect(block('light')).toContain('--mantine-color-body: #eee9dc');
    expect(block('light')).toContain('--gds-panel-paint: #f7f4ea');
    expect(block('dark')).not.toContain('#eee9dc');
    expect(document.documentElement.hasAttribute('data-gds-panel-paint')).toBe(true);
    unmount();
    expect(document.documentElement.hasAttribute('data-gds-panel-paint')).toBe(false);
  });

  it('does not mark the dark scheme for a light panel paint', () => {
    render(<GdsProvider theme={themed({ '--gds-neutral-panel': '#f7f4ea' })} forceColorScheme="dark"><Paper>panel</Paper></GdsProvider>);
    expect(document.documentElement.hasAttribute('data-gds-panel-paint')).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--gds-neutral-panel')).toBe('');
  });

  it('leaves the default theme unmarked', () => {
    render(<GdsProvider><Paper>panel</Paper></GdsProvider>);
    expect(document.documentElement.hasAttribute('data-gds-panel-paint')).toBe(false);
    expect(mantineStyles()).not.toContain('--gds-panel-paint');
  });
});
