import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// The first lookup waits for the whole app to mount, which takes over 5s on a busy machine.
const routeMountTimeout = 40000;
const routeFlowTimeout = 120000;

describe('full-screen workspace page', () => {
  it('opens as its own screen with one navigation, and opens a conversation and a task', async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/general-design-system/live-proofs/full-screen-workspace');
    render(<App />);

    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: routeMountTimeout });
    expect(heading.textContent).toBe('Full-Screen Workspace');
    expect(document.querySelector('[data-gds-docs-page]')).toBeNull();
    expect(document.querySelectorAll('[data-gds-adaptive-nav]')).toHaveLength(1);

    const view = () => document.querySelector('[data-gds-panes-row]')?.getAttribute('data-view');
    expect(view()).toBe('list');
    await userEvent.click(screen.getByText('The navigation bar moves to the side.'));
    expect(view()).toBe('content');
    expect(screen.getByRole('heading', { level: 2, name: 'Navigation' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Tasks' }));
    expect(view()).toBe('content');
    await userEvent.click(screen.getByRole('button', { name: 'Move the navigation to the side' }));
    expect(view()).toBe('info');
    expect(screen.getByRole('heading', { level: 2, name: 'Move the navigation to the side' })).toBeTruthy();

    await userEvent.click(screen.getByRole('link', { name: 'Help' }));
    expect(document.querySelector('[data-gds-panes-row]')?.hasAttribute('data-sections')).toBe(true);
    await userEvent.click(screen.getByRole('link', { name: 'Keyboard' }));
    expect(window.location.search).toBe('?help=keyboard');
    expect(screen.getByRole('heading', { level: 2, name: 'Keyboard' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /^Messages/ }));
    expect(window.location.search).toBe('');
    expect(view()).toBe('list');
  }, routeFlowTimeout);
});
