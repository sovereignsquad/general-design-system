import { describe, expect, it } from 'vitest';
import { classifyOpenIssues } from './audit-issue-board.mjs';

const issue = (number, labels, extra = {}) => ({ number, title: `Issue ${number}`, labels, ...extra });

describe('issue-board audit classification (#1053)', () => {
  it('accepts an issue with exactly one known status label', () => {
    const result = classifyOpenIssues([issue(1, ['status: ready', 'priority: p1'])]);
    expect(result.rows).toHaveLength(1);
    expect(result.missing).toHaveLength(0);
    expect(result.ambiguous).toHaveLength(0);
    expect(result.unknown).toHaveLength(0);
  });

  it('reports an issue with no status label', () => {
    expect(classifyOpenIssues([issue(2, ['area: docs'])]).missing.map((row) => row.number)).toEqual([2]);
  });

  it('reports an issue with more than one status label', () => {
    const result = classifyOpenIssues([issue(3, ['status: ready', 'status: blocked'])]);
    expect(result.ambiguous.map((row) => row.number)).toEqual([3]);
  });

  it('reports a status label outside the taxonomy', () => {
    expect(classifyOpenIssues([issue(4, ['status: done'])]).unknown.map((row) => row.number)).toEqual([4]);
  });

  it('leaves out pull requests, which the REST issues listing includes', () => {
    const result = classifyOpenIssues([issue(5, [], { pull_request: true }), issue(6, ['status: backlog'])]);
    expect(result.rows.map((row) => row.number)).toEqual([6]);
    expect(result.missing).toHaveLength(0);
  });

  it('reads label objects as well as label names', () => {
    expect(classifyOpenIssues([issue(7, [{ name: 'status: roadmap' }])]).missing).toHaveLength(0);
  });
});
