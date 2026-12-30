import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSortableList, gdsSortableMove, type GdsSortableListProps, type GdsSortableMove } from './GdsSortableList.client';
import { hu } from './locales/hu';

const tracks = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Bravo' }, { id: 'c', label: 'Charlie' }];

function setup({ disabled = false, ...props }: Partial<GdsSortableListProps> = {}) {
  const onMove = vi.fn<(move: GdsSortableMove) => void>();
  function List() {
    const [items, setItems] = useState(tracks);
    return (
      <GdsSortableList
        label="Playlist"
        items={items}
        disabled={disabled}
        {...props}
        onMove={(move) => {
          onMove(move);
          setItems((current) => move.order.map((id) => current.find((item) => item.id === id)!));
        }}
      />
    );
  }
  renderWithGds(<List />);
  const rows = () => within(screen.getByRole('list', { name: 'Playlist' })).getAllByRole('listitem');
  return { onMove, order: () => rows().map((row) => row.getAttribute('data-gds-sortable-item')) };
}

/** jsdom has no layout, so the rows get one: 40px each, stacked. */
function layoutRows() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: Element) {
    const row = this.closest('[data-gds-sortable-item]');
    const top = row ? Array.from(row.parentElement!.children).indexOf(row) * 40 : 0;
    return { x: 0, y: top, top, bottom: top + 40, left: 0, right: 200, width: 200, height: 40, toJSON: () => ({}) } as DOMRect;
  });
}

const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
const announced = () => screen.getAllByRole('status').map((node) => node.textContent).join('|');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('gdsSortableMove', () => {
  it('reports the neighbours of the new position', () => {
    expect(gdsSortableMove(['a', 'b', 'c'], 0, 1)).toEqual({ id: 'a', from: 0, to: 1, previousId: 'b', nextId: 'c', order: ['b', 'a', 'c'] });
    expect(gdsSortableMove(['a', 'b', 'c'], 2, 0)).toMatchObject({ id: 'c', previousId: null, nextId: 'a' });
    expect(gdsSortableMove(['a', 'b', 'c'], 0, 2)).toMatchObject({ previousId: 'c', nextId: null });
  });

  it('is null when nothing would change', () => {
    expect([gdsSortableMove(['a'], 0, 0), gdsSortableMove(['a', 'b'], 0, -1), gdsSortableMove(['a', 'b'], 1, 2)]).toEqual([null, null, null]);
  });
});

describe('GdsSortableList', () => {
  it('moves a row with the buttons, keeps focus and announces the position', async () => {
    const user = userEvent.setup();
    const { onMove, order } = setup();

    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));

    expect(order()).toEqual(['b', 'a', 'c']);
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', previousId: 'b', nextId: 'c' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Alpha down' }));
    expect(announced()).toContain('Alpha moved to position 2 of 3');

    await user.keyboard('{Enter}');
    expect(order()).toEqual(['b', 'c', 'a']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Alpha down' }));
  });

  it('keeps the end buttons focusable and inert', async () => {
    const user = userEvent.setup();
    const { onMove } = setup();
    const up = screen.getByRole('button', { name: 'Move Alpha up' });

    expect(up.getAttribute('aria-disabled')).toBe('true');
    await user.click(up);

    expect(onMove).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(up);
  });

  it('picks up, moves and drops from the keyboard', async () => {
    layoutRows();
    const user = userEvent.setup();
    const { onMove, order } = setup();
    screen.getByRole('button', { name: 'Reorder Alpha' }).focus();

    await user.keyboard(' ');
    await tick();
    await user.keyboard('{ArrowDown}');
    await tick();
    await user.keyboard(' ');
    await tick();

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', to: 1, previousId: 'b', nextId: 'c' }));
    expect(order()).toEqual(['b', 'a', 'c']);
    expect(announced()).toContain('Alpha moved to position 2 of 3');
  });

  it('cancels a keyboard move with Escape', async () => {
    layoutRows();
    const user = userEvent.setup();
    const { onMove } = setup();
    screen.getByRole('button', { name: 'Reorder Alpha' }).focus();

    await user.keyboard(' ');
    await tick();
    await user.keyboard('{ArrowDown}');
    await tick();
    await user.keyboard('{Escape}');
    await tick();

    expect(onMove).not.toHaveBeenCalled();
    expect(announced()).toContain('Reordering cancelled. Alpha is back at position 1 of 3');
  });

  it('gives the lifted row an opaque surface', async () => {
    layoutRows();
    const user = userEvent.setup();
    setup();
    const handle = screen.getByRole('button', { name: 'Reorder Alpha' });
    const row = handle.closest<HTMLElement>('[data-gds-sortable-item]')!;
    handle.focus();
    expect(row.style.backgroundColor).toBe('');

    await user.keyboard(' ');
    await tick();
    expect(row.style.backgroundColor).toBe('var(--gds-bg-card, var(--mantine-color-body))');

    await user.keyboard('{Escape}');
    await tick();
    expect(row.style.backgroundColor).toBe('');
  });

  it('gives a row its own background back after a drag', async () => {
    layoutRows();
    const user = userEvent.setup();
    setup({ rowProps: { bg: 'rgb(1, 2, 3)' } });
    const handle = screen.getByRole('button', { name: 'Reorder Alpha' });
    const row = handle.closest<HTMLElement>('[data-gds-sortable-item]')!;
    handle.focus();
    await user.keyboard(' ');
    await tick();
    expect(row.style.background).toBe('var(--gds-bg-card, var(--mantine-color-body))');
    await user.keyboard('{Escape}');
    await tick();
    expect(row.style.background).toBe('rgb(1, 2, 3)');
  });

  it('lets a row wrap its move buttons under a name that large text squeezes', () => {
    setup();
    const row = screen.getByRole('button', { name: 'Reorder Alpha' }).closest<HTMLElement>('[data-gds-sortable-item]')!;
    expect(row.querySelector<HTMLElement>('.mantine-Group-root')!.style.getPropertyValue('--group-wrap')).toBe('wrap');
  });

  it('shows no move controls when disabled', () => {
    setup({ disabled: true });
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('names the controls from the locale pack', () => {
    renderWithGds(<GdsSortableList label="Lista" items={tracks} onMove={() => {}} />, { locale: 'hu', messages: hu });
    expect(screen.getByRole('button', { name: hu['gds.sortable.moveUp'].replace('{item}', 'Alpha') })).toBeTruthy();
  });

  it('opens the moves as a menu from the handle, and returns the focus to it', async () => {
    const user = userEvent.setup();
    const { onMove, order } = setup({ moveControls: 'menu' });
    expect(screen.queryByRole('button', { name: 'Move Alpha down' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Reorder Alpha' }));
    expect((await screen.findByRole('menuitem', { name: 'Move Alpha up', hidden: true })).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('menuitem', { name: 'Move Alpha down', hidden: true }));

    expect(order()).toEqual(['b', 'a', 'c']);
    expect(onMove).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reorder Alpha' })));
  });

  it('still picks a row up from the keyboard when the handle opens a menu', async () => {
    layoutRows();
    const user = userEvent.setup();
    const { order } = setup({ moveControls: 'menu' });
    screen.getByRole('button', { name: 'Reorder Alpha' }).focus();
    for (const key of [' ', '{ArrowDown}', ' ']) {
      await user.keyboard(key);
      await tick();
    }
    expect(screen.queryByRole('menuitem', { hidden: true })).toBeNull();
    expect(order()).toEqual(['b', 'a', 'c']);
  });

  it('reports picking up, dropping and cancelling', async () => {
    layoutRows();
    const user = userEvent.setup();
    const events: string[] = [];
    setup({
      onDragStart: (id) => events.push(`start ${id}`),
      onDragCancel: (id) => events.push(`cancel ${id}`),
      onDragEnd: (id, move) => events.push(`end ${id} ${move?.to ?? 'same place'}`),
    });
    screen.getByRole('button', { name: 'Reorder Alpha' }).focus();
    for (const key of [' ', '{ArrowDown}', '{Escape}', ' ', '{ArrowDown}', ' ', ' ', ' ']) {
      await user.keyboard(key);
      await tick();
    }
    expect(events).toEqual(['start a', 'cancel a', 'start a', 'end a 1', 'start a', 'end a same place']);
  });

  it('styles rows from props, by item and state', () => {
    setup({ rowProps: (item, { index }) => ({ withBorder: false, 'data-place': index, style: { borderInlineStart: item.id === 'a' ? '3px solid red' : undefined } }) });
    const [first, second] = within(screen.getByRole('list', { name: 'Playlist' })).getAllByRole('listitem');
    expect(first!.hasAttribute('data-with-border')).toBe(false);
    expect(first!.getAttribute('data-place')).toBe('0');
    expect(first!.style.borderInlineStart).toContain('red');
    expect(second!.style.borderInlineStart).toBe('');
  });
});

describe('GdsSortableList saving', () => {
  function save() {
    const saves: { resolve: () => void; reject: (reason: Error) => void }[] = [];
    const sent: string[][] = [];
    const onMoveError = vi.fn();
    function List() {
      const [items, setItems] = useState(tracks);
      return (
        <GdsSortableList
          label="Playlist"
          items={items}
          onMoveError={onMoveError}
          onMove={async (move) => {
            sent.push(move.order);
            await new Promise<void>((resolve, reject) => { saves.push({ resolve, reject }); });
            setItems((current) => move.order.map((id) => current.find((item) => item.id === id)!));
          }}
        />
      );
    }
    const { unmount } = renderWithGds(<List />);
    const order = () => within(screen.getByRole('list', { name: 'Playlist' })).getAllByRole('listitem').map((row) => row.getAttribute('data-gds-sortable-item'));
    return { saves, sent, unmount, onMoveError, order };
  }

  it('announces a move only after it is saved', async () => {
    const user = userEvent.setup();
    const { saves, order } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    expect(order()).toEqual(['b', 'a', 'c']);
    expect(announced()).not.toContain('moved');

    await act(async () => saves[0]!.resolve());
    expect(order()).toEqual(['b', 'a', 'c']);
    expect(announced()).toContain('Alpha moved to position 2 of 3');
  });

  it('puts a row back, shows it and announces it when the save fails, and keeps the focus', async () => {
    const user = userEvent.setup();
    const { saves, order, onMoveError } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    const offline = new Error('offline');
    await act(async () => saves[0]!.reject(offline));

    expect(order()).toEqual(['a', 'b', 'c']);
    expect(announced()).toContain('The move was not saved. Alpha is back at position 1 of 3');
    expect(document.querySelector('[data-gds-sortable-item="a"] [data-gds-sortable-failure]')).not.toBeNull();
    expect(onMoveError).toHaveBeenCalledWith(offline, expect.objectContaining({ id: 'a', to: 1 }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move Alpha down' }));

    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    expect(document.querySelector('[data-gds-sortable-failure]')).toBeNull();
  });

  it('keeps a later move when an earlier one fails', async () => {
    const user = userEvent.setup();
    const { saves, order } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    await user.click(screen.getByRole('button', { name: 'Move Charlie up' }));
    expect(order()).toEqual(['b', 'c', 'a']);
    await act(async () => saves[0]!.reject(new Error('offline')));
    expect(order()).toEqual(['a', 'b', 'c']);
  });

  it('saves one move at a time, each against the order saved before it', async () => {
    const user = userEvent.setup();
    const { saves, order, sent } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    expect(order()).toEqual(['b', 'c', 'a']);
    expect(sent).toEqual([['b', 'a', 'c']]);

    await act(async () => saves[0]!.resolve());
    expect(order()).toEqual(['b', 'c', 'a']);
    expect(sent).toEqual([['b', 'a', 'c'], ['b', 'c', 'a']]);
    await act(async () => saves[1]!.resolve());
    expect(order()).toEqual(['b', 'c', 'a']);
    expect(announced()).toContain('Alpha moved to position 3 of 3');
  });

  it('leaves a failed move out of the order of the next one', async () => {
    const user = userEvent.setup();
    const { saves, order, sent } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    await user.click(screen.getByRole('button', { name: 'Move Charlie up' }));
    await user.click(screen.getByRole('button', { name: 'Move Charlie up' }));
    expect(order()).toEqual(['c', 'b', 'a']);
    await act(async () => saves[0]!.reject(new Error('offline')));
    expect(sent.at(-1)).toEqual(['c', 'a', 'b']);
    await act(async () => saves[1]!.resolve());
    expect(order()).toEqual(['c', 'a', 'b']);
  });

  it('still saves a waiting move after the list is gone', async () => {
    const user = userEvent.setup();
    const { saves, sent, unmount } = save();
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    await user.click(screen.getByRole('button', { name: 'Move Alpha down' }));
    unmount();
    await act(async () => saves[0]!.resolve());
    expect(sent).toEqual([['b', 'a', 'c'], ['b', 'c', 'a']]);
  });

  it('announces a keyboard drop only after it is saved', async () => {
    layoutRows();
    const user = userEvent.setup();
    const { saves } = save();
    screen.getByRole('button', { name: 'Reorder Alpha' }).focus();
    for (const key of [' ', '{ArrowDown}', ' ']) {
      await user.keyboard(key);
      await tick();
    }
    expect(announced()).not.toContain('moved');
    await act(async () => saves[0]!.resolve());
    expect(announced()).toContain('Alpha moved to position 2 of 3');
  });
});

describe('GdsSortableList on touch', () => {
  const finger = (pointerId: number, clientX: number, clientY: number) => ({ pointerId, pointerType: 'touch', isPrimary: pointerId === 1, button: 0, clientX, clientY });

  async function touchDrag() {
    layoutRows();
    const events: string[] = [];
    renderWithGds(
      <GdsSortableList label="Playlist" items={tracks} onMove={() => {}} onDragStart={() => events.push('start')} onDragCancel={() => events.push('cancel')} />,
    );
    const handle = screen.getByRole('button', { name: 'Reorder Alpha' });
    fireEvent.pointerDown(handle, finger(1, 5, 5));
    fireEvent.pointerMove(document, finger(1, 5, 15));
    await tick();
    expect(events).toEqual(['start']);
    fireEvent.pointerDown(document.body, finger(2, 90, 90));
    await tick();
    return { events, handle };
  }

  it('picks a row up at once and keeps the finger for the drag', async () => {
    const { events, handle } = await touchDrag();
    expect(handle.style.touchAction).toBe('none');
    expect(events).toEqual(['start']);
    fireEvent.pointerUp(document, finger(1, 5, 15));
    await tick();
  });

  it('leaves a pinch to the page in accessibility mode and puts the row back', async () => {
    window.localStorage.setItem('gds-accessibility-mode', 'on');
    try {
      const { events, handle } = await touchDrag();
      expect(handle.style.touchAction).toBe('pinch-zoom');
      expect(events).toEqual(['start', 'cancel']);
    } finally {
      window.localStorage.removeItem('gds-accessibility-mode');
    }
  });
});
