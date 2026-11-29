// Removes AI attribution footers (scripts/lib/ai-footer.mjs) from every issue and pull request
// comment in this repository. Needs GH_TOKEN with issues: write and pull-requests: write.
// Usage: node scripts/strip-ai-footers.mjs [--dry-run]
// Exits 1 when any edit fails or an edited comment does not read back without its footer.
// Writes a Markdown report to $GITHUB_STEP_SUMMARY when set.

import { appendFileSync } from 'node:fs';
import { OWNER, REPO } from './board-labels.config.mjs';
import { stripAiFooter } from './lib/ai-footer.mjs';

const dryRun = process.argv.includes('--dry-run');
const token = process.env.GH_TOKEN;
if (!token) {
  console.error('GH_TOKEN is not set.');
  process.exit(1);
}

async function request(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...init.headers },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${url} → ${response.status}: ${body.message ?? JSON.stringify(body)}`);
  return body;
}

const base = `https://api.github.com/repos/${OWNER}/${REPO}`;
let scanned = 0;
const edited = [];
const failures = [];
for (let page = 1; ; page += 1) {
  const comments = await request(`${base}/issues/comments?per_page=100&page=${page}&sort=created&direction=asc`);
  for (const comment of comments) {
    scanned += 1;
    const cleaned = stripAiFooter(comment.body);
    if (cleaned === comment.body) continue;
    const number = comment.issue_url.split('/').pop();
    const ref = `#${number} comment ${comment.id}`;
    if (cleaned.trim() === '') { failures.push(`${ref}: would be empty; left as it is`); continue; }
    if (dryRun) { edited.push(ref); continue; }
    try {
      await request(`${base}/issues/comments/${comment.id}`, { method: 'PATCH', body: JSON.stringify({ body: cleaned }) });
      const after = await request(`${base}/issues/comments/${comment.id}`);
      if (after.body !== cleaned) failures.push(`${ref}: read back differs from the cleaned text`);
      else edited.push(ref);
    } catch (error) {
      failures.push(`${ref}: ${error.message}`);
    }
  }
  if (comments.length < 100) break;
}

const summary = [
  '## AI footer cleanup',
  '',
  `${dryRun ? 'Dry run (nothing written)' : 'Edited'}: ${edited.length} of ${scanned} comments${dryRun ? ' would change' : ''}.`,
  failures.length ? `\n**${failures.length} problem(s):**\n${failures.map((f) => `- ${f}`).join('\n')}` : '',
  edited.length ? `\n<details><summary>Comments (${edited.length})</summary>\n\n${edited.map((e) => `- ${e}`).join('\n')}\n</details>` : '',
].filter(Boolean).join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
process.exit(failures.length ? 1 : 0);
