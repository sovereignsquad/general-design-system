import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GdsTaskRow } from './GdsTaskRow';

const row = () => document.querySelector<HTMLElement>('[data-gds-task-row]')!;

describe('GdsTaskRow', () => {
  it('names the checkbox by the title and reports its new state', async () => {
    const onDoneChange = vi.fn();
    renderWithGds(<GdsTaskRow title="Book the room" meta="Due Friday" onDoneChange={onDoneChange} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Book the room' }));
    expect(onDoneChange).toHaveBeenCalledWith(true);
    expect(screen.getByText('Due Friday')).toBeInTheDocument();
  });

  it('strikes a done title through, and says so in text without a checkbox', () => {
    renderWithGds(<GdsTaskRow title="Book the room" done />);
    expect(screen.getByText('Book the room')).toHaveStyle({ textDecoration: 'line-through' });
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('does not change a disabled checkbox', async () => {
    const onDoneChange = vi.fn();
    renderWithGds(<GdsTaskRow title="Book the room" checkLabel="Finish booking" onDoneChange={onDoneChange} doneDisabled />);
    expect(screen.getByRole('checkbox', { name: 'Finish booking' })).toBeDisabled();
    await userEvent.click(row().querySelector('[data-gds-task-row-check]')!);
    expect(onDoneChange).not.toHaveBeenCalled();
  });

  it('opens from the title and reports the open details', async () => {
    const onOpen = vi.fn();
    renderWithGds(<GdsTaskRow title="Book the room" onOpen={onOpen} expanded current>Bring a projector</GdsTaskRow>);
    const title = screen.getByRole('button', { name: 'Book the room' });
    expect(title).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(title);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(row()).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('Bring a projector')).toBeInTheDocument();
  });

  it('paints the edge from tokens and leaves out the card when plain', () => {
    renderWithGds(<GdsTaskRow title="Book the room" accent="ocean" surface="plain" />);
    expect(row().style.borderInlineStart).toContain('var(--gds-accent-ocean-base)');
    expect(row()).not.toHaveClass('mantine-Paper-root');
  });
});
