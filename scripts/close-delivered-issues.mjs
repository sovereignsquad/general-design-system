// Usage: node scripts/close-delivered-issues.mjs [--dry-run] [--run <id>]
// Needs GH_TOKEN with contents: read, actions: read and issues: write, and the id of a successful
// GDS Quality push run on main in RUN_ID or --run. Writes `closed=<numbers>` to $GITHUB_OUTPUT and
// a report to $GITHUB_STEP_SUMMARY when set.

import { appendFileSync } from 'node:fs';
import { OWNER, REPO } from './board-labels.config.mjs';
import { closeDelivered } from './lib/delivered-issues.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const runId = args.includes('--run') ? args[args.indexOf('--run') + 1] : process.env.RUN_ID;
const token = process.env.GH_TOKEN;
if (!token || !/^\d+$/.test(runId ?? '')) {
  console.error('GH_TOKEN and a numeric run id (RUN_ID or --run) are required.');
  process.exit(1);
}

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(`${method} ${path} → ${response.status}: ${json.message}`), { status: response.status });
  }
  return json;
}

const run = await request(`/actions/runs/${runId}`);
if (run.event !== 'push' || run.head_branch !== 'main' || run.conclusion !== 'success') {
  console.error(`Run ${runId} is not a successful push run on main.`);
  process.exit(1);
}

const { base, closed, skipped, failures } = await closeDelivered({ request, run, dryRun });
const summary = [
  '## Delivered issues',
  '',
  `Commits: ${base ? `${base.slice(0, 8)}...` : ''}${run.head_sha.slice(0, 8)}${dryRun ? ' (dry run, nothing written)' : ''}`,
  `${dryRun ? 'Would close' : 'Closed'}: ${closed.map((number) => `#${number}`).join(', ') || 'none'}`,
  ...skipped.map(({ number, reason }) => `Skipped #${number}: ${reason}`),
  ...failures.map((failure) => `Failed ${failure}`),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
if (process.env.GITHUB_OUTPUT && !dryRun) appendFileSync(process.env.GITHUB_OUTPUT, `closed=${closed.join(' ')}\n`);
process.exit(failures.length ? 1 : 0);
