// What Project 11 should show for an issue, computed from the issue alone (labels, state, body).
// Used by scripts/sync-project-board.mjs.

import { STATUS_LABELS } from '../board-labels.config.mjs';

export const DONE_COLUMN = 'Done';
export const DECLINED_COLUMN = 'Declined (NEVER)';
export const STATUS_FIELD = 'Status';
export const HVB_FIELD = 'Execution Sequence (HVB)';
export const DEPENDENCY_FIELD = 'Dependency Signal';

const COLUMN_BY_LABEL = new Map(STATUS_LABELS.map((label) => [label.name, label.column]));

/** Every Status option the sync writes; each must exist on the board. */
export const REQUIRED_COLUMNS = [...new Set([...STATUS_LABELS.map((label) => label.column), DONE_COLUMN, DECLINED_COLUMN])];

/**
 * The Status column for an issue: closed as completed is Done, closed otherwise (not planned,
 * duplicate) is Declined, open follows its single `status:` label. `null` when an open issue has
 * no known status label or more than one, which the sync reports and leaves untouched.
 */
export function desiredColumn({ state, stateReason, labels }) {
  if (state === 'closed') return stateReason === 'completed' || !stateReason ? DONE_COLUMN : DECLINED_COLUMN;
  const columns = labels.map((name) => COLUMN_BY_LABEL.get(name)).filter(Boolean);
  return columns.length === 1 ? columns[0] : null;
}

const LINE_PREFIX = String.raw`^[ \t]*(?:[-*][ \t]+)?(?:\*\*)?`;
const HVB_LINE = new RegExp(`${LINE_PREFIX}HVB(?:\\*\\*)?[ \\t]*:(?:\\*\\*)?[ \\t]*(-?\\d+(?:\\.\\d+)?)[ \\t]*$`, 'im');
const DEPENDS_LINE = new RegExp(`${LINE_PREFIX}Depends on(?:\\*\\*)?[ \\t]*:(?:\\*\\*)?[ \\t]*(\\S.*?)[ \\t]*$`, 'im');

/**
 * Board fields declared in an issue body as `HVB: <number>` and `Depends on: <text>` lines.
 * A field without a line is `undefined`: the sync leaves the board value as it is.
 */
export function bodyFields(body) {
  const text = body ?? '';
  const hvb = HVB_LINE.exec(text);
  const depends = DEPENDS_LINE.exec(text);
  return {
    hvb: hvb ? Number(hvb[1]) : undefined,
    dependency: depends ? depends[1] : undefined,
  };
}
