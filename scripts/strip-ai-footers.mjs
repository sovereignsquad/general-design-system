// Removes AI attribution footers (scripts/lib/ai-footer.mjs) from this repository's issue and
// pull request text. Needs GH_TOKEN with issues: write and pull-requests: write.
//
// One item: in a workflow triggered by an item event, the text that event created or edited
// (scripts/lib/ai-footer-target.mjs), or from the command line:
//   --comment <id>          issue or pull request conversation comment
//   --issue <number>        issue or pull request body
//   --review-comment <id>   pull request review (diff) comment
//   --review <pr>:<id>      pull request review body
// Otherwise: sweeps every issue and pull request body, conversation comment and review comment.
// --dry-run reports without writing. Every edit is read back; a mismatch or failed edit exits 1.
// Writes a Markdown report to $GITHUB_STEP_SUMMARY when set.

import { appendFileSync, readFileSync } from 'node:fs';
import { OWNER, REPO } from './board-labels.config.mjs';
import { stripAiFooter } from './lib/ai-footer.mjs';
import { targetFromEvent } from './lib/ai-footer-target.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const token = process.env.GH_TOKEN;
if (!token) {
  console.error('GH_TOKEN is not set.');
  process.exit(1);
}

const base = `https://api.github.com/repos/${OWNER}/${REPO}`;

async function request(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...init.headers },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${url} → ${response.status}: ${body.message ?? JSON.stringify(body)}`);
  return body;
}

async function* pages(path) {
  for (let page = 1; ; page += 1) {
    const batch = await request(`${base}${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    yield* batch;
    if (batch.length < 100) return;
  }
}

/** An editable text: where it is read and written, and how it is named in the report. */
const kinds = {
  comment: (id) => ({ url: `${base}/issues/comments/${id}`, method: 'PATCH', label: `comment ${id}` }),
  issue: (number) => ({ url: `${base}/issues/${number}`, method: 'PATCH', label: `#${number} body` }),
  reviewComment: (id) => ({ url: `${base}/pulls/comments/${id}`, method: 'PATCH', label: `review comment ${id}` }),
  review: (pr, id) => ({ url: `${base}/pulls/${pr}/reviews/${id}`, method: 'PUT', label: `#${pr} review ${id}` }),
};

let scanned = 0;
const edited = [];
const failures = [];

async function clean(target, body) {
  scanned += 1;
  const cleaned = stripAiFooter(body ?? '');
  if (cleaned === (body ?? '')) return;
  if (cleaned.trim() === '') { failures.push(`${target.label}: would be empty; left as it is`); return; }
  if (dryRun) { edited.push(target.label); return; }
  try {
    await request(target.url, { method: target.method, body: JSON.stringify({ body: cleaned }) });
    const after = await request(target.url);
    if ((after.body ?? '') !== cleaned) failures.push(`${target.label}: read back differs from the cleaned text`);
    else edited.push(target.label);
  } catch (error) {
    failures.push(`${target.label}: ${error.message}`);
  }
}

async function cleanOne(target) {
  const item = await request(target.url);
  await clean(target, item.body);
}

const event = process.env.GITHUB_EVENT_PATH
  ? targetFromEvent(process.env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')))
  : null;
const comment = option('--comment') ?? event?.comment;
const issue = option('--issue') ?? event?.issue;
const reviewComment = option('--review-comment') ?? event?.reviewComment;
const review = option('--review') ?? (event?.review ? `${event.review.pr}:${event.review.id}` : undefined);
let scope;
if (comment) { scope = `comment ${comment}`; await cleanOne(kinds.comment(comment)); }
else if (issue) { scope = `#${issue} body`; await cleanOne(kinds.issue(issue)); }
else if (reviewComment) { scope = `review comment ${reviewComment}`; await cleanOne(kinds.reviewComment(reviewComment)); }
else if (review) {
  const [pr, id] = review.split(':');
  scope = `#${pr} review ${id}`;
  await cleanOne(kinds.review(pr, id));
} else {
  scope = 'every issue and pull request body, conversation comment and review comment';
  for await (const item of pages('/issues?state=all')) await clean(kinds.issue(item.number), item.body);
  for await (const item of pages('/issues/comments?sort=created&direction=asc')) await clean(kinds.comment(item.id), item.body);
  for await (const item of pages('/pulls/comments?sort=created&direction=asc')) await clean(kinds.reviewComment(item.id), item.body);
}

const summary = [
  '## AI footer cleanup',
  '',
  `${dryRun ? 'Dry run (nothing written)' : 'Edited'}: ${edited.length} of ${scanned} text(s)${dryRun ? ' would change' : ''}; scope: ${scope}.`,
  failures.length ? `\n**${failures.length} problem(s):**\n${failures.map((f) => `- ${f}`).join('\n')}` : '',
  edited.length ? `\n<details><summary>Changed (${edited.length})</summary>\n\n${edited.map((e) => `- ${e}`).join('\n')}\n</details>` : '',
].filter(Boolean).join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
process.exit(failures.length ? 1 : 0);
