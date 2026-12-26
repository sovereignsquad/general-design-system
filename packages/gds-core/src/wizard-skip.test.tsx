import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsWizardStepper, type GdsWizardStepperProps } from './GdsFormControls';
import { hu } from './locales/hu';

const steps = [{ id: 'who', title: 'Who' }, { id: 'photo', title: 'Photo', optional: true }, { id: 'done', title: 'Done' }];
const skip = () => screen.queryByRole('button', { name: 'Skip' });
const render = (props: Partial<GdsWizardStepperProps>) => renderWithGds(<GdsWizardStepper steps={steps} activeStep={1} {...props} />);

describe('GdsWizardStepper skip', () => {
  it('offers Skip on an optional step and moves to the next one', async () => {
    const user = userEvent.setup();
    const onStepChange = vi.fn();
    const onSaveNext = vi.fn();
    render({ onStepChange, onSaveNext });
    skip()!.focus();
    await user.keyboard('{Enter}');
    expect(onStepChange).toHaveBeenCalledWith(2);
    expect(onSaveNext).not.toHaveBeenCalled();
  });

  it('calls onSkip instead when given, also on the last step', async () => {
    const onSkip = vi.fn();
    const onStepChange = vi.fn();
    renderWithGds(<GdsWizardStepper steps={[{ id: 'photo', title: 'Photo', optional: true }]} activeStep={0} onSkip={onSkip} onStepChange={onStepChange} />);
    await userEvent.click(skip()!);
    expect(onSkip).toHaveBeenCalledWith(0);
    expect(onStepChange).not.toHaveBeenCalled();
  });

  it('offers nothing to skip on a required step, or with no way to act on it', () => {
    render({ activeStep: 0, onStepChange: vi.fn(), onSkip: vi.fn() });
    expect(skip()).toBeNull();
    render({});
    expect(skip()).toBeNull();
  });

  it('translates Skip and the optional note', () => {
    renderWithGds(<GdsWizardStepper steps={steps} activeStep={1} onStepChange={() => {}} />, { locale: 'hu', messages: hu });
    expect(screen.getByRole('button', { name: hu['gds.wizard.skip'] })).toBeTruthy();
    expect(screen.getByText(hu['gds.wizard.optionalStep'])).toBeTruthy();
  });
});
