import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSwipeActions } from './GdsSwipeActions.client';

function setup() {
  const archive = vi.fn();
  const open = vi.fn();
  const view = renderWithGds(
    <GdsSwipeActions label="Weekly report" actions={[{ id: 'archive', label: 'Archive', onSelect: archive }]}>
      <button type="button" onClick={open}>Weekly report</button>
    </GdsSwipeActions>,
  );
  const row = view.container.querySelector<HTMLElement>('[data-gds-swipe-row]')!;
  const toggle = screen.getByRole('button', { name: 'Actions for Weekly report' });
  const swipe = (dx: number, dy = 0, pointerType = 'touch') => {
    const base = { pointerId: 1, pointerType, isPrimary: true };
    fireEvent.pointerDown(row, { ...base, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(row, { ...base, clientX: 200 + dx, clientY: 100 + dy });
    fireEvent.pointerUp(row, { ...base, clientX: 200 + dx, clientY: 100 + dy });
  };
  return { archive, open, row, toggle, swipe };
}

const action = () => screen.queryByRole('button', { name: 'Archive' });

describe('GdsSwipeActions', () => {
  it('offers the actions from the visible menu button, by keyboard', async () => {
    const user = userEvent.setup();
    const { archive, toggle } = setup();
    expect(action()).toBeNull();
    toggle.focus();
    await user.keyboard('{Enter}');
    const item = await screen.findByRole('menuitem', { name: 'Archive', hidden: true });
    await waitFor(() => expect(document.activeElement).toBe(item));
    await user.keyboard('{Enter}');
    expect(archive).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });

  it('runs a swiped-open action, hides the buttons and focuses the menu button', async () => {
    const user = userEvent.setup();
    const { archive, toggle, swipe } = setup();
    swipe(-80);
    await user.click(action()!);
    expect(archive).toHaveBeenCalledTimes(1);
    expect(action()).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('hides the swiped-open buttons on Escape', async () => {
    const user = userEvent.setup();
    const { swipe } = setup();
    swipe(-80);
    action()!.focus();
    await user.keyboard('{Escape}');
    expect(action()).toBeNull();
  });

  it('opens on a swipe toward the start and closes on the way back, without running anything', () => {
    const { swipe, archive, open, row } = setup();
    swipe(-80);
    expect(action()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weekly report' }), { detail: 1 });
    expect(open).not.toHaveBeenCalled();
    swipe(80);
    expect(action()).toBeNull();
    expect(archive).not.toHaveBeenCalled();
    expect(row.style.touchAction).toBe('pan-y pinch-zoom');
  });

  it('ignores a short swipe, a vertical movement and a mouse drag', () => {
    const { swipe, open } = setup();
    swipe(-30);
    swipe(-80, 120);
    swipe(-80, 0, 'mouse');
    expect(action()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Weekly report' }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('keeps a keyboard click after a swipe', () => {
    const { swipe, open } = setup();
    swipe(-80);
    fireEvent.click(screen.getByRole('button', { name: 'Weekly report' }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('cancels the swipe when a second finger touches anywhere', () => {
    const { row } = setup();
    const first = { pointerId: 1, pointerType: 'touch', isPrimary: true };
    fireEvent.pointerDown(row, { ...first, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(row, { ...first, clientX: 120, clientY: 100 });
    fireEvent.pointerDown(document.body, { pointerId: 2, pointerType: 'touch', isPrimary: false });
    fireEvent.pointerUp(row, { ...first, clientX: 120, clientY: 100 });
    expect(action()).toBeNull();
    expect(row.style.transform).toBe('');
  });

  it('leaves every touch to the browser while the page is pinch-zoomed', () => {
    const viewport = Object.assign(new EventTarget(), { scale: 2 });
    vi.stubGlobal('visualViewport', viewport);
    const { swipe, row } = setup();
    swipe(-80);
    expect(action()).toBeNull();
    expect(row.style.touchAction).toBe('');
    act(() => {
      viewport.scale = 1;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(row.style.touchAction).toBe('pan-y pinch-zoom');
    swipe(-80);
    expect(action()).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('mirrors the swipe under right-to-left', () => {
    const { swipe, row } = setup();
    row.style.direction = 'rtl';
    swipe(-80);
    expect(action()).toBeNull();
    swipe(80);
    expect(action()).toBeTruthy();
  });

  it('shows one row of a group at a time and reports it', () => {
    const events: string[] = [];
    const row = (name: string, group?: string) => (
      <GdsSwipeActions key={name} label={name} group={group} onOpenChange={(isOpen) => events.push(`${name} ${isOpen}`)} actions={[{ id: 'archive', label: `Archive ${name}`, onSelect: () => {} }]}>
        <span>{name}</span>
      </GdsSwipeActions>
    );
    renderWithGds(<>{row('one', 'inbox')}{row('two', 'inbox')}{row('other', 'sent')}{row('alone')}</>);
    const swipe = (name: string) => {
      const surface = screen.getByText(name).closest('[data-gds-swipe-row]')!;
      const base = { pointerId: 1, pointerType: 'touch', isPrimary: true, clientY: 100 };
      fireEvent.pointerDown(surface, { ...base, clientX: 200 });
      fireEvent.pointerMove(surface, { ...base, clientX: 120 });
      fireEvent.pointerUp(surface, { ...base, clientX: 120 });
    };
    const shown = () => screen.queryAllByRole('button', { name: /^Archive/ }).map((button) => button.textContent);
    swipe('one');
    swipe('one');
    swipe('other');
    swipe('alone');
    expect(shown()).toEqual(['Archive one', 'Archive other', 'Archive alone']);
    swipe('two');
    expect(shown()).toEqual(['Archive two', 'Archive other', 'Archive alone']);
    expect(events).toEqual(['one true', 'other true', 'alone true', 'one false', 'two true']);

    fireEvent.click(screen.getByRole('button', { name: 'Actions for one' }));
    expect(shown()).toEqual(['Archive other', 'Archive alone']);
  });

  it('has buttons that grow with the text size', () => {
    const { toggle, swipe } = setup();
    expect(toggle.style.minBlockSize).toBe('var(--gds-control-height-md-scaled)');
    swipe(-80);
    expect(action()!.style.minHeight).toBe('var(--gds-control-height-md-scaled)');
  });
});
