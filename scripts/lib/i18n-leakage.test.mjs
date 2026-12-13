import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isUntranslatableToken, measureCorpusLeakage } from './i18n-leakage.mjs';

const dirs = [];

function sitePacks(packs) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-leakage-'));
  dirs.push(dir);
  for (const [locale, values] of Object.entries(packs)) {
    const body = Object.entries(values).map(([key, value]) => `  "${key}": "${value}",`).join('\n');
    writeFileSync(join(dir, `${locale}.ts`), `export const generatedSitePhrases = {\n${body}\n} as const;\n`);
  }
  return dir;
}

function leakedIn(dir, locale) {
  return measureCorpusLeakage(dir, { referenceIsKey: true }).rows.find((row) => row.locale === locale).leakedKeys;
}

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

describe('measureCorpusLeakage without peer evidence (issue 1094)', () => {
  const prose = 'Import the stylesheet once in your app';
  const label = 'Sport marks';

  it('flags prose that every locale left in English', () => {
    const dir = sitePacks({ de: { [prose]: prose }, ja: { [prose]: prose } });
    expect(leakedIn(dir, 'de')).toEqual([prose]);
    expect(leakedIn(dir, 'ja')).toEqual([prose]);
  });

  it('flags a short English label in a non-Latin-script locale, not in a Latin-script one', () => {
    const dir = sitePacks({ de: { [label]: label }, ja: { [label]: label } });
    expect(leakedIn(dir, 'de')).toEqual([]);
    expect(leakedIn(dir, 'ja')).toEqual([label]);
  });

  it('does not flag a placeholder-only template', () => {
    const template = '{price}/{unit}';
    const dir = sitePacks({ ja: { [template]: template }, zh: { [template]: template } });
    expect(leakedIn(dir, 'ja')).toEqual([]);
  });

  it('does not flag a capitalised product term', () => {
    const term = 'GdsProvider';
    const dir = sitePacks({ ja: { [term]: term } });
    expect(leakedIn(dir, 'ja')).toEqual([]);
  });
});

describe('isUntranslatableToken', () => {
  it('treats an identifier list with a parenthetical note as code', () => {
    expect(isUntranslatableToken('GdsProvider, MantineProvider (optional)')).toBe(true);
  });

  it('still treats prose as translatable', () => {
    expect(isUntranslatableToken('Is the stylesheet loaded?')).toBe(false);
  });
});
