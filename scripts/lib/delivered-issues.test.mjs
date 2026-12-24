import { describe, expect, it } from 'vitest';
import { baseRun, closeDelivered, marker, parseDelivers, planAction, processedShas, selectDeliveries } from './delivered-issues.mjs';

const commit = (sha, message) => ({ sha, commit: { message } });
const run = (run_number, head_sha, conclusion = 'success', event = 'push') => ({ run_number, head_sha, conclusion, event });

describe('parseDelivers', () => {
  it('reads one or several numbers from a Delivers line', () => {
    expect(parseDelivers('Title\n\nDelivers #1.')).toEqual([1]);
    expect(parseDelivers('Delivers #1, #2 and #3\r\nDelivers #2 #4, and #5')).toEqual([1, 2, 3, 4, 5]);
  });

  it('ignores references, prose, quotes and partial lines', () => {
    for (const message of [
      'Refs #1',
      'Fixes #1',
      'This delivers #1',
      'delivers #1',
      '> Delivers #1',
      '    Delivers #1',
      'Delivers #1 partially',
      'Delivers #1, refs #2',
      'Delivers 1',
      'Delivers #0',
      '',
    ]) expect(parseDelivers(message)).toEqual([]);
  });
});

const closing = (sha, conclusion = 'success') => ({ conclusion, display_title: `Delivered issues for ${sha}` });

describe('baseRun', () => {
  const runs = [run(9, 'later'), run(7, 'failed', 'failure'), run(6, 'pr', 'success', 'pull_request'), run(3, 'old'), run(5, 'unclosed')];

  it('takes the newest earlier success whose issues were closed', () => {
    const processed = processedShas([closing('old'), closing('unclosed', 'failure')]);
    expect(baseRun(runs, run(8, 'head'), processed).head_sha).toBe('old');
  });

  it('takes the oldest earlier success when none was processed', () => {
    expect(baseRun(runs, run(8, 'head'), new Set()).head_sha).toBe('old');
    expect(baseRun(runs, run(1, 'first'), new Set())).toBeNull();
  });
});

describe('selectDeliveries', () => {
  it('keeps one entry per issue, on the newest commit naming it', () => {
    const deliveries = selectDeliveries([commit('a', 'Delivers #1'), commit('b', 'Refs #2'), commit('c', 'Delivers #1, #3')]);
    expect([...deliveries]).toEqual([[1, 'c'], [3, 'c']]);
  });
});

describe('planAction', () => {
  const noted = [{ body: `${marker('a')}\nDelivered` }];

  it('never closes twice', () => {
    expect(planAction({ state: 'open' }, [], 'a')).toBe('close');
    expect(planAction({ state: 'closed' }, [], 'a')).toBe('already-closed');
    expect(planAction({ state: 'open', state_reason: 'reopened' }, noted, 'a')).toBe('reopened');
    expect(planAction({ state: 'open', state_reason: null }, noted, 'a')).toBe('finish');
    expect(planAction({ state: 'open', pull_request: {} }, [], 'a')).toBe('pull-request');
  });
});

describe('closeDelivered', () => {
  function api(routes) {
    const writes = [];
    const request = async (path, { method = 'GET', body } = {}) => {
      if (method !== 'GET') { writes.push([method, path, body]); return {}; }
      const key = Object.keys(routes).find((prefix) => path.split('?')[0] === prefix);
      if (!key) throw Object.assign(new Error('Not Found'), { status: 404 });
      return routes[key];
    };
    return { request, writes };
  }
  const closeRuns = '/actions/workflows/close-delivered-issues.yml/runs';
  const current = { ...run(8, 'head'), workflow_id: 4, html_url: 'https://example.test/run/8' };

  it('closes issues delivered since the last success, including a failed commit', async () => {
    const { request, writes } = api({
      '/actions/workflows/4/runs': { workflow_runs: [current, run(7, 'red', 'failure'), run(6, 'base')] },
      [closeRuns]: { workflow_runs: [closing('base')] },
      '/compare/base...head': { commits: [commit('red', 'Delivers #1'), commit('head', 'Delivers #2, #99\nRefs #3')] },
      '/issues/1': { state: 'open', labels: [{ name: 'status: in review' }, { name: 'area: docs' }] },
      '/issues/1/comments': [],
      '/issues/2': { state: 'closed', labels: [] },
    });
    const result = await closeDelivered({ request, run: current });
    expect(result).toEqual({
      base: 'base',
      closed: [1],
      skipped: [{ number: 2, reason: 'already-closed' }, { number: 99, reason: 'not-found' }],
      failures: [],
    });
    expect(writes).toEqual([
      ['POST', '/issues/1/comments', { body: `${marker('red')}\nDelivered by red. All checks on \`main\` passed: https://example.test/run/8` }],
      ['DELETE', '/issues/1/labels/status%3A%20in%20review', undefined],
      ['PATCH', '/issues/1', { state: 'closed', state_reason: 'completed' }],
    ]);
  });

  it('reads only the head commit without an earlier success, and writes nothing in a dry run', async () => {
    const { request, writes } = api({
      '/actions/workflows/4/runs': { workflow_runs: [current] },
      '/commits/head': commit('head', 'Delivers #1'),
      '/issues/1': { state: 'open', labels: [] },
      '/issues/1/comments': [],
    });
    expect((await closeDelivered({ request, run: current, dryRun: true })).closed).toEqual([1]);
    expect(writes).toEqual([]);
  });

  it('reads a delivery again after its write failed, although a later push succeeded', async () => {
    const issue = { state: 'open', labels: [] };
    const routes = {
      '/actions/workflows/4/runs': { workflow_runs: [current, run(7, 'b'), run(6, 'a')] },
      [closeRuns]: { workflow_runs: [closing('a'), closing('b', 'failure')] },
      '/compare/a...head': { commits: [commit('b', 'Delivers #42'), commit('head', 'Refs #3')] },
      '/issues/42': issue,
      '/issues/42/comments': [],
    };
    const failing = api(routes);
    const unavailable = async (path, options) => {
      if (options?.method === 'POST') throw Object.assign(new Error('unavailable'), { status: 503 });
      return failing.request(path, options);
    };
    expect((await closeDelivered({ request: unavailable, run: current })).failures).toEqual(['#42: unavailable']);
    expect((await closeDelivered({ request: api(routes).request, run: current })).closed).toEqual([42]);
  });
});
