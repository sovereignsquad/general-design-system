// Closes the issues named on `Delivers #N` lines of commits that passed every check on main.

const DELIVERS_LINE = /^Delivers[ \t]+#\d+(?:(?:[ \t]*,[ \t]*(?:and[ \t]+)?|[ \t]+and[ \t]+|[ \t]+)#\d+)*[ \t]*\.?[ \t]*$/;

export function parseDelivers(message) {
  const numbers = String(message ?? '')
    .split(/\r?\n/)
    .filter((line) => DELIVERS_LINE.test(line))
    .flatMap((line) => [...line.matchAll(/#(\d+)/g)].map((match) => Number(match[1])));
  return [...new Set(numbers)].filter((number) => number > 0);
}

export const CLOSE_WORKFLOW = 'close-delivered-issues.yml';

/** The `run-name` of a closing run ends with the commit it processed. */
export const processedShas = (closeRuns) => new Set(
  closeRuns.filter((run) => run.conclusion === 'success').map((run) => run.display_title?.split(' ').at(-1)),
);

/**
 * The newest successful push run before `current` whose issues were closed without failure, so a
 * failed closing is read again. Without one, the oldest earlier success; null without either.
 */
export function baseRun(runs, current, processed) {
  const earlier = runs
    .filter((run) => run.conclusion === 'success' && run.event === 'push' && run.run_number < current.run_number)
    .sort((a, b) => b.run_number - a.run_number);
  return earlier.find((run) => processed.has(run.head_sha)) ?? earlier.at(-1) ?? null;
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
  const closeRuns = await request(`/actions/workflows/${CLOSE_WORKFLOW}/runs?status=success&per_page=100`)
    .catch((error) => {
      if (error.status === 404) return { workflow_runs: [] };
      throw error;
    });
  const base = baseRun(runs, run, processedShas(closeRuns.workflow_runs))?.head_sha ?? null;
  const deliveries = selectDeliveries(await commitsSince(request, base, run.head_sha));
  const closed = [];
  const skipped = [];
  const failures = [];
  for (const [number, sha] of deliveries) {
    try {
      const issue = await request(`/issues/${number}`).catch((error) => {
        if (error.status === 404 || error.status === 410) return null;
        throw error;
      });
      if (!issue) { skipped.push({ number, reason: 'not-found' }); continue; }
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
          await request(`/issues/${number}/labels/${encodeURIComponent(label)}`, { method: 'DELETE' })
            .catch((error) => { if (error.status !== 404) throw error; });
        }
        await request(`/issues/${number}`, { method: 'PATCH', body: { state: 'closed', state_reason: 'completed' } });
      }
      closed.push(number);
    } catch (error) {
      failures.push(`#${number}: ${error.message}`);
    }
  }
  return { base, closed, skipped, failures };
}
