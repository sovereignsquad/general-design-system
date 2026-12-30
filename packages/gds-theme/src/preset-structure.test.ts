import { describe, expect, it } from 'vitest';
import { getGdsThemeLayoutStructure, getGdsThemePresetDocument, resolveGdsThemePreset } from './index';

describe('structure option of a preset', () => {
  it('moves the navigation and keeps the rest of the preset', () => {
    const own = getGdsThemeLayoutStructure('high-contrast');
    expect(own.navigation).toBe('top');
    const theme = resolveGdsThemePreset('high-contrast', { structure: { navigation: 'sidebar' } });
    expect(theme.other?.gdsLayoutStructure).toEqual({ ...own, navigation: 'sidebar' });
    expect({ ...theme, other: undefined }).toEqual({ ...resolveGdsThemePreset('high-contrast'), other: undefined });
  });

  it('gives the page the replaced width and column count, and nothing else', () => {
    expect(resolveGdsThemePreset('high-contrast', { structure: { contentWidth: 'narrow', gridColumns: 6 } }).other?.gdsCssVariables)
      .toEqual({ '--gds-layout-content-width': 'var(--container-size-sm)', '--gds-layout-grid-columns': '6' });
    expect(resolveGdsThemePreset('high-contrast', { structure: { navigation: 'sidebar' } }).other?.gdsCssVariables).toBeUndefined();
  });

  it('leaves the shared preset theme alone', () => {
    resolveGdsThemePreset('high-contrast', { structure: { navigation: 'sidebar' } });
    expect(resolveGdsThemePreset('high-contrast').other?.gdsLayoutStructure).toBeUndefined();
  });

  it('works for a server-rendered preset and rejects an unknown place', () => {
    const { theme } = getGdsThemePresetDocument('high-contrast', { structure: { navigation: 'drawer' } });
    expect(theme.other).toMatchObject({ gdsPresetId: 'high-contrast', gdsLayoutStructure: { navigation: 'drawer' } });
    expect(() => resolveGdsThemePreset('high-contrast', { structure: { navigation: 'left' as never } })).toThrow(/navigation/);
  });
});
