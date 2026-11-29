// Which single text a GitHub event created or edited, for scripts/strip-ai-footers.mjs.
// Returns null for events that are not about one text (schedule, workflow_dispatch).

export function targetFromEvent(eventName, payload) {
  switch (eventName) {
    case 'issue_comment': return { comment: payload.comment.id };
    case 'pull_request_review_comment': return { reviewComment: payload.comment.id };
    case 'pull_request_review': return { review: { pr: payload.pull_request.number, id: payload.review.id } };
    case 'issues': return { issue: payload.issue.number };
    case 'pull_request':
    case 'pull_request_target': return { issue: payload.pull_request.number };
    default: return null;
  }
}
