import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { GdsDecisionCard } from './GdsDecisionCard.client';

const options = [
  { id: 'ship', label: 'Ship now', recommended: true },
  { id: 'wait', label: 'Wait', description: 'Until the audit ends', requiresText: true },
];
const submitButton = () => screen.getByRole('button', { name: 'Submit decision' }) as HTMLButtonElement;

describe('GdsDecisionCard (issue 1154)', () => {
  it('submits the chosen option with Ctrl+Enter or Cmd+Enter', async () => {
    const onSubmit = vi.fn();
    const { container } = renderWithGds(<GdsDecisionCard question="Release?" options={options} onSubmit={onSubmit} />);
    expect(screen.getByRole('radiogroup', { name: 'Release?' })).toBeTruthy();
    expect(screen.getByText('Recommended')).toBeTruthy();
    const ship = screen.getByRole('radio', { name: /Ship now/ });
    fireEvent.keyDown(ship, { key: 'Enter', ctrlKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(ship);
    fireEvent.keyDown(ship, { key: 'Enter' });
    fireEvent.keyDown(ship, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(ship, { key: 'Enter', metaKey: true });
    expect(onSubmit.mock.calls).toEqual([[{ optionId: 'ship' }], [{ optionId: 'ship' }]]);
    await expectNoAxeViolations(container);
  });

  it('requires the note of an option that asks for one', async () => {
    const onSubmit = vi.fn();
    renderWithGds(<GdsDecisionCard question="Release?" options={options} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('radio', { name: /Wait/ }));
    expect(submitButton().disabled).toBe(true);
    await userEvent.type(screen.getByRole('textbox', { name: /Note/ }), '  Friday  ');
    await userEvent.click(submitButton());
    expect(onSubmit).toHaveBeenCalledWith({ optionId: 'wait', text: 'Friday' });
  });

  it.each([
    ['decided', false],
    ['expired', false],
    ['pending', true],
  ] as const)('takes no choice when %s and read only is %s', async (state, readOnly) => {
    const { container } = renderWithGds(
      <GdsDecisionCard question="Release?" options={options} state={state} readOnly={readOnly} decision={{ optionId: 'wait', text: 'Friday', decidedBy: 'Ana' }} />,
    );
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(Boolean(screen.queryByText('Chosen'))).toBe(state === 'decided');
    expect(Boolean(screen.queryByText('Decided by Ana'))).toBe(state === 'decided');
    await expectNoAxeViolations(container);
  });
});

describe('GdsDecisionCard compact and one-tap (issue 1222)', () => {
  it('submits an option on choosing it and asks for a note first when one is required', async () => {
    const onSubmit = vi.fn();
    const { container } = renderWithGds(<GdsDecisionCard question="Release?" options={options} onSubmit={onSubmit} submitOnSelect />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Submit decision' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Ship now/ }));
    expect(onSubmit.mock.calls).toEqual([[{ optionId: 'ship' }]]);
    await userEvent.click(screen.getByRole('button', { name: /Wait/ }));
    expect(onSubmit).toHaveBeenCalledOnce();
    await userEvent.type(screen.getByRole('textbox', { name: /Note/ }), 'Friday');
    await userEvent.click(submitButton());
    expect(onSubmit).toHaveBeenLastCalledWith({ optionId: 'wait', text: 'Friday' });
    await expectNoAxeViolations(container);
  });

  it('takes no tap while a choice is being saved', () => {
    renderWithGds(<GdsDecisionCard question="Release?" options={options} submitOnSelect submitting />);
    expect((screen.getByRole('button', { name: /Ship now/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps the heading level apart from the compact size', () => {
    renderWithGds(<GdsDecisionCard question="Release?" options={options} size="compact" titleOrder={4} />);
    expect(screen.getByRole('heading', { level: 4, name: 'Release?' })).toBeTruthy();
    expect(document.querySelector('[data-gds-decision-card]')!.getAttribute('data-size')).toBe('compact');
  });
});
