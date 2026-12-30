import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsWizardStepper, type GdsWizardStepperProps } from './GdsFormControls';

const steps = [{ id: 'who', title: 'Who', section: 'About you' }, { id: 'photo', title: 'Photo', optional: true }, { id: 'done', title: 'Done' }];
const render = (props: Partial<GdsWizardStepperProps> = {}) => renderWithGds(<GdsWizardStepper steps={steps} activeStep={0} {...props} />);
const follows = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('GdsWizardStepper content', () => {
  it('puts the content between the title and the buttons', () => {
    render({ children: <input aria-label="Name" /> });
    const field = screen.getByRole('textbox', { name: 'Name' });
    expect(follows(screen.getByRole('heading', { name: 'Who' }), field)).toBe(true);
    expect(follows(field, screen.getByRole('button', { name: 'Back' }))).toBe(true);
    expect(follows(field, screen.getByRole('button', { name: 'Save & Next' }))).toBe(true);
  });

  it('names the section above the title of its step only', () => {
    const { rerender } = render();
    expect(follows(screen.getByText('About you'), screen.getByRole('heading', { name: 'Who' }))).toBe(true);
    rerender(<GdsWizardStepper steps={steps} activeStep={1} />);
    expect(screen.queryByText('About you')).toBeNull();
  });

  it('leaves out the row of steps', () => {
    render({ stepNavigation: 'none' });
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Photo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save & Next' })).toBeInTheDocument();
  });

  it('shows its own progress in place of the position', () => {
    render({ progress: { value: 40, label: 'Answered', text: 'Question 1 of 3' } });
    const meter = screen.getByRole('meter', { name: 'Answered' });
    expect(meter).toHaveAttribute('aria-valuenow', '40');
    expect(meter).toHaveAttribute('aria-valuetext', '40%');
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('sets the level of the title', () => {
    render({ titleOrder: 2 });
    expect(screen.getByRole('heading', { level: 2, name: 'Who' })).toBeInTheDocument();
  });

  it('keeps Back on the first step when it leads out of the wizard', async () => {
    const onBack = vi.fn();
    const { rerender } = render({ onBack });
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    rerender(<GdsWizardStepper steps={steps} activeStep={0} onBack={onBack} canGoBack />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    rerender(<GdsWizardStepper steps={steps} activeStep={0} onBack={onBack} canGoBack loading />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });

  it('can leave out the note on an optional step and still offers Skip', () => {
    render({ activeStep: 1, onSkip: vi.fn(), showOptionalNote: false });
    expect(screen.queryByText('Optional step')).toBeNull();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  });

  it('moves the focus to the title at each change of step, and not while the step is filled in', async () => {
    function Flow() {
      const [step, setStep] = useState(0);
      const [name, setName] = useState('');
      return (
        <GdsWizardStepper steps={steps} activeStep={step} focusTitle onSaveNext={() => setStep(step + 1)}>
          <input aria-label="Name" value={name} onChange={(event) => setName(event.currentTarget.value)} />
        </GdsWizardStepper>
      );
    }
    renderWithGds(<Flow />);
    expect(document.activeElement).toContainElement(screen.getByRole('heading', { name: 'Who' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Ann');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(document.activeElement).toContainElement(screen.getByRole('heading', { name: 'Photo' }));
  });

  it('draws no ring around the title, after the rule that rings every focusable element', () => {
    render({ focusTitle: true });
    expect(document.activeElement).toHaveAttribute('data-gds-step-title');
    const css = readFileSync('packages/gds-theme/styles.css', 'utf8');
    const ring = css.indexOf('[tabindex]:focus-visible');
    const title = css.search(/\[data-gds-step-title\]:focus,\s*\[data-gds-step-title\]:focus-visible \{\s*outline: none !important;/);
    expect(ring).toBeGreaterThan(-1);
    expect(title).toBeGreaterThan(ring);
  });

  it('moves by itself through onStepChange when Back and Save & Next have no handler', async () => {
    const onStepChange = vi.fn();
    render({ activeStep: 1, onStepChange, onBack: undefined, onSaveNext: undefined });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(onStepChange.mock.calls).toEqual([[0], [2]]);
  });

  it('leaves the move to the handlers when they are given', async () => {
    const onStepChange = vi.fn();
    const onBack = vi.fn();
    const onSaveNext = vi.fn();
    render({ activeStep: 1, onStepChange, onBack, onSaveNext });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onSaveNext).toHaveBeenCalledTimes(1);
    expect(onStepChange).not.toHaveBeenCalled();
  });

  it('leaves the focus alone by default', () => {
    render();
    expect(document.body).toHaveFocus();
  });
});
