import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MANTINE_PARTS, PASSTHROUGHS, TABLER_PARTS } from './gds-parts.js';

const packages = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(packages, path), 'utf8');
const sources = ['gds-core/src', 'gds-admin/src', 'gds-theme/src'].flatMap((directory) => readdirSync(join(packages, directory))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\./.test(name))
  .map((name) => read(`${directory}/${name}`))).join('\n');

describe('GDS parts named by the direct import rules', () => {
  it('lists exactly the passthroughs GDS re-exports', () => {
    const exported = read('gds-core/src/GdsPrimitives.tsx').match(/export \{([\s\S]*?)\} from/)[1].match(/\w+/g);
    expect([...PASSTHROUGHS].sort()).toEqual([...exported].sort());
  });

  it('names only parts that GDS exports', () => {
    const parts = [...new Set(Object.values(MANTINE_PARTS).flatMap((names) => Object.values(names).flat()))];
    const missing = parts.filter((part) => !PASSTHROUGHS.has(part)
      && !new RegExp(`export (?:async )?(?:function|const) ${part}\\b`).test(sources));
    expect(missing).toEqual([]);
  });

  it('maps every icon GDS wraps to a key that draws it', () => {
    const registry = read('gds-core/src/icons.ts');
    const entries = [...registry.slice(registry.indexOf('export const GdsIcons')).matchAll(/^ {2}(\w+): (\w+),/gm)]
      .map(([, key, icon]) => [icon === 'GdsCalendarIcon' ? 'IconCalendar' : icon, key])
      .filter(([icon]) => icon.startsWith('Icon'));
    expect(Object.keys(TABLER_PARTS).sort()).toEqual([...new Set(entries.map(([icon]) => icon))].sort());
    for (const [icon, key] of Object.entries(TABLER_PARTS)) expect(entries).toContainEqual([icon, key]);
  });

  it('covers the replacement table in DEPENDENCY_GOVERNANCE.md', () => {
    const table = read('../DEPENDENCY_GOVERNANCE.md').split('### Replacements for names GDS does not re-export')[1].split('\n## ')[0];
    const rows = [...table.matchAll(/^\| `(\w+)` \| ([^|]+) \|/gm)];
    expect(rows.length).toBeGreaterThan(10);
    for (const [, name, cell] of rows) {
      const documented = [...cell.matchAll(/`(\w+)`/g)].map(([, part]) => part);
      const parts = MANTINE_PARTS['@mantine/core'][name] ?? [];
      if (/^No /.test(cell)) expect(parts, name).toEqual([]);
      else expect(parts, name).toEqual(expect.arrayContaining(documented.filter((part) => /^[A-Zg]/.test(part) && part !== 'SimpleGrid')));
    }
  });
});
