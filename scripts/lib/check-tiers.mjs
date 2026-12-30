// Splits the verify:release chain into the tiers CI runs:
//   change   - on every pull request and every push to main
//   browser  - after merge, split across machines
//   nightly  - the mutation suite
// Every step belongs to exactly one tier, and a new step defaults to `change`.

const BROWSER_STEPS = ['npm run verify:badge-contrast'];
const NIGHTLY_STEPS = ['npm run verify:gates'];

// Measured seconds, used only to balance the shards. An unlisted step counts as DEFAULT_SECONDS.
const SECONDS = {
  'npm run verify:overlay-opacity-runtime': 250,
  'npm run verify:theme-geometry-runtime': 221,
  'npm run verify:focus-ring-preset-runtime': 219,
  'npm run verify:link-color-runtime': 218,
  'npm run verify:button-motion-runtime': 199,
  'npm run verify:button-variants-runtime': 163,
  'npm run verify:theme-trust-runtime': 150,
  'npm run verify:site-navigation-runtime': 141,
  'npm run verify:rendering-runtime': 125,
  'npm run verify:forced-colors-runtime': 97,
  'npm run verify:word-wrap-runtime': 64,
  'npm run verify:enlarged-text-runtime': 75,
};
const DEFAULT_SECONDS = 20;

export function releaseChain(packageJson) {
  return packageJson.scripts['verify:release'].split(' && ');
}

export function tierOf(step) {
  if (NIGHTLY_STEPS.includes(step)) return 'nightly';
  if (BROWSER_STEPS.includes(step) || /-runtime$/.test(step)) return 'browser';
  return 'change';
}

export function stepsOfTier(chain, tier) {
  return chain.filter((step) => tierOf(step) === tier);
}

/** Longest step first onto the lightest shard; each shard keeps chain order. */
export function shardSteps(steps, index, total) {
  const loads = Array.from({ length: total }, () => 0);
  const owner = new Map();
  const weight = (step) => SECONDS[step] ?? DEFAULT_SECONDS;
  for (const step of [...steps].sort((a, b) => weight(b) - weight(a))) {
    const lightest = loads.indexOf(Math.min(...loads));
    owner.set(step, lightest);
    loads[lightest] += weight(step);
  }
  return steps.filter((step) => owner.get(step) === index - 1);
}
