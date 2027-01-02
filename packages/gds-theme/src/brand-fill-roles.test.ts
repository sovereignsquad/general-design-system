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

describe('poster badge and product art ground', () => {
  const roles = { primary: '#ea0010', accent: '#ffbf26', page: '#f8f7f4', text: '#0b0b0a' };
  const NAMES = ['--gds-poster-badge-bg', '--gds-poster-badge-fg', '--gds-product-art-bg', '--gds-product-art-line'];

  it('emits nothing until a theme sets them, so the accent stays', () => {
    for (const { cssVariables } of [createBrandTheme({ roles }), createBrandTheme('harbor'), createBrandTheme('ochre')]) {
      expect(NAMES.filter((name) => name in cssVariables)).toEqual([]);
    }
  });

  it.each([
    [{ posterBadge: '#0b5d3b', productArtGround: '#d8ecff' }],
    [{ posterBadge: { light: '#0b5d3b', dark: '#9fe3c0' }, productArtGround: { light: '#d8ecff', dark: '#12263a' } }],
    [{ posterBadge: '#777777', productArtGround: '#777777' }],
  ])('derives the text and the outline from %j in both schemes', (own) => {
    const { cssVariables, mantineTheme, contrast } = createBrandTheme({ roles: { ...roles, ...own } });
    for (const dark of [false, true]) {
      const seen = scheme(cssVariables, dark);
      expect(getGdsContrastRatio(seen['--gds-poster-badge-fg'], seen['--gds-poster-badge-bg'])).toBeGreaterThanOrEqual(4.5);
      expect(getGdsContrastRatio(seen['--gds-product-art-line'], seen['--gds-product-art-bg'])).toBeGreaterThanOrEqual(3);
      const given = (value: string | { light: string; dark: string }) => (typeof value === 'string' ? value : value[dark ? 'dark' : 'light']);
      expect(seen).toMatchObject({ '--gds-poster-badge-bg': given(own.posterBadge), '--gds-product-art-bg': given(own.productArtGround) });
    }
    expect(mantineTheme.other.gdsCssVariables).toMatchObject(Object.fromEntries(NAMES.map((name) => [name, cssVariables[name]])));
    expect(contrast.findings.filter(({ pair }) => /posterBadge|productArt/.test(pair))).toEqual([]);
  });

  it('takes them as variables, in a named brand too, and measures a replaced text colour', () => {
    expect(createBrandTheme('harbor', { cssVariables: { '--gds-poster-badge-bg': '#0b5d3b' } }).cssVariables['--gds-poster-badge-fg']).toBe('#ffffff');
    expect(createBrandTheme({ roles, cssVariables: { '--gds-poster-badge-bg': '#0b5d3b' } }).cssVariables['--gds-poster-badge-fg']).toBe('#ffffff');
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-poster-badge-bg': '#0b5d3b', '--gds-poster-badge-fg': '#0b0b0a' } })).toThrow(/contrast/);
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-poster-badge-fg': '#ffffff' } })).toThrow(/contrast/);
    const { contrast } = createBrandTheme({ roles: { ...roles, productArtGround: '#d8ecff' }, cssVariables: { '--gds-product-art-line': '#c0d8f0' } });
    expect(contrast.findings.map(({ pair }) => pair)).toContain('productArt.outline on productArtGround');
  });

  it('rejects a value that is no colour', () => {
    expect(() => createBrandTheme({ roles: { ...roles, posterBadge: 'var(--x)' } })).toThrow(/Invalid brand theme input/);
  });
});

describe('page band ground', () => {
  const roles = { primary: '#c8102e', page: '#ffffff', text: '#1a1a1a' };
  const NAMES = ['--gds-page-band-bg', '--gds-page-band-muted'];

  it('emits nothing until a theme sets it, so the band keeps the brand tint', () => {
    for (const { cssVariables } of [createBrandTheme({ roles }), createBrandTheme('harbor'), createBrandTheme('ochre')]) {
      expect(NAMES.filter((name) => name in cssVariables)).toEqual([]);
    }
  });

  it.each([['#e8d9c2'], [{ light: '#e8d9c2', dark: '#2b2419' }]])('takes %j, with readable text in both schemes', (pageBand) => {
    const { cssVariables } = createBrandTheme({ roles: { ...roles, pageBand } });
    for (const dark of [false, true]) {
      const seen = scheme(cssVariables, dark);
      for (const name of ['--gds-text-primary', '--gds-page-band-muted']) {
        expect(getGdsContrastRatio(seen[name], seen['--gds-page-band-bg'])).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(cssVariables['--gds-page-band-bg']).toBe('#e8d9c2');
    expect(cssVariables['--gds-page-band-bg-dark']).not.toBe('#e8d9c2');
    if (typeof pageBand === 'object') expect(cssVariables['--gds-page-band-bg-dark']).toBe('#2b2419');
  });

  it('rejects a ground the text cannot be read on, and a value that is no colour', () => {
    expect(() => createBrandTheme({ roles: { ...roles, pageBand: '#333333' } })).toThrow(/contrast/);
    expect(() => createBrandTheme({ roles: { ...roles, pageBand: { light: '#e8d9c2', dark: '#e8d9c2' } } })).toThrow(/contrast/);
    expect(() => createBrandTheme('harbor', { cssVariables: { '--gds-page-band-bg': '#333333' } })).toThrow(/contrast/);
    expect(() => createBrandTheme({ roles: { ...roles, pageBand: 'var(--x)' } })).toThrow(/Invalid brand theme input/);
  });

  it('takes the variable in a named brand, and gives the dark scheme the tint', () => {
    const { cssVariables } = createBrandTheme('harbor', { cssVariables: { '--gds-page-band-bg': '#e8d9c2' } });
    expect(cssVariables['--gds-page-band-bg-dark']).not.toBe('#e8d9c2');
    expect(cssVariables['--gds-page-band-muted']).toBeTruthy();
  });
});
