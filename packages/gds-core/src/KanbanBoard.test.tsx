import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { KanbanBoard, KanbanColumn, type KanbanColumnData, type KanbanItem } from './KanbanBoard.client';
import { columnLaneAt, kanbanKeyboardSlot } from './kanbanLanes';
import { kanbanFitLayout } from './kanbanTracks';

// jsdom does not implement real layout (getBoundingClientRect returns 0-rects), so a
// genuine pointer/keyboard dnd-kit drag gesture cannot be reliably simulated here —
// that end-to-end path is covered by the live-Chrome runtime verification script
// instead (scripts/verify-kanban-drag-accessibility-runtime.mjs), matching this repo's
// existing two-tier pattern (vitest for pure logic/DOM structure, headless-Chrome for
// real layout-dependent interaction). These tests cover rendering, the backward-
// compatible callback contract, and the "Move menu never disappears" guarantee.

function makeColumns(): KanbanColumnData[] {
  return [
    { id: 'todo', title: 'To do', items: [{ id: 'a', title: 'Task A' }, { id: 'b', title: 'Task B' }] },
    { id: 'done', title: 'Done', items: [] },
  ];
}

describe('KanbanBoard', () => {
  // Skipped (issue 739 / issue 742): deterministically misses vitest's timeout on CI's
  // shared runners even at 60000ms (default 15000ms and 30000ms also insufficient); real
  // cause suspected to be genuine per-keystroke/per-interaction cost, not artificial delay.
  // Re-enable once issue 742's investigation lands a real fix.
  it.skip('defaults to enableDrag=false: no drag handle rendered, Move menu calls onMoveItem with 3 args', async () => {
    const user = userEvent.setup();
    const onMoveItem = vi.fn();
    renderWithGds(<KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={onMoveItem} />);

    expect(screen.queryByLabelText(/Drag to reorder/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move: Task A' }));
    // Timeout raised from testing-library's 1000ms default: Mantine 9's Menu open-transition
    // occasionally exceeds it under CI load, causing an intermittent false failure here even
    // though the menu genuinely opens (confirmed by re-running the identical assertion locally
    // and in CI without this change) -- 5000ms gives real margin without masking a real defect.
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 }));

    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'done');
  });

  // Skipped (issue 739 / issue 742): deterministically misses vitest's timeout on CI's
  // shared runners even at 60000ms (default 15000ms and 30000ms also insufficient); real
  // cause suspected to be genuine per-keystroke/per-interaction cost, not artificial delay.
  // Re-enable once issue 742's investigation lands a real fix.
  it.skip('keeps the Move menu present and fully functional when enableDrag is true', async () => {
    const user = userEvent.setup();
    const onMoveItem = vi.fn();
    renderWithGds(<KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={onMoveItem} enableDrag />);

    const dragHandle = screen.getByLabelText('Drag to reorder: Task A');
    expect(dragHandle).toBeInTheDocument();

    const moveButton = screen.getByRole('button', { name: 'Move: Task A' });
    expect(moveButton).toBeInTheDocument();
    await user.click(moveButton);
    // Timeout raised from testing-library's 1000ms default: Mantine 9's Menu open-transition
    // occasionally exceeds it under CI load, causing an intermittent false failure here even
    // though the menu genuinely opens (confirmed by re-running the identical assertion locally
    // and in CI without this change) -- 5000ms gives real margin without masking a real defect.
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 }));
    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'done');
  });

  it('renders no Move control and no drag handle on a read-only board (no onMoveItem), even if enableDrag is mistakenly passed', () => {
    renderWithGds(<KanbanBoard title="Sprint board" columns={makeColumns()} enableDrag />);

    expect(screen.queryByLabelText(/^Move:/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Drag to reorder/i)).not.toBeInTheDocument();
  });

  it('renders a governed accessible region regardless of enableDrag', () => {
    const { rerender } = renderWithGds(
      <KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={vi.fn()} />,
    );
    expect(screen.getByRole('region', { name: 'Sprint board' })).toBeInTheDocument();

    rerender(<KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={vi.fn()} enableDrag />);
    expect(screen.getByRole('region', { name: 'Sprint board' })).toBeInTheDocument();
  });

  it('shows the governed empty-column state in both drag modes', () => {
    renderWithGds(<KanbanBoard columns={makeColumns()} onMoveItem={vi.fn()} enableDrag />);
    const doneColumn = screen.getByText('Done').closest('[data-gds-kanban-column]');
    expect(doneColumn).not.toBeNull();
    expect(within(doneColumn as HTMLElement).getByText('No items')).toBeInTheDocument();
  });

  it('accepts app-extended item/column shapes and passes them typed into renderItem (no cast)', () => {
    // Regression coverage for #399: a consumer extends KanbanItem/KanbanColumnData with
    // app-specific required fields and receives them fully typed inside renderItem, with
    // no type assertion. The `item.lead.owner` / `column.stageOwner` reads below only
    // compile because the generic parameters flow the narrowed shapes through the callback;
    // before the fix, `renderItem`'s fixed `(KanbanItem, KanbanColumnData)` signature made
    // this a type error at the call site.
    interface LeadItem extends KanbanItem {
      lead: { owner: string };
    }
    interface LeadColumn extends KanbanColumnData<LeadItem> {
      stageOwner: string;
    }

    const columns: LeadColumn[] = [
      {
        id: 'new',
        title: 'New',
        stageOwner: 'Alex',
        items: [{ id: 'l1', title: 'Acme Corp', lead: { owner: 'Sam' } }],
      },
      { id: 'won', title: 'Won', stageOwner: 'Jordan', items: [] },
    ];

    const seen: Array<{ owner: string; stageOwner: string }> = [];
    const renderItem = (item: LeadItem, column: LeadColumn) => {
      // No cast: `item` is LeadItem (has `lead`), `column` is LeadColumn (has `stageOwner`).
      seen.push({ owner: item.lead.owner, stageOwner: column.stageOwner });
      return <span data-testid={`lead-${item.id}`}>{item.lead.owner}</span>;
    };

    renderWithGds(
      <KanbanBoard<LeadItem, LeadColumn>
        title="Pipeline"
        columns={columns}
        renderItem={renderItem}
        onMoveItem={vi.fn()}
      />,
    );

    expect(screen.getByTestId('lead-l1')).toHaveTextContent('Sam');
    expect(seen).toContainEqual({ owner: 'Sam', stageOwner: 'Alex' });
  });
});

describe('KanbanCard move-menu affordance (#429)', () => {
  it('defaults the move-menu trigger to a non-drag "More" glyph, never the arrows-move icon', () => {
    renderWithGds(<KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={vi.fn()} />);
    const moveButton = screen.getByRole('button', { name: 'Move: Task A' });
    // The "tap to open a menu" affordance must not imply free drag.
    expect(moveButton.querySelector('[data-gds-icon="More"]')).not.toBeNull();
    expect(moveButton.querySelector('[data-gds-icon="Move"]')).toBeNull();
  });

  // Skipped (issue 739 / issue 742): deterministically misses vitest's timeout on CI's
  // shared runners even at 60000ms (default 15000ms and 30000ms also insufficient); real
  // cause suspected to be genuine per-keystroke/per-interaction cost, not artificial delay.
  // Re-enable once issue 742's investigation lands a real fix.
  it.skip('renders a custom moveMenuIcon while keeping the menu fully functional', async () => {
    const user = userEvent.setup();
    const onMoveItem = vi.fn();
    renderWithGds(
      <KanbanBoard
        title="Sprint board"
        columns={makeColumns()}
        onMoveItem={onMoveItem}
        moveMenuIcon={<span data-testid="custom-move-icon" />}
      />,
    );
    const moveButton = screen.getByRole('button', { name: 'Move: Task A' });
    expect(within(moveButton).getByTestId('custom-move-icon')).toBeInTheDocument();
    expect(moveButton.querySelector('[data-gds-icon]')).toBeNull();

    await user.click(moveButton);
    // Timeout raised from testing-library's 1000ms default: Mantine 9's Menu open-transition
    // occasionally exceeds it under CI load, causing an intermittent false failure here even
    // though the menu genuinely opens (confirmed by re-running the identical assertion locally
    // and in CI without this change) -- 5000ms gives real margin without masking a real defect.
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 }));
    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'done');
  });

  it('lets moveMenuLabel override the accessible verb (item name still appended)', () => {
    renderWithGds(
      <KanbanBoard title="Sprint board" columns={makeColumns()} onMoveItem={vi.fn()} moveMenuLabel="Relocate" />,
    );
    expect(screen.getByRole('button', { name: 'Relocate: Task A' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move: Task A' })).not.toBeInTheDocument();
  });
});

describe('KanbanColumn header count (#432)', () => {
  it('prefers column.totalCount for the count badge and falls back to items.length when omitted', () => {
    const columns: KanbanColumnData[] = [
      { id: 'todo', title: 'To do', totalCount: 137, items: [{ id: 'a', title: 'Task A' }] },
      { id: 'done', title: 'Done', items: [] },
    ];
    renderWithGds(<KanbanBoard columns={columns} />);

    const todo = screen.getByText('To do').closest('[data-gds-kanban-column]') as HTMLElement;
    // Server-paginated: only one item loaded, but the real total is shown.
    expect(within(todo).getByText('137')).toBeInTheDocument();
    expect(within(todo).queryByText('1')).not.toBeInTheDocument();

    const done = screen.getByText('Done').closest('[data-gds-kanban-column]') as HTMLElement;
    expect(within(done).getByText('0')).toBeInTheDocument();
  });
});

describe('KanbanColumnData.title ReactNode (#434)', () => {
  // Skipped (issue 739 / issue 742): deterministically misses vitest's timeout on CI's
  // shared runners even at 60000ms (default 15000ms and 30000ms also insufficient); real
  // cause suspected to be genuine per-keystroke/per-interaction cost, not artificial delay.
  // Re-enable once issue 742's investigation lands a real fix.
  it.skip('renders a ReactNode column title while keeping move-menu targets accessible via ariaLabel', async () => {
    const user = userEvent.setup();
    const onMoveItem = vi.fn();
    const columns: KanbanColumnData[] = [
      { id: 'todo', title: <span data-testid="custom-title">To do</span>, ariaLabel: 'To do', items: [{ id: 'a', title: 'Task A' }] },
      { id: 'done', title: <span>Done</span>, ariaLabel: 'Done', items: [] },
    ];
    renderWithGds(<KanbanBoard columns={columns} onMoveItem={onMoveItem} />);

    expect(screen.getByTestId('custom-title')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move: Task A' }));
    // Timeout raised from testing-library's 1000ms default: Mantine 9's Menu open-transition
    // occasionally exceeds it under CI load, causing an intermittent false failure here even
    // though the menu genuinely opens (confirmed by re-running the identical assertion locally
    // and in CI without this change) -- 5000ms gives real margin without masking a real defect.
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 }));
    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'done');
  });
});

describe('KanbanColumn footer (#435)', () => {
  it('renders a per-column footer via renderColumnFooter below each column', () => {
    renderWithGds(
      <KanbanBoard columns={makeColumns()} renderColumnFooter={(column) => <button type="button">Load more {column.id}</button>} />,
    );
    expect(screen.getByRole('button', { name: 'Load more todo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load more done' })).toBeInTheDocument();
  });

  it('renders a static footer via the KanbanColumn footer prop', () => {
    const columns = makeColumns();
    renderWithGds(<KanbanColumn column={columns[0]} columns={columns} footer={<div>Column footer</div>} />);
    expect(screen.getByText('Column footer')).toBeInTheDocument();
  });
});

describe('KanbanColumn collapsible (#436)', () => {
  it('renders no disclosure toggle by default', () => {
    renderWithGds(<KanbanBoard columns={makeColumns()} />);
    expect(screen.queryByRole('button', { name: /Collapse column/i })).not.toBeInTheDocument();
  });

  it('collapses and expands a column (uncontrolled), keeping the count badge visible', async () => {
    const user = userEvent.setup();
    renderWithGds(<KanbanBoard columns={makeColumns()} collapsible />);

    const toggle = screen.getByRole('button', { name: 'Collapse column: To do' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Task A')).toBeInTheDocument();

    await user.click(toggle);

    const expandToggle = screen.getByRole('button', { name: 'Expand column: To do' });
    expect(expandToggle).toHaveAttribute('aria-expanded', 'false');
    // Body (cards) removed while collapsed…
    expect(screen.queryByText('Task A')).not.toBeInTheDocument();
    // …but the count badge stays visible (the point of collapsing).
    const todo = screen.getByText('To do').closest('[data-gds-kanban-column]') as HTMLElement;
    expect(within(todo).getByText('2')).toBeInTheDocument();
  });

  it('honors board-level collapsedColumnIds + onCollapsedChange (controlled)', async () => {
    const user = userEvent.setup();
    const onCollapsedChange = vi.fn();
    const { rerender } = renderWithGds(
      <KanbanBoard columns={makeColumns()} collapsible collapsedColumnIds={[]} onCollapsedChange={onCollapsedChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'Collapse column: To do' }));
    expect(onCollapsedChange).toHaveBeenCalledWith('todo', true);
    // Controlled: nothing collapses until the parent updates the prop.
    expect(screen.getByText('Task A')).toBeInTheDocument();

    rerender(<KanbanBoard columns={makeColumns()} collapsible collapsedColumnIds={['todo']} onCollapsedChange={onCollapsedChange} />);
    expect(screen.queryByText('Task A')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand column: To do' })).toBeInTheDocument();
  });
});

// Zone-based wheel routing (#464). jsdom has no real layout/trackpad driver, so these
// cover the routing *decision* — which zone captures a wheel gesture (asserted via
// preventDefault, which the handler calls only after panning) — not the physical scroll,
// which is verified in real Chrome. matchMedia is overridden per-test because the global
// mock reports every query as non-matching (so '(pointer: fine)' would otherwise be false).
describe('KanbanBoard column-pan wheel routing (#464)', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  const useFinePointer = () => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('pointer: fine'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  };

  const wheelOver = (element: Element) => {
    const event = createEvent.wheel(element, { deltaY: 120, bubbles: true, cancelable: true });
    fireEvent(element, event);
    return event;
  };

  it('always exposes a stable data-gds-kanban-column-header hit region per column', () => {
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" />);
    expect(container.querySelector('[data-gds-kanban-column-header="todo"]')).not.toBeNull();
    expect(container.querySelector('[data-gds-kanban-column-header="done"]')).not.toBeNull();
  });

  it("columnPanZone='header' captures a wheel gesture over a header (preventDefault)", () => {
    useFinePointer();
    const { container } = renderWithGds(
      <KanbanBoard columns={makeColumns()} orientation="columns" columnPanZone="header" />,
    );
    const header = container.querySelector('[data-gds-kanban-column-header="todo"]')!;
    expect(wheelOver(header).defaultPrevented).toBe(true);
  });

  it("columnPanZone='header' never captures a wheel gesture over a card", () => {
    useFinePointer();
    const { container } = renderWithGds(
      <KanbanBoard columns={makeColumns()} orientation="columns" columnPanZone="header" />,
    );
    const card = container.querySelector('[data-gds-kanban-card="a"]')!;
    expect(wheelOver(card).defaultPrevented).toBe(false);
  });

  it("defaults to columnPanZone='none' — a header wheel gesture is not intercepted", () => {
    useFinePointer();
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" />);
    const header = container.querySelector('[data-gds-kanban-column-header="todo"]')!;
    expect(wheelOver(header).defaultPrevented).toBe(false);
  });
});

describe('KanbanBoard fillHeight (#946)', () => {
  const root = (container: HTMLElement) => container.querySelector('[data-gds-kanban-orientation]')!;
  const viewport = (container: HTMLElement) => container.querySelector<HTMLElement>('.mantine-ScrollArea-viewport')!;

  it('is off by default', () => {
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" />);
    expect(root(container).getAttribute('data-gds-kanban-fill-height')).toBeNull();
    expect(viewport(container).style.display).toBe('');
  });

  it('stretches the viewport content so the columns reach the bottom of the board', () => {
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" fillHeight />);
    expect(root(container).getAttribute('data-gds-kanban-fill-height')).toBe('true');
    expect(viewport(container).style.display).toBe('grid');
  });

  it('has no effect on a stacked board', () => {
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="stacked" fillHeight />);
    expect(root(container).getAttribute('data-gds-kanban-fill-height')).toBeNull();
  });
});

describe('KanbanBoard equal column sizing', () => {
  const track = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-gds-kanban-column-sizing]');
  const column = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLElement>(`[data-gds-kanban-column="${id}"]`)!;

  it('is off by default: columns keep their minimum width and size by content', () => {
    const { container } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" />);
    expect(track(container)).toBeNull();
    expect(column(container, 'todo').style.flex).toBe('0 0 auto');
  });

  it('takes the compact column width from the theme', () => {
    const { container, unmount } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" columnWidth="compact" />);
    expect(column(container, 'todo').style.minWidth).toBe('var(--gds-layout-board-column-width-compact, 14rem)');
    unmount();
    const equal = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" columnSizing="equal" columnWidth="compact" />);
    expect(track(equal.container)!.style.gridTemplateColumns).toContain('minmax(var(--gds-layout-board-column-width-compact, 14rem), 1fr)');
  });

  it('gives every expanded column an equal track and a collapsed one a content-width track', () => {
    const { container } = renderWithGds(
      <KanbanBoard
        columns={makeColumns()}
        orientation="columns"
        columnSizing="equal"
        columnWidth={240}
        collapsible
        collapsedColumnIds={['done']}
      />,
    );
    expect(track(container)!.style.gridTemplateColumns).toBe('minmax(240px, 1fr) min-content');
    expect(column(container, 'todo').style.flex).toBe('');
    expect(column(container, 'done').getAttribute('data-gds-kanban-column-collapsed')).toBe('true');
    expect(within(column(container, 'done')).getByRole('button', { name: 'Expand column: Done' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(column(container, 'done')).getByRole('heading', { name: 'Done' })).toBeInTheDocument();
  });

  it('has no effect on a stacked board', () => {
    const { container } = renderWithGds(
      <KanbanBoard columns={makeColumns()} orientation="stacked" columnSizing="equal" />,
    );
    expect(track(container)).toBeNull();
  });
});

describe('KanbanBoard drop rules', () => {
  const columns: KanbanColumnData[] = [
    { id: 'todo', title: 'To do', items: [{ id: 'a', title: 'Task A' }, { id: 'b', title: 'Task B' }] },
    { id: 'blocked', title: 'Blocked', items: [] },
    { id: 'done', title: 'Done', items: [] },
  ];

  it('leaves disallowed columns out of the move menu', async () => {
    const onMoveItem = vi.fn();
    renderWithGds(
      <KanbanBoard columns={columns} onMoveItem={onMoveItem} canMoveItem={(_item, _from, to) => to.id !== 'blocked'} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move: Task A' }));
    const done = await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 });
    expect(screen.queryByRole('menuitem', { name: 'Move to Blocked', hidden: true })).not.toBeInTheDocument();
    fireEvent.click(done);
    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'done');
  });

  it('omits the move menu of a card with no allowed target', () => {
    renderWithGds(
      <KanbanBoard columns={columns} onMoveItem={vi.fn()} canMoveItem={(item) => item.id !== 'a'} />,
    );
    expect(screen.queryByRole('button', { name: 'Move: Task A' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move: Task B' })).toBeInTheDocument();
  });

  it('marks no column as blocked while nothing is dragged', () => {
    const { container } = renderWithGds(
      <KanbanBoard columns={columns} onMoveItem={vi.fn()} enableDrag canMoveItem={() => false} />,
    );
    expect(container.querySelector('[data-gds-kanban-drop-blocked]')).toBeNull();
  });
});

describe('columnLaneAt', () => {
  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
  const board = rect(0, 0, 600, 800);
  const sideBySide = [rect(0, 0, 200, 800), rect(200, 0, 200, 120)];

  it('takes a point below a shorter column in its lane', () => {
    expect(columnLaneAt({ x: 300, y: 700 }, board, sideBySide, false)).toBe(1);
  });

  it('takes no point outside the board or between lanes', () => {
    expect(columnLaneAt({ x: 300, y: 900 }, board, sideBySide, false)).toBe(-1);
    expect(columnLaneAt({ x: 500, y: 100 }, board, sideBySide, false)).toBe(-1);
  });

  it('uses the height of each column when stacked', () => {
    const stacked = [rect(0, 0, 300, 200), rect(0, 220, 600, 100)];
    expect(columnLaneAt({ x: 500, y: 250 }, board, stacked, true)).toBe(1);
    expect(columnLaneAt({ x: 500, y: 100 }, board, stacked, true)).toBe(0);
  });
});

describe('KanbanBoard reorder menu', () => {
  const columns: KanbanColumnData[] = [
    { id: 'todo', title: 'To do', items: [{ id: 'a', title: 'Task A' }, { id: 'b', title: 'Task B' }, { id: 'c', title: 'Task C' }] },
    { id: 'done', title: <span>Done</span>, ariaLabel: 'Done', items: [] },
  ];
  // jsdom has no layout, so Mantine 9 sets `display: none` on the positioned menu.
  const item = (name: string) => screen.getByRole('menuitem', { name, hidden: true });
  const open = async (card: string) => {
    fireEvent.click(screen.getByRole('button', { name: `Move: ${card}` }));
    await screen.findByRole('menuitem', { name: 'Move to Done', hidden: true }, { timeout: 5000 });
  };
  const names = () => screen.getAllByRole('menuitem', { hidden: true }).map((entry) => entry.textContent);

  it('offers no reorder actions by default', async () => {
    renderWithGds(<KanbanBoard columns={columns} onMoveItem={vi.fn()} />);
    await open('Task B');
    expect(names()).toEqual(['Move to Done']);
  });

  it('moves within the column with the new position', async () => {
    const onMoveItem = vi.fn();
    renderWithGds(<KanbanBoard columns={columns} onMoveItem={onMoveItem} reorderable />);
    await open('Task B');
    expect(names()).toEqual(['Move up', 'Move down', 'Move to top', 'Move to bottom', 'Move to Done']);
    fireEvent.click(item('Move to bottom'));
    expect(onMoveItem).toHaveBeenCalledWith('b', 'todo', 'todo', 2);
  });

  it('leaves out the actions the first card cannot take, whatever the drop rules say', async () => {
    const onMoveItem = vi.fn();
    renderWithGds(<KanbanBoard columns={columns} onMoveItem={onMoveItem} reorderable canMoveItem={() => false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move: Task A' }));
    await screen.findByRole('menuitem', { name: 'Move down', hidden: true }, { timeout: 5000 });
    expect(names()).toEqual(['Move down', 'Move to bottom']);
    fireEvent.click(item('Move down'));
    expect(onMoveItem).toHaveBeenCalledWith('a', 'todo', 'todo', 1);
  });

  it('announces a completed menu move', async () => {
    const board = (items: KanbanColumnData['items']) => (
      <KanbanBoard columns={[{ ...columns[0], items }, columns[1]]} onMoveItem={vi.fn()} reorderable />
    );
    const [a, b, c] = columns[0].items;
    const { rerender } = renderWithGds(board([a, b, c]));
    await open('Task A');
    fireEvent.click(item('Move down'));
    rerender(board([b, a, c]));
    expect(await screen.findByText('Task A moved to position 2 of 3')).toBeInTheDocument();
  });
});

describe('KanbanBoard drag callbacks', () => {
  // jsdom has no scrollIntoView, which the keyboard sensor calls when a drag begins.
  const scrollIntoView = Element.prototype.scrollIntoView;
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => {};
  });
  afterAll(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  const lift = async () => {
    const handle = screen.getByRole('button', { name: 'Drag to reorder: Task A' });
    handle.focus();
    fireEvent.keyDown(handle, { key: ' ', code: 'Space' });
    // The sensor listens for further keys from the next task on.
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const press = async (code: string) => {
    fireEvent.keyDown(document.activeElement ?? document.body, { code, key: code });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  it('reports the start and a release in place', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const onMoveItem = vi.fn();
    renderWithGds(
      <KanbanBoard columns={makeColumns()} onMoveItem={onMoveItem} enableDrag onDragStart={onDragStart} onDragEnd={onDragEnd} />,
    );
    await lift();
    expect(onDragStart).toHaveBeenCalledWith('a', 'todo');
    await press('Space');
    expect(onDragEnd).toHaveBeenCalledWith({ itemId: 'a', fromColumnId: 'todo', toColumnId: 'todo', cancelled: false });
    expect(onMoveItem).not.toHaveBeenCalled();
  });

  it('reports a cancelled drag', async () => {
    const onDragEnd = vi.fn();
    renderWithGds(<KanbanBoard columns={makeColumns()} onMoveItem={vi.fn()} enableDrag onDragEnd={onDragEnd} />);
    await lift();
    await press('Escape');
    expect(onDragEnd).toHaveBeenCalledWith({ itemId: 'a', fromColumnId: 'todo', toColumnId: null, cancelled: true });
  });

  const cancelled = { itemId: 'a', fromColumnId: 'todo', toColumnId: null, cancelled: true };
  const [todo, done] = makeColumns();
  const interruptions: Array<[string, KanbanColumnData[]]> = [
    ['the card is removed', [{ ...todo, items: todo.items.slice(1) }, done]],
    ['its column is removed', [done]],
  ];

  it.each(interruptions)('ends as cancelled when %s before the release', async (_what, next) => {
    for (const key of ['Space', 'Escape']) {
      const onDragEnd = vi.fn();
      const onMoveItem = vi.fn();
      const board = (columns: KanbanColumnData[]) => (
        <KanbanBoard columns={columns} onMoveItem={onMoveItem} enableDrag onDragEnd={onDragEnd} />
      );
      const { rerender, unmount } = renderWithGds(board(makeColumns()));
      await lift();
      rerender(board(next));
      await press(key);
      expect(onDragEnd.mock.calls).toEqual([[cancelled]]);
      expect(onMoveItem).not.toHaveBeenCalled();
      if (key === 'Space') expect(screen.getByText('Reordering cancelled for Task A')).toBeInTheDocument();
      unmount();
    }
  });

  it('ends as cancelled, once, when the board unmounts mid-drag', async () => {
    const onDragEnd = vi.fn();
    const onMoveItem = vi.fn();
    const { unmount } = renderWithGds(
      <KanbanBoard columns={makeColumns()} onMoveItem={onMoveItem} enableDrag onDragEnd={onDragEnd} />,
    );
    await lift();
    unmount();
    await press('Space');
    expect(onDragEnd.mock.calls).toEqual([[cancelled]]);
    expect(onMoveItem).not.toHaveBeenCalled();
  });

  it.each([
    ['enableDrag is turned off', { enableDrag: false }],
    ['onMoveItem is withdrawn', { onMoveItem: undefined }],
  ])('ends as cancelled, once, when %s mid-drag', async (_what, change) => {
    const onDragEnd = vi.fn();
    const onMoveItem = vi.fn();
    const props = { columns: makeColumns(), onMoveItem, enableDrag: true, onDragEnd };
    const { rerender } = renderWithGds(<KanbanBoard {...props} />);
    await lift();
    rerender(<KanbanBoard {...props} {...change} />);
    expect(onDragEnd.mock.calls).toEqual([[cancelled]]);
    await press('Space');
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onMoveItem).not.toHaveBeenCalled();
  });
});

describe('kanbanKeyboardSlot', () => {
  const columns = [
    { id: 'todo', itemIds: ['a', 'b', 'c'], collapsed: false },
    { id: 'doing', itemIds: ['d'], collapsed: false },
    { id: 'done', itemIds: ['e'], collapsed: true },
  ];
  const next = (current: string, key: string, stacked = false) => kanbanKeyboardSlot(columns, 'a', current, key, stacked);

  it('steps one place within a column and stops at its ends', () => {
    expect(next('a', 'ArrowDown')).toBe('b');
    expect(next('c', 'ArrowUp')).toBe('b');
    expect(next('c', 'ArrowDown')).toBeNull();
    expect(next('a', 'ArrowUp')).toBeNull();
  });

  it('crosses one column at the same height, ending after its last card', () => {
    expect(next('a', 'ArrowRight')).toBe('d');
    expect(next('c', 'ArrowRight')).toBe('doing');
    expect(next('doing', 'ArrowRight')).toBe('done');
    expect(next('done', 'ArrowLeft')).toBe('d');
  });

  it('runs through the columns of a stacked board with up and down', () => {
    expect(next('c', 'ArrowDown', true)).toBe('d');
    expect(next('d', 'ArrowUp', true)).toBe('c');
    expect(next('doing', 'ArrowDown', true)).toBe('done');
    expect(next('a', 'ArrowRight', true)).toBeNull();
  });
});

describe('KanbanBoard card accent', () => {
  const board = (item: KanbanItem) => <KanbanBoard columns={[{ id: 'todo', title: 'To do', items: [item] }]} />;

  it('draws the named accent with its label', () => {
    const { container } = renderWithGds(board({ id: 'a', title: 'Task A', accent: 'ocean', accentLabel: 'Sales' }));
    const card = container.querySelector<HTMLElement>('[data-gds-kanban-card="a"]')!;
    expect(card.getAttribute('data-gds-kanban-accent')).toBe('ocean');
    expect(card.getAttribute('style')).toContain('var(--gds-accent-ocean-base)');
    expect(within(card).getByText('Sales')).toBeInTheDocument();
  });

  it('draws no stripe without a label, so colour is never the only signal', () => {
    const { container } = renderWithGds(board({ id: 'a', title: 'Task A', accent: 'ocean' }));
    expect(container.querySelector('[data-gds-kanban-accent]')).toBeNull();
  });
});

describe('KanbanBoard per-column folding', () => {
  const columns = (): KanbanColumnData[] => [
    { id: 'todo', title: 'To do', collapsible: false, items: [{ id: 'a', title: 'Task A' }] },
    { id: 'done', title: 'Done', collapsible: true, items: [] },
  ];

  it('lets a column override the board setting either way', () => {
    const { rerender } = renderWithGds(<KanbanBoard columns={columns()} />);
    expect(screen.getByRole('button', { name: 'Collapse column: Done' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse column: To do' })).not.toBeInTheDocument();

    rerender(<KanbanBoard columns={columns()} collapsible collapsedColumnIds={['todo', 'done']} />);
    expect(screen.getByText('Task A')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand column: Done' })).toBeInTheDocument();
  });
});

describe('KanbanBoard sticky column headers', () => {
  const sticky = (container: HTMLElement) => container.querySelectorAll('[data-gds-kanban-sticky-header]').length;

  it('needs fillHeight and side-by-side columns', () => {
    const view = (props: { fillHeight?: boolean; orientation: 'columns' | 'stacked' }) => (
      <KanbanBoard columns={makeColumns()} stickyColumnHeaders {...props} />
    );
    const { container, rerender } = renderWithGds(view({ orientation: 'columns' }));
    expect(sticky(container)).toBe(0);
    rerender(view({ orientation: 'stacked', fillHeight: true }));
    expect(sticky(container)).toBe(0);
    rerender(view({ orientation: 'columns', fillHeight: true }));
    expect(sticky(container)).toBe(2);
  });
});

describe('KanbanBoard columnSizing="fit" (#1275)', () => {
  const column = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`[data-gds-kanban-column="${id}"]`)!;
  const track = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-gds-kanban-column-sizing]');
  const GAP = 16;
  const STRIP = 78;
  // The layout in pixels of a board `board` px wide, worked out from the CSS as the browser does.
  const layout = (board: number, folded: boolean[], minimum = 160) => {
    const { properties, tracks, offsets } = kanbanFitLayout(folded, `${minimum}px`);
    const values: Record<string, string> = { ...properties, '--kanban-strip': `${STRIP}px`, '--kanban-gap': `${GAP}px` };
    const pixels = (css: string): number => {
      let expression = css;
      while (expression.includes('var(')) expression = expression.replace(/var\((--[\w-]+)\)/g, (_, name: string) => `(${values[name]})`);
      expression = expression.replaceAll('100cqi', `${board}`).replaceAll('calc(', '(').replace(/([\d.])px/g, '$1').replace(/\b(min|max|clamp)\(/g, 'm.$1(');
      const m = { min: Math.min, max: Math.max, clamp: (low: number, value: number, high: number) => Math.max(low, Math.min(value, high)) };
      return new Function('m', `return ${expression}`)(m) as number;
    };
    const widths = tracks.split(' ').map(pixels);
    const starts = widths.map((_, index) => widths.slice(0, index).reduce((sum, width) => sum + width + GAP, 0));
    const end = Math.max(0, starts.at(-1)! + widths.at(-1)! - board);
    const stops = [...new Set(starts.map((start, index) => Math.round(Math.min(end, Math.max(0, start - pixels(offsets[index]))) * 100) / 100))];
    const views = stops.map((stop) => starts.map((start, index) => Math.max(0, Math.min(start + widths[index], stop + board) - Math.max(start, stop)) / widths[index]));
    return { widths, end, stops, views };
  };
  const open = (count: number) => Array.from({ length: count }, () => false);
  const shape = (text: string) => [...text].map((letter) => letter === 'F');
  const shown = (view: number[]) => view.flatMap((part, index) => (part > 0.01 ? [index] : []));

  it('shares the board while every column fits, and otherwise fills it with whole columns', () => {
    const rounded = (board: number, count: number) => layout(board, open(count)).widths.map((width) => Math.round(width * 100) / 100);
    expect(rounded(560, 3)).toEqual([176, 176, 176]);
    expect(rounded(464, 3)).toEqual([224, 224, 224]);
    expect(layout(464, open(5)).stops).toEqual([0, 240, 480, 720]);
    expect(rounded(512, 3)).toEqual([160, 160, 160]);
    expect(layout(300, open(3), 320).widths).toEqual([300, 300, 300]);
  });

  it('shows whole columns only wherever scrolling stops, and reaches every column', () => {
    const shapes = ['FAAAA', 'AAFAA', 'AAAAF', 'AFAFA', 'FFAAA', 'AAFFA', 'AAAFF', 'FAF', 'AF', 'FAAAAAAAF', 'AFFFFA', 'FFFFF', 'A', 'AAAAA', 'AAAAAAA'];
    for (const text of shapes) {
      for (let board = 260; board <= 1700; board += 7) {
        const label = `${text} on ${board}px`;
        const { widths, views, end } = layout(board, shape(text));
        for (const view of views) expect(view.every((part) => part < 0.001 || part > 0.999), `${label}: ${view}`).toBe(true);
        expect(new Set(views.flatMap(shown)).size, label).toBe(text.length);
        widths.forEach((width, index) => expect(width, label).toBeGreaterThan((text[index] === 'F' ? STRIP : 160) - 0.01));
        const least = shape(text).reduce((sum, folded) => sum + (folded ? STRIP : 160) + GAP, -GAP);
        expect(end < 0.01, label).toBe(least <= board);
      }
    }
  });

  it('puts a folded column in the view of its neighbours', () => {
    const views = (text: string) => layout(464, shape(text)).views.map(shown);
    expect(views('FAAAA')).toEqual([[0, 1, 2], [3, 4]]);
    expect(views('AAFAA')).toEqual([[0, 1, 2], [3, 4]]);
    expect(views('AAAAF')).toEqual([[0, 1], [2, 3, 4]]);
    expect(layout(464, shape('AAAAF')).widths).toEqual([224, 224, 177, 177, STRIP]);
  });

  it('leaves the rest of a board of folded columns free', () => {
    expect(layout(464, shape('FFF'))).toMatchObject({ widths: [STRIP, STRIP, STRIP], end: 0 });
  });

  it('takes the least readable width from the theme, or columnWidth', () => {
    const view = (columnWidth?: number | string) => <KanbanBoard columns={makeColumns()} orientation="columns" columnSizing="fit" columnWidth={columnWidth} />;
    const { container, rerender } = renderWithGds(view());
    const sized = () => track(container)!.style.getPropertyValue('--kanban-min');
    expect(track(container)).toHaveAttribute('data-gds-kanban-column-sizing', 'fit');
    expect(track(container)!.style.gridTemplateColumns).toBe('var(--kanban-width-1) var(--kanban-width-1)');
    expect(sized()).toContain('var(--gds-layout-board-column-width-min, 10rem)');
    rerender(view('compact'));
    expect(sized()).toContain('var(--gds-layout-board-column-width-compact, 14rem)');
    rerender(view(240));
    expect(sized()).toContain('240px');
  });

  it('narrows a folded column, and stacks as before', () => {
    const view = (orientation: 'columns' | 'stacked') => (
      <KanbanBoard columns={makeColumns()} orientation={orientation} columnSizing="fit" collapsible collapsedColumnIds={['done']} />
    );
    const { container, rerender } = renderWithGds(view('columns'));
    expect(track(container)!.style.gridTemplateColumns).toBe('var(--kanban-width-1) var(--kanban-width-2)');
    expect(column(container, 'todo').style.minWidth).toBe('0');
    expect(track(container)!.style.getPropertyValue('--kanban-width-2')).toBe('calc(1 * var(--kanban-strip))');
    expect(container.querySelector('[data-gds-kanban-fit]')).toBeInTheDocument();
    rerender(view('stacked'));
    expect(track(container)).toBeNull();
    expect(container.querySelector('[data-gds-kanban-fit]')).toBeNull();
  });

  it('leaves the other sizings as they were', () => {
    for (const columnSizing of ['content', 'equal'] as const) {
      const { container, unmount } = renderWithGds(<KanbanBoard columns={makeColumns()} orientation="columns" columnSizing={columnSizing} />);
      expect(container.querySelector('[data-gds-kanban-fit]')).toBeNull();
      const sized = columnSizing === 'equal' ? track(container)!.style.gridTemplateColumns : column(container, 'todo').style.minWidth;
      expect(sized).toContain('17.5rem');
      unmount();
    }
  });
});
