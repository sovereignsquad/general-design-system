import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// The first lookup waits for the whole app to mount, which takes over 5s on a busy machine.
const routeMountTimeout = 40000;
const routeFlowTimeout = 120000;

describe('full-screen sign-in page', () => {
  it('sets the explanation beside the form, then beside each question', async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/general-design-system/live-proofs/full-screen-sign-in');
    render(<App />);

    const heading = await screen.findByRole('heading', { level: 1, name: 'Sign in' }, { timeout: routeMountTimeout });
    const part = (name: string) => document.querySelector(`[data-gds-entry-part="${name}"]`);
    expect(document.querySelector('[data-gds-docs-page]')).toBeNull();
    expect(part('explanation')?.contains(heading)).toBe(true);
    expect(part('form')?.contains(screen.getByLabelText('Email'))).toBe(true);

    await userEvent.click(part('form')!.querySelector('button[type="submit"]')!);
    expect(part('explanation')?.textContent).toContain('Three short questions');
    expect(screen.getByRole('heading', { level: 2, name: 'What do you work on?' })).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Your answer'), 'Design');
    await userEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Which device do you use most?' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Your answer').value).toBe('');
  }, routeFlowTimeout);
});
