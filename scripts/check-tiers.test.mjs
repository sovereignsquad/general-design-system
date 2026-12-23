import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { releaseChain, shardSteps, stepsOfTier, tierOf } from './lib/check-tiers.mjs';

const chain = releaseChain(JSON.parse(readFileSync(resolve(import.meta.dirname, '..', 'package.json'), 'utf8')));

describe('check tiers (#1118)', () => {
  it('puts every verify:release step in exactly one tier', () => {
    const tiers = ['change', 'browser', 'nightly'].flatMap((tier) => stepsOfTier(chain, tier));
    expect([...tiers].sort()).toEqual([...chain].sort());
  });

  it('keeps browser gates and the mutation suite out of the per-change tier', () => {
    const change = stepsOfTier(chain, 'change');
    expect(change).toContain('npm run test:run');
    expect(change).not.toContain('npm run verify:gates');
    expect(change.some((step) => /-runtime$/.test(step))).toBe(false);
    expect(tierOf('npm run verify:badge-contrast')).toBe('browser');
  });

  it('shards every browser step once', () => {
    const browser = stepsOfTier(chain, 'browser');
    const shards = [1, 2, 3, 4].flatMap((index) => shardSteps(browser, index, 4));
    expect([...shards].sort()).toEqual([...browser].sort());
  });
});
