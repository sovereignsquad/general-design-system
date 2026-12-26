import { useMemo, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, useLocation, useNavigate } from 'react-router';
import { renderWithGds } from '../../../test-utils/render';
import { createGdsLinkNavigationAdapter, GdsUnsavedChangesDialog, useGdsUnsavedChangesGuard, type GdsUnsavedChangesGuard } from './GdsUnsavedChanges.client';
import { hu } from './locales/hu';

let guard: GdsUnsavedChangesGuard;

function Form({ navigate }: { navigate: (href: string) => void }) {
  const [dirty, setDirty] = useState(false);
  const adapter = useMemo(() => createGdsLinkNavigationAdapter(navigate), [navigate]);
  guard = useGdsUnsavedChangesGuard({ when: dirty, adapter });
  return (
    <>
      <button type="button" onClick={() => setDirty((value) => !value)}>Edit</button>
      <GdsUnsavedChangesDialog guard={guard} />
    </>
  );
}

/** Stands in for an app with a router: a link, the current path and the form. */
function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const go = useMemo(() => (href: string) => { void navigate(href); }, [navigate]);
  return (
    <>
      <Link to="/elsewhere">Elsewhere</Link>
      <output>{pathname}</output>
      <Form navigate={go} />
    </>
  );
}

const path = () => document.querySelector('output')!.textContent;
const unload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

afterEach(() => vi.restoreAllMocks());

describe('useGdsUnsavedChangesGuard', () => {
  it('asks nothing while nothing has changed', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    expect(unload()).toBe(false);
    const proceed = vi.fn();
    act(() => guard.request(proceed));
    expect(proceed).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('link', { name: 'Elsewhere' }));
    expect(path()).toBe('/elsewhere');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('holds a router link, and Stay keeps the page', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(unload()).toBe(true);

    await user.click(screen.getByRole('link', { name: 'Elsewhere' }));
    const stay = await screen.findByRole('button', { name: 'Stay' });
    await waitFor(() => expect(document.activeElement).toBe(stay));
    expect(path()).toBe('/');

    await user.keyboard('{Enter}');
    expect(path()).toBe('/');
    expect(guard.pending).toBe(false);
  });

  it('performs the held navigation on Leave, from the keyboard', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('link', { name: 'Elsewhere' }));
    const leave = await screen.findByRole('button', { name: 'Leave' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Stay' })));
    await user.tab();
    expect(document.activeElement).toBe(leave);
    await user.keyboard('{Enter}');
    expect(path()).toBe('/elsewhere');
  });

  it('does not add the browser prompt to a navigation the reader accepted', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    let prompted: boolean | undefined;
    act(() => guard.request(() => { prompted = unload(); }));
    await user.click(await screen.findByRole('button', { name: 'Leave' }));
    expect(prompted).toBe(false);
  });

  it('asks again about an unload after an accepted navigation within the app', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const start = window.location.href;
    act(() => guard.request(() => window.history.pushState({}, '', '/next-step')));
    await user.click(await screen.findByRole('button', { name: 'Leave' }));
    expect(unload()).toBe(true);
    window.history.replaceState({}, '', start);
  });

  it('closes the dialog and navigates when the changes are saved before an answer', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    const edit = screen.getByRole('button', { name: 'Edit' });
    await user.click(edit);
    await user.click(screen.getByRole('link', { name: 'Elsewhere' }));
    await screen.findByRole('dialog');
    // A save finishes without a click: the open dialog blocks pointer input to the form.
    act(() => edit.click());
    await waitFor(() => expect(guard.pending).toBe(false));
    expect(path()).toBe('/elsewhere');
  });

  it('cancels a blocked navigation on Escape', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const proceed = vi.fn();
    const cancel = vi.fn();
    act(() => guard.request(proceed, cancel));
    await screen.findByRole('dialog', { name: 'Unsaved changes' });
    await user.keyboard('{Escape}');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(proceed).not.toHaveBeenCalled();
  });

  it('stops holding once the changes are saved', async () => {
    const user = userEvent.setup();
    renderWithGds(<App />);
    const edit = screen.getByRole('button', { name: 'Edit' });
    await user.click(edit);
    await user.click(edit);
    expect(unload()).toBe(false);
    await user.click(screen.getByRole('link', { name: 'Elsewhere' }));
    expect(path()).toBe('/elsewhere');
  });

  it('leaves new tabs, other origins, downloads and in-page anchors alone', () => {
    const navigate = vi.fn();
    const request = vi.fn();
    const release = createGdsLinkNavigationAdapter(navigate)(request);
    const click = (attributes: Record<string, string>, init: MouseEventInit = {}) => {
      const anchor = document.body.appendChild(document.createElement('a'));
      Object.entries(attributes).forEach(([name, value]) => anchor.setAttribute(name, value));
      anchor.addEventListener('click', (event) => event.preventDefault());
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
      anchor.remove();
    };
    click({ href: '/next', target: '_blank' });
    click({ href: 'https://example.com/next' });
    click({ href: '/file.csv', download: '' });
    click({ href: '#section' });
    click({ href: '/next' }, { metaKey: true });
    expect(request).not.toHaveBeenCalled();

    click({ href: '/next?page=2#top' });
    request.mock.calls[0][0]();
    expect(navigate).toHaveBeenCalledWith('/next?page=2#top');
    release();
  });

  it('takes its words from the locale pack', async () => {
    renderWithGds(<App />, { locale: 'hu', messages: hu });
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    act(() => guard.request(() => {}));
    await screen.findByRole('dialog', { name: hu['gds.unsavedChanges.title'] });
    expect(screen.getByRole('button', { name: hu['gds.unsavedChanges.stay'] })).toBeTruthy();
  });
});
