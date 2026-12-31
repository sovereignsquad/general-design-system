import { defaultCssVariablesResolver, mergeMantineTheme, type MantineTheme } from '@mantine/core';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBrandTheme } from './brand-tokens';
import { contrastRatio, luminance, mixCssColors, parseCssColor, resolveOpaque, toRgbString } from './color-math';
import { GDS_REFERENCE_SURFACES } from './readable-ink';
import { resolveGdsThemePreset } from './theme-presets';
import { createPublicBrandTheme, gdsTheme } from './theme';
import { getGdsVibeThemeCssVariables, getGdsVibeThemes } from './vibe-themes';

const MANTINE_MAJOR = JSON.parse(readFileSync('node_modules/@mantine/core/package.json', 'utf8')).version.split('.')[0];

type Scheme = 'light' | 'dark';
type Vars = Record<string, string>;
const SCHEMES = ['light', 'dark'] as const;
const ratio = (ink: string, ground: string) => contrastRatio(ink, ground, ground) ?? 0;

const cache = new WeakMap<MantineTheme, ReturnType<typeof defaultCssVariablesResolver>>();
/** The colour that a CSS value of the theme paints in a scheme. */
function paint(theme: MantineTheme, scheme: Scheme, value: string): string {
  const resolved = cache.get(theme) ?? defaultCssVariablesResolver(theme);
  cache.set(theme, resolved);
  const pair = /light-dark\((.+?\)|#\w+), (.+)\)/.exec(value.replace(/^var\(--mantine-color-red-readable, (.+)\)$/, '$1'));
  let color = pair ? pair[scheme === 'light' ? 1 : 2] : value;
  for (let depth = 0; depth < 5 && color.startsWith('var('); depth += 1) color = resolved[scheme][color.slice(4, -1)] ?? resolved.variables[color.slice(4, -1)];
  return color;
}

const vars = (component: 'ActionIcon' | 'Button', theme: MantineTheme, props: object) => (theme.components[component].vars as unknown as (theme: MantineTheme, props: object) => { root: Vars })(theme, props).root;

/** Label, before and after, of an outline or subtle control. */
function labels(component: 'ActionIcon' | 'Button', theme: MantineTheme, scheme: Scheme, variant: 'outline' | 'subtle', color?: string) {
  const before = paint(theme, scheme, theme.variantColorResolver({ color: color ?? theme.primaryColor, theme, variant }).color);
  const own = vars(component, theme, { variant, color })[component === 'Button' ? '--button-color' : '--ai-color'];
  return { before, after: own ? paint(theme, scheme, own) : before };
}

const presets = getGdsVibeThemes().map(({ id }) => id);
const cases = presets.flatMap((id) => SCHEMES.map((scheme) => {
  const theme = mergeMantineTheme(gdsTheme, resolveGdsThemePreset(id)) as MantineTheme;
  const tokens = getGdsVibeThemeCssVariables(id, scheme);
  const canvas = tokens['--gds-vibe-canvas'];
  const surfaces = [canvas, toRgbString(resolveOpaque(tokens['--gds-vibe-surface'], canvas)!), tokens['--gds-bg-card'], tokens['--gds-bg-page']];
  return { id, scheme, theme, surfaces };
}));

const lowest = (ink: string, surfaces: readonly string[]) => Math.min(...surfaces.map((surface) => ratio(ink, surface)));
const hoverOf = (surfaces: readonly string[], base: string, scheme: Scheme) => surfaces.map((surface) => mixCssColors(base, surface, scheme === 'dark' ? 0.2 : 0.12, surface));

describe('outline and subtle controls on every preset (#1326)', () => {
  it('covers every preset', () => expect(presets.length).toBeGreaterThan(25));

  it('measures on surfaces at least as hard as those of any preset', () => {
    const lum = (value: string) => luminance(parseCssColor(value)!);
    for (const { id, scheme, surfaces } of cases) {
      for (const surface of surfaces) {
        const reference = lum(GDS_REFERENCE_SURFACES[scheme]);
        expect(scheme === 'light' ? lum(surface) >= reference : lum(surface) <= reference, `${id} ${scheme} ${surface}`).toBe(true);
      }
    }
  });

  it.each([
    ['ActionIcon', undefined, 3],
    ['Button', 'red', 4.5],
  ] as const)('%s color=%s holds %d:1, and a readable one keeps its colour', async (component, color, minimum) => {
    const changed: string[] = [];
    for (const { id, scheme, theme, surfaces } of cases) {
      for (const variant of ['outline', 'subtle'] as const) {
        const { before, after } = labels(component, theme, scheme, variant, color);
        const [was, is] = [lowest(before, surfaces), lowest(after, surfaces)];
        expect(is, `${id} ${scheme} ${variant}`).toBeGreaterThanOrEqual(minimum);
        if (before === after) continue;
        expect(lowest(after, hoverOf(surfaces, before, scheme)), `${id} ${scheme} ${variant} hover`).toBeGreaterThanOrEqual(minimum);
        expect(lowest(before, [GDS_REFERENCE_SURFACES[scheme]]), `${id} ${scheme} ${variant} was readable`).toBeLessThan(minimum);
        changed.push(`${id} ${scheme} ${variant} ${was.toFixed(2)} ${is.toFixed(2)}`);
      }
    }
    // Mantine 9 paints darker labels on subtle controls, so fewer of them change there.
    await expect(`${changed.join('\n')}\n`).toMatchFileSnapshot(`./__snapshots__/readable-ink.${component}.mantine-${MANTINE_MAJOR}.txt`);
  });

  it('draws the border of an outline control in its label colour', () => {
    const theme = mergeMantineTheme(gdsTheme, resolveGdsThemePreset('amber')) as MantineTheme;
    const root = vars('ActionIcon', theme, { variant: 'outline' });
    expect(root['--ai-bd']).toBe(`calc(0.0625rem * var(--mantine-scale)) solid ${root['--ai-color']}`);
    expect(vars('ActionIcon', theme, { variant: 'subtle' })['--ai-bd']).toBeUndefined();
  });

  it('keeps a colour that the app sets', () => {
    const theme = mergeMantineTheme(gdsTheme, resolveGdsThemePreset('amber')) as MantineTheme;
    for (const color of ['#fab005', 'var(--gds-state-danger)', 'yellow.3', 'teal']) {
      expect(vars('ActionIcon', theme, { variant: 'outline', color })['--ai-color']).toBeUndefined();
      expect(vars('Button', theme, { variant: 'outline', color })['--button-color']).toBeUndefined();
      expect(vars('Button', theme, { variant: 'filled', color })['--button-bg']).toBeUndefined();
    }
  });
});

describe('red buttons without a preset (#1326)', () => {
  it.each([undefined, 'filled'])('holds the white label of variant %s at rest and on hover', (variant) => {
    for (const theme of [gdsTheme, createPublicBrandTheme({ overrides: { primaryShade: { light: 5, dark: 4 } } })]) {
      const root = vars('Button', theme, { color: 'red', variant });
      expect(root['--button-bg']).toMatch(/^var\(--mantine-color-red/);
      for (const scheme of SCHEMES) {
        const [rest, hover] = [paint(theme, scheme, root['--button-bg']), paint(theme, scheme, root['--button-hover'])];
        expect(ratio('#ffffff', rest)).toBeGreaterThanOrEqual(4.5);
        expect(ratio('#ffffff', hover)).toBeGreaterThanOrEqual(4.5);
        expect(hover).not.toBe(rest);
      }
    }
  });

  it('keeps a red that already carries its label', () => {
    const theme = createPublicBrandTheme({ overrides: { primaryShade: 9 } });
    expect(vars('Button', theme, { color: 'red' })['--button-bg']).toBeUndefined();
  });

  it('keeps the fill of a button whose `autoContrast` picks a black label', () => {
    const theme = createPublicBrandTheme({ overrides: { primaryShade: 5 } });
    expect(theme.variantColorResolver({ color: 'red', theme, variant: 'filled', autoContrast: true }).color).toBe('var(--mantine-color-black)');
    const root = vars('Button', theme, { color: 'red', autoContrast: true });
    expect(root['--button-bg']).toBeUndefined();
    expect(root['--button-hover']).toBeUndefined();
    expect(vars('Button', theme, { color: 'red' })['--button-bg']).toBeDefined();
  });

  it('measures on the pages of a brand', () => {
    const { mantineTheme } = createBrandTheme({ roles: { primary: '#7c9cff', accent: '#ffb454', page: '#0b0f1a', text: '#f2f5ff' } });
    const theme = mergeMantineTheme(gdsTheme, mantineTheme) as MantineTheme;
    for (const scheme of SCHEMES) {
      expect(ratio(labels('Button', theme, scheme, 'outline', 'red').after, '#0b0f1a')).toBeGreaterThanOrEqual(4.5);
      expect(ratio(labels('ActionIcon', theme, scheme, 'outline').after, '#0b0f1a')).toBeGreaterThanOrEqual(3);
    }
  });
});
