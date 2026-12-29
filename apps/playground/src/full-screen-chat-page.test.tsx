import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// The first lookup waits for the whole app to mount, which takes over 5s on a busy machine.
const routeMountTimeout = 40000;
const routeFlowTimeout = 120000;

describe('full-screen chat page', () => {
  it('opens as its own anchored screen, without the documentation shell, and adds a sent message', async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/general-design-system/live-proofs/full-screen-chat');
    render(<App />);

    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: routeMountTimeout });
    expect(heading.textContent).toBe('Full-Screen Chat');
    expect(document.title).toBe('Full-Screen Chat · General Design System');
    expect(document.querySelector('[data-gds-docs-page]')).toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull();

    const log = screen.getByRole('log');
    const field = screen.getByRole('textbox');
    expect(log.closest('[data-gds-anchored-scroll]')).not.toBeNull();
    expect(field.closest('[data-gds-anchored-bottom]')).not.toBeNull();
    expect(screen.getAllByRole('link', { name: 'Patterns' })[0].getAttribute('href')).toBe('/general-design-system/patterns');

    await userEvent.type(field, 'Hello from the test');
    await userEvent.keyboard('{Enter}');
    expect(log.textContent).toContain('Hello from the test');
    expect((field as HTMLTextAreaElement).value).toBe('');
  }, routeFlowTimeout);
});
