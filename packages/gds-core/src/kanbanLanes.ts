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

/** A column the keyboard can carry a card to, listed in the order it appears on screen. */
export interface KanbanSlotColumn {
  id: string;
  itemIds: string[];
  collapsed: boolean;
}

// The places a card can take in a column, top to bottom; the column id stands for its end.
function slotsOf(column: KanbanSlotColumn, activeId: string) {
  if (column.collapsed || !column.itemIds.length) return [column.id];
  return column.itemIds.includes(activeId) ? column.itemIds : [...column.itemIds, column.id];
}

/**
 * The droppable one arrow press takes the card to: one place up or down, or one column across.
 * Stacked boards continue into the neighbouring column at either end. `null` when nothing is there.
 */
export function kanbanKeyboardSlot(
  columns: KanbanSlotColumn[],
  activeId: string,
  current: string,
  key: string,
  stacked: boolean,
): string | null {
  const slots = columns.map((column) => slotsOf(column, activeId));
  const columnIndex = slots.findIndex((list) => list.includes(current));
  if (columnIndex < 0) return null;
  const index = slots[columnIndex].indexOf(current);
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const step = key === 'ArrowUp' ? -1 : 1;
    const next = slots[columnIndex][index + step];
    if (next !== undefined) return next;
    const neighbour = stacked ? slots[columnIndex + step] : undefined;
    return neighbour ? (neighbour[step < 0 ? neighbour.length - 1 : 0] ?? null) : null;
  }
  if (stacked || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return null;
  const across = slots[columnIndex + (key === 'ArrowLeft' ? -1 : 1)];
  return across ? across[Math.min(index, across.length - 1)] : null;
}
