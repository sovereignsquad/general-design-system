/** Width of a folded column: its padding, a touch-size button and the borders. */
export const KANBAN_STRIP_WIDTH =
  'calc(2 * var(--gds-space-card-padding) + var(--gds-control-height-md) + 2 * var(--gds-stroke-width))';

/** Gap between the columns, at least the 0.5rem of a scrollbar: a column that is off screen would show under it. */
export const KANBAN_FIT_GAP = 'max(var(--gds-space-inline-gap), 0.5rem)';

/**
 * Least width of an unfolded column of a board with `columnSizing="fit"`, as a CSS length. It is
 * `minimum` while all columns fit at that width, and otherwise the width at which a whole number of
 * columns fills the board, one column at the least. The board is the query container of `cqi`.
 */
export function kanbanFitWidth(expanded: number, folded: number, minimum: string): string {
  const least = `min(${minimum}, 100cqi)`;
  if (expanded <= 1) return least;
  const room = `(100cqi - ${folded} * (${KANBAN_STRIP_WIDTH} + ${KANBAN_FIT_GAP}))`;
  const options = [`max(${room}, ${least})`];
  for (let count = 2; count <= expanded; count += 1) {
    const share = `(${room} - ${count - 1} * ${KANBAN_FIT_GAP}) / ${count}`;
    // A share under the minimum grows out of reach, so min() leaves it out.
    options.push(`${count === expanded ? minimum : share} + max(0px, (${minimum} - ${share}) * 9999)`);
  }
  return `min(${options.join(', ')})`;
}
