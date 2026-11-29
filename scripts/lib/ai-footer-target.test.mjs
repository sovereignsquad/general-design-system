import { describe, expect, it } from 'vitest';
import { targetFromEvent } from './ai-footer-target.mjs';

describe('targetFromEvent', () => {
  it('maps each item event to the one text it created or edited', () => {
    expect(targetFromEvent('issue_comment', { comment: { id: 11 }, issue: { number: 5 } })).toEqual({ comment: 11 });
    expect(targetFromEvent('pull_request_review_comment', { comment: { id: 12 }, pull_request: { number: 6 } })).toEqual({ reviewComment: 12 });
    expect(targetFromEvent('pull_request_review', { review: { id: 13 }, pull_request: { number: 6 } })).toEqual({ review: { pr: 6, id: 13 } });
    expect(targetFromEvent('issues', { issue: { number: 7 } })).toEqual({ issue: 7 });
    expect(targetFromEvent('pull_request_target', { pull_request: { number: 8 } })).toEqual({ issue: 8 });
  });

  it('returns null for sweep events', () => {
    expect(targetFromEvent('schedule', {})).toBeNull();
    expect(targetFromEvent('workflow_dispatch', { inputs: {} })).toBeNull();
  });
});
