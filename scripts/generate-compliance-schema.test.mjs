import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SOURCE, TARGET, hasDrifted } from './generate-compliance-schema.mjs';

let dir;
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

describe('packaged adoption schema', () => {
  it('matches schemas/', () => {
    expect(hasDrifted(SOURCE, TARGET)).toBe(false);
  });

  it('fails the drift check once edited', () => {
    dir = mkdtempSync(join(tmpdir(), 'gds-schema-'));
    const copy = join(dir, 'schema.json');
    writeFileSync(copy, readFileSync(SOURCE, 'utf8').replace('GDS Adoption Manifest', 'Edited'));

    expect(hasDrifted(SOURCE, copy)).toBe(true);
    expect(hasDrifted(SOURCE, join(dir, 'absent.json'))).toBe(true);
  });
});
