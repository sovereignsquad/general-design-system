type LaneRect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

/**
 * The column whose lane holds the point, or -1. A lane spans the board across the layout axis, so a
 * column shorter than its neighbours still takes a card dragged level with their lower cards.
 */
export function columnLaneAt(point: { x: number; y: number }, board: LaneRect, columns: LaneRect[], stacked: boolean) {
  if (point.x < board.left || point.x > board.right || point.y < board.top || point.y > board.bottom) return -1;
  return columns.findIndex((column) =>
    stacked ? point.y >= column.top && point.y <= column.bottom : point.x >= column.left && point.x <= column.right,
  );
}
