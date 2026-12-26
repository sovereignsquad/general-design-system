import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSortableList, gdsSortableMove, type GdsSortableMove } from './GdsSortableList.client';
import { hu } from './locales/hu';

const tracks = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Bravo' }, { id: 'c', label: 'Charlie' }];

function setup({ disabled = false }: { disabled?: boolean } = {}) {
  const onMove = vi.fn<(move: GdsSortableMove) => void>();
  function List() {
    const [items, setItems] = useState(tracks);
    return (
      <GdsSortableList
        label="Playlist"
        items={items}
        disabled={disabled}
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
});
