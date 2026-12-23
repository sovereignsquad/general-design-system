// Runs one tier of the verify:release chain (scripts/lib/check-tiers.mjs).
//   node scripts/run-checks.mjs --tier change
//   node scripts/run-checks.mjs --tier browser [--shard 2/4]    (builds first)

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { releaseChain, shardSteps, stepsOfTier } from './lib/check-tiers.mjs';

const root = resolve(import.meta.dirname, '..');
const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at === -1 ? undefined : process.argv[at + 1];
};
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const tier = arg('--tier');
if (!['change', 'browser'].includes(tier)) fail('Usage: run-checks.mjs --tier change|browser [--shard k/n]');

let steps = stepsOfTier(releaseChain(JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))), tier);
const shard = arg('--shard');
if (shard) {
  const [index, total] = shard.split('/').map(Number);
  if (!(index >= 1 && index <= total)) fail(`Invalid --shard ${shard}`);
  steps = shardSteps(steps, index, total);
}
if (tier === 'browser') steps = ['npm run build', ...steps];

const seconds = (since) => `${Math.round((Date.now() - since) / 1000)}s`;
const started = Date.now();
for (const [at, step] of steps.entries()) {
  const stepStarted = Date.now();
  console.log(`\nchecks [${at + 1}/${steps.length}]: ${step}`);
  try {
    execFileSync('bash', ['-eo', 'pipefail', '-c', step], { cwd: root, stdio: 'inherit' });
  } catch {
    fail(`checks failed at: ${step} (after ${seconds(started)})`);
  }
  console.log(`checks [${at + 1}/${steps.length}]: passed in ${seconds(stepStarted)}`);
}
console.log(`\nchecks: ${tier} tier passed, ${steps.length} steps in ${seconds(started)}`);
