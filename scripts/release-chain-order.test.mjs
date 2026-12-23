import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const chain = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', 'package.json'), 'utf8')).scripts['verify:release'].split(' && ');
const at = (step) => {
  const index = chain.indexOf(step);
  expect(index, `${step} is in verify:release`).toBeGreaterThan(-1);
  return index;
};
const FAST = ['npm run lint', 'npm run test:run', 'npm run verify:references', 'npm run verify:site-claims', 'npm run verify:component-census', 'npm run verify:doc-counts', 'npm run verify:command-list', 'npm run audit:dependencies'];

describe('verify:release order (#1061)', () => {
  it('runs the fast checks after build and before the mutation suite', () => {
    for (const step of FAST) {
      expect(at(step)).toBeGreaterThan(at('npm run build'));
      expect(at(step)).toBeLessThan(at('npm run verify:gates'));
    }
  });

  it('runs every browser gate after the fast checks', () => {
    const lastFast = Math.max(...FAST.map(at));
    const runtime = chain.filter((step) => /-runtime$/.test(step));
    expect(runtime.length).toBeGreaterThan(0);
    for (const step of runtime) expect(at(step)).toBeGreaterThan(lastFast);
  });
});
