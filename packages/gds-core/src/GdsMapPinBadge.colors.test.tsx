import { describe, expect, it } from 'vitest';
import { GDS_ACCENT_SHADES, getGdsExactContrastRatio, resolveGdsAccentTokens } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { gdsBadgeAccentColors } from './GdsBadge.shared';
import { GdsMapPinBadge } from './GdsMapPinBadge';
import { GDS_PIN_NEUTRAL_COLOR, resolveGdsMapPinColors } from './GdsMapPinBadge.shared';

const EMERALD = '#0b6b4f';
const LIME = '#d4f25a';

const render = (ui: React.ReactElement) => {
  const { container } = renderWithGds(ui);
  return {
    pin: container.querySelector('svg.tabler-icon-gds-badge-shape-pin') as SVGSVGElement,
    layerColors: [...container.querySelectorAll<HTMLElement>('[data-gds-badge-stack-layer]')].map((el) => el.style.color),
  };
};

describe('GdsMapPinBadge colors', () => {
  it('paints the outline and the icon in the brand colour, over any accent', () => {
    const { pin, layerColors } = render(<GdsMapPinBadge accent="ocean" colors={{ accent: 'var(--brand)' }} icon="Location" label="x" />);
    expect(pin.getAttribute('stroke')).toBe('var(--brand)');
    expect(pin.getAttribute('fill')).toBe('none');
    expect(layerColors).toContain('var(--brand)');
  });

  it('needs no accent, and takes the pair of the generated thumbnails', () => {
    const brand = { primary: LIME, accent: EMERALD };
    const { pin } = render(<GdsMapPinBadge colors={brand} icon="Location" label="x" filled />);
    expect(pin.getAttribute('fill')).toBe(EMERALD);
  });

  it('picks the readable icon colour on a literal colour, and takes an explicit one', () => {
    expect(resolveGdsMapPinColors({ colors: { accent: EMERALD } }).onAccent).toBe('#ffffff');
    expect(resolveGdsMapPinColors({ colors: { accent: LIME } }).onAccent).toBe('#000000');
    for (const accent of ['var(--brand)', 'white', 'hsl(0, 0%, 100%)']) {
      expect(resolveGdsMapPinColors({ colors: { accent } }).onAccent).toContain(`lab(from ${accent} `);
    }
    expect(resolveGdsMapPinColors({ colors: { accent: 'var(--brand)', onAccent: 'var(--brand-on)' } }).onAccent).toBe('var(--brand-on)');
  });

  it('darkens only the edge on hover', () => {
    const { pin } = render(<GdsMapPinBadge colors={{ accent: EMERALD }} icon="Location" label="x" filled state="hovered" />);
    expect(pin.getAttribute('fill')).toBe(EMERALD);
    expect(pin.getAttribute('stroke')).toBe(`color-mix(in srgb, ${EMERALD} 80%, black)`);
  });

  it('says what is missing when there is neither accent nor colors', () => {
    expect(() => resolveGdsMapPinColors({})).toThrow(/accent.*colors/);
  });

  it('gives the approximate edge a literal fallback for images without a stylesheet', () => {
    expect(GDS_PIN_NEUTRAL_COLOR).toMatch(/^var\(--mantine-color-dark-7, #[0-9a-f]{6}\)$/i);
  });

  it('pairs each accent shade with the icon colour of the theme, readable in both schemes', () => {
    expect(resolveGdsMapPinColors({ accent: 'teal', shade: 'deep' }).onAccent).toMatch(/^var\(--gds-accent-teal-deep-on, /);
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = resolveGdsAccentTokens(undefined, scheme);
      for (const accent of Object.keys(gdsBadgeAccentColors)) {
        for (const shade of GDS_ACCENT_SHADES) {
          const fill = tokens[`--gds-accent-${accent}-${shade}`];
          expect(getGdsExactContrastRatio(tokens[`--gds-accent-${accent}-${shade}-on`], fill), `${scheme} ${accent} ${shade}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
