// Mirrors this repository's issues into the org Projects v2 board (Project 11). Issues are the
// source of truth: Status comes from the `status:` label or the close reason, Execution Sequence
// (HVB) and Dependency Signal from `HVB:` and `Depends on:` lines in the issue body (see
// scripts/lib/project-board-map.mjs). Adds open issues missing from the board; updates closed
// issues only when they are already on it. Never removes items, never clears a field the issue
// does not declare, and never touches items from other repositories.
//
// Needs GH_TOKEN with Organization projects: read and write (the board App's installation token).
// Usage: node scripts/sync-project-board.mjs [--dry-run] [--issue <number>]
// Exits 1 when a required Status option is missing or any write fails. Writes a Markdown report
// to $GITHUB_STEP_SUMMARY when set.

import { appendFileSync } from 'node:fs';
import { OWNER, REPO } from './board-labels.config.mjs';
import {
  DEPENDENCY_FIELD, HVB_FIELD, REQUIRED_COLUMNS, STATUS_FIELD, bodyFields, desiredColumn,
} from './lib/project-board-map.mjs';

const PROJECT_NUMBER = Number(process.env.GDS_PROJECT_NUMBER ?? 11);
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const issueArg = args.includes('--issue') ? Number(args[args.indexOf('--issue') + 1]) : null;
const token = process.env.GH_TOKEN;
if (!token) {
  console.error('GH_TOKEN is not set; it must be a token with Organization projects: read and write.');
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

async function graphql(query, variables) {
  const body = await request('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body.data;
}

async function loadIssues() {
  const toIssue = (i) => ({
    number: i.number, nodeId: i.node_id, title: i.title, state: i.state, stateReason: i.state_reason,
    labels: i.labels.map((l) => (typeof l === 'string' ? l : l.name)), body: i.body,
  });
  if (issueArg) {
    const issue = await request(`https://api.github.com/repos/${OWNER}/${REPO}/issues/${issueArg}`);
    return issue.pull_request ? [] : [toIssue(issue)];
  }
  const issues = [];
  for (let page = 1; ; page += 1) {
    const batch = await request(`https://api.github.com/repos/${OWNER}/${REPO}/issues?state=all&per_page=100&page=${page}`);
    issues.push(...batch.filter((i) => !i.pull_request).map(toIssue));
    if (batch.length < 100) return issues;
  }
}

const PROJECT_QUERY = `query($owner: String!, $number: Int!, $after: String) {
  organization(login: $owner) {
    projectV2(number: $number) {
      id
      fields(first: 50) { nodes {
        ... on ProjectV2FieldCommon { id name dataType }
        ... on ProjectV2SingleSelectField { options { id name } }
      } }
      items(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          content { ... on Issue { number repository { nameWithOwner } } }
          fieldValues(first: 30) { nodes {
            ... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2FieldCommon { name } } }
            ... on ProjectV2ItemFieldNumberValue { number field { ... on ProjectV2FieldCommon { name } } }
            ... on ProjectV2ItemFieldTextValue { text field { ... on ProjectV2FieldCommon { name } } }
          } }
        }
      }
    }
  }
}`;

async function loadProject() {
  let after = null;
  let project = null;
  const items = new Map();
  do {
    const data = await graphql(PROJECT_QUERY, { owner: OWNER, number: PROJECT_NUMBER, after });
    const page = data.organization?.projectV2;
    if (!page) throw new Error(`Project ${PROJECT_NUMBER} of ${OWNER} is not readable with this token.`);
    project ??= { id: page.id, fields: new Map(page.fields.nodes.filter((f) => f.name).map((f) => [f.name, f])) };
    for (const node of page.items.nodes) {
      if (node.content?.repository?.nameWithOwner !== `${OWNER}/${REPO}`) continue;
      const values = {};
      for (const v of node.fieldValues.nodes) {
        if (v.field?.name) values[v.field.name] = v.name ?? v.number ?? v.text;
      }
      items.set(node.content.number, { id: node.id, values });
    }
    after = page.items.pageInfo.hasNextPage ? page.items.pageInfo.endCursor : null;
  } while (after);
  return { ...project, items };
}

const report = [];
const failures = [];
const log = (line) => { report.push(line); console.log(line); };

const [issues, project] = await Promise.all([loadIssues(), loadProject()]);
const statusField = project.fields.get(STATUS_FIELD);
const hvbField = project.fields.get(HVB_FIELD);
const dependencyField = project.fields.get(DEPENDENCY_FIELD);
const optionId = new Map((statusField?.options ?? []).map((o) => [o.name, o.id]));
const missingColumns = REQUIRED_COLUMNS.filter((name) => !optionId.has(name));
const missingFields = [[STATUS_FIELD, statusField], [HVB_FIELD, hvbField], [DEPENDENCY_FIELD, dependencyField]].filter(([, f]) => !f).map(([n]) => n);
if (missingFields.length || missingColumns.length) {
  if (missingFields.length) console.error(`Project ${PROJECT_NUMBER} has no field named: ${missingFields.join(', ')}.`);
  if (missingColumns.length) console.error(`The ${STATUS_FIELD} field has no option named: ${missingColumns.join(', ')}. Add it on the board; option names must match exactly.`);
  if (missingFields.length || !dryRun) process.exit(1);
}

const setValue = (itemId, fieldId, value) => graphql(
  `mutation($project: ID!, $item: ID!, $field: ID!, $value: ProjectV2FieldValue!) {
    updateProjectV2ItemFieldValue(input: { projectId: $project, itemId: $item, fieldId: $field, value: $value }) { projectV2Item { id } }
  }`,
  { project: project.id, item: itemId, field: fieldId, value },
);

const counts = { added: 0, updated: 0, unchanged: 0, unmapped: 0 };
const unmapped = [];
const moved = [];
for (const issue of issues.sort((a, b) => a.number - b.number)) {
  const column = desiredColumn(issue);
  const { hvb, dependency } = bodyFields(issue.body);
  let item = project.items.get(issue.number);
  if (!item && issue.state === 'closed') { counts.unchanged += 1; continue; }
  const changes = [];
  if (!item) changes.push('add to board');
  const current = item?.values ?? {};
  if (column && current[STATUS_FIELD] !== column) changes.push(`${STATUS_FIELD}: ${current[STATUS_FIELD] ?? '(none)'} → ${column}`);
  if (hvb !== undefined && current[HVB_FIELD] !== hvb) changes.push(`HVB: ${current[HVB_FIELD] ?? '(none)'} → ${hvb}`);
  if (dependency !== undefined && current[DEPENDENCY_FIELD] !== dependency) changes.push(`${DEPENDENCY_FIELD} → "${dependency}"`);
  if (!column && issue.state === 'open') { counts.unmapped += 1; unmapped.push(issue.number); }
  if (changes.length === 0) { counts.unchanged += 1; continue; }

  log(`- #${issue.number} ${changes.join('; ')}`);
  if (item && column && current[STATUS_FIELD] && current[STATUS_FIELD] !== column) {
    moved.push(`#${issue.number} ${current[STATUS_FIELD]} → ${column}`);
  }
  if (dryRun) { counts[item ? 'updated' : 'added'] += 1; continue; }
  try {
    if (!item) {
      const added = await graphql(
        'mutation($project: ID!, $content: ID!) { addProjectV2ItemById(input: { projectId: $project, contentId: $content }) { item { id } } }',
        { project: project.id, content: issue.nodeId },
      );
      item = { id: added.addProjectV2ItemById.item.id, values: {} };
      counts.added += 1;
    } else {
      counts.updated += 1;
    }
    if (column && item.values[STATUS_FIELD] !== column) await setValue(item.id, statusField.id, { singleSelectOptionId: optionId.get(column) });
    if (hvb !== undefined && item.values[HVB_FIELD] !== hvb) await setValue(item.id, hvbField.id, { number: hvb });
    if (dependency !== undefined && item.values[DEPENDENCY_FIELD] !== dependency) await setValue(item.id, dependencyField.id, { text: dependency });
  } catch (error) {
    failures.push(`#${issue.number}: ${error.message}`);
  }
}

const mode = dryRun ? 'Dry run (nothing written)' : 'Synced';
const scope = issueArg ? `issue #${issueArg}` : `${issues.length} issues`;
const summary = [
  `## Project ${PROJECT_NUMBER} board sync`,
  '',
  `${mode}: ${scope}. Added ${counts.added}, updated ${counts.updated}, unchanged ${counts.unchanged}.`,
  moved.length ? `\nCards already on the board that change column (${moved.length}):\n${moved.map((m) => `- ${m}`).join('\n')}` : '',
  unmapped.length ? `\nOpen issues without exactly one status label, left as they are: ${unmapped.map((n) => `#${n}`).join(', ')}.` : '',
  failures.length ? `\n**${failures.length} write(s) failed:**\n${failures.map((f) => `- ${f}`).join('\n')}` : '',
].filter(Boolean).join('\n');
const details = report.length ? `\n<details><summary>All changes (${report.length})</summary>\n\n${report.join('\n')}\n</details>\n` : '';
console.log(`\n${summary}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n${details}`);
process.exit(failures.length ? 1 : 0);
