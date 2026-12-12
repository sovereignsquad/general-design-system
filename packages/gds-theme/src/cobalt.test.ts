import { describe, expect, it } from 'vitest';
import { gdsTheme } from './theme';
import { getGdsThemePresets, resolveGdsThemePreset } from './theme-presets';
import { getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';
import { contrastRatio } from './color-math';
import { resolveGdsAxisTokens } from './axes';
import { GDS_COBALT_PRIMARY, GDS_COBALT_PRIMARY_DARK } from './semantic-token-source';

const vibe = () => getGdsVibeThemes().find((v) => v.id === 'cobalt')!;

describe('cobalt preset', () => {
  it('is registered and resolvable', () => {
    expect(getGdsThemePresets().map((p) => p.id)).toContain('cobalt');
    expect(getGdsVibeThemes().map((v) => v.id)).toContain('cobalt');
  });

  it('composes on the base theme, keeping the governed component defaults', () => {
    const theme = resolveGdsThemePreset('cobalt');
    expect(theme.components?.Input?.vars).toBe(gdsTheme.components.Input.vars);
    expect(theme.components?.Button?.defaultProps).toEqual(gdsTheme.components.Button.defaultProps);
    expect(theme.components?.Card).toEqual(gdsTheme.components.Card);
  });

  it('carries the action blue at ramp index 6 and pins it in both schemes', () => {
    const theme = resolveGdsThemePreset('cobalt');
    const ramp = (theme.colors as Record<string, readonly string[]>).cobalt;
    expect(ramp).toHaveLength(10);
    expect(ramp[6]).toBe(GDS_COBALT_PRIMARY);
    expect(theme.primaryColor).toBe('cobalt');
    expect(theme.primaryShade).toEqual({ light: 6, dark: 6 });
  });

  it('leaves the shared Mantine radius scale alone', () => {
    const theme = resolveGdsThemePreset('cobalt');
    expect(theme.radius).toEqual(gdsTheme.radius);
    expect(theme.defaultRadius).toEqual(gdsTheme.defaultRadius);
  });

  it('paints the governed Button fill with the action blue and a readable white label', () => {
    expect(vibe().primary).toBe(GDS_COBALT_PRIMARY);
    expect(contrastRatio('#ffffff', GDS_COBALT_PRIMARY, GDS_COBALT_PRIMARY)).toBeGreaterThanOrEqual(4.5);
  });

  it('uses a blue brand primary that reads as a fill and as text in both schemes', () => {
    expect(getGdsVibeThemeCssVariables('cobalt', 'light')['--gds-brand-primary']).toBe(GDS_COBALT_PRIMARY);
    expect(getGdsVibeThemeCssVariables('cobalt', 'dark')['--gds-brand-primary']).toBe(GDS_COBALT_PRIMARY_DARK);
    for (const scheme of ['light', 'dark'] as const) {
      const vars = getGdsVibeThemeCssVariables('cobalt', scheme);
      const primary = vars['--gds-brand-primary'];
      expect(contrastRatio(vars['--gds-brand-primary-fg'], primary, primary), `${scheme} label on fill`).toBeGreaterThanOrEqual(4.5);
      for (const surface of ['--gds-bg-card', '--gds-bg-canvas']) {
        expect(contrastRatio(primary, vars[surface], vars[surface]), `${scheme} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the accent and focus ring in the blue family at 3:1 or more', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const vars = getGdsVibeThemeCssVariables('cobalt', scheme);
      const page = vars['--gds-bg-page'];
      expect(contrastRatio(vars['--gds-brand-accent'], page, page), `${scheme} accent`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(vars['--gds-focus-ring'], page, page), `${scheme} focus ring`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps meta text at 4.5:1 on the card and the page in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const vars = getGdsVibeThemeCssVariables('cobalt', scheme);
      expect(contrastRatio(vars['--gds-text-meta'], vars['--gds-bg-card'], vars['--gds-bg-card']), `${scheme} card`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--gds-text-meta'], vars['--gds-bg-page'], vars['--gds-bg-page']), `${scheme} page`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('resolves 12px controls, 16px cards and a shadowed resting card', () => {
    const tokens = resolveGdsAxisTokens(vibe().axes!, 'cobalt');
    expect(tokens['--gds-radius-button']).toBe('0.75rem');
    expect(tokens['--gds-radius-input']).toBe('0.75rem');
    expect(tokens['--gds-radius-card']).toBe('1rem');
    expect(tokens['--gds-elevation-card']).toBe('0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)');
  });
});
