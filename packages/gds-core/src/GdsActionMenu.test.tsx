import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsActionMenu } from './GdsActionMenu.client';

const actions = (onSelect = vi.fn()) => [
  { id: 'reply', label: 'Reply', onSelect },
  { id: 'pin', label: 'Pin', disabled: true, onSelect },
  { id: 'delete', label: 'Delete', destructive: true, onSelect },
];
const trigger = () => screen.getByRole('button', { name: 'Actions for Ana' });
const open = async () => {
  trigger().focus();
  await userEvent.keyboard('{Enter}');
  await screen.findByRole('menu', { hidden: true });
};

describe('GdsActionMenu (issue 1167)', () => {
  it('moves with arrows, Home and End, skips disabled, and selects with Enter', async () => {
    const onSelect = vi.fn();
    renderWithGds(<GdsActionMenu label="Actions for Ana" actions={actions(onSelect)} />);
    await open();
    // jsdom has no layout, so Mantine 9 sets `display: none` on the positioned menu.
    const item = (name: string) => screen.getByRole('menuitem', { name, hidden: true });
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(item('Delete'));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(item('Reply'));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(item('Delete'));
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledOnce();
    expect(item('Pin').getAttribute('data-disabled')).toBe('true');
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const onOpenChange = vi.fn();
    renderWithGds(<GdsActionMenu label="Actions for Ana" actions={actions()} onOpenChange={onOpenChange} />);
    await open();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu', { hidden: true })).toBeNull());
    expect(document.activeElement).toBe(trigger());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe('GdsActionMenu height', () => {
  it('scrolls when it is longer than the room beside the button', async () => {
    renderWithGds(<GdsActionMenu label="Actions for Ana" actions={actions()} />);
    await open();
    const menu = screen.getByRole('menu', { hidden: true });
    expect(menu.style.overflowY).toBe('auto');
    await waitFor(() => expect(menu.style.maxHeight).toMatch(/^calc\(.+px - var\(--gds-space-xs\)\)$/));
  });
});
