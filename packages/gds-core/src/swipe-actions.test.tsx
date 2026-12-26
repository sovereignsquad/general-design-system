import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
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
  it('opens from the visible button, runs an action and returns focus', async () => {
    const user = userEvent.setup();
    const { archive, toggle } = setup();
    expect(action()).toBeNull();
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await user.tab();
    expect(document.activeElement).toBe(action());
    await user.keyboard('{Enter}');
    expect(archive).toHaveBeenCalledTimes(1);
    expect(action()).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const { toggle } = setup();
    await user.click(toggle);
    await user.keyboard('{Escape}');
    expect(action()).toBeNull();
  });

  it('opens on a swipe toward the start and closes on the way back, without running anything', () => {
    const { swipe, archive, open, row } = setup();
    swipe(-80);
    expect(action()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weekly report' }));
    expect(open).not.toHaveBeenCalled();
    swipe(80);
    expect(action()).toBeNull();
    expect(archive).not.toHaveBeenCalled();
    expect(row.style.touchAction).toBe('pan-y');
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

  it('mirrors the swipe under right-to-left', () => {
    const { swipe, row } = setup();
    row.style.direction = 'rtl';
    swipe(-80);
    expect(action()).toBeNull();
    swipe(80);
    expect(action()).toBeTruthy();
  });
});
