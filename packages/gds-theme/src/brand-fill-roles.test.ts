import { describe, expect, it } from 'vitest';
import { createBrandTheme } from './brand-tokens';
import { getGdsBrandScopeColors } from './brand-scope';
import { getGdsContrastRatio, getGdsVibeThemeCssVariables, getGdsVibeThemes, resolveGdsTypographyTokens, GDS_DEFAULT_TYPOGRAPHY_AXIS } from './index';

const PAIRS = [
  ['--gds-text-on-brand', '--gds-bg-brand', 4.5],
  ['--gds-bg-brand', '--gds-bg-page', 3],
  ['--gds-text-on-inverse', '--gds-bg-inverse', 4.5],
  ['--gds-inverse-action-fg', '--gds-inverse-action', 4.5],
  ['--gds-inverse-action', '--gds-bg-inverse', 3],
  ['--gds-brand-accent-fg', '--gds-brand-accent', 4.5],
] as const;

const failing = (variables: Record<string, string>) =>
  PAIRS.filter(([fg, bg, min]) => getGdsContrastRatio(variables[fg], variables[bg]) < min).map(([fg, bg]) => `${fg} on ${bg}`);

const scheme = (variables: Record<string, string>, dark: boolean) =>
  Object.fromEntries(Object.entries(variables).map(([name, value]) => [name, (dark && variables[`${name}-dark`]) || value]));

describe('brand fill roles', () => {
  it.each(getGdsVibeThemes().flatMap(({ id }) => [[id, 'light'], [id, 'dark']] as const))('%s in %s: every pair is readable', (id, colorScheme) => {
    expect(failing(getGdsVibeThemeCssVariables(id, colorScheme))).toEqual([]);
  });

  it('keeps a black, red and yellow brand as given and readable', () => {
    const { cssVariables, mantineTheme } = createBrandTheme({
      roles: { primary: '#ea0010', accent: '#ffbf26', page: '#f8f7f4', surface: '#ffffff', text: '#0b0b0a', textSecondary: '#625f57' },
      axes: { type: { treatments: { button: { transform: 'uppercase' } }, posterTitle: { size: '7rem' } }, shape: { roles: { button: 'none' } } },
    });
    expect(cssVariables).toMatchObject({
      '--gds-bg-brand': '#ea0010', '--gds-inverse-action': '#ea0010', '--gds-bg-inverse': '#0b0b0a', '--gds-brand-accent': '#ffbf26',
      '--gds-type-button-transform': 'uppercase', '--gds-poster-title-size': 'calc(7rem * var(--mantine-scale))',
    });
    for (const dark of [false, true]) expect(failing(scheme(cssVariables, dark))).toEqual([]);
    expect(mantineTheme.other.gdsCssVariables['--gds-bg-brand']).toBe('#ea0010');
  });

  it('lightens a dark brand colour until a control shows on the inverse band', () => {
    const { cssVariables } = createBrandTheme({ roles: { primary: '#10203a', page: '#ffffff', text: '#10203a' } });
    expect(cssVariables['--gds-bg-brand']).toBe('#10203a');
    expect(cssVariables['--gds-inverse-action']).not.toBe('#10203a');
    expect(failing(scheme(cssVariables, false))).toEqual(['--gds-brand-accent-fg on --gds-brand-accent'].filter((pair) => failing(cssVariables).includes(pair)));
  });

  it('measures a replaced value', () => {
    const roles = { primary: '#ea0010', page: '#ffffff', text: '#0b0b0a' };
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-text-on-brand': '#ff4040' } })).toThrow(/contrast/);
  });

  it('gives a brand scope its own pair for the inverse band', () => {
    const { light } = getGdsBrandScopeColors('#000000')!;
    expect(getGdsContrastRatio(light.inverseFill, '#111827')).toBeGreaterThanOrEqual(3);
    expect(getGdsContrastRatio(light.onInverseFill, light.inverseFill)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('posterTitle', () => {
  it('has defaults and rejects values a headline cannot use', () => {
    expect(resolveGdsTypographyTokens()).toMatchObject({ '--gds-poster-title-size': 'calc(6.5rem * var(--mantine-scale))', '--gds-poster-title-line-height': '0.92' });
    const probe = (posterTitle: object) => () => resolveGdsTypographyTokens({ ...GDS_DEFAULT_TYPOGRAPHY_AXIS, posterTitle }, 'probe');
    expect(probe({ size: '10vw' })).toThrow(/poster title size/);
    expect(probe({ lineHeight: 0.5 })).toThrow(/line height/);
    expect(probe({ tracking: '5%' })).toThrow(/tracking/);
    expect(probe({ weight: 1000 })).toThrow(/weight/);
  });
});
