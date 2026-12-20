import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GOVERNED_DOCS, findUnmarked, readCounts, renderDoc } from './generate-doc-counts.mjs';

const counts = { components: 353, presets: 30, tokens: 13854, packages: 7, 'packages-word': 'seven' };

describe('documentation counts (#1090)', () => {
  it('rewrites each marked count from its source', () => {
    expect(renderDoc('ships <!-- gds:count:components -->333<!-- /gds:count --> components', counts))
      .toBe('ships <!-- gds:count:components -->353<!-- /gds:count --> components');
    expect(renderDoc('all <!-- gds:count:packages-word -->six<!-- /gds:count --> packages', counts))
      .toBe('all <!-- gds:count:packages-word -->seven<!-- /gds:count --> packages');
  });

  it('rejects an unknown marker', () => {
    expect(() => renderDoc('<!-- gds:count:widgets -->1<!-- /gds:count -->', counts)).toThrow(/widgets/);
  });

  it('flags a count stated outside a marker, and accepts a marked one', () => {
    expect(findUnmarked('It ships 333 components across 25 theme presets, all six packages, 425 tokens.').map((hit) => hit.name))
      .toEqual(['components', 'presets', 'tokens', 'packages']);
    expect(findUnmarked('one of the 25 built-in presets')).toHaveLength(1);
    expect(findUnmarked('publishes the six public GDS packages').map((hit) => hit.name)).toEqual(['packages']);
    expect(findUnmarked('ships <!-- gds:count:components -->353<!-- /gds:count --> components')).toEqual([]);
  });

  it('reads every count from the repository sources', () => {
    const live = readCounts();
    for (const key of ['components', 'presets', 'tokens', 'semantic-tokens', 'atmosphere-tokens', 'global-tokens', 'packages']) {
      expect(Number.isInteger(live[key]), key).toBe(true);
      expect(live[key], key).toBeGreaterThan(0);
    }
    expect(typeof live['packages-word']).toBe('string');
  });

  it('governs the handover documents, and every governed document exists (#1113)', () => {
    expect(GOVERNED_DOCS).toEqual(expect.arrayContaining(['handover/README.md', 'handover/HANDOVER.md']));
    for (const doc of GOVERNED_DOCS) {
      const file = resolve(import.meta.dirname, '..', doc);
      expect(existsSync(file), doc).toBe(true);
      expect(findUnmarked(readFileSync(file, 'utf8')), doc).toEqual([]);
    }
  });
});
