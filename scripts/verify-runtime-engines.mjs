import { spawnSync } from 'node:child_process';
import { RUNTIME_ENGINE_GATES, selectedRuntimeEngine } from './lib/playwright-engine.mjs';

// Runs the runtime gates listed in RUNTIME_ENGINE_GATES in the engine named by GDS_RUNTIME_ENGINE
// (firefox or webkit in CI). Each gate runs unchanged; scripts/lib/playwright-engine.mjs drives the
// engine. GDS_GATES_ONLY limits the run to a comma-separated subset.

const engine = selectedRuntimeEngine();
if (!engine) {
  console.error('Set GDS_RUNTIME_ENGINE to chromium, firefox or webkit.');
  process.exit(1);
}

const only = (process.env.GDS_GATES_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const gates = only.length ? RUNTIME_ENGINE_GATES.filter((gate) => only.includes(gate)) : RUNTIME_ENGINE_GATES;
if (gates.length === 0) {
  console.error(`No gates selected${only.length ? ` by GDS_GATES_ONLY=${only.join(',')}` : ''}; refusing to pass vacuously.`);
  process.exit(1);
}

const results = [];
for (const gate of gates) {
  const started = Date.now();
  console.log(`\n=== ${gate} (${engine})`);
  const run = spawnSync('npm', ['run', gate], { stdio: 'inherit', env: process.env });
  results.push({ gate, status: run.status === 0 ? 'pass' : 'fail', seconds: Math.round((Date.now() - started) / 1000) });
}

console.log(`\nRuntime gates in ${engine}:`);
for (const { gate, status, seconds } of results) console.log(`  ${status.toUpperCase().padEnd(4)} ${gate} (${seconds}s)`);
const failed = results.filter((result) => result.status === 'fail');
if (failed.length) {
  console.error(`\n${failed.length} of ${results.length} runtime gates failed in ${engine}.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} runtime gates passed in ${engine}.`);
