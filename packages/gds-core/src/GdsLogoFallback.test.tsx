import { describe, expect, it } from 'vitest';
import { GDS_ACCENT_NAMES, GDS_ACCENT_SHADES, getGdsContrastRatio, resolveGdsAccentTokens } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { GDS_BADGE_SHAPE_PATHS } from './badge-shapes';
import { GdsLogoFallback } from './GdsLogoFallback';
import { gdsLogoInitial, resolveGdsLogoFallbackColors } from './GdsLogoFallback.shared';
import type { GdsLogoFallbackShape } from './GdsLogoFallback.shared';
import { buildGdsLogoFallbackDataUri, buildGdsLogoFallbackSvg } from './generated-logo-fallback';

const SHAPES: GdsLogoFallbackShape[] = ['circle', 'squircle', 'shield'];
const NAMES = ['Atlas Cycling', 'Birch Union', 'Cedar & Co', 'Delta', 'Élan', '3x3 Hub', 'Fjord', 'Granite', 'Harbor', 'Iris', 'Juniper', 'Kestrel', 'Lumen', 'Meridian', 'Nova', 'Orchard', 'Pine', 'Quarry', 'Reed', 'Summit'];

describe('gdsLogoInitial (#1089)', () => {
  it('takes the first letter or digit, upper-cased, and never guesses', () => {
    expect(gdsLogoInitial('atlas')).toBe('A');
    expect(gdsLogoInitial('  élan vital')).toBe('É');
    expect(gdsLogoInitial('日本 花子')).toBe('日');
    expect(gdsLogoInitial('3x3 Hub')).toBe('3');
    expect(gdsLogoInitial('"Quoted" name')).toBe('Q');
    expect(gdsLogoInitial('ßigma')).toBe('S');
  });

  it('is a question mark when the name has no letter or digit', () => {
    expect(gdsLogoInitial('')).toBe('?');
    expect(gdsLogoInitial('   ')).toBe('?');
    expect(gdsLogoInitial('---')).toBe('?');
    expect(gdsLogoInitial('🙂')).toBe('?');
    expect(gdsLogoInitial(null)).toBe('?');
    expect(gdsLogoInitial(undefined)).toBe('?');
  });
});

describe('resolveGdsLogoFallbackColors (#1089)', () => {
  it('is deterministic and ignores case and surrounding spaces', () => {
    const a = resolveGdsLogoFallbackColors({ name: 'Atlas Cycling' });
    expect(resolveGdsLogoFallbackColors({ name: 'Atlas Cycling' })).toEqual(a);
    expect(resolveGdsLogoFallbackColors({ name: '  atlas cycling ' })).toEqual(a);
  });

  it('never picks slate or a shade too dark for a dark surface, and spreads names over several accents', () => {
    const picked = NAMES.map((name) => resolveGdsLogoFallbackColors({ name }));
    expect(picked.every((p) => p.accent !== 'slate')).toBe(true);
    expect(picked.every((p) => GDS_ACCENT_NAMES.includes(p.accent) && GDS_ACCENT_SHADES.includes(p.shade))).toBe(true);
    expect(picked.every((p) => p.shade === 'base' || p.shade === 'deep')).toBe(true);
    expect(new Set(picked.map((p) => p.accent)).size).toBeGreaterThanOrEqual(5);
  });

  it('lets an explicit accent win, with base as its default shade', () => {
    expect(resolveGdsLogoFallbackColors({ name: 'Atlas', accent: 'forest' })).toEqual({ accent: 'forest', shade: 'base' });
    expect(resolveGdsLogoFallbackColors({ name: 'Atlas', accent: 'forest', shade: 'deepest' })).toEqual({ accent: 'forest', shade: 'deepest' });
    expect(resolveGdsLogoFallbackColors({ name: 'Atlas', shade: 'deep' }).shade).toBe('deep');
  });

  it('keeps the initial readable on every colour it can pick, light and dark', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = resolveGdsAccentTokens(undefined, scheme);
      for (const accent of GDS_ACCENT_NAMES.filter((a) => a !== 'slate')) {
        for (const shade of GDS_ACCENT_SHADES) {
          const ratio = getGdsContrastRatio(tokens[`--gds-accent-${accent}-${shade}-on`], tokens[`--gds-accent-${accent}-${shade}`]);
          expect(ratio, `${accent}-${shade} ${scheme}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

describe('GdsLogoFallback (#1089)', () => {
  it('is decorative by default and a named image only when a label is given', () => {
    const decorative = renderWithGds(<GdsLogoFallback name="Atlas" />);
    const mark = decorative.container.querySelector('[data-gds-logo-fallback]') as HTMLElement;
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.getAttribute('role')).toBeNull();

    const named = renderWithGds(<GdsLogoFallback name="Atlas" label="Atlas" />);
    const img = named.container.querySelector('[data-gds-logo-fallback]') as HTMLElement;
    expect(img.getAttribute('role')).toBe('img');
    expect(img.getAttribute('aria-label')).toBe('Atlas');
  });

  it('draws each silhouette from the badge shape source, solid, with the initial', () => {
    for (const shape of SHAPES) {
      const { container } = renderWithGds(<GdsLogoFallback name="atlas" shape={shape} />);
      const path = container.querySelector('svg path') as SVGElement;
      expect(path.getAttribute('d')).toBe(GDS_BADGE_SHAPE_PATHS[shape]);
      expect(container.querySelector('[data-gds-logo-fallback]')?.getAttribute('data-shape')).toBe(shape);
      expect(container.querySelector('svg text')?.textContent).toBe('A');
      expect(container.querySelector('linearGradient')).toBeNull();
    }
  });

  it('paints from the accent tokens, never from a literal colour', () => {
    const { container } = renderWithGds(<GdsLogoFallback name="Atlas" accent="forest" shade="deep" />);
    const fill = container.querySelector('svg path')?.getAttribute('fill') ?? '';
    const ink = container.querySelector('svg text')?.getAttribute('fill') ?? '';
    expect(fill).toMatch(/^var\(--gds-accent-forest-deep, /);
    expect(ink).toMatch(/^var\(--gds-accent-forest-deep-on, /);
  });
});

describe('buildGdsLogoFallbackSvg (#1089)', () => {
  it('draws the same geometry, initial and colour as the React mark', () => {
    for (const shape of SHAPES) {
      const react = renderWithGds(<GdsLogoFallback name="Atlas Cycling" shape={shape} accent="plum" shade="deeper" />).container;
      const svg = new DOMParser().parseFromString(buildGdsLogoFallbackSvg({ name: 'Atlas Cycling', shape, accent: 'plum', shade: 'deeper' }), 'image/svg+xml');
      const rPath = react.querySelector('svg path') as SVGElement;
      const hPath = svg.querySelector('path') as Element;
      const rText = react.querySelector('svg text') as SVGElement;
      const hText = svg.querySelector('text') as Element;
      expect(hPath.getAttribute('d')).toBe(rPath.getAttribute('d'));
      expect(hText.getAttribute('y')).toBe(rText.getAttribute('y'));
      expect(hText.getAttribute('font-size')).toBe(rText.getAttribute('font-size'));
      expect(hText.textContent).toBe(rText.textContent);
      expect(svg.documentElement.getAttribute('viewBox')).toBe(react.querySelector('svg')?.getAttribute('viewBox'));
      // The React mark's var() fallback is the light token the headless twin resolves.
      expect(rPath.getAttribute('fill')).toContain(hPath.getAttribute('fill') as string);
      expect(rText.getAttribute('fill')).toContain(hText.getAttribute('fill') as string);
    }
  });

  it('resolves tokens to hex, with no var() or gradient, and follows the colour scheme', () => {
    const light = buildGdsLogoFallbackSvg({ name: 'Atlas', accent: 'ocean', shade: 'base' });
    const dark = buildGdsLogoFallbackSvg({ name: 'Atlas', accent: 'ocean', shade: 'base', colorScheme: 'dark' });
    expect(light).not.toContain('var(');
    expect(light).not.toContain('Gradient');
    expect(light).toMatch(/fill="#[0-9a-f]{6}"/i);
    expect(light).toContain(resolveGdsAccentTokens(undefined, 'light')['--gds-accent-ocean-base']);
    expect(dark).toContain(resolveGdsAccentTokens(undefined, 'dark')['--gds-accent-ocean-base']);
  });

  it('names the image only when a label is given, and escapes it', () => {
    expect(buildGdsLogoFallbackSvg({ name: 'Atlas' })).toContain('aria-hidden="true"');
    const named = buildGdsLogoFallbackSvg({ name: 'Atlas', label: 'A & "B" <C>' });
    expect(named).toContain('role="img"');
    expect(named).toContain('A &amp; &quot;B&quot; &lt;C&gt;');
    expect(new DOMParser().parseFromString(named, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });

  it('rejects a size that is not a positive number', () => {
    expect(() => buildGdsLogoFallbackSvg({ name: 'Atlas', size: 0 })).toThrow(/size/);
    expect(() => buildGdsLogoFallbackSvg({ name: 'Atlas', size: Number.NaN })).toThrow(/size/);
  });

  it('gives a data URI that decodes back to the SVG', () => {
    const options = { name: 'Atlas', shape: 'shield' as const };
    const uri = buildGdsLogoFallbackDataUri(options);
    expect(uri.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(uri.slice('data:image/svg+xml;charset=utf-8,'.length))).toBe(buildGdsLogoFallbackSvg(options));
  });
});
