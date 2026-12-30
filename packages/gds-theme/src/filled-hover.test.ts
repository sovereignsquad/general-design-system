import { mergeMantineTheme, type MantineTheme } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { createBrandTheme } from './brand-tokens';
import { contrastRatio } from './color-math';
import { resolvePrimaryHoverVariables } from './filled-hover';
import { createPublicBrandTheme, gdsTheme } from './theme';

const merged = (theme: MantineTheme) => mergeMantineTheme(gdsTheme, theme);
const role = (primary: string | { light: string; dark: string }, primaryShade?: number) => createBrandTheme({ roles: { primary, page: '#f7f5ef', text: '#171717' }, primaryShade });

/** Hover fill per scheme of a filled primary, from the variable or Mantine's next shade. */
function primaryHover(theme: MantineTheme, scheme: 'light' | 'dark') {
  const shade = (theme.primaryShade as { light: number; dark: number })[scheme];
  return resolvePrimaryHoverVariables(theme)[scheme][`--mantine-color-${theme.primaryColor}-filled-hover`]
    ?? theme.colors[theme.primaryColor][shade === 9 ? 8 : shade + 1];
}

describe('filled button label under the pointer (#1324)', () => {
  it.each([
    ['a black label', '#e8457f', undefined],
    ['a mid grey', '#7a8a99', undefined],
    ['a white label', '#0f766e', undefined],
    ['a primary per scheme', { light: '#1d5c3a', dark: '#7fd1a0' }, undefined],
    ['a primary per scheme at one shade', { light: '#1d5c3a', dark: '#7fd1a0' }, 6],
    ['a primary per scheme at a high shade', { light: '#1d5c3a', dark: '#7fd1a0' }, 8],
  ])('keeps 4.5:1 at rest and on hover with %s', (_, primary, shade) => {
    const { mantineTheme, cssVariables } = role(primary, shade);
    const theme = merged(mantineTheme);
    for (const scheme of ['light', 'dark'] as const) {
      const label = cssVariables[`--gds-action-fill-fg${scheme === 'dark' ? '-dark' : ''}`];
      const rest = theme.colors.brand[(theme.primaryShade as { light: number; dark: number })[scheme]];
      expect(rest).toBe(typeof primary === 'string' ? primary : primary[scheme]);
      expect(contrastRatio(label, rest, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(label, primaryHover(theme, scheme), '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(primaryHover(theme, scheme)).not.toBe(rest);
    }
  });

  it('paints the cream primary of the five-colour form in the dark scheme', () => {
    const { mantineTheme } = createBrandTheme({
      brandColors: { navy: '#12304f', terracotta: '#a8492a', sage: '#4e6b4a', cream: '#f8f2e6', slate: '#4a5563' },
      fonts: { display: 'Georgia', body: 'Arial' },
    });
    const { light, dark } = mantineTheme.primaryShade as { light: number; dark: number };
    expect([mantineTheme.colors.brand[light], mantineTheme.colors.brand[dark]]).toEqual(['#12304f', '#f8f2e6']);
  });

  it('gives a button with automatic contrast a readable hover, and leaves a readable one alone', () => {
    const resolve = (color: string, autoContrast?: boolean) => gdsTheme.variantColorResolver({ color, variant: 'filled', theme: gdsTheme, autoContrast });
    const orange = resolve('orange', true).hover;
    expect(orange).toMatch(/^light-dark\(/);
    const [light, dark] = /^light-dark\((#\w+|rgb\([^)]*\)), (#\w+|rgb\([^)]*\))\)$/.exec(orange)!.slice(1);
    for (const fill of [light, dark]) expect(contrastRatio(gdsTheme.black, fill, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(resolve('yellow', true).hover).toBe('var(--mantine-color-yellow-filled-hover)');
    expect(resolve('orange').hover).toBe('var(--mantine-color-orange-filled-hover)');
    for (const color of ['orange.6', 'orange.8', '#e8590c', '#ff922b']) {
      const { hover, color: label } = resolve(color, true);
      const ink = label === 'var(--mantine-color-black)' ? gdsTheme.black : gdsTheme.white;
      const [, name, step] = /^var\(--mantine-color-(\w+)-(\d)\)$/.exec(hover) ?? [];
      expect(contrastRatio(ink, name ? gdsTheme.colors[name][Number(step)] : hover, '#ffffff'), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('sets no variable for a label chosen by hand', () => {
    expect(resolvePrimaryHoverVariables(gdsTheme)).toEqual({ light: {}, dark: {} });
    expect(resolvePrimaryHoverVariables(merged(createPublicBrandTheme({ overrides: { primaryColor: 'orange' } })))).toEqual({ light: {}, dark: {} });
    expect(resolvePrimaryHoverVariables(merged(createPublicBrandTheme({ overrides: { primaryColor: 'orange', autoContrast: true } }))).dark)
      .toHaveProperty('--mantine-color-orange-filled-hover');
  });
});
