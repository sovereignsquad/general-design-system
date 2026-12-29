import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { mockPointer } from '../../../test-utils/pointer';
import { ChatInput } from './ChatSurface';

afterEach(() => vi.restoreAllMocks());

const field = () => screen.getByRole('textbox') as HTMLTextAreaElement;

describe('ChatInput Return key', () => {
  it('sends on Enter and breaks the line on Shift+Enter with a fine pointer', async () => {
    const onSend = vi.fn();
    renderWithGds(<ChatInput onSend={onSend} />);
    await userEvent.type(field(), 'one{Shift>}{Enter}{/Shift}two{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith('one\ntwo');
    expect(field().getAttribute('enterkeyhint')).toBe('send');
  });

  it('breaks the line on Return with a coarse pointer and sends with the button', async () => {
    mockPointer('coarse');
    const onSend = vi.fn();
    renderWithGds(<ChatInput onSend={onSend} />);
    await userEvent.type(field(), 'one{Enter}two');
    expect(onSend).not.toHaveBeenCalled();
    expect(field().getAttribute('enterkeyhint')).toBe('enter');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith('one\ntwo');
  });
});

describe('ChatInput autofill', () => {
  it('turns browser autofill off', () => {
    renderWithGds(<ChatInput onSend={() => {}} />);
    expect(field().getAttribute('autocomplete')).toBe('off');
  });
});
