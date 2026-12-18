import { describe, expect, it } from 'vitest';
import { readPackages, readPresets, renderDoc, renderTables } from './generate-architecture-doc.mjs';

describe('architecture doc tables (#1091)', () => {
  const packages = readPackages();
  const presets = readPresets();

  it('reads every published package with its entry points', () => {
    const theme = packages.find((p) => p.name === '@sovereignsquad/gds-theme');
    expect(theme?.entries).toContain('./tokens');
    expect(theme?.dependsOn).toEqual([]);
    expect(packages.find((p) => p.name === '@sovereignsquad/gds-core')?.dependsOn).toEqual(['@sovereignsquad/gds-theme']);
  });

  it('reads the preset registry in catalog order', () => {
    expect(presets[0].id).toBe('default');
    expect(new Set(presets.map((p) => p.id)).size).toBe(presets.length);
    for (const preset of presets) expect(preset.label.length).toBeGreaterThan(0);
  });

  it('rewrites a marked table and rejects a missing or unknown marker', () => {
    const tables = renderTables({ packages, presets });
    const doc = '<!-- gds:generated:packages -->\nold\n<!-- /gds:generated -->\n<!-- gds:generated:presets -->\n<!-- /gds:generated -->';
    const out = renderDoc(doc, tables);
    expect(out).toContain('`@sovereignsquad/gds-theme`');
    expect(out).not.toContain('\nold\n');
    expect(() => renderDoc('<!-- gds:generated:packages -->\n<!-- /gds:generated -->', tables)).toThrow(/presets/);
    expect(() => renderDoc(`${doc}\n<!-- gds:generated:widgets -->\n<!-- /gds:generated -->`, tables)).toThrow(/widgets/);
  });
});
