import { describe, expect, it } from 'vitest';
import { resolveGdsAccentDarkVariables } from './accent-axis';
import { resolveGdsAxisTokens } from './axes';
import { createBrandTheme, GdsBrandThemeError } from './brand-tokens';
import { getGdsContrastRatio } from './contrast';
import { createGdsFontStack } from './font-lanes';

const minimal = { primary: '#0f766e', page: '#f7f5ef', text: '#171717' };
const full = {
  ...minimal, accent: '#b91c1c', success: '#166534', warning: '#92400e', danger: '#9f1239', info: '#1e40af',
  neutral: '#57534e', surface: '#fffdf8', textSecondary: '#44403c',
};
// Axis colours belong to the theme's axes, and chart series are a fixed categorical palette.
const axisKeys = new Set(Object.keys({ ...resolveGdsAxisTokens({}, 'brand'), ...resolveGdsAccentDarkVariables(undefined, 'brand') }));
const colourKeys = (vars: Record<string, string>) => Object.keys(vars).filter((key) => !axisKeys.has(key) && !key.startsWith('--gds-chart-series') && /^(#|rgb|hsl)/.test(vars[key]));

describe('role-keyed createBrandTheme (#756)', () => {
  it('emits every variable a named lane emits, plus the filled-primary foreground', () => {
    const named = Object.keys(createBrandTheme('class-usa').cssVariables);
    const keys = Object.keys(createBrandTheme({ roles: minimal }).cssVariables);
    expect(named.filter((key) => !keys.includes(key))).toEqual([]);
    expect(keys.filter((key) => !named.includes(key)).sort()).toEqual([
      '--gds-action-fill-fg', '--gds-action-fill-fg-dark',
      '--gds-neutral-page', '--gds-neutral-page-dark', '--gds-neutral-panel', '--gds-neutral-panel-dark', '--gds-neutral-placeholder-dark',
    ]);
  });

  it('paints the page and its panels, replaced colours included, unless the neutral token is set (#1324)', () => {
    const derived = createBrandTheme({ roles: full }).cssVariables;
    expect(derived['--gds-neutral-page']).toBe(full.page);
    expect(derived['--gds-neutral-page-dark']).toBe(derived['--gds-bg-page-dark']);
    expect(derived['--gds-neutral-panel']).toBe(full.surface);
    expect(derived['--gds-neutral-panel-dark']).toBe(derived['--gds-bg-card-dark']);
    const replaced = createBrandTheme({ roles: full, cssVariables: { '--gds-bg-page': '#ece4d2', '--gds-neutral-panel': '#ffffff' } });
    expect(replaced.cssVariables['--gds-neutral-page']).toBe('#ece4d2');
    expect(replaced.cssVariables['--gds-neutral-panel']).toBe('#ffffff');
    expect((replaced.mantineTheme.other as { gdsCssVariables: unknown }).gdsCssVariables).toEqual(replaced.cssVariables);
  });

  it('paints supplied values verbatim and carries the variables on the theme', () => {
    const { cssVariables, mantineTheme, contrast } = createBrandTheme({ roles: full });
    expect(cssVariables['--gds-brand-primary']).toBe(full.primary);
    expect(cssVariables['--gds-brand-accent']).toBe(full.accent);
    expect(cssVariables['--gds-bg-page']).toBe(full.page);
    expect(cssVariables['--gds-bg-card']).toBe(full.surface);
    expect(cssVariables['--gds-state-danger']).toBe(full.danger);
    expect(mantineTheme.colors.brand[6]).toBe(full.primary);
    expect((mantineTheme.other as { gdsCssVariables: unknown }).gdsCssVariables).toEqual(cssVariables);
    expect(contrast).toEqual({ ok: true, findings: [] });
  });

  it('derives every colour from the inputs', () => {
    const other = { primary: '#7c3aed', page: '#eef2ff', text: '#1e1b4b', accent: '#a21caf', success: '#14532d', warning: '#713f12', danger: '#831843', info: '#075985', neutral: '#475569', surface: '#f8fafc', textSecondary: '#334155' };
    const a = createBrandTheme({ roles: full });
    const b = createBrandTheme({ roles: other });
    const mixEndpoints = ['#ffffff', '#000000'];
    const shared = colourKeys(a.cssVariables).filter((key) => a.cssVariables[key] === b.cssVariables[key] && !mixEndpoints.includes(a.cssVariables[key]));
    expect(shared).toEqual([]);
    expect(a.mantineTheme.colors.brand.filter((step) => b.mantineTheme.colors.brand.includes(step))).toEqual([]);
  });

  it('paints a ramp at primaryShade', () => {
    const coral = ['#fff1f0', '#ffe0dd', '#ffc2bd', '#ffa39c', '#ff7166', '#f0564a', '#d63f34', '#b32f26', '#8f231c', '#6b1913'];
    const { cssVariables, mantineTheme } = createBrandTheme({ roles: { ...minimal, primary: coral }, primaryShade: 4 });
    expect(cssVariables['--gds-brand-primary']).toBe('#ff7166');
    expect(mantineTheme.primaryShade).toEqual({ light: 4, dark: 4 });
    expect(getGdsContrastRatio(cssVariables['--gds-action-fill-fg'], '#ff7166')).toBeGreaterThanOrEqual(4.5);
  });

  it('reports a faint accent, derives readable accent text, and throws under strict', () => {
    const roles = { ...minimal, accent: '#ff7166' };
    const { cssVariables, contrast } = createBrandTheme({ roles });
    expect(contrast.findings.map((finding) => `${finding.pair} (${finding.scheme})`)).toContain('brand.accent on bg.page (light)');
    expect(cssVariables['--gds-brand-accent']).toBe('#ff7166');
    expect(getGdsContrastRatio(cssVariables['--gds-brand-accent-action'], roles.page)).toBeGreaterThanOrEqual(4.5);
    expect(() => createBrandTheme({ roles, strict: true })).toThrow(GdsBrandThemeError);
  });

  it('takes a dark-default brand as given and measures it', () => {
    const roles = { primary: '#facc15', page: '#0a0a0a', text: '#fafafa' };
    const { cssVariables, contrast } = createBrandTheme({ roles });
    expect(cssVariables['--gds-bg-page']).toBe('#0a0a0a');
    expect(cssVariables['--gds-bg-page-dark']).toBe('#0a0a0a');
    expect(contrast.ok).toBe(true);
  });

  it('takes per-scheme pairs as given', () => {
    const { cssVariables, mantineTheme } = createBrandTheme({ roles: { ...minimal, primary: { light: '#0f766e', dark: '#5eead4' }, page: { light: '#ffffff', dark: '#101418' }, text: { light: '#111111', dark: '#f5f5f5' } } });
    expect(cssVariables['--gds-bg-page-dark']).toBe('#101418');
    expect(cssVariables['--gds-brand-primary-dark']).toBe('#5eead4');
    expect(mantineTheme.colors.brand[8]).toBe('#5eead4');
  });

  it('throws on unreadable text and on colours that cannot be measured', () => {
    expect(() => createBrandTheme({ roles: { ...minimal, text: '#d6d3d1' } })).toThrow(/contrast/);
    expect(() => createBrandTheme({ roles: { ...minimal, primary: 'var(--brand)' } })).toThrow(/Invalid brand theme input/);
  });
});

describe('five-colour adapter (#756)', () => {
  it('maps onto the roles and emits none of the former fixed values', () => {
    const { cssVariables, mantineTheme } = createBrandTheme({
      brandColors: { navy: '#171717', terracotta: '#ff7166', sage: '#166534', cream: '#f7f5ef', slate: '#5c574f' },
      fonts: { display: 'Anton', body: 'Inter' },
    });
    expect(cssVariables['--gds-brand-primary']).toBe('#171717');
    expect(cssVariables['--gds-brand-accent']).toBe('#ff7166');
    expect(cssVariables['--gds-brand-primary-dark']).toBe('#f7f5ef');
    const painted = JSON.stringify([cssVariables, mantineTheme.colors.brand]);
    for (const literal of ['#eee7dd', '#07182c', '#0b1a30', '#13243d', '#b9770f', '#b56e57', '#06182f']) expect(painted).not.toContain(literal);
    expect(mantineTheme.headings.fontFamily).toBe(createGdsFontStack('Anton'));
  });
});

describe('badge.validation foreground (#964)', () => {
  it('pairs the validation fill at 4.5:1 in every brand form and scheme', () => {
    for (const { cssVariables } of [createBrandTheme({ roles: full }), createBrandTheme({ roles: minimal }), createBrandTheme('harbor'), createBrandTheme('ochre')]) {
      for (const suffix of ['', '-dark']) {
        const fill = cssVariables[`--gds-badge-validation${suffix}`];
        expect(getGdsContrastRatio(cssVariables[`--gds-badge-validation-fg${suffix}`], fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
