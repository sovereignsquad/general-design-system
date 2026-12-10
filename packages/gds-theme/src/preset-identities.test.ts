import { describe, expect, it } from 'vitest';
import { resolveGdsAxisTokens } from './axes';
import { resolveGdsThemePreset } from './theme-presets';
import { getGdsThemeFontLanes, getGdsVibeThemeCssVariables, resolveGdsVibeTheme } from './vibe-themes';
import type { GdsThemePresetId } from './theme-presets';

const AXIS_PRESETS: GdsThemePresetId[] = [
  'meadow', 'ruby', 'mint', 'gilded', 'linen', 'harbor', 'sunset', 'cosmic', 'monochrome', 'wireframe', 'ochre', 'editorial', 'partner-discovery',
];

describe('preset identities', () => {
  it.each(AXIS_PRESETS)('%s emits the axis tokens it declares, in both schemes', (id) => {
    for (const scheme of ['light', 'dark'] as const) {
      const declared = resolveGdsAxisTokens(resolveGdsVibeTheme(id).axes, id, scheme);
      const emitted = getGdsVibeThemeCssVariables(id, scheme);
      const overridden = Object.keys(declared).filter((name) => emitted[name] !== declared[name]);
      expect(overridden).toEqual([]);
    }
  });

  it('declares a font lane for every face a brand preset renders', () => {
    expect(getGdsThemeFontLanes('harbor').display).toBe('playfair-display');
    expect(getGdsThemeFontLanes('editorial').display).toBe('instrument-serif');
    expect(getGdsThemeFontLanes('partner-discovery').display).toBe('jost');
    expect(getGdsThemeFontLanes('ochre')).toMatchObject({ display: 'archivo', body: 'inter' });
  });

  it.each(['harbor', 'ochre'] as const)('%s Mantine fonts read the lane variables', (id) => {
    const theme = resolveGdsThemePreset(id);
    expect(theme.fontFamily).toContain('var(--gds-font-family-body)');
    expect(theme.headings?.fontFamily).toContain('var(--gds-font-family-display)');
  });

  it.each(['meadow', 'linen'] as const)('%s takes its component radii from the shape axis', (id) => {
    const components = resolveGdsThemePreset(id).components ?? {};
    for (const name of ['Button', 'Badge', 'Card', 'Chip', 'Paper', 'Modal', 'Drawer']) {
      const radius = (components[name]?.defaultProps as { radius?: unknown } | undefined)?.radius;
      expect(radius === undefined || String(radius).startsWith('var(--gds-radius-'), `${id} ${name} radius ${String(radius)}`).toBe(true);
    }
  });
});
