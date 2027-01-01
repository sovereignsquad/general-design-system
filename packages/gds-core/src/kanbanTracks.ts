/**
 * Layout of a board with `columnSizing="fit"`. The columns are grouped into views, each exactly as
 * wide as the board, so scrolling that stops at a view never cuts a column off. How many open columns
 * a view can hold depends on the width, which only the browser knows: every grouping is worked out
 * here, and the CSS picks the best one that leaves each open column its least width.
 */

/** Gap between the columns, at least the width of a scrollbar: a column off screen would show under it. */
export const KANBAN_FIT_GAP = 'max(var(--gds-space-inline-gap), var(--scrollarea-scrollbar-size))';

const STRIP = 'calc(2 * var(--gds-space-card-padding) + var(--gds-control-height-md) + 2 * var(--gds-stroke-width))';

/** A length: multiples of the board's width, of a folded column and of the gap. */
interface Length {
  board: number;
  strip: number;
  gaps: number;
}

interface Place {
  /** Width of the column. */
  width: Length;
  /** From the start of the view that scrolling stops at to the start of the column. */
  offset: Length;
}

/** One grouping: the columns placed in views, and what its fullest view needs. */
export interface KanbanGrouping {
  places: Place[];
  /** Open and folded columns of each view. */
  views: { open: number; folded: number }[];
}

const ZERO: Length = { board: 0, strip: 0, gaps: 0 };
const FOLDED: Length = { board: 0, strip: 1, gaps: 0 };
const GAP: Length = { board: 0, strip: 0, gaps: 1 };
const add = (a: Length, b: Length, by = 1): Length => ({
  board: a.board + by * b.board,
  strip: a.strip + by * b.strip,
  gaps: a.gaps + by * b.gaps,
});
const same = (a: Length, b: Length) =>
  Math.abs(a.board - b.board) + Math.abs(a.strip - b.strip) + Math.abs(a.gaps - b.gaps) < 1e-9;

/** Groups the columns with at most `most` open ones in a view. Folded columns past `free` count as open. */
function group(folded: readonly boolean[], most: number, free: number): KanbanGrouping {
  const pages: { from: number; to: number; open: number; folded: number }[] = [];
  folded.forEach((isFolded, index) => {
    const page = pages.at(-1);
    const open = (page?.open ?? 0) + (isFolded ? 0 : 1);
    const strips = (page?.folded ?? 0) + (isFolded ? 1 : 0);
    if (page && open + Math.max(0, strips - free) <= most) Object.assign(page, { to: index + 1, open, folded: strips });
    else pages.push({ from: index, to: index + 1, open: isFolded ? 0 : 1, folded: isFolded ? 1 : 0 });
  });
  // A last view of fewer open columns than the one before it starts earlier, among the columns of that one.
  const last = pages.at(-1);
  const before = pages.at(-2);
  const shared = Boolean(last && before && !last.folded && !before.folded && before.open === most && last.open < most);

  const widths: Length[] = [];
  const starts: number[] = [];
  for (const page of pages) {
    const open = shared && page === last ? most : page.open;
    const width: Length = open
      ? { board: 1 / open, strip: -page.folded / open, gaps: -(open + page.folded - 1) / open }
      : pages.length === 1 ? FOLDED : { board: 1 / page.folded, strip: 0, gaps: -(page.folded - 1) / page.folded };
    for (let index = page.from; index < page.to; index += 1) {
      widths.push(folded[index] && page.open ? FOLDED : width);
      starts.push(shared && page === last ? folded.length - most : page.from);
    }
  }
  // Scrolling also stops inside a group where the view from there is made of whole columns.
  const whole = (from: number) => {
    let room: Length = { board: 1, strip: 0, gaps: 1 };
    for (let index = from; index < widths.length; index += 1) {
      room = add(add(room, widths[index], -1), GAP, -1);
      if (same(room, ZERO)) return true;
    }
    return false;
  };
  return {
    places: widths.map((width, index) => {
      let offset = ZERO;
      if (!whole(index)) {
        for (let passed = starts[index]; passed < index; passed += 1) offset = add(add(offset, widths[passed]), GAP);
      }
      return { width, offset };
    }),
    views: pages.map(({ open, folded: strips }) => ({ open: shared && open < most && !strips ? most : open, folded: strips })),
  };
}

/** Every grouping worth a try, the best last. The first one is used where none fits. */
export function kanbanGroupings(folded: readonly boolean[]): KanbanGrouping[] {
  const strips = folded.filter(Boolean).length;
  const groupings: KanbanGrouping[] = [];
  const seen = new Set<string>();
  for (let most = Math.max(1, folded.length - strips); most >= 1; most -= 1) {
    for (let free = strips; free >= Math.min(1, strips); free -= 1) {
      const grouping = group(folded, most, free);
      const key = JSON.stringify(grouping);
      if (!seen.has(key)) groupings.unshift(grouping);
      seen.add(key);
    }
  }
  return groupings;
}

// Chrome 158 gets a sign wrong when it subtracts a min() or max() of one argument.
const pickFrom = (name: 'min' | 'max', values: string[]) => (values.length > 1 ? `${name}(${values.join(', ')})` : `(${values[0]})`);

const number = (value: number) => String(Number(value.toFixed(9)));
function css({ board, strip, gaps }: Length): string {
  const terms = [[board, '100cqi'], [strip, 'var(--kanban-strip)'], [gaps, 'var(--kanban-gap)']] as const;
  return terms.filter(([by]) => Math.abs(by) > 1e-9).map(([by, unit]) => `${number(by)} * ${unit}`).join(' + ') || '0px';
}

/**
 * The value of the best grouping that fits. Each step from one grouping to the next is added once the
 * board is wide enough for it; `--kanban-room-N` is then far over any length, and under zero before.
 */
function pick(values: Length[]): string {
  const steps = values.slice(1).flatMap((value, index) => {
    const step = add(value, values[index], -1);
    if (same(step, ZERO)) return [];
    const room = `var(--kanban-room-${index + 1})`;
    return [`+ clamp(0px, ${room}, max(0px, ${css(step)})) - clamp(0px, ${room}, max(0px, ${css(add(ZERO, step, -1))}))`];
  });
  return `calc(${[css(values[0]), ...steps].join(' ')})`;
}

export interface KanbanFitLayout {
  /** Custom properties for the element that holds the columns. */
  properties: Record<`--kanban-${string}`, string>;
  /** `grid-template-columns` of that element. */
  tracks: string;
  /** `scroll-margin-inline-start` of each column. */
  offsets: string[];
}

/** The layout as CSS, for columns of at least `minimum`. The board is the query container of `cqi`. */
export function kanbanFitLayout(folded: readonly boolean[], minimum: string): KanbanFitLayout {
  const groupings = kanbanGroupings(folded);
  const needs = groupings.map(({ views }) =>
    pickFrom('max', [...new Set(views.map(({ open, folded: strips }) =>
      `${open} * var(--kanban-min) + ${strips} * var(--kanban-strip) + ${open + strips - 1} * var(--kanban-gap)`))]));
  const properties: KanbanFitLayout['properties'] = { '--kanban-min': minimum, '--kanban-strip': STRIP, '--kanban-gap': KANBAN_FIT_GAP };
  // A grouping counts as reached as soon as a better one fits, so the steps up to that one all apply.
  groupings.slice(1).forEach((_, index) => {
    properties[`--kanban-room-${index + 1}`] = `calc((100cqi - ${pickFrom('min', needs.slice(index + 1))} + 0.01px) * 999999)`;
  });
  const widths = new Map<string, string>();
  const tracks = folded.map((_, column) => {
    const width = pick(groupings.map(({ places }) => places[column].width));
    if (!widths.has(width)) {
      widths.set(width, `--kanban-width-${widths.size + 1}`);
      properties[`--kanban-width-${widths.size}`] = width;
    }
    return `var(${widths.get(width)})`;
  });
  return { properties, tracks: tracks.join(' '), offsets: folded.map((_, column) => pick(groupings.map(({ places }) => places[column].offset))) };
}
