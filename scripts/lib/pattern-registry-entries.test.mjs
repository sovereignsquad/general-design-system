import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRegistryEntries, sourceComponentNames } from './pattern-registry-entries.mjs';

const sample = `export const registry = [
  {
    id: 'dashboards',
    title: 'Dashboards',
    family: 'operations',
    section: 'Workflow Guidance',
  },
  {
    id: 'forms',
    family: 'operations',
    section: 'Workflow Guidance',
    sourceComponent: 'useGdsForm / GdsDateInput / GdsDateRangeInput',
  },
];`;

describe('parseRegistryEntries', () => {
  it('reads each field inside its own entry, so a missing field is not borrowed from the next', () => {
    const [dashboards, forms] = parseRegistryEntries(sample);
    expect(dashboards).toEqual({ id: 'dashboards', title: 'Dashboards', family: 'operations', section: 'Workflow Guidance', summary: undefined, sourceComponent: undefined });
    expect(sourceComponentNames(forms)).toEqual(['useGdsForm', 'GdsDateInput', 'GdsDateRangeInput']);
  });

  it('reads escaped quotes and double-quoted values', () => {
    const [entry] = parseRegistryEntries(`    id: 'x',\n    title: 'Don\\'t guess',\n    summary: "A \\"quoted\\" word",\n`);
    expect(entry.title).toBe("Don't guess");
    expect(entry.summary).toBe('A "quoted" word');
  });

  it('finds every entry of the real registry', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../apps/playground/src/pattern-registry.ts'), 'utf8');
    const entries = parseRegistryEntries(source);
    expect(entries.length).toBe((source.match(/^ {4}id: '/gm) ?? []).length);
    expect(entries.every((entry) => entry.title && entry.family && entry.section && entry.summary)).toBe(true);
    const home = entries.find((entry) => sourceComponentNames(entry).includes('GdsDateInput'));
    expect(home?.id).toBe('forms');
  });
});
