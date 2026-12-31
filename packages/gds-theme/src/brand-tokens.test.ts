import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandContrastRatio,
  createBrandTheme,
  deriveBrandSemanticTokens,
  GdsBrandThemeError,
  type BrandColorRamps,
  type BrandFonts,
} from './brand-tokens';
import { GDS_DEFAULT_DESIGN_RULE_PROFILE, GdsAxisError } from './axes';
import { resetGdsDevWarnings } from './dev-warnings';

const classScoutColors: BrandColorRamps = {
  navy: '#0b223e',
  terracotta: '#ca8570',
  sage: '#90a287',
  cream: '#faf7f1',
  slate: '#434c59',
};

const fonts: BrandFonts = { display: 'Fraunces', body: 'Lora' };

describe('createBrandTheme', () => {
  it('returns a mantine theme, css variables, and a validated token graph', () => {
    const result = createBrandTheme({ brandColors: classScoutColors, fonts });
    expect(result.mantineTheme).toBeTruthy();
    expect(result.tokenGraph.themes).toEqual(['brand']);
    expect(result.cssVariables['--gds-brand-primary']).toBe('#0b223e');
    expect(result.cssVariables['--gds-brand-accent']).toBe('#ca8570');
    expect(result.cssVariables['--gds-bg-page']).toBe('#faf7f1');
  });

  it('creates the first-class Harbor theme from ramps and semantic roles (v2 re-base, issue 536)', () => {
    const result = createBrandTheme('harbor');

    expect(result.tokenGraph.themes).toEqual(['harbor']);
    expect(result.mantineTheme.primaryColor).toBe('classUsaNavy');

    // Named radius steps read the lane's shape axis, which carries the handoff's 8/12/16/24/pill scale.
    expect(result.mantineTheme.radius).toEqual({
      xs: 'var(--gds-radius-xs)', sm: 'var(--gds-radius-sm)', md: 'var(--gds-radius-md)', lg: 'var(--gds-radius-lg)', xl: 'var(--gds-radius-xl)',
    });
    expect([result.cssVariables['--gds-radius-xs'], result.cssVariables['--gds-radius-sm'], result.cssVariables['--gds-radius-md'], result.cssVariables['--gds-radius-lg'], result.cssVariables['--gds-radius-xl']])
      .toEqual(['0.5rem', '0.75rem', '1rem', '1.5rem', '624.9375rem']);
    expect(result.mantineTheme.defaultRadius).toBe('md');
    // Components read the radius roles, which the lane's shape axis puts on these steps (#953).
    expect(result.mantineTheme.components?.Button?.defaultProps?.radius).toBe('var(--gds-radius-button)');
    expect(result.mantineTheme.components?.Card?.defaultProps?.radius).toBe('var(--gds-radius-card)');
    expect(result.mantineTheme.components?.Paper?.defaultProps?.radius).toBe('var(--gds-radius-panel)');
    expect(result.mantineTheme.components?.Badge?.defaultProps?.radius).toBe('var(--gds-radius-badge)');
    expect(result.cssVariables['--gds-radius-button']).toBe('0.75rem');
    expect(result.cssVariables['--gds-radius-card']).toBe('1rem');
    expect(result.cssVariables['--gds-radius-panel']).toBe('1rem');
    expect(result.cssVariables['--gds-radius-badge']).toBe('624.9375rem');
    expect(result.mantineTheme.other?.gdsBrandThemeId).toBe('harbor');
    expect(result.cssVariables['--gds-brand-primary']).toBe('#0f2c4a');
    expect(result.cssVariables['--gds-brand-primary-pressed']).toBe('#071626');
    expect(result.cssVariables['--gds-brand-accent']).toBe('#c24a0a');
    expect(result.cssVariables['--gds-brand-accent-dark']).toBe('#f5793b');
    expect(result.cssVariables['--gds-brand-accent-action']).toBe('#c24a0a');
    expect(result.cssVariables['--gds-bg-card']).toBe('#ffffff');
    expect(result.cssVariables['--gds-border-card']).toBe('#e6e1d8');
  });

  it('renders Harbor CTAs in the action ramp, not navy chrome (v2 re-base, issue 536)', () => {
    const result = createBrandTheme('harbor');

    expect((result.mantineTheme.components?.Button?.defaultProps as { color?: string } | undefined)?.color).toBe('classUsaAction');
    expect(result.mantineTheme.colors?.classUsaAction?.[6]).toBe('#c24a0a');
    expect(result.mantineTheme.colors?.classUsaBrand?.[5]).toBe('#f5793b');
    expect(result.mantineTheme.colors?.classUsaTrust?.[6]).toBe('#4f8a5b');
    // White CTA-label text against the action color the button actually renders.
    expect(brandContrastRatio('#ffffff', result.cssVariables['--gds-brand-accent-action'])).toBeGreaterThanOrEqual(4.5);
  });

  it('creates the first-class Ochre theme from ramps and semantic roles', () => {
    const result = createBrandTheme('ochre');

    expect(result.tokenGraph.themes).toEqual(['ochre']);
    expect(result.mantineTheme.primaryColor).toBe('goldAthleteCharcoal');
    expect(result.mantineTheme.other?.gdsBrandThemeId).toBe('ochre');
    // The hand-authored brand primary equals the body text colour, so it takes the readable grey (#970).
    expect(result.cssVariables['--gds-brand-primary']).toBe(result.cssVariables['--gds-text-meta']);
    expect(result.cssVariables['--gds-brand-primary-pressed']).toBe('#0a0d12');
    expect(result.cssVariables['--gds-brand-accent']).toBe('#c08a12');
    expect(result.cssVariables['--gds-brand-accent-action']).toBe('#8a5a00');
    expect(result.cssVariables['--gds-bg-card']).toBe('#ffffff');
    expect(result.cssVariables['--gds-border-card']).toBe('#ede2c6');
    // Gold accent must never be the on-white body-text color; body stays charcoal.
    expect(brandContrastRatio('#ffffff', result.cssVariables['--gds-brand-accent-action'])).toBeGreaterThanOrEqual(4.5);
    expect(brandContrastRatio(result.cssVariables['--gds-text-primary'], result.cssVariables['--gds-bg-page'])).toBeGreaterThanOrEqual(4.5);
  });

  it('emits light and dark values for every semantic role', () => {
    const { cssVariables } = createBrandTheme({ brandColors: classScoutColors, fonts });
    const roles = Object.keys(deriveBrandSemanticTokens(classScoutColors));

    // `role.replace('.', '-')` leaves the camelCase segment intact for these two roles, so
    // they must resolve to their fully-kebab alias, the spelling consumers actually read.
    const kebabOnly = { 'brand.primaryPressed': '--gds-brand-primary-pressed', 'text.onInverse': '--gds-text-on-inverse' };

    for (const role of roles) {
      const base = kebabOnly[role as keyof typeof kebabOnly] ?? `--gds-${role.replace('.', '-')}`;
      expect(cssVariables[base]).toBeTruthy();
      expect(cssVariables[`${base}-dark`]).toBeTruthy();
    }

    // The removed spellings must stay removed: re-emitting one reintroduces a dead token.
    expect(cssVariables['--gds-brand-primaryPressed']).toBeUndefined();
    expect(cssVariables['--gds-text-onInverse']).toBeUndefined();
  });

  it('emits --gds-text-on-inverse (the fully-kebab name every consumer and preset actually reads), not just --gds-text-onInverse', () => {
    const { cssVariables } = createBrandTheme({ brandColors: classScoutColors, fonts });
    const tokens = deriveBrandSemanticTokens(classScoutColors);
    expect(cssVariables['--gds-text-on-inverse']).toBe(tokens['text.onInverse'].light);
    expect(cssVariables['--gds-text-on-inverse-dark']).toBe(tokens['text.onInverse'].dark);
  });

  it('applies the display font to headings and the body font to body', () => {
    const { mantineTheme } = createBrandTheme({ brandColors: classScoutColors, fonts });
    expect(mantineTheme.headings.fontFamily).toContain('Fraunces');
    expect(mantineTheme.fontFamily).toContain('Lora');
  });

  it('is deterministic for identical input', () => {
    const a = createBrandTheme({ brandColors: classScoutColors, fonts });
    const b = createBrandTheme({ brandColors: classScoutColors, fonts });
    expect(a.cssVariables).toEqual(b.cssVariables);
    expect(a.tokenGraph.nodes).toEqual(b.tokenGraph.nodes);
  });

  it('throws GdsBrandThemeError on invalid hex', () => {
    expect(() =>
      createBrandTheme({ brandColors: { ...classScoutColors, navy: 'navy' }, fonts }),
    ).toThrow(GdsBrandThemeError);
  });

  it('throws GdsBrandThemeError on a missing font slot', () => {
    expect(() =>
      createBrandTheme({ brandColors: classScoutColors, fonts: { display: 'Fraunces', body: '' } }),
    ).toThrow(GdsBrandThemeError);
  });

  it('throws when a derived text/surface pair fails WCAG AA', () => {
    // sage page background with sage text would collapse contrast; force via cream==navy.
    expect(() =>
      createBrandTheme({ brandColors: { ...classScoutColors, cream: '#0b223e' }, fonts }),
    ).toThrow(GdsBrandThemeError);
  });
});

describe('createBrandTheme designRuleProfile (issue #648)', () => {
  beforeEach(() => resetGdsDevWarnings());

  it('defaults to the computed 60-30-10 profile for a named preset', () => {
    const result = createBrandTheme('harbor');
    expect(result.designRuleProfile.colorProportion.rule).toBe('60-30-10');
  });

  it('defaults to GDS_DEFAULT_DESIGN_RULE_PROFILE for a custom brand (no preset identity)', () => {
    const result = createBrandTheme({ brandColors: classScoutColors, fonts });
    expect(result.designRuleProfile).toEqual(GDS_DEFAULT_DESIGN_RULE_PROFILE);
  });

  it('respects an explicit designRuleProfile', () => {
    const result = createBrandTheme('ochre', { designRuleProfile: GDS_DEFAULT_DESIGN_RULE_PROFILE });
    expect(result.designRuleProfile).toEqual(GDS_DEFAULT_DESIGN_RULE_PROFILE);
  });

  it('throws for an invalid explicit designRuleProfile', () => {
    const invalid = { ...GDS_DEFAULT_DESIGN_RULE_PROFILE, typeScale: { ratio: 1.4 as never } };
    expect(() => createBrandTheme('harbor', { designRuleProfile: invalid })).toThrow(GdsAxisError);
  });

  describe('accent-as-background dev warning', () => {
    let warnSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      warnSpy.mockRestore();
    });

    it('warns exactly once when overrides sets a background-relevant key to an accent-classed color', () => {
      const accent = createBrandTheme('harbor').cssVariables['--gds-brand-accent'];
      createBrandTheme('harbor', {
        overrides: { components: { Card: { styles: { root: { background: accent } } } } },
      });
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('accent-classed color');
    });

    it('does not warn for the identical color in a non-background (text color) path', () => {
      const accent = createBrandTheme('harbor').cssVariables['--gds-brand-accent'];
      createBrandTheme('harbor', {
        overrides: { components: { Card: { styles: { root: { color: accent } } } } },
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('does not warn when overrides has no colliding value', () => {
      createBrandTheme('harbor', {
        overrides: { components: { Card: { styles: { root: { background: '#123456' } } } } },
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('respects an explicit designRuleProfile opt-out (rule: "none"), even with a colliding override', () => {
      const accent = createBrandTheme('harbor').cssVariables['--gds-brand-accent'];
      createBrandTheme('harbor', {
        designRuleProfile: GDS_DEFAULT_DESIGN_RULE_PROFILE,
        overrides: { components: { Card: { styles: { root: { background: accent } } } } },
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });
});

describe('brandContrastRatio', () => {
  it('computes a high ratio for navy on cream and white on navy', () => {
    expect(brandContrastRatio('#0b223e', '#faf7f1')).toBeGreaterThan(4.5);
    expect(brandContrastRatio('#ffffff', '#0b223e')).toBeGreaterThan(4.5);
  });

  it('accepts 3-digit hex shorthand', () => {
    expect(brandContrastRatio('#000', '#fff')).toBeGreaterThan(20);
  });

  it('throws instead of silently scoring unparseable input against black', () => {
    expect(() => brandContrastRatio('var(--gds-brand-accent)', '#faf7f1')).toThrow(/hex color/);
    expect(() => brandContrastRatio('#0b223e', 'not-a-color')).toThrow(/hex color/);
    expect(() => brandContrastRatio('#gggggg', '#faf7f1')).toThrow(/hex color/);
    expect(() => brandContrastRatio('0b223e', '#faf7f1')).toThrow(/hex color/);
  });
});

describe('createBrandTheme geometry (#1076)', () => {
  const brandFonts = { display: 'Fraunces', body: 'Inter' };

  it('emits an archetype with deviations as the brand axis tokens and carries its structure', () => {
    const { cssVariables, mantineTheme } = createBrandTheme({
      brandColors: classScoutColors,
      fonts: brandFonts,
      archetype: 'structured-enterprise',
      axes: { layout: { structure: { navigation: 'sidebar' } }, shape: { roles: { card: 'lg' } } },
    });
    expect(cssVariables['--gds-radius-card']).toBe(cssVariables['--gds-radius-lg']);
    expect(cssVariables['--gds-radius-lg']).toBe('0.25rem');
    expect(mantineTheme.other.gdsLayoutStructure).toMatchObject({ navigation: 'sidebar', headerStyle: 'compact', contentWidth: 'wide' });
  });

  it('applies deviations over a lane’s own axes without an archetype', () => {
    const lane = createBrandTheme('harbor');
    const custom = createBrandTheme('harbor', { axes: { layout: { structure: { sidebarStyle: 'rail' } } } });
    expect(custom.mantineTheme.other.gdsLayoutStructure).toMatchObject({ sidebarStyle: 'rail' });
    expect(custom.cssVariables['--gds-radius-card']).toBe(lane.cssVariables['--gds-radius-card']);
    expect(lane.mantineTheme.other.gdsLayoutStructure).toBeUndefined();
  });

  it('rejects an invalid structure value', () => {
    expect(() => createBrandTheme('ochre', { axes: { layout: { structure: { navigation: 'bottom' as never } } } })).toThrow(GdsAxisError);
  });
});

describe('createBrandTheme contrast boundary', () => {
  it('rejects a pair whose ratio only reaches 4.5:1 once rounded', () => {
    let caught: unknown;
    try {
      createBrandTheme({
        brandColors: { navy: '#0b2040', terracotta: '#a8492c', sage: '#4f6b45', cream: '#ffffff', slate: '#0078d7' },
        fonts: { display: 'A', body: 'B' },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GdsBrandThemeError);
    expect((caught as GdsBrandThemeError).findings.map((finding) => finding.message)).toContain(
      'text.secondary on bg.page contrast is 4.49:1; expected at least 4.5:1.',
    );
  });
});

describe('createBrandTheme cssVariables', () => {
  const roles = { primary: '#1d4ed8', page: '#ffffff', text: '#111827' };
  const provided = (theme: { other: unknown }) => (theme.other as { gdsCssVariables: Record<string, string> }).gdsCssVariables;

  it('adds and replaces variables, over derived values and overrides', () => {
    const result = createBrandTheme({
      roles,
      cssVariables: { '--gds-app-gutter': '1.5rem', '--gds-radius-card': '2px' },
      overrides: { other: { gdsCssVariables: { '--gds-radius-card': '9px', '--gds-app-other': '1px' } } },
    });
    for (const variables of [result.cssVariables, provided(result.mantineTheme)]) {
      expect(variables['--gds-app-gutter']).toBe('1.5rem');
      expect(variables['--gds-radius-card']).toBe('2px');
    }
    expect(provided(result.mantineTheme)['--gds-app-other']).toBe('1px');
    expect(result.contrast.findings).toEqual(createBrandTheme({ roles }).contrast.findings);
  });

  it('takes a dark value through the -dark name and keeps the derived one otherwise', () => {
    const derived = createBrandTheme({ roles }).cssVariables;
    const light = createBrandTheme({ roles, cssVariables: { '--gds-bg-surface': '#fafafa' } }).cssVariables;
    expect(light['--gds-bg-surface-dark']).toBe(derived['--gds-bg-surface-dark']);
    const dark = createBrandTheme({ roles, cssVariables: { '--gds-bg-surface-dark': '#101820' } }).cssVariables;
    expect(dark['--gds-bg-surface']).toBe(derived['--gds-bg-surface']);
    expect(dark['--gds-bg-surface-dark']).toBe('#101820');
  });

  it('throws when replaced text cannot be read, in either scheme', () => {
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-text-body': '#eeeeee' } })).toThrow(GdsBrandThemeError);
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-bg-page-dark': '#ffffff' } })).toThrow(/WCAG/);
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-text-primary': 'var(--app-ink)' } })).toThrow(GdsBrandThemeError);
  });

  it('reports a replaced non-text pair and throws it only under strict', () => {
    const cssVariables = { '--gds-brand-accent': '#f4f4f4' } as const;
    const result = createBrandTheme({ roles, cssVariables });
    expect(result.contrast.findings.map((finding) => `${finding.pair} ${finding.scheme}`)).toContain('brand.accent on bg.page light');
    expect(() => createBrandTheme({ roles, cssVariables, strict: true })).toThrow(GdsBrandThemeError);
  });

  it('judges a replaced pair by its replacement', () => {
    const failing = { ...roles, accent: '#f4f4f4' };
    const result = createBrandTheme({ roles: failing, cssVariables: { '--gds-brand-accent': '#1d4ed8', '--gds-brand-accent-dark': '#93c5fd' } });
    expect(result.contrast.findings.filter((finding) => finding.pair === 'brand.accent on bg.page')).toEqual([]);
  });

  it('measures the button label against the fill that paints it, not --gds-brand-primary', () => {
    const whitePrimary = { ...roles, primary: '#ffffff' };
    const cssVariables = {
      '--gds-brand-primary': '#000000', '--gds-brand-primary-dark': '#000000',
      '--gds-action-fill-fg': '#ffffff', '--gds-action-fill-fg-dark': '#ffffff',
    } as const;
    const labels = createBrandTheme({ roles: whitePrimary, cssVariables }).contrast.findings.filter((finding) => finding.pair === 'button label on brand.primary');
    expect(labels.map((finding) => `${finding.scheme} ${finding.foreground} ${finding.background}`)).toEqual(['light #ffffff #ffffff', 'dark #ffffff #ffffff']);
    expect(() => createBrandTheme({ roles: whitePrimary, cssVariables, strict: true })).toThrow(GdsBrandThemeError);
  });

  it('also measures the button label against a replaced preset fill', () => {
    const result = createBrandTheme({ roles, cssVariables: { '--gds-vibe-primary': '#ffffff' } });
    expect(result.contrast.findings.map((finding) => `${finding.pair} ${finding.background}`)).toContain('button label on brand.primary #ffffff');
  });

  it('keeps the derived measurement while another variable still paints the derived text', () => {
    const faint = { ...roles, text: '#eeeeee' };
    const light = { '--gds-text-primary': '#111827', '--gds-text-secondary': '#111827' } as const;
    expect(() => createBrandTheme({ roles: faint, cssVariables: light })).toThrow(GdsBrandThemeError);
  });

  it.each(['harbor', 'ochre'] as const)('applies to %s and rejects unreadable replaced text', (id) => {
    const result = createBrandTheme(id, { cssVariables: { '--gds-app-gutter': '1.5rem' } });
    expect(result.cssVariables['--gds-app-gutter']).toBe('1.5rem');
    expect(provided(result.mantineTheme)['--gds-app-gutter']).toBe('1.5rem');
    expect(() => createBrandTheme(id, { cssVariables: { '--gds-text-on-inverse': result.cssVariables['--gds-bg-inverse'] as string } })).toThrow(GdsBrandThemeError);
  });

  it('rejects a name outside --gds-* and an empty value', () => {
    expect(() => createBrandTheme({ roles, cssVariables: { '--app-x': '1px' } as never })).toThrow(GdsBrandThemeError);
    expect(() => createBrandTheme({ roles, cssVariables: { '--gds-x': ' ' } })).toThrow(GdsBrandThemeError);
  });
});
