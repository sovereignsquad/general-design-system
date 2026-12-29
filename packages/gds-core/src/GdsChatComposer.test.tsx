import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { mockPointer } from '../../../test-utils/pointer';
import { GdsChatComposer, type GdsChatComposerProps } from './GdsChatComposer.client';

const mentions = [{ id: '1', label: 'Ana' }, { id: '2', label: 'Anders' }];
const png = () => new File(['x'], 'photo.png', { type: 'image/png' });

function Harness(props: Partial<GdsChatComposerProps>) {
  const [value, setValue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  return (
    <GdsChatComposer
      value={value}
      onChange={setValue}
      attachments={files}
      onAttachmentsChange={setFiles}
      {...props}
      onSend={(message) => { props.onSend?.(message); setValue(''); setFiles([]); }}
    />
  );
}

const field = () => screen.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement;

describe('GdsChatComposer (issue 1152)', () => {
  it('sends on Enter without a form, keeps focus and leaves Shift+Enter to the field', async () => {
    const onSend = vi.fn();
    renderWithGds(<Harness onSend={onSend} />);
    await userEvent.type(field(), 'one{Shift>}{Enter}{/Shift}two{Enter}');
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ text: 'one\ntwo', attachments: [] });
    expect(field().value).toBe('');
    expect(document.activeElement).toBe(field());
    expect(document.querySelector('form')).toBeNull();
  });

  it('turns browser autofill off in the field', () => {
    renderWithGds(<Harness />);
    expect(field()).toHaveAttribute('autocomplete', 'off');
  });

  it('passes attributes, handlers and a ref to the field without losing its own', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const ref = { current: null as HTMLTextAreaElement | null };
    const onFocus = vi.fn();
    const onKeyDown = vi.fn((event: { key: string; altKey: boolean; preventDefault: () => void }) => { if (event.altKey) event.preventDefault(); });
    renderWithGds(
      <Harness onSend={onSend} maxLength={20} inputProps={{ id: 'reply', ref, onFocus, onKeyDown, autoCapitalize: 'none', 'aria-describedby': 'hint', 'data-test-field': '' }} />,
    );
    expect(ref.current).toBe(field());
    expect(field().id).toBe('reply');
    expect(field().getAttribute('autocapitalize')).toBe('none');
    expect(field().getAttribute('autocomplete')).toBe('off');
    const [hint, counter] = field().getAttribute('aria-describedby')!.split(' ');
    expect(hint).toBe('hint');
    expect(document.getElementById(counter!)?.textContent).toBe('0 of 20 characters');
    expect(field().hasAttribute('data-test-field')).toBe(true);

    await user.type(field(), 'Hello');
    expect(onFocus).toHaveBeenCalledOnce();
    fireEvent.keyDown(field(), { key: 'Enter', altKey: true });
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledWith({ text: 'Hello', attachments: [] });
  });

  it('keeps focus after the send button', async () => {
    renderWithGds(<Harness />);
    await userEvent.type(field(), 'hi');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(document.activeElement).toBe(field());
  });

  it('sends nothing during composition', () => {
    const onSend = vi.fn();
    renderWithGds(<Harness onSend={onSend} />);
    fireEvent.change(field(), { target: { value: 'にほ' } });
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
  });

  it('chooses a mention with the arrows and Enter', async () => {
    const onSend = vi.fn();
    const onMentionSelect = vi.fn();
    renderWithGds(<Harness mentions={mentions} onSend={onSend} onMentionSelect={onMentionSelect} />);
    await userEvent.type(field(), 'hi @an');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status').textContent).toBe('Suggestions: 2');
    await userEvent.keyboard('{ArrowDown}');
    expect(field().getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);
    await userEvent.keyboard('{Enter}');
    expect(field().value).toBe('hi @Anders ');
    expect(onMentionSelect).toHaveBeenCalledWith(mentions[1]);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('closes suggestions on Escape and chooses one by pointer', async () => {
    renderWithGds(<Harness mentions={mentions} />);
    await userEvent.type(field(), '@a');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    await userEvent.type(field(), ' @an');
    await userEvent.click(screen.getByRole('option', { name: 'Ana' }));
    expect(field().value).toBe('@a @Ana ');
    expect(document.activeElement).toBe(field());
  });

  it('attaches by paste, sends and removes', async () => {
    const onSend = vi.fn();
    renderWithGds(<Harness onSend={onSend} />);
    fireEvent.paste(field(), { clipboardData: { files: [png()] } });
    expect(screen.getByText('photo.png')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Remove photo.png' }));
    expect(screen.queryByText('photo.png')).toBeNull();
    fireEvent.paste(field(), { clipboardData: { files: [png()] } });
    await userEvent.type(field(), '{Enter}');
    expect(onSend.mock.calls[0][0].attachments).toHaveLength(1);
  });

  it('refuses a wrong type, a large file and too many', () => {
    renderWithGds(<Harness maxAttachments={1} maxAttachmentBytes={2} />);
    const paste = (...files: File[]) => fireEvent.paste(field(), { clipboardData: { files } });
    paste(new File(['x'], 'a.txt', { type: 'text/plain' }));
    expect(screen.getByRole('alert').textContent).toBe('a.txt is not a supported file type');
    paste(new File(['xxxx'], 'big.png', { type: 'image/png' }));
    expect(screen.getByRole('alert').textContent).toBe('big.png is too large');
    paste(png(), png());
    expect(screen.getByRole('alert').textContent).toBe('Attachment limit: 1');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('caps the length and counts', async () => {
    renderWithGds(<Harness maxLength={3} />);
    await userEvent.type(field(), 'abcdef');
    expect(field().value).toBe('abc');
    expect(screen.getByText('3 of 3 characters')).toBeTruthy();
  });
});

describe('GdsChatComposer disabled', () => {
  it('offers no mention to pick', () => {
    renderWithGds(<GdsChatComposer value="@An" onChange={vi.fn()} onSend={vi.fn()} mentions={mentions} disabled />);
    expect(screen.queryByRole('option')).toBeNull();
  });
});

describe('GdsChatComposer compact (issue 1222)', () => {
  it('uses the smaller control height when asked', () => {
    renderWithGds(<Harness controlSize="md" />);
    expect(screen.getByRole('button', { name: 'Send' }).style.minBlockSize).toBe('var(--gds-control-height-md)');
    expect(field().style.minBlockSize).toBe('var(--gds-control-height-md)');
  });

  it('keeps an empty alert region that the stylesheet takes out of the flow', () => {
    renderWithGds(<Harness />);
    expect(screen.getByRole('alert').matches('[data-gds-chat-composer-error]:empty')).toBe(true);
  });
});

describe('GdsChatComposer on a touch screen', () => {
  afterEach(() => vi.restoreAllMocks());

  it('breaks the line on Return and sends with the button', async () => {
    mockPointer('coarse');
    const onSend = vi.fn();
    renderWithGds(<Harness onSend={onSend} />);
    await userEvent.type(field(), 'one{Enter}two');
    expect(onSend).not.toHaveBeenCalled();
    expect(field().getAttribute('enterkeyhint')).toBe('enter');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ text: 'one\ntwo', attachments: [] });
  });
});

describe('GdsChatComposer suggestion list height', () => {
  afterEach(() => vi.restoreAllMocks());

  const many = Array.from({ length: 8 }, (_, index) => ({ id: String(index), label: `Person ${index}` }));
  // jsdom has no layout: each row is 50px and the rest of the composer is 80px. `cap` is the
  // height the list takes under `--gds-chat-mention-list-max-height` alone.
  const layout = (viewportHeight: number, cap = 0) => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(viewportHeight);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: HTMLElement) {
      const list = this.getAttribute('role') === 'listbox';
      if (list && this.style.maxBlockSize.includes('--gds-chat-mention-list-max-height')) return { height: cap } as DOMRect;
      return { height: 50 } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function offsetHeight(this: HTMLElement) {
      return this.hasAttribute('data-gds-chat-composer') ? 80 : 0;
    });
  };

  it.each([[800, '400px'], [260, '150px'], [90, '50px']])('holds whole rows in a %ipx viewport', async (viewportHeight, height) => {
    layout(viewportHeight);
    renderWithGds(<Harness mentions={many} />);
    await userEvent.type(field(), '@');
    expect(screen.getByRole('listbox').style.maxBlockSize).toBe(height);
  });

  it.each([[120, '100px'], [200, '200px'], [30, '50px'], [1000, '400px']])('keeps whole rows under a %ipx height token', async (cap, height) => {
    layout(800, cap);
    renderWithGds(<Harness mentions={many} />);
    await userEvent.type(field(), '@');
    expect(screen.getByRole('listbox').style.maxBlockSize).toBe(height);
  });

  it.each([[800, 3, '150px'], [190, 5, '100px'], [800, 0, '50px'], [800, 20, '400px']])('shows at most the capped rows (%ipx viewport, %i rows)', async (viewportHeight, rows, height) => {
    layout(viewportHeight);
    renderWithGds(<Harness mentions={many} mentionListMaxRows={rows} />);
    await userEvent.type(field(), '@');
    expect(screen.getByRole('listbox').style.maxBlockSize).toBe(height);
  });

  it('scrolls the active suggestion into view', async () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this); };
    renderWithGds(<Harness mentions={many} />);
    await userEvent.type(field(), '@');
    await userEvent.keyboard('{ArrowUp}');
    expect(scrolled.at(-1)).toBe(screen.getAllByRole('option')[7]);
    Element.prototype.scrollIntoView = original;
  });
});
