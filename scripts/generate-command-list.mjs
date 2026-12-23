// Writes the README command list from scripts/script-descriptions.mjs.
// `--check` fails when the list is stale, when a description or the README names a script
// package.json does not define, or when a script in verify:release has no description.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readCounts } from './generate-doc-counts.mjs';
import { SCRIPT_DESCRIPTIONS } from './script-descriptions.mjs';

const root = resolve(import.meta.dirname, '..');
const START = '<!-- gds:commands:start -->';
const END = '<!-- gds:commands:end -->';

export function renderList(descriptions, counts) {
  return Object.entries(descriptions)
    .map(([name, text]) => {
      const filled = text.replaceAll('{packages-word}', `<!-- gds:count:packages-word -->${counts['packages-word']}<!-- /gds:count -->`);
      return `- \`npm run ${name}\` — ${filled}`;
    })
    .join('\n');
}

export function renderReadme(readme, list) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end < start) throw new Error(`README.md is missing the ${START} / ${END} markers`);
  return `${readme.slice(0, start + START.length)}\n${list}\n${readme.slice(end)}`;
}

export function findProblems({ readme, scripts, descriptions }) {
  const problems = [];
  for (const name of Object.keys(descriptions)) {
    if (!(name in scripts)) problems.push(`scripts/script-descriptions.mjs describes "${name}", which package.json does not define`);
  }
  for (const [, name] of readme.matchAll(/npm run ([a-z0-9][\w:.-]*[a-z0-9])/gi)) {
    if (!(name in scripts)) problems.push(`README.md names "npm run ${name}", which package.json does not define`);
  }
  for (const [, name] of (scripts['verify:release'] ?? '').matchAll(/npm run ([\w:.-]+)/g)) {
    if (!(name in descriptions)) problems.push(`"${name}" runs in verify:release and has no description in scripts/script-descriptions.mjs`);
  }
  return [...new Set(problems)];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const path = resolve(root, 'README.md');
  const before = readFileSync(path, 'utf8');
  const { scripts } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const after = renderReadme(before, renderList(SCRIPT_DESCRIPTIONS, readCounts()));
  const problems = findProblems({ readme: after, scripts, descriptions: SCRIPT_DESCRIPTIONS });
  if (after !== before && check) problems.push('README.md command list is stale (run node scripts/generate-command-list.mjs)');
  if (problems.length) {
    console.error(`Command list check failed:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    process.exit(1);
  }
  if (after !== before) writeFileSync(path, after);
  console.log(`Command list is current: ${Object.keys(SCRIPT_DESCRIPTIONS).length} scripts described.`);
}
