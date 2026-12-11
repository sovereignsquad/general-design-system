import { describe, expect, it } from 'vitest';
import {
  GDS_GEOMETRY_ARCHETYPE_IDS,
  GDS_GEOMETRY_ARCHETYPES,
  gdsArchetypeAxes,
  getGdsThemeLayoutStructure,
  getGdsVibeThemes,
  resolveGdsAxisTokens,
  resolveGdsVibeTheme,
} from './index';

describe('geometry archetypes (#1074)', () => {
  it('declares every axis for every archetype, and each resolves', () => {
    expect(GDS_GEOMETRY_ARCHETYPE_IDS).toEqual(['compact-operations', 'comfortable-product', 'spacious-editorial', 'rounded-playful', 'structured-enterprise']);
    for (const id of GDS_GEOMETRY_ARCHETYPE_IDS) {
      const archetype = GDS_GEOMETRY_ARCHETYPES[id];
      for (const axis of ['shape', 'density', 'layout', 'type', 'elevation', 'motion', 'surface'] as const) {
        expect(archetype[axis], `${id}.${axis}`).toBeDefined();
      }
      expect(() => resolveGdsAxisTokens(gdsArchetypeAxes(id), id)).not.toThrow();
    }
  });

  it('gives each archetype its own resolved geometry', () => {
    const signatures = GDS_GEOMETRY_ARCHETYPE_IDS.map((id) => JSON.stringify(resolveGdsAxisTokens(gdsArchetypeAxes(id), id)));
    expect(new Set(signatures).size).toBe(GDS_GEOMETRY_ARCHETYPE_IDS.length);
  });

  it('merges deviations one level deep over the archetype', () => {
    const axes = gdsArchetypeAxes('structured-enterprise', {
      shape: { roles: { modal: 'sm' } },
      layout: { structure: { navigation: 'sidebar' } },
      surface: { strokeWidth: '2px' },
    });
    const base = GDS_GEOMETRY_ARCHETYPES['structured-enterprise'];
    expect(axes.shape?.roles).toEqual({ ...base.shape.roles, modal: 'sm' });
    expect(axes.shape?.scale).toEqual(base.shape.scale);
    expect(axes.layout?.structure).toEqual({ ...base.layout.structure, navigation: 'sidebar' });
    expect(axes.surface).toEqual({ ...base.surface, strokeWidth: '2px' });
    expect(axes.density).toBe(base.density);
  });

  it('applies an archetype to every colour preset that declares one', () => {
    expect(getGdsThemeLayoutStructure('skyline').navigation).toBe('top');
    expect(getGdsThemeLayoutStructure('neon-night').sidebarStyle).toBe('rail');
    expect(getGdsThemeLayoutStructure('amber').phoneNavigation).toBe('bottom-bar');
    expect(getGdsThemeLayoutStructure('aurora').headerStyle).toBe('tall');
    expect(resolveGdsVibeTheme('high-contrast').axes?.surface?.strokeWidth).toBe('2px');
  });

  it('leaves no two presets with the same declared geometry', () => {
    const seen = new Map<string, string>();
    for (const theme of getGdsVibeThemes()) {
      const signature = JSON.stringify(resolveGdsAxisTokens(theme.axes, theme.id)) + JSON.stringify(getGdsThemeLayoutStructure(theme.id));
      expect(seen.get(signature), `${theme.id} repeats the geometry of ${seen.get(signature)}`).toBeUndefined();
      seen.set(signature, theme.id);
    }
  });
});
