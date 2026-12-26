import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GdsConfirmProvider, useGdsConfirm, type GdsConfirmApi, type GdsDestructiveActionResult } from './FeedbackRuntime.client';

let api: GdsConfirmApi;
function Invoker() {
  api = useGdsConfirm();
  return <button type="button">invoke</button>;
}

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => { resolve = onResolve; reject = onReject; });
  return { promise, resolve, reject };
}

/** Starts an action and confirms it, leaving it in the requested phase. */
async function start(phase: 'validate' | 'execute', retryable = false) {
  renderWithGds(<GdsConfirmProvider><Invoker /></GdsConfirmProvider>);
  const user = userEvent.setup();
  const validation = deferred<boolean>();
  const execution = deferred();
  const execute = vi.fn(() => execution.promise);
  const results: Array<GdsDestructiveActionResult<string>> = [];
  act(() => {
    void api.confirmAction({ title: 'Archive', message: 'Archive it?', payload: 'p1', retryable, validateTarget: () => validation.promise, execute })
      .then((result) => results.push(result));
  });
  await user.click(await screen.findByRole('button', { name: 'Confirm' }));
  if (phase === 'execute') await act(async () => { validation.resolve(true); });
  return { user, validation, execution, execute, results };
}

async function finish({ validation, execution }: Awaited<ReturnType<typeof start>>) {
  await act(async () => { validation.resolve(true); });
  await act(async () => { execution.resolve(); });
}

describe('a request arriving while an action runs', () => {
  it.each(['validate', 'execute'] as const)('leaves a new confirm() in place during %s', async (phase) => {
    const run = await start(phase);
    const confirmed: boolean[] = [];
    act(() => { void api.confirm({ title: 'Publish', message: 'Now?' }).then((value) => confirmed.push(value)); });
    expect(run.results).toEqual([]);
    await finish(run);
    expect(run.execute).toHaveBeenCalledTimes(1);
    expect(run.results).toEqual([{ status: 'succeeded', payload: 'p1' }]);
    expect(screen.getByRole('dialog', { name: 'Publish' })).toBeInTheDocument();
    expect(screen.queryByText('Archive it?')).not.toBeInTheDocument();
    await run.user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(confirmed).toEqual([true]));
  });

  it.each(['validate', 'execute'] as const)('leaves a new prompt() in place during %s', async (phase) => {
    const run = await start(phase);
    const values: Array<string | null> = [];
    act(() => { void api.prompt({ title: 'Rename', label: 'Name', defaultValue: 'Orbit' }).then((value) => values.push(value)); });
    await finish(run);
    expect(run.results).toEqual([{ status: 'succeeded', payload: 'p1' }]);
    expect(screen.queryByRole('dialog', { name: 'Archive' })).not.toBeInTheDocument();
    await run.user.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(values).toEqual(['Orbit']));
  });

  it('resolves a replaced action that fails as failed, without bringing its dialog back', async () => {
    const run = await start('execute', true);
    act(() => { void api.confirm({ title: 'Publish', message: 'Now?' }); });
    await act(async () => { run.execution.reject(new Error('Offline')); });
    expect(run.results).toEqual([{ status: 'failed', payload: 'p1', error: 'Offline' }]);
    expect(screen.getByRole('dialog', { name: 'Publish' })).toBeInTheDocument();
    expect(screen.queryByText('Offline')).not.toBeInTheDocument();
  });

  it.each(['validate', 'execute'] as const)('cannot be dismissed with Escape during %s', async (phase) => {
    const run = await start(phase);
    await run.user.keyboard('{Escape}');
    expect(run.results).toEqual([]);
    expect(screen.getByRole('dialog', { name: 'Archive' })).toBeInTheDocument();
    await finish(run);
    expect(run.results).toEqual([{ status: 'succeeded', payload: 'p1' }]);
  });

  it('can still be replaced or dismissed once it has failed', async () => {
    const run = await start('execute', true);
    await act(async () => { run.execution.reject(new Error('Offline')); });
    act(() => { void api.confirm({ title: 'Publish', message: 'Now?' }); });
    await waitFor(() => expect(run.results).toEqual([{ status: 'cancelled' }]));
  });
});
