import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RUNTIME_GATE_MUTANTS } from './audit/gate-mutants.config.mjs';
import { parseShard, releaseChain, shardMutants, shardSteps, stepsOfTier, tierOf } from './lib/check-tiers.mjs';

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

  it('runs every browser-driven gate in a tier (#1366)', () => {
    const { scripts } = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', 'package.json'), 'utf8'));
    const gates = Object.keys(scripts).filter((name) => /^verify:.*-runtime$/.test(name));
    // It has no planted fault yet, which every gate of the chain needs.
    const outside = ['verify:stale-theme-values-runtime'];
    expect(gates.filter((name) => !chain.includes(`npm run ${name}`))).toEqual(outside);
  });

  it('shards every browser step once', () => {
    const browser = stepsOfTier(chain, 'browser');
    const shards = [1, 2, 3, 4].flatMap((index) => shardSteps(browser, index, 4));
    expect([...shards].sort()).toEqual([...browser].sort());
  });

  it('runs every runtime gate mutant in exactly one of the parts the nightly workflow starts', () => {
    const workflow = readFileSync(resolve(import.meta.dirname, '..', '.github/workflows/nightly.yml'), 'utf8');
    const parts = JSON.parse(/part: (\[[\d, ]+\])/.exec(workflow)[1]);
    const total = Number(/--shard \$\{\{ matrix\.part \}\}\/(\d+)/.exec(workflow)[1]);
    expect(parts).toEqual(Array.from({ length: total }, (_, index) => index + 1));
    const ids = (entries) => entries.flatMap((entry) => entry.mutants.map((mutant) => mutant.id)).sort();
    const shards = parts.map((index) => shardMutants(RUNTIME_GATE_MUTANTS, index, total));
    expect(shards.every((shard) => shard.length > 0)).toBe(true);
    expect(ids(shards.flat())).toEqual(ids(RUNTIME_GATE_MUTANTS));
  });

  it('refuses a shard that does not exist', () => {
    expect(parseShard('2/3')).toEqual({ index: 2, total: 3 });
    for (const shard of ['0/3', '4/3', '1', 'a/b', undefined]) expect(() => parseShard(shard)).toThrow(/Invalid --shard/);
  });
});
