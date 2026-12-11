import { describe, expect, it } from 'vitest';
import { createGdsThemePresetSelection } from './theme-runtime';
import { getGdsThemePresets, resolveGdsThemePreset } from './theme-presets';
import { getGdsThemeFontLanes } from './vibe-themes';

describe('visitor font lane', () => {
  it('keeps the preset theme and its heading scale when a visitor picks a lane', () => {
    for (const preset of ['default', 'editorial', 'harbor', 'wireframe'] as const) {
      const selection = createGdsThemePresetSelection({ preset, fontLane: 'jost', fontLaneSource: 'user' });
      const presetTheme = resolveGdsThemePreset(preset, { brandPrimary: 'blue', brandFlatSurfaces: true, brandEditorialSerif: false });
      expect(selection.fontLaneSource).toBe('user');
      expect(selection.fontLane).toBe('jost');
      expect(selection.theme.headings).toEqual(presetTheme.headings);
      expect(selection.theme.fontFamily).toBe(presetTheme.fontFamily);
      expect(selection.theme.other?.gdsFontLane).toBe('jost');
      expect(selection.theme.other?.gdsFontLaneSource).toBe('user');
    }
  });

  it('reads every preset face from the typography axis variables', () => {
    for (const { id } of getGdsThemePresets()) {
      const theme = resolveGdsThemePreset(id);
      expect(theme.fontFamily ?? 'var(--gds-font-family-body', id).toMatch(/^var\(--gds-font-family-body[,)]/);
      expect(theme.headings?.fontFamily ?? 'var(--gds-font-family-display', id).toMatch(/^var\(--gds-font-family-display[,)]/);
    }
  });

  it('uses the preset lanes when no visitor lane is stored', () => {
    const selection = createGdsThemePresetSelection({ preset: 'editorial', fontLane: 'jost' });
    expect(selection.fontLaneSource).toBe('theme');
    expect(selection.fontLane).toBe(getGdsThemeFontLanes('editorial').body);
    expect(selection.theme).toEqual(resolveGdsThemePreset('editorial', { brandPrimary: 'blue', brandFlatSurfaces: true, brandEditorialSerif: false }));
  });
});
