// Rejects a commit whose author or committer is an AI tool, or whose message attributes it to one.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { aiAttributionLines, isAiIdentity } from '../lib/commit-identity.mjs';

const ident = (kind) => execFileSync('git', ['var', kind], { encoding: 'utf8' }).replace(/\s+\d+\s+[+-]\d{4}\s*$/, '').trim();
const problems = [];
for (const [label, kind] of [['author', 'GIT_AUTHOR_IDENT'], ['committer', 'GIT_COMMITTER_IDENT']]) {
  const who = ident(kind);
  if (isAiIdentity(who)) problems.push(`${label} is ${who}; set git config user.name and user.email to the maintainer.`);
}
const message = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => !l.startsWith('#')).join('\n');
for (const line of aiAttributionLines(message)) problems.push(`message carries "${line.trim()}"; remove it.`);

if (problems.length > 0) {
  console.error('commit rejected:');
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
