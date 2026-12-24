import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { ActionBar } from './ActionBar';

describe('ActionBar labels and identity', () => {
  it('shows the label override and uses it as the accessible name', () => {
    renderWithGds(<ActionBar primary={{ action: 'save', label: 'Save setup' }} />);

    const button = screen.getByRole('button', { name: 'Save setup' });
    expect(button).toHaveTextContent('Save setup');
    expect(button).toHaveAttribute('aria-label', 'Save setup');
  });

  it('keeps ariaLabel ahead of the label override', () => {
    renderWithGds(<ActionBar primary={{ action: 'save', label: 'Save setup', ariaLabel: 'Save setup for camera one' }} />);

    expect(screen.getByRole('button', { name: 'Save setup for camera one' })).toHaveTextContent('Save setup');
  });

  it('falls back to the vocabulary label for an empty label', () => {
    renderWithGds(<ActionBar primary={{ action: 'save', label: '' }} />);

    expect(screen.getByRole('button', { name: 'Save' })).toHaveTextContent('Save');
  });

  it('emits ids as data-gds-action-id and never as DOM ids', () => {
    const { container } = renderWithGds(
      <ActionBar
        primary={{ action: 'save', id: 'save-setup' }}
        secondary={[{ action: 'edit', id: 'rename' }]}
        iconOnly={[{ action: 'help', id: 'guide' }]}
      />,
    );

    for (const id of ['save-setup', 'rename', 'guide']) {
      expect(container.querySelector(`[data-gds-action-id="${id}"]`)).not.toBeNull();
      expect(container.querySelector(`#${id}`)).toBeNull();
    }
  });

  it('renders repeated semantic ids without duplicate-key errors, with and without ids', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const first = vi.fn();
    const second = vi.fn();

    renderWithGds(
      <ActionBar
        secondary={[{ action: 'edit', label: 'Edit setup' }, { action: 'edit', label: 'Edit owner' }]}
        tertiary={[{ action: 'edit', id: 'a', label: 'A' }, { action: 'edit', id: 'b', label: 'B' }]}
        iconOnly={[
          { action: 'settings', ariaLabel: 'Stats', onClick: first },
          { action: 'settings', ariaLabel: 'QR', onClick: second },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'QR' }));

    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('keeps id-less actions mounted and focused when an earlier action is added or removed', () => {
    const bar = (withCancel: boolean) => (
      <ActionBar
        secondary={[...(withCancel ? [{ action: 'cancel' as const }] : []), { action: 'edit' }]}
        tertiary={[...(withCancel ? [{ action: 'reset' as const }] : []), { action: 'delete' }]}
        iconOnly={[...(withCancel ? [{ action: 'settings' as const }] : []), { action: 'help' }]}
      />
    );
    const { rerender } = renderWithGds(bar(false));

    for (const name of ['Edit', 'Delete', 'Help']) {
      const button = screen.getByRole('button', { name });
      button.focus();
      rerender(bar(true));
      expect(screen.getByRole('button', { name })).toBe(button);
      expect(button).toHaveFocus();
      rerender(bar(false));
      expect(screen.getByRole('button', { name })).toBe(button);
      expect(button).toHaveFocus();
    }
  });

  it('names vocabularyPacks when a pack action cannot be resolved', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderWithGds(<ActionBar primary={{ action: 'camera:archive' }} />))
      .toThrow(/Unknown semantic action: camera:archive.*vocabularyPacks/);
    error.mockRestore();
  });
});
