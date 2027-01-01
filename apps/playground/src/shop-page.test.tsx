import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

// The first lookup waits for the whole app to mount, which takes over 5s on a busy machine.
const routeMountTimeout = 40000;
const routeFlowTimeout = 120000;

describe('shop page', () => {
  it('opens as its own screen with product cards, a band and a dark footer', async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/general-design-system/live-proofs/shop-page');
    render(<App />);

    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: routeMountTimeout });
    expect(heading.textContent).toBe('Pantry goods worth waiting for');
    expect(document.querySelector('[data-gds-docs-page]')).toBeNull();
    expect(document.querySelectorAll('[data-gds-product-card]')).toHaveLength(3);
    expect(screen.getByRole('region', { name: 'A gift box from the harbour' })).toBeTruthy();

    await userEvent.click(screen.getAllByRole('button', { name: 'Add to basket' })[0]);
    expect((screen.getByRole('button', { name: 'In your basket' }) as HTMLButtonElement).disabled).toBe(true);

    const footer = document.querySelector<HTMLElement>('[data-gds-site-footer="inverse"]')!;
    expect(within(footer).getByRole('link').getAttribute('href')).toBe('/general-design-system/live-proofs');
  }, routeFlowTimeout);
});
