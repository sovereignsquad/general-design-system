// Container queries of `KanbanBoard columnSizing="fit"`. A query cannot read a custom property, so the
// widths at which the buttons of a card and the title of a header take a row of their own are worked
// out from the default tokens: each leaves a card the text width that the least column width gives it.

/** Pixels of a token, following `var()` and `calc(<n> * var(--mantine-scale))` at a scale of 1. */
export function tokenPixels(tokens, name) {
  const value = String(tokens[name] ?? '').trim();
  const reference = value.match(/^var\((--[\w-]+)\)$/);
  if (reference) return tokenPixels(tokens, reference[1]);
  const length = value.match(/^(?:calc\()?([\d.]+)(rem|px)(?: \* var\(--mantine-scale\)\))?$/);
  if (!length) throw new Error(`${name}: cannot read a length from "${value}".`);
  return Number(length[1]) * (length[2] === 'rem' ? 16 : 1);
}

/** The widths, in rem of the content of a column. */
export function kanbanFitThresholds(tokens) {
  const px = (name) => tokenPixels(tokens, name);
  const border = 2 * px('--gds-stroke-width');
  const card = 2 * px('--gds-space-card-padding-tight') + border;
  const text = px('--gds-layout-board-column-width-min') - 2 * px('--gds-space-card-padding') - border - card;
  const button = px('--gds-control-height-md') + px('--gds-space-inline-gap-xtight');
  return {
    menu: (text + card + button) / 16,
    dragAndMenu: (text + card + 2 * button) / 16,
    foldButton: (text + card + button + px('--gds-space-inline-gap')) / 16,
  };
}

export function kanbanFitCss(tokens) {
  const { menu, dragAndMenu, foldButton } = kanbanFitThresholds(tokens);
  return `@container gds-kanban-column (max-width: ${menu}rem) {
  [data-gds-kanban-card-row] {
    display: grid;
    grid-template-columns: 1fr auto;
  }
  [data-gds-kanban-card-row] > [data-gds-kanban-card-body] {
    grid-column: 1 / -1;
    order: -1;
  }
  [data-gds-kanban-card-row] > [data-gds-action-menu] {
    grid-column: 2;
  }
}
@container gds-kanban-column (max-width: ${dragAndMenu}rem) {
  [data-gds-kanban-card-row]:has(> [data-gds-kanban-drag-handle]) {
    display: grid;
    grid-template-columns: 1fr auto;
  }
  [data-gds-kanban-card-row]:has(> [data-gds-kanban-drag-handle]) > [data-gds-kanban-card-body] {
    grid-column: 1 / -1;
    order: -1;
  }
}
@container gds-kanban-column (max-width: ${foldButton}rem) {
  [data-gds-kanban-column-header]:has([data-gds-kanban-column-toggle]) {
    flex-wrap: wrap;
    row-gap: 0;
  }
  [data-gds-kanban-column-header]:has([data-gds-kanban-column-toggle]) > :first-child {
    display: contents;
  }
  [data-gds-kanban-column-toggle] ~ * {
    flex-basis: 100%;
    order: 1;
  }
}`;
}
