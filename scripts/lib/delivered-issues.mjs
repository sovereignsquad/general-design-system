// Closes the issues named on `Delivers #N` lines of commits that passed every check on main.

const DELIVERS_LINE = /^Delivers[ \t]+#\d+(?:(?:[ \t]*,[ \t]*(?:and[ \t]+)?|[ \t]+and[ \t]+|[ \t]+)#\d+)*[ \t]*\.?[ \t]*$/;

export function parseDelivers(message) {
  const numbers = String(message ?? '')
    .split(/\r?\n/)
    .filter((line) => DELIVERS_LINE.test(line))
    .flatMap((line) => [...line.matchAll(/#(\d+)/g)].map((match) => Number(match[1])));
  return [...new Set(numbers)].filter((number) => number > 0);
}

/** The newest successful push run before `current`, or null. */
export function previousSuccess(runs, current) {
  return runs
    .filter((run) => run.conclusion === 'success' && run.event === 'push' && run.run_number < current.run_number)
    .reduce((best, run) => (best && best.run_number > run.run_number ? best : run), null);
}

/** Maps each delivered issue to the newest commit naming it. `commits` is oldest first. */
export function selectDeliveries(commits) {
  const deliveries = new Map();
  for (const { sha, commit } of commits) {
    for (const number of parseDelivers(commit.message)) deliveries.set(number, sha);
  }
  return deliveries;
}

export const marker = (sha) => `<!-- gds-delivered:${sha} -->`;

/** `close` comments and closes, `finish` closes after an interrupted run, anything else is skipped. */
export function planAction(issue, comments, sha) {
  if (issue.pull_request) return 'pull-request';
  if (issue.state === 'closed') return 'already-closed';
  if (!comments.some((comment) => comment.body?.includes(marker(sha)))) return 'close';
  return issue.state_reason === 'reopened' ? 'reopened' : 'finish';
}

async function allPages(request, path, pick = (body) => body) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const batch = pick(await request(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`));
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

async function commitsSince(request, base, head) {
  if (!base) return [await request(`/commits/${head}`)];
  return allPages(request, `/compare/${base}...${head}`, (body) => body.commits);
}

/**
 * `request(path, init)` calls the repository REST API and throws an error carrying `status`.
 * `run` is the successful workflow run. Every issue is attempted; failures are returned.
 */
export async function closeDelivered({ request, run, dryRun = false }) {
  const { workflow_runs: runs } = await request(
    `/actions/workflows/${run.workflow_id}/runs?branch=main&event=push&status=success&per_page=100`,
  );
  const base = previousSuccess(runs, run)?.head_sha ?? null;
  const deliveries = selectDeliveries(await commitsSince(request, base, run.head_sha));
  const closed = [];
  const skipped = [];
  const failures = [];
  for (const [number, sha] of deliveries) {
    try {
      const issue = await request(`/issues/${number}`);
      const comments = issue.pull_request || issue.state === 'closed'
        ? []
        : await allPages(request, `/issues/${number}/comments`);
      const action = planAction(issue, comments, sha);
      if (action !== 'close' && action !== 'finish') { skipped.push({ number, reason: action }); continue; }
      if (!dryRun) {
        if (action === 'close') {
          const body = `${marker(sha)}\nDelivered by ${sha}. All checks on \`main\` passed: ${run.html_url}`;
          await request(`/issues/${number}/comments`, { method: 'POST', body: { body } });
        }
        for (const label of issue.labels.map((entry) => entry.name).filter((name) => name.startsWith('status:'))) {
          await request(`/issues/${number}/labels/${encodeURIComponent(label)}`, { method: 'DELETE' });
        }
        await request(`/issues/${number}`, { method: 'PATCH', body: { state: 'closed', state_reason: 'completed' } });
      }
      closed.push(number);
    } catch (error) {
      if (error.status === 404 || error.status === 410) skipped.push({ number, reason: 'not-found' });
      else failures.push(`#${number}: ${error.message}`);
    }
  }
  return { base, closed, skipped, failures };
}
