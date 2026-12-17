import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREA_LABELS } from './board-labels.config.mjs';

const boardDoc = readFileSync(resolve(import.meta.dirname, '..', 'PROJECT_BOARD.md'), 'utf8');
const areaSection = boardDoc.split('## Area — `area:` labels')[1].split('\n## ')[0];
const documented = [...areaSection.matchAll(/`(area: [^`]+)`/g)].map((match) => match[1]);

describe('board area labels (#1099)', () => {
  it('PROJECT_BOARD.md lists exactly the configured area labels', () => {
    expect([...documented].sort()).toEqual(AREA_LABELS.map((label) => label.name).sort());
  });

  it('has no duplicate area label names', () => {
    const names = AREA_LABELS.map((label) => label.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
