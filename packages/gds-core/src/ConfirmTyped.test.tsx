import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { ConfirmDialog } from './ConfirmDialog';
import { GdsConfirmProvider, useGdsConfirm } from './FeedbackRuntime.client';
import { InlineAlert } from './Notifications';
import { ProviderIdentityButton } from './ProviderIdentityButtons';

const confirmButton = () => screen.getByRole('button', { name: 'Delete' });
const typeInto = (value: string) => fireEvent.change(screen.getByLabelText('Type Launch plan to confirm'), { target: { value } });

function renderDialog(onConfirm = vi.fn(), onClose = vi.fn()) {
  render(
    <GdsProvider>
      <ConfirmDialog opened title="Delete project" confirmAction="delete" requireText="Launch plan" onConfirm={onConfirm} onClose={onClose}>
        Permanent.
      </ConfirmDialog>
    </GdsProvider>,
  );
  return { onConfirm, onClose };
}

describe('typed confirmation (#1107)', () => {
  it('enables the confirm button only on an exact match and announces a mismatch', () => {
    renderDialog();
    expect(confirmButton()).toBeDisabled();
    typeInto('launch plan');
    expect(confirmButton()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('The text does not match yet.');
    typeInto('Launch plan');
    expect(confirmButton()).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('submits from the keyboard only once the text matches', () => {
    const { onConfirm } = renderDialog();
    const form = screen.getByLabelText('Type Launch plan to confirm').closest('form')!;
    typeInto('Launch');
    fireEvent.submit(form);
    expect(onConfirm).not.toHaveBeenCalled();
    typeInto('Launch plan');
    fireEvent.submit(form);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancels without typing', () => {
    const { onClose } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('is requested through the confirm service and starts empty each time', async () => {
    const results: boolean[] = [];
    function Invoker() {
      const { confirmDestructive } = useGdsConfirm();
      const [count, setCount] = useState(0);
      return (
        <button
          type="button"
          onClick={async () => {
            setCount(count + 1);
            results.push(await confirmDestructive({ title: 'Delete project', message: 'Permanent.', targetName: 'Launch plan', requireTypedTarget: true }));
          }}
        >
          open
        </button>
      );
    }
    render(<GdsProvider><GdsConfirmProvider><Invoker /></GdsConfirmProvider></GdsProvider>);
    fireEvent.click(screen.getByText('open'));
    await screen.findByLabelText('Type Launch plan to confirm');
    typeInto('Launch plan');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(results).toEqual([true]));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByText('open'));
    expect(await screen.findByLabelText('Type Launch plan to confirm')).toHaveValue('');
  });
});

describe('InlineAlert focus and dismissal (#1108)', () => {
  it('can be focused through its ref and keeps its live-region role', () => {
    const ref = createRef<HTMLDivElement>();
    render(<GdsProvider><InlineAlert ref={ref} focusable severity="error" title="Sign-in failed" /></GdsProvider>);
    ref.current!.focus();
    expect(document.activeElement).toBe(screen.getByRole('alert'));
  });

  it('renders a named close button only with onClose', () => {
    const onClose = vi.fn();
    const { rerender } = render(<GdsProvider><InlineAlert title="Saved" /></GdsProvider>);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    rerender(<GdsProvider><InlineAlert title="Saved" onClose={onClose} /></GdsProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).not.toHaveAttribute('tabindex');
  });
});

describe('ProviderIdentityButton label alignment (#1112)', () => {
  it('starts the label next to the provider mark', () => {
    const { container } = render(<GdsProvider><ProviderIdentityButton provider="google" /></GdsProvider>);
    expect(container.querySelector('button')!.getAttribute('style')).toContain('--button-justify: flex-start');
  });
});
