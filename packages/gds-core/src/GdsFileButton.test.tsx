import { createRef } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GdsFileButton } from './GdsFileButton.client';

const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;
const file = (name: string) => new File(['x'], name, { type: 'image/png' });

describe('GdsFileButton', () => {
  it('is one button, and Enter, Space and a click open the file dialog', async () => {
    const parentClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    renderWithGds(<div onClick={parentClick}><GdsFileButton ref={ref} onFiles={() => {}}>Choose photos</GdsFileButton></div>);
    const button = screen.getByRole('button', { name: 'Choose photos' });
    expect(ref.current).toBe(button);
    expect(input()).not.toBeVisible();
    const open = vi.spyOn(input(), 'click');
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await userEvent.click(button);
    expect(open).toHaveBeenCalledTimes(3);
    expect(parentClick).toHaveBeenCalledTimes(3);
  });

  it('returns the chosen files, the same one twice, and nothing on cancel', async () => {
    const onFiles = vi.fn();
    renderWithGds(<GdsFileButton accept="image/*" multiple onFiles={onFiles}>Choose photos</GdsFileButton>);
    expect(input()).toHaveAttribute('accept', 'image/*');
    expect(input()).toHaveAttribute('multiple');
    const files = [file('a.png'), file('b.png')];
    await userEvent.upload(input(), files);
    expect(onFiles).toHaveBeenLastCalledWith(files);
    expect(input().value).toBe('');
    await userEvent.upload(input(), files);
    expect(onFiles).toHaveBeenCalledTimes(2);
    fireEvent.change(input(), { target: { files: [] } });
    expect(onFiles).toHaveBeenCalledTimes(2);
  });

  it('does not open while disabled', async () => {
    renderWithGds(<GdsFileButton disabled onFiles={() => {}}>Choose photos</GdsFileButton>);
    const open = vi.spyOn(input(), 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Choose photos' }));
    expect(open).not.toHaveBeenCalled();
  });
});
