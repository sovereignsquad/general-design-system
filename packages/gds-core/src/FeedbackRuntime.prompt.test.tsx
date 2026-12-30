import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { ConfirmDialog } from './ConfirmDialog';
import { GdsConfirmProvider, useGdsConfirm, type GdsConfirmApi, type GdsConfirmationEvent } from './FeedbackRuntime.client';
import { hu } from './locales/hu';

let api: GdsConfirmApi;
function Invoker() {
  api = useGdsConfirm();
  return <button type="button">invoke</button>;
}

function setup(options?: Parameters<typeof renderWithGds>[1]) {
  const events: GdsConfirmationEvent[] = [];
  renderWithGds(<GdsConfirmProvider onConfirmationEvent={(event) => events.push(event)}><Invoker /></GdsConfirmProvider>, options);
  return { events, user: userEvent.setup() };
}

function open<T>(request: () => Promise<T>) {
  const settled: T[] = [];
  act(() => { screen.getByText('invoke').focus(); });
  act(() => { void request().then((value) => settled.push(value)); });
  return settled;
}

const field = () => screen.findByRole('textbox', { name: /Project name/ });
const save = () => screen.getByRole('button', { name: 'Save' });

describe('useGdsConfirm().prompt (#826)', () => {
  it('prefills and selects the value, and Enter resolves it trimmed', async () => {
    const { user, events } = setup();
    const settled = open(() => api.prompt({ id: 'rename', title: 'Rename', label: 'Project name', defaultValue: 'Launch' }));
    const input = await field() as HTMLInputElement;
    await waitFor(() => expect(input).toHaveFocus());
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 6]);
    await user.keyboard('  Orbit  {Enter}');
    await waitFor(() => expect(settled).toEqual(['Orbit']));
    expect(events.map((event) => [event.type, event.id])).toEqual([['opened', 'rename'], ['confirmed', 'rename']]);
    expect(JSON.stringify(events)).not.toContain('Orbit');
    await waitFor(() => expect(screen.getByText('invoke')).toHaveFocus());
  });

  it('resolves null on cancel and on Escape', async () => {
    const { user } = setup();
    const cancelled = open(() => api.prompt({ title: 'Rename', label: 'Project name' }));
    await field();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(cancelled).toEqual([null]));
    const escaped = open(() => api.prompt({ title: 'Rename', label: 'Project name' }));
    await waitFor(async () => expect(await field()).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(escaped).toEqual([null]));
  });

  it('cannot submit an empty required value, and can when not required', async () => {
    const { user } = setup();
    const settled = open(() => api.prompt({ title: 'Rename', label: 'Project name' }));
    await user.type(await field(), '   {Enter}');
    expect(save()).toBeDisabled();
    expect(settled).toEqual([]);
    const optional = open(() => api.prompt({ title: 'Note', label: 'Project name', required: false, trim: false }));
    await waitFor(() => expect(settled).toEqual([null]));
    await user.click(save());
    await waitFor(() => expect(optional).toEqual(['']));
  });

  it('shows the validation message on the field and stays open', async () => {
    const { user } = setup();
    const validate = vi.fn(async (value: string) => (value === 'Taken' ? 'That name is taken.' : true as const));
    const settled = open(() => api.prompt({ title: 'Rename', label: 'Project name', validate, maxLength: 8 }));
    const input = await field();
    expect(screen.getByText('8 characters left')).toBeInTheDocument();
    await user.type(input, 'Taken{Enter}');
    expect(await screen.findByText('That name is taken.')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(settled).toEqual([]);
    await user.clear(input);
    await user.type(input, 'Free{Enter}');
    await waitFor(() => expect(settled).toEqual(['Free']));
  });

  it('does not submit the Enter that ends an input-method composition', async () => {
    setup();
    open(() => api.prompt({ title: 'Rename', label: 'Project name', defaultValue: 'x' }));
    expect(fireEvent.keyDown(await field(), { key: 'Enter', isComposing: true })).toBe(false);
  });

  it('takes several lines, keeps the draft and submits with Ctrl and Enter', async () => {
    const { user } = setup();
    const drafts: string[] = [];
    const ask = () => api.prompt({ title: 'Reason', label: 'Project name', multiline: true, defaultValue: drafts.at(-1), onChange: (value) => drafts.push(value) });
    const cancelled = open(ask);
    await waitFor(async () => expect(await field()).toHaveFocus());
    await user.keyboard('Late{Enter}delivery');
    expect((await field()).tagName).toBe('TEXTAREA');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(cancelled).toEqual([null]));
    expect(drafts.at(-1)).toBe('Late\ndelivery');

    const settled = open(ask);
    const input = await field() as HTMLTextAreaElement;
    await waitFor(() => expect(input).toHaveFocus());
    expect(input.selectionStart).toBe(input.value.length);
    await user.keyboard('!{Control>}{Enter}{/Control}');
    await waitFor(() => expect(settled).toEqual(['Late\ndelivery!']));
  });

  it('does not submit an empty required multiline value with Ctrl and Enter', async () => {
    const { user } = setup();
    const settled = open(() => api.prompt({ title: 'Reason', label: 'Project name', multiline: true }));
    await user.type(await field(), ' {Control>}{Enter}{/Control}');
    expect(settled).toEqual([]);
    expect(save()).toBeDisabled();
  });

  it('settles an open confirmation when a prompt replaces it, and the reverse', async () => {
    setup();
    const confirmed = open(() => api.confirm({ title: 'Publish', message: 'Now?' }));
    const prompted = open(() => api.prompt({ title: 'Rename', label: 'Project name' }));
    await waitFor(() => expect(confirmed).toEqual([false]));
    open(() => api.confirm({ title: 'Publish', message: 'Now?' }));
    await waitFor(() => expect(prompted).toEqual([null]));
  });

  it('is translated', async () => {
    setup({ locale: 'hu', messages: hu });
    open(() => api.prompt({ title: 'Átnevezés', label: 'Project name', maxLength: 5 }));
    await field();
    expect(screen.getByText(hu['gds.confirm.charactersLeft'].replace('{count}', '5'))).toBeInTheDocument();
  });
});

describe('typed target matching and per-call labels (#826)', () => {
  it('ignores case and surrounding space only when asked, and takes button labels', async () => {
    const { user } = setup();
    const settled = open(() => api.confirmDestructive({
      title: 'Delete account', message: 'Permanent.', targetName: 'user@example.com', requireTypedTarget: true,
      typedTargetMatch: 'case-insensitive', confirmLabel: 'Delete my account', cancelLabel: 'Keep it',
    }));
    const input = await screen.findByLabelText('Type user@example.com to confirm');
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeInTheDocument();
    await user.type(input, ' User@Example.com ');
    await user.click(screen.getByRole('button', { name: 'Delete my account' }));
    await waitFor(() => expect(settled).toEqual([true]));
  });

  it('treats composed and combining characters as the same text', () => {
    renderWithGds(<ConfirmDialog opened title="Delete" onClose={() => {}} onConfirm={() => {}} requireText={'Caf\u00e9'}>x</ConfirmDialog>);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Cafe\u0301' } });
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
  });

  it('warns when a typed target is required without a name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup();
    // @ts-expect-error an untyped caller can still omit targetName
    open(() => api.confirm({ title: 'Delete', message: 'x', requireTypedTarget: true }));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('requireTypedTarget'));
    warn.mockRestore();
  });

  it('disables the confirm button on request', () => {
    renderWithGds(<ConfirmDialog opened title="Delete" onClose={() => {}} onConfirm={() => {}} confirmDisabled>x</ConfirmDialog>);
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });
});
