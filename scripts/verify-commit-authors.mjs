// Fails when a commit reachable from HEAD has an AI tool as author or committer, or carries AI
// attribution in its message (a Co-Authored-By trailer, a session link). The commit-msg hook
// stops these at commit time; this gate also catches a commit made with --no-verify.
// In a shallow clone (CI's default checkout) it checks the commits that are present.
//
// Usage: node scripts/verify-commit-authors.mjs [revision]   (default HEAD)

import { execFileSync } from 'node:child_process';
import { aiAttributionLines, isAiIdentity } from './lib/commit-identity.mjs';

const revision = process.argv[2] ?? 'HEAD';
const SEP = '\u001e';
const log = execFileSync('git', ['log', revision, `--format=%H%x1f%an <%ae>%x1f%cn <%ce>%x1f%B${SEP}`], { encoding: 'utf8', maxBuffer: 1 << 28 });

const problems = [];
let checked = 0;
for (const record of log.split(SEP)) {
  if (!record.trim()) continue;
  const [hash, author, committer, message] = record.replace(/^\n/, '').split('\u001f');
  checked += 1;
  const subject = message.split('\n')[0];
  if (isAiIdentity(author)) problems.push(`${hash.slice(0, 7)} author is ${author} (${subject})`);
  if (isAiIdentity(committer)) problems.push(`${hash.slice(0, 7)} committer is ${committer} (${subject})`);
  for (const line of aiAttributionLines(message)) problems.push(`${hash.slice(0, 7)} message carries "${line.trim()}" (${subject})`);
}

if (problems.length > 0) {
  console.error(`Commit author check failed (${problems.length}):`);
  for (const p of problems) console.error(`- ${p}`);
  console.error('Rewrite these commits with the maintainer identity and without AI attribution before they reach main.');
  process.exit(1);
}
console.log(`Commit author check passed: ${checked} commit(s) reachable from ${revision}; no AI author, committer or attribution.`);
