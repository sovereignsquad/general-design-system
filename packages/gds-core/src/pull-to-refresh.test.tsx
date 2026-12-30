import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { ChatInput } from './ChatSurface';
import { GdsPullToRefresh, gdsPullOffset, useGdsRefreshReload, type GdsPullToRefreshProps } from './GdsPullToRefresh.client';
import { hu } from './locales/hu';

type Point = [x: number, y: number];

const touches = (points: Point[]) => ({ touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) });
const start = (node: Element, ...points: Point[]) => fireEvent.touchStart(node, touches(points.length ? points : [[0, 0]]));
const move = (node: Element, ...points: Point[]) => fireEvent.touchMove(node, touches(points));
const end = (node: Element) => fireEvent.touchEnd(node, touches([]));

/** One finger from (0, 0) through `path`, then lifted. 200px down is well past the threshold. */
async function swipe(node: Element, ...path: Point[]) {
  start(node);
  for (const point of path.length ? path : [[0, 40], [0, 200]] as Point[]) move(node, point);
  await act(async () => { end(node); });
}

function setup(props: Partial<GdsPullToRefreshProps> = {}) {
  const onRefresh = vi.fn(props.onRefresh);
  const view = renderWithGds(
    <GdsPullToRefresh header={<h2>Inbox</h2>} maxBodyHeight={200} {...props} onRefresh={onRefresh}>
      {props.children ?? <ul><li>First item</li></ul>}
    </GdsPullToRefresh>,
  );
  const root = view.container.querySelector<HTMLElement>('[data-gds-pull-to-refresh]')!;
  const body = view.container.querySelector<HTMLElement>('[data-gds-pull-body]')!;
  const indicator = view.container.querySelector<HTMLElement>('[data-gds-pull-indicator]')!;
  return { ...view, onRefresh, root, body, indicator, item: () => screen.getByText('First item') };
}

function scrolled(element: Element, value: number) {
  Object.defineProperty(element, 'scrollTop', { configurable: true, get: () => value });
}

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((onResolve, onReject) => { resolve = onResolve; reject = onReject; });
  return { promise, resolve, reject };
}

afterEach(() => {
  delete (document.documentElement as { scrollTop?: number }).scrollTop;
});

describe('gdsPullOffset', () => {
  it('halves the finger distance, ignores upward movement and caps the travel', () => {
    expect([gdsPullOffset(-10), gdsPullOffset(0), gdsPullOffset(140), gdsPullOffset(900)]).toEqual([0, 0, 70, 120]);
  });
});

describe('where a pull starts', () => {
  it('starts from a list at its top', async () => {
    const { onRefresh, item } = setup();
    await swipe(item());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('does not start from a scrolled list', async () => {
    const { onRefresh, body, item } = setup();
    scrolled(body, 12);
    await swipe(item());
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('starts from the header while the list is scrolled', async () => {
    const { onRefresh, body } = setup();
    scrolled(body, 12);
    await swipe(screen.getByText('Inbox'));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('does not start when a scroll area inside the list is scrolled', async () => {
    const { onRefresh, item } = setup({ children: <div data-testid="inner"><p>First item</p></div> });
    scrolled(screen.getByTestId('inner'), 5);
    await swipe(item());
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('counts the page scroll only when the page is the scroller', async () => {
    scrolled(document.documentElement, 300);
    const page = setup({ maxBodyHeight: undefined });
    await swipe(page.item());
    expect(page.onRefresh).not.toHaveBeenCalled();
    page.unmount();

    const bounded = setup();
    await swipe(bounded.item());
    expect(bounded.onRefresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a text field', <input key="i" aria-label="Name" />],
    ['a textarea', <textarea key="t" aria-label="Note" />],
    ['a select', <select key="s" aria-label="Kind" />],
    ['a form', <form key="f"><span>In form</span></form>],
    ['a dialog', <div key="d" role="dialog" aria-label="Details"><span>In dialog</span></div>],
    ['a menu', <div key="m" role="menu"><span role="menuitem">Rename</span></div>],
    ['a listbox', <div key="l" role="listbox"><span role="option" aria-selected="false">One</span></div>],
    ['an editable region', <div key="c" contentEditable suppressContentEditableWarning><span>Draft</span></div>],
    ['a map', <div key="p" className="leaflet-container"><span>Tiles</span></div>],
    ['an opted-out region', <div key="o" data-gds-pull-ignore=""><span>Sortable</span></div>],
  ])('does not start from %s', async (_name, child) => {
    const { onRefresh, body } = setup({ children: child });
    await swipe(body.firstElementChild!.firstElementChild ?? body.firstElementChild!);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('does not start from the chat composer, its send button included', async () => {
    const { onRefresh } = setup({ children: <ChatInput onSend={() => {}} /> });
    await swipe(screen.getByRole('textbox'));
    await swipe(screen.getByRole('button', { name: 'Send' }).parentElement!);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('does not start while a text field has focus', async () => {
    const { onRefresh, item } = setup({ header: <input aria-label="Search" /> });
    act(() => screen.getByRole('textbox').focus());
    await swipe(item());
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('still starts while a checkbox has focus', async () => {
    const { onRefresh, item } = setup({ header: <input type="checkbox" aria-label="Unread only" /> });
    act(() => screen.getByRole('checkbox').focus());
    await swipe(item());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('which gestures count', () => {
  it.each<[string, Point[]]>([
    ['a sideways swipe', [[60, 10], [120, 220]]],
    ['a diagonal swipe that is mostly sideways', [[50, 40], [60, 220]]],
    ['an upward scroll that turns back down', [[0, -40], [0, 220]]],
    ['a pull taken back above its start', [[0, 200], [0, -5], [0, 200]]],
    ['a release before the threshold', [[0, 40], [0, 138]]],
  ])('ignores %s', async (_name, path) => {
    const { onRefresh, item } = setup();
    await swipe(item(), ...path);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('ignores two fingers, from the start or joining later', async () => {
    const { onRefresh, item } = setup();
    start(item(), [0, 0], [40, 0]);
    move(item(), [0, 200]);
    end(item());
    start(item());
    move(item(), [0, 200]);
    move(item(), [0, 210], [40, 210]);
    await act(async () => { end(item()); });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('ignores a cancelled touch', async () => {
    const { onRefresh, item, root } = setup();
    start(item());
    move(item(), [0, 200]);
    fireEvent.touchCancel(item());
    await act(async () => { end(item()); });
    expect(onRefresh).not.toHaveBeenCalled();
    expect(root.dataset.gdsPullToRefresh).toBe('idle');
  });

  it('stops when the list scrolls during the gesture', async () => {
    const { onRefresh, body, item } = setup();
    start(item());
    move(item(), [0, 80]);
    scrolled(body, 20);
    move(item(), [0, 200]);
    await act(async () => { end(item()); });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('leaves a move another handler has taken', async () => {
    const { onRefresh, item } = setup();
    item().addEventListener('touchmove', (event) => event.preventDefault(), { once: true });
    await swipe(item(), [0, 200], [0, 220]);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('follows the finger, arms at the threshold and holds back native scrolling', () => {
    const { item, root, indicator } = setup();
    start(item());
    expect(move(item(), [0, 100])).toBe(false);
    expect(root.dataset.gdsPullToRefresh).toBe('pulling');
    expect(indicator.style.height).toBe('50px');
    move(item(), [0, 140]);
    expect(root.dataset.gdsPullToRefresh).toBe('armed');
  });

  it('registers a non-passive move listener before any touch, so the page can be held still', () => {
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const { root } = setup();
    const registered = add.mock.calls.some(([type, , options], at) => (
      add.mock.contexts[at] === root && type === 'touchmove' && (options as AddEventListenerOptions).passive === false
    ));
    add.mockRestore();
    expect(registered).toBe(true);
  });

  it('completes when the list replaces the touched row mid-gesture', async () => {
    const { onRefresh, item } = setup();
    const row = item();
    start(row);
    move(row, [0, 200]);
    row.remove();
    await act(async () => { end(row); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('the refresh', () => {
  it('runs once per release, shows a spinner and announces start and end', async () => {
    const pending = deferred();
    const { onRefresh, item, root, indicator } = setup({ onRefresh: () => pending.promise });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('');

    await swipe(item());
    expect(status).toHaveTextContent('Refreshing…');
    expect(root.dataset.gdsPullToRefresh).toBe('refreshing');
    expect(indicator.querySelector('.mantine-Loader-root')).not.toBeNull();

    await swipe(item());
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await act(async () => { pending.resolve(); });
    expect(status).toHaveTextContent('Content refreshed');
    expect(root.dataset.gdsPullToRefresh).toBe('idle');
    expect(indicator.querySelector('.mantine-Loader-root')).toBeNull();

    await swipe(item());
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it('announces and reports a failure, then accepts another refresh', async () => {
    const failure = new Error('offline');
    const onRefreshError = vi.fn();
    const { onRefresh, item } = setup({ onRefresh: () => Promise.reject(failure), onRefreshError });
    await swipe(item());
    expect(screen.getByRole('status')).toHaveTextContent('Could not refresh');
    expect(onRefreshError).toHaveBeenCalledWith(failure);
    await swipe(item());
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it('tells the content how much room the header and a failure message take', async () => {
    const heights = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('data-gds-pull-header') ? 44 : this.textContent === 'Could not refresh' ? 20 : 0;
    });
    const { body, item } = setup({ onRefresh: () => Promise.reject(new Error('offline')) });
    expect(body.style.getPropertyValue('--gds-pull-to-refresh-offset')).toBe('44px');
    await swipe(item());
    expect(body.style.getPropertyValue('--gds-pull-to-refresh-offset')).toBe('64px');
    heights.mockRestore();
  });

  it('shows a refresh the caller controls and blocks a second one', async () => {
    const onRefresh = vi.fn();
    const view = (refreshing: boolean) => (
      <GdsPullToRefresh refreshing={refreshing} onRefresh={onRefresh}><p>First item</p></GdsPullToRefresh>
    );
    const { rerender } = renderWithGds(view(true));
    expect(screen.getByRole('status')).toHaveTextContent('Refreshing…');
    await swipe(screen.getByText('First item'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefresh).not.toHaveBeenCalled();
    rerender(view(false));
    expect(screen.getByRole('status')).toHaveTextContent('Content refreshed');
  });
});

describe('the refresh control', () => {
  it('is reachable and operable by keyboard, and stays focused while refreshing', async () => {
    const user = userEvent.setup();
    const pending = deferred();
    const { onRefresh } = setup({ onRefresh: () => pending.promise });
    const button = screen.getByRole('button', { name: 'Refresh' });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await act(async () => { pending.resolve(); });
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('turns off with the gesture when disabled', async () => {
    const { onRefresh, item } = setup({ disabled: true });
    await swipe(item());
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('is translated', async () => {
    const pending = deferred();
    renderWithGds(<GdsPullToRefresh onRefresh={() => pending.promise}><p>Item</p></GdsPullToRefresh>, { locale: 'hu', messages: hu });
    fireEvent.click(screen.getByRole('button', { name: hu['gds.action.refresh'] }));
    expect(screen.getByRole('status')).toHaveTextContent(hu['gds.pullToRefresh.refreshing']);
    await act(async () => { pending.resolve(); });
    expect(screen.getByRole('status')).toHaveTextContent(hu['gds.pullToRefresh.refreshed']);
  });
});

describe('pinch zoom', () => {
  const zoom = (scale: number) => Object.defineProperty(window, 'visualViewport', { configurable: true, value: { scale } });
  afterEach(() => { delete (window as { visualViewport?: unknown }).visualViewport; });

  it('does nothing on a zoomed page, and works again at normal size', async () => {
    zoom(1.6);
    const { onRefresh, item, root } = setup();
    start(item());
    expect(move(item(), [0, 200])).toBe(true);
    expect(root.dataset.gdsPullToRefresh).toBe('idle');
    await act(async () => { end(item()); });
    expect(onRefresh).not.toHaveBeenCalled();

    zoom(1);
    await swipe(item());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('ends a pull the page zooms during', async () => {
    zoom(1);
    const { onRefresh, item } = setup();
    start(item());
    move(item(), [0, 80]);
    zoom(2);
    move(item(), [0, 200]);
    await act(async () => { end(item()); });
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

describe('reloads registered by children', () => {
  function Panel({ reload }: { reload: () => unknown }) {
    useGdsRefreshReload(reload);
    return <p>First item</p>;
  }

  it('runs the latest reload of each mounted child with onRefresh, and waits for all', async () => {
    const pending = deferred();
    const [onRefresh, first, second] = [vi.fn(), vi.fn(), vi.fn(() => pending.promise)];
    const view = (reload: () => unknown, mounted = true) => (
      <GdsPullToRefresh onRefresh={onRefresh}>{mounted ? <Panel reload={reload} /> : <p>Gone</p>}</GdsPullToRefresh>
    );
    const { rerender } = renderWithGds(view(first));
    rerender(view(second));
    await swipe(screen.getByText('First item'));
    expect([onRefresh, first, second].map((spy) => spy.mock.calls.length)).toEqual([1, 0, 1]);
    expect(screen.getByRole('status')).toHaveTextContent('Refreshing…');
    await act(async () => { pending.resolve(); });
    expect(screen.getByRole('status')).toHaveTextContent('Content refreshed');

    rerender(view(second, false));
    await swipe(screen.getByText('Gone'));
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('works without onRefresh and reports a failed reload, a synchronous throw included', async () => {
    const failure = new Error('offline');
    const onRefreshError = vi.fn();
    renderWithGds(
      <GdsPullToRefresh onRefreshError={onRefreshError}><Panel reload={() => { throw failure; }} /></GdsPullToRefresh>,
    );
    await swipe(screen.getByText('First item'));
    expect(onRefreshError).toHaveBeenCalledWith(failure);
  });

  it('is inert outside a pull-to-refresh', () => {
    expect(() => renderWithGds(<Panel reload={() => {}} />)).not.toThrow();
  });
});

describe('reduced motion', () => {
  const original = window.matchMedia;
  afterEach(() => { window.matchMedia = original; });

  it('neither follows the finger nor spins', async () => {
    window.matchMedia = ((query: string) => ({ ...original(query), matches: query.includes('reduce') })) as typeof window.matchMedia;
    const pending = deferred();
    const { item, indicator } = setup({ onRefresh: () => pending.promise });
    start(item());
    move(item(), [0, 100]);
    expect(indicator.style.height).toBe('var(--gds-control-height-md)');
    expect(indicator.style.transition).toBe('');
    expect(indicator.querySelector('svg')!.style.transform).toBe('');
    move(item(), [0, 200]);
    await act(async () => { end(item()); });
    expect(indicator.querySelector('.mantine-Loader-root')).toBeNull();
    expect(indicator).toHaveTextContent('Refreshing…');
    await act(async () => { pending.resolve(); });
  });
});

describe('bounded list', () => {
  it('is focusable and named so it can be scrolled with the keyboard', () => {
    const { body } = setup();
    expect(body).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('group', { name: 'List' })).toBe(body);
  });

  it('takes the name from bodyLabel', () => {
    setup({ bodyLabel: 'Messages' });
    expect(screen.getByRole('group', { name: 'Messages' })).toBeInTheDocument();
  });

  it('adds no tab stop when the page scrolls', () => {
    const { body } = setup({ maxBodyHeight: undefined });
    expect(body).not.toHaveAttribute('tabindex');
    expect(body).not.toHaveAttribute('role');
  });
});
