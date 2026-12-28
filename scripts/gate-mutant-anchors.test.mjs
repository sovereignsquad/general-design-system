import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GATE_MUTANTS, RUNTIME_GATE_MUTANTS } from './audit/gate-mutants.config.mjs';

const mutants = [...GATE_MUTANTS, ...RUNTIME_GATE_MUTANTS].flatMap((entry) => entry.mutants);

describe('gate mutant anchors', () => {
  it('match the current source', () => {
    const missing = mutants.filter((mutant) => {
      const source = readFileSync(resolve(process.cwd(), mutant.file), 'utf8');
      return [mutant.find, ...(mutant.alsoRemove ?? [])].some((anchor) => !source.includes(anchor));
    });
    expect(missing.map((mutant) => mutant.id)).toEqual([]);
  });
});
