import { describe, expect, it } from 'vitest';
import {
  GDS_ACCENT_DARK_FILL_SEPARATION, GDS_ACCENT_DARK_PAGE_REFERENCE, GDS_ACCENT_NAMES, GDS_ACCENT_SHADES, GDS_DEFAULT_ACCENT_AXIS, deriveGdsAccentShades,
  getGdsVibeThemeCssVariables, getGdsVibeThemes, liftGdsAccentForDarkPage, resolveGdsAccentTokens,
} from './index';
import { contrastRatio, luminance, parseCssColor } from './color-math';

const lum = (color: string) => luminance(parseCssColor(color)!);

describe('dark accent fills (#1095)', () => {
  it('measures against the lightest dark page in the preset registry', () => {
    const pages = getGdsVibeThemes().map(({ id }) => getGdsVibeThemeCssVariables(id, 'dark')['--gds-bg-page']);
    const lightest = pages.reduce((a, b) => (lum(b) > lum(a) ? b : a));
    expect(GDS_ACCENT_DARK_PAGE_REFERENCE).toBe(lightest.toLowerCase());
  });

  it('keeps every dark accent shade 3:1 off its own preset\'s dark page, with a legible white glyph', () => {
    for (const { id } of getGdsVibeThemes()) {
      const vars = getGdsVibeThemeCssVariables(id, 'dark');
      const page = vars['--gds-bg-page'];
      for (const name of GDS_ACCENT_NAMES) {
        for (const shade of GDS_ACCENT_SHADES) {
          const fill = vars[`--gds-accent-${name}-${shade}`];
          expect(contrastRatio(fill, page, page), `${id} ${name}-${shade} ${fill} on ${page}`).toBeGreaterThanOrEqual(GDS_ACCENT_DARK_FILL_SEPARATION);
          expect(contrastRatio('#ffffff', fill, page), `${id} white on ${name}-${shade} ${fill}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('leaves the light scheme unchanged', () => {
    const light = resolveGdsAccentTokens(undefined, 'light');
    for (const name of GDS_ACCENT_NAMES) {
      const shades = deriveGdsAccentShades(GDS_DEFAULT_ACCENT_AXIS.ramps![name]!, 'light', name);
      for (const shade of GDS_ACCENT_SHADES) expect(light[`--gds-accent-${name}-${shade}`], `${name}-${shade}`).toBe(shades[shade]);
    }
  });

  it('lifts only as far as needed and keeps a passing colour as it is', () => {
    expect(liftGdsAccentForDarkPage('#ffffff')).toBe('#ffffff');
    const lifted = liftGdsAccentForDarkPage('#161b37');
    const ratio = contrastRatio(lifted, GDS_ACCENT_DARK_PAGE_REFERENCE, GDS_ACCENT_DARK_PAGE_REFERENCE)!;
    expect(ratio).toBeGreaterThanOrEqual(3);
    expect(ratio).toBeLessThan(3.1);
    expect(liftGdsAccentForDarkPage(lifted)).toBe(lifted);
  });

  it('rejects a value that is not a colour', () => {
    expect(() => liftGdsAccentForDarkPage('not-a-colour')).toThrow();
  });
});
