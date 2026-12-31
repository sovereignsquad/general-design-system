import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { render } from '@testing-library/react';
import { ActionIcon, Button, DEFAULT_THEME, MantineProvider, Text } from '@mantine/core';
import { createBrandTheme, gdsTheme } from '@sovereignsquad/gds-theme';
import { contrastRatio } from '../../gds-theme/src/color-math';
import { mergeGdsThemeOverrides } from '../../gds-theme/src/merge-theme-overrides';
import { describe, expect, it } from 'vitest';
import { AccentPanel, resolveAccentPanelStyles } from './AccentPanel';

const require = createRequire(import.meta.url);
const styles = readFileSync(require.resolve('../../gds-theme/styles.css'), 'utf8');
const ratio = (a: string, b: string) => contrastRatio(a, b, '#ffffff') ?? 0;

const dark = createBrandTheme({ roles: { primary: '#7c9cff', accent: '#ffb454', page: '#0b0f1a', text: '#f2f5ff' } });
const light = createBrandTheme({ roles: { primary: '#1d4ed8', accent: '#b45309', page: '#ffffff', text: '#111827' } });

describe('a brand whose page is dark in both schemes', () => {
  const variables = (dark.mantineTheme.other as { gdsCssVariables: Record<string, string> }).gdsCssVariables;

  it('keeps the inverse surface dark, with readable text', () => {
    for (const suffix of ['', '-dark']) {
      expect(ratio(variables[`--gds-bg-inverse${suffix}`], '#ffffff')).toBeGreaterThan(7);
      expect(ratio(variables[`--gds-bg-inverse${suffix}`], variables[`--gds-text-on-inverse${suffix}`])).toBeGreaterThan(4.5);
    }
  });

  it('gives inputs a dark field with readable text and placeholder', () => {
    expect(ratio(variables['--gds-neutral-field'], variables['--gds-text-body'])).toBeGreaterThan(4.5);
    expect(ratio(variables['--gds-neutral-field'], variables['--gds-neutral-placeholder'])).toBeGreaterThan(4.5);
    expect(styles).toContain('--input-bg: var(--gds-field-paint, light-dark(var(--mantine-color-white), var(--mantine-color-dark-6)));');
  });

  it('gives the dark scheme a readable placeholder too', () => {
    const own = (light.mantineTheme.other as { gdsCssVariables: Record<string, string> }).gdsCssVariables;
    for (const map of [variables, own]) expect(ratio(map['--gds-neutral-placeholder-dark'], DEFAULT_THEME.colors.dark[6])).toBeGreaterThanOrEqual(4.5);
    expect(own['--gds-neutral-placeholder']).toBeUndefined();
  });

  it.each(['gray', 'violet', 'green', 'red', 'amber', 'blue'] as const)('labels an outlined %s panel in the light end of its tone', (tone) => {
    const step = (index: 0 | 9) => DEFAULT_THEME.colors[tone === 'amber' ? 'yellow' : tone][index];
    expect(variables['--gds-accent-ink-share']).toBe('0%');
    expect(ratio(step(0), variables['--gds-bg-page'])).toBeGreaterThanOrEqual(4.5);
    expect((light.mantineTheme.other as { gdsCssVariables: Record<string, string> }).gdsCssVariables['--gds-accent-ink-share']).toBeUndefined();
    const { color, backgroundColor } = resolveAccentPanelStyles(tone, 'soft-outline');
    expect(backgroundColor).toContain('light-dark(var(--mantine-color-body),');
    expect(color).toMatch(/^light-dark\(color-mix\(in srgb, .+ var\(--gds-accent-ink-share, 100%\), var\(--mantine-color-\w+-0\)\), var\(--mantine-color-\w+-0\)\)$/);
  });

  it('leaves a light brand on the default fields', () => {
    const own = (light.mantineTheme.other as { gdsCssVariables: Record<string, string> }).gdsCssVariables;
    expect(own['--gds-neutral-field']).toBeUndefined();
    expect(own['--gds-bg-inverse']).toBe(own['--gds-text-body']);
  });
});

describe('secondary text and icon labels', () => {
  it('hands a tinted panel its own secondary colour, and an outlined one the theme\'s', () => {
    const { container, rerender } = render(<MantineProvider><AccentPanel><Text c="dimmed">Note</Text></AccentPanel></MantineProvider>);
    const panel = () => container.querySelector<HTMLElement>('[data-gds-surface-tint]')!;
    expect(panel().hasAttribute('data-gds-panel-secondary')).toBe(true);
    expect(panel().getAttribute('style')).toContain('--gds-vibe-muted');
    rerender(<MantineProvider><AccentPanel variant="soft-outline">Note</AccentPanel></MantineProvider>);
    expect(panel().hasAttribute('data-gds-panel-secondary')).toBe(false);
    expect(styles).toMatch(/\[data-gds-panel-secondary\] \{[^}]*--mantine-color-dimmed: var\(--gds-text-secondary\)/);
  });

  const icon = (primaryColor: string, color?: string) => {
    const { container, unmount } = render(
      <MantineProvider theme={mergeGdsThemeOverrides(gdsTheme, { primaryColor })}><ActionIcon variant="filled" color={color} aria-label="Add">+</ActionIcon></MantineProvider>,
    );
    const { style } = container.querySelector<HTMLElement>('.mantine-ActionIcon-root')!;
    const values = { bg: style.getPropertyValue('--ai-bg'), color: style.getPropertyValue('--ai-color') };
    unmount();
    return values;
  };

  it('labels a pale filled icon button in black and a strong one in white', () => {
    expect(icon('yellow').color).toContain('var(--mantine-color-black)');
    expect(icon('violet').color).toBe('var(--mantine-color-white)');
    expect(icon('violet', 'yellow').color).toContain('var(--mantine-color-black)');
  });

  it('names the primary fill apart from a colour set on the control', () => {
    expect(icon('red').bg).toBe('var(--mantine-primary-color-filled)');
    expect(icon('violet', 'red').bg).toContain('--mantine-color-red');
  });

  it('paints only a filled icon button without a colour of its own in the preset primary', () => {
    const rule = /^(html\[data-gds-theme-preset\] \.mantine-ActionIcon-root[^\n]*) \{\n  background: var\(--gds-vibe-primary\);/m.exec(styles)![1];
    document.documentElement.setAttribute('data-gds-theme-preset', 'ruby');
    const { container } = render(
      <MantineProvider theme={mergeGdsThemeOverrides(gdsTheme, { primaryColor: 'red' })}>
        {[undefined, 'teal', 'red', '#0b7285', 'var(--gds-state-danger)'].map((color) => <ActionIcon key={color ?? 'none'} variant="filled" color={color} aria-label={color ?? 'none'}>+</ActionIcon>)}
      </MantineProvider>,
    );
    const painted = [...container.querySelectorAll('.mantine-ActionIcon-root')].filter((node) => node.matches(rule)).map((node) => node.getAttribute('aria-label'));
    document.documentElement.removeAttribute('data-gds-theme-preset');
    expect(painted).toEqual(['none']);
  });

  it('does not mark a filled button destructive because the primary is red', () => {
    const { container } = render(
      <MantineProvider theme={mergeGdsThemeOverrides(gdsTheme, { primaryColor: 'red' })}><Button variant="filled">Go</Button><Button variant="filled" color="red">Delete</Button></MantineProvider>,
    );
    const [go, remove] = [...container.querySelectorAll<HTMLElement>('.mantine-Button-root')].map((node) => node.style.getPropertyValue('--button-bg'));
    expect(go).toBe('var(--mantine-primary-color-filled)');
    expect(remove).toContain('--mantine-color-red');
  });
});
