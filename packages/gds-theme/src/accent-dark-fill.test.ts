import { describe, expect, it } from 'vitest';
import {
  GDS_ACCENT_DARK_FILL_SEPARATION, GDS_ACCENT_DARK_GLYPH, GDS_ACCENT_DARK_SURFACE_REFERENCE, GDS_ACCENT_GLYPH_CONTRAST,
  GDS_ACCENT_NAMES, GDS_ACCENT_SHADES, GDS_DEFAULT_ACCENT_AXIS, deriveGdsAccentShades, gdsTheme,
  getGdsVibeThemeCssVariables, getGdsVibeThemes, liftGdsAccentForDarkSurface, resolveGdsAccentGlyph, resolveGdsAccentTokens,
} from './index';
import { contrastRatio, luminance, parseCssColor } from './color-math';

const lum = (color: string) => luminance(parseCssColor(color)!);
const SURFACES = ['--gds-bg-page', '--gds-bg-card', '--gds-bg-surface'] as const;

describe('dark accent fills (#1095)', () => {
  it('measures against the lightest dark page, card or surface in the preset registry', () => {
    const values = getGdsVibeThemes().flatMap(({ id }) => {
      const vars = getGdsVibeThemeCssVariables(id, 'dark');
      return SURFACES.map((name) => vars[name]).filter(Boolean);
    });
    const lightest = values.reduce((a, b) => (lum(b) > lum(a) ? b : a));
    expect(lum(GDS_ACCENT_DARK_SURFACE_REFERENCE)).toBeCloseTo(lum(lightest), 4);
  });

  it('uses the theme black as the dark glyph', () => {
    expect(GDS_ACCENT_DARK_GLYPH).toBe(gdsTheme.black);
  });

  it('keeps every dark accent shade 3:1 off each dark surface of its preset, with a 4.5:1 glyph', () => {
    for (const { id } of getGdsVibeThemes()) {
      const vars = getGdsVibeThemeCssVariables(id, 'dark');
      for (const name of GDS_ACCENT_NAMES) {
        for (const shade of GDS_ACCENT_SHADES) {
          const fill = vars[`--gds-accent-${name}-${shade}`];
          const on = vars[`--gds-accent-${name}-${shade}-on`];
          for (const surface of SURFACES) {
            const bg = vars[surface];
            if (!bg) continue;
            expect(contrastRatio(fill, bg, bg), `${id} ${name}-${shade} ${fill} on ${surface} ${bg}`).toBeGreaterThanOrEqual(GDS_ACCENT_DARK_FILL_SEPARATION);
          }
          expect(contrastRatio(on, fill, fill), `${id} glyph ${on} on ${name}-${shade} ${fill}`).toBeGreaterThanOrEqual(GDS_ACCENT_GLYPH_CONTRAST);
        }
      }
    }
  });

  it('keeps the ramp glyph colour in the light scheme and leaves light shades unchanged', () => {
    const light = resolveGdsAccentTokens(undefined, 'light');
    for (const name of GDS_ACCENT_NAMES) {
      const ramp = GDS_DEFAULT_ACCENT_AXIS.ramps![name]!;
      const shades = deriveGdsAccentShades(ramp, 'light', name);
      for (const shade of GDS_ACCENT_SHADES) {
        expect(light[`--gds-accent-${name}-${shade}`]).toBe(shades[shade]);
        expect(light[`--gds-accent-${name}-${shade}-on`]).toBe(ramp.on ?? '#ffffff');
      }
    }
  });

  it('switches to the dark glyph on a lifted shade', () => {
    const lifted = liftGdsAccentForDarkSurface('#161b37');
    expect(lifted).not.toBe('#161b37');
    expect(resolveGdsAccentGlyph(lifted)).toBe(GDS_ACCENT_DARK_GLYPH);
    expect(resolveGdsAccentGlyph('#1b3d21')).toBe('#ffffff');
  });

  it('lifts only as far as both limits need and keeps a passing colour as it is', () => {
    expect(liftGdsAccentForDarkSurface('#ffffff')).toBe('#ffffff');
    const lifted = liftGdsAccentForDarkSurface('#161b37');
    const surface = contrastRatio(lifted, GDS_ACCENT_DARK_SURFACE_REFERENCE, GDS_ACCENT_DARK_SURFACE_REFERENCE)!;
    const glyph = contrastRatio(GDS_ACCENT_DARK_GLYPH, lifted, lifted)!;
    expect(surface).toBeGreaterThanOrEqual(GDS_ACCENT_DARK_FILL_SEPARATION);
    expect(glyph).toBeGreaterThanOrEqual(GDS_ACCENT_GLYPH_CONTRAST);
    expect(Math.min(surface - GDS_ACCENT_DARK_FILL_SEPARATION, glyph - GDS_ACCENT_GLYPH_CONTRAST)).toBeLessThan(0.1);
    expect(liftGdsAccentForDarkSurface(lifted)).toBe(lifted);
  });

  it('rejects a value that is not a colour', () => {
    expect(() => liftGdsAccentForDarkSurface('not-a-colour')).toThrow();
    expect(() => resolveGdsAccentGlyph('not-a-colour')).toThrow();
  });
});
