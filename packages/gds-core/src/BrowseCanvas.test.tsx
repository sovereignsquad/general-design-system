import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { renderWithGds } from '../../../test-utils/render';
import { AsyncSurface, type AsyncSurfaceState } from './AsyncSurface';
import { GdsBrowseCanvas, useGdsBrowseCanvasState, type GdsBrowseCanvasProps } from './BrowseCanvas.client';
import type { GdsMapProps } from './GdsMap.client';
import { de } from './locales/de';
import { ja } from './locales/ja';
import { StateBlock } from './StateBlock';
import { useGdsViewportFill } from './useGdsViewportFill.client';

const list: GdsBrowseCanvasProps['list'] = ({ selectedId, onSelect }) => (
  <>
    {['a', 'b'].map((id) => (
      <button key={id} type="button" data-gds-browse-selected={selectedId === id ? '' : undefined} onClick={() => onSelect(id)}>Card {id}</button>
    ))}
  </>
);
const map: NonNullable<GdsBrowseCanvasProps['mapAdapter']> = ({ selectedId, onSelect, renderedMode }) => (
  <button type="button" onClick={() => onSelect('b')}>Pin {selectedId ?? 'none'} {renderedMode}</button>
);
const pane = (name: string) => document.querySelector(`[data-gds-browse-pane="${name}"]`) as HTMLElement;
const canvas = () => document.querySelector('[data-gds-browse-canvas]') as HTMLElement;
const mode = (name: string) => screen.getByRole('radio', { name });

let wide = true;
let reduced = false;
const listeners = new Set<() => void>();
const media = (query: string) => {
  const matches = () => (query.includes('min-width') ? wide : query.includes('reduced-motion') && reduced);
  return {
    get matches() { return matches(); },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: unknown) => void) => { listeners.add(() => listener({ matches: matches() })); },
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
};

const reveal = vi.fn();

beforeEach(() => {
  wide = true;
  reduced = false;
  listeners.clear();
  reveal.mockReset();
  vi.spyOn(window, 'matchMedia').mockImplementation(media as unknown as typeof window.matchMedia);
  Element.prototype.scrollIntoView = reveal;
});
afterEach(() => { vi.restoreAllMocks(); });

describe('GdsBrowseCanvas modes', () => {
  it('offers three modes, two on a compact width and only the list without an adapter', () => {
    const view = renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} />);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    view.unmount();
    wide = false;
    const compact = renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} />);
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(pane('map').style.display).toBe('none');
    compact.unmount();
    wide = true;
    renderWithGds(<GdsBrowseCanvas list={list} />);
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(mode('List')).toBeChecked();
  });

  it.each(['split', 'map'] as const)('shows the list and the notice for %s without an adapter', (viewMode) => {
    renderWithGds(<GdsBrowseCanvas list={list} viewMode={viewMode} />);
    expect(pane('list').style.display).toBe('block');
    expect(pane('map').style.display).toBe('block');
    expect(screen.getByText('Map not available')).toBeInTheDocument();
  });

  it('restores split when the viewport widens', async () => {
    wide = false;
    const onViewModeChange = vi.fn();
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} onViewModeChange={onViewModeChange} />);
    expect(canvas()).toHaveAttribute('data-gds-browse-canvas', 'list');
    wide = true;
    act(() => listeners.forEach((listener) => listener()));
    await waitFor(() => expect(canvas()).toHaveAttribute('data-gds-browse-canvas', 'split'));
    expect(onViewModeChange).not.toHaveBeenCalled();
  });

  it('keeps both panes mounted and the list scroll position through every mode', async () => {
    const user = userEvent.setup();
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} />);
    const [listNode, mapNode] = [pane('list'), pane('map')];
    listNode.scrollTop = 120;
    fireEvent.scroll(listNode);
    for (const name of ['Map', 'List', 'Split', 'Map', 'List']) {
      await user.click(mode(name));
      expect(pane('list')).toBe(listNode);
      expect(pane('map')).toBe(mapNode);
      expect(listNode.style.display).toBe(name === 'Map' ? 'none' : 'block');
      expect(mapNode.style.display).toBe(name === 'List' ? 'none' : 'block');
      // A browser may reset a hidden element's scroll position.
      if (name === 'Map') listNode.scrollTop = 0;
      else expect(listNode.scrollTop).toBe(120);
    }
  });

  it('hides the switcher on request and names the regions', () => {
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} showModeSwitcher={false} viewMode="map" listLabel="Venues" mapLabel="Venue map" />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Venue map' })).toBeInTheDocument();
    expect(pane('list')).toHaveAttribute('aria-label', 'Venues');
    expect(screen.getByText('Pin none map')).toBeInTheDocument();
  });
});

describe('GdsBrowseCanvas selection', () => {
  it('shares an uncontrolled selection both ways and reveals the marked card', async () => {
    const user = userEvent.setup();
    const onSelectedIdChange = vi.fn();
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} onSelectedIdChange={onSelectedIdChange} />);
    expect(reveal).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Card a' }));
    expect(screen.getByText('Pin a split')).toBeInTheDocument();
    await user.click(screen.getByText('Pin a split'));
    expect(onSelectedIdChange.mock.calls).toEqual([['a'], ['b']]);
    expect(reveal.mock.contexts.at(-1)).toBe(screen.getByRole('button', { name: 'Card b' }));
    expect(reveal).toHaveBeenLastCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  it('follows a controlled selection, including clearing it', () => {
    const view = renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} selectedId="a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Card b' }));
    expect(screen.getByText('Pin a split')).toBeInTheDocument();
    view.rerender(<GdsBrowseCanvas list={list} mapAdapter={map} selectedId={undefined} />);
    expect(screen.getByText('Pin none split')).toBeInTheDocument();
  });

  it('reveals a selection made while the list was hidden once it returns', async () => {
    const user = userEvent.setup();
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} defaultViewMode="map" />);
    await user.click(screen.getByText('Pin none map'));
    expect(reveal).not.toHaveBeenCalled();
    await user.click(mode('List'));
    expect(reveal).toHaveBeenCalledTimes(1);
  });

  it('reveals a selected card that arrives after the selection', async () => {
    let load = () => {};
    function Late() {
      const [ready, setReady] = useState(false);
      load = () => setReady(true);
      return ready ? <div data-gds-browse-selected="">Late</div> : <div>Loading</div>;
    }
    renderWithGds(<GdsBrowseCanvas list={<Late />} mapAdapter={map} selectedId="late" />);
    expect(reveal).not.toHaveBeenCalled();
    act(() => load());
    await waitFor(() => expect(reveal).toHaveBeenCalledTimes(1));
  });

  it('does not animate the reveal under reduced motion', async () => {
    reduced = true;
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} defaultSelectedId="a" />);
    await waitFor(() => expect(reveal).toHaveBeenLastCalledWith({ block: 'nearest', behavior: 'auto' }));
  });

  it('ignores a selection that no card is marked with', () => {
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} selectedId="missing" />);
    expect(reveal).not.toHaveBeenCalled();
  });

  it('is driven by useGdsBrowseCanvasState', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const state = useGdsBrowseCanvasState({ defaultViewMode: 'list' });
      return (
        <>
          <output>{state.viewMode} {state.selectedId}</output>
          <GdsBrowseCanvas list={list} mapAdapter={map} viewMode={state.viewMode} onViewModeChange={state.setViewMode} selectedId={state.selectedId} onSelectedIdChange={state.select} />
        </>
      );
    }
    renderWithGds(<Controlled />);
    await user.click(mode('Map'));
    await user.click(screen.getByText('Pin none map'));
    expect(screen.getByText('map b')).toBeInTheDocument();
  });

  it('maps onto the GdsMap selection props', () => {
    const received: Array<Partial<GdsMapProps>> = [];
    const MapStub = (props: Partial<GdsMapProps>) => { received.push(props); return null; };
    const onSelectedIdChange = vi.fn();
    renderWithGds(
      <GdsBrowseCanvas
        list={list}
        selectedId="a"
        onSelectedIdChange={onSelectedIdChange}
        mapAdapter={({ selectedId, onSelect }) => <MapStub height="100%" selectedMarkerId={selectedId} onMarkerSelect={onSelect} />}
      />,
    );
    const props = received.at(-1)!;
    expect([props.height, props.selectedMarkerId]).toEqual(['100%', 'a']);
    act(() => props.onMarkerSelect?.('b'));
    expect(onSelectedIdChange).toHaveBeenCalledWith('b');
  });
});

describe('GdsBrowseCanvas focus, height and content', () => {
  it('moves focus to the switcher when the focused pane is hidden', () => {
    const view = renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} viewMode="split" />);
    act(() => screen.getByRole('button', { name: 'Card a' }).focus());
    view.rerender(<GdsBrowseCanvas list={list} mapAdapter={map} viewMode="map" />);
    expect(mode('Map')).toHaveFocus();
  });

  it('moves focus to the shown pane when there is no switcher, and leaves outside focus alone', () => {
    const tree = (viewMode: 'split' | 'map') => (
      <>
        <button type="button">Outside</button>
        <GdsBrowseCanvas list={list} mapAdapter={map} viewMode={viewMode} showModeSwitcher={false} />
      </>
    );
    const view = renderWithGds(tree('split'));
    act(() => screen.getByRole('button', { name: 'Card a' }).focus());
    view.rerender(tree('map'));
    expect(pane('map')).toHaveFocus();
    view.rerender(tree('split'));
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());
    view.rerender(tree('map'));
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });

  it('is the viewport less the offsets, with a floor and no maximum', () => {
    renderWithGds(<GdsBrowseCanvas list={list} topOffset="var(--gds-layout-header-height, 60px)" />);
    expect(canvas().style.height).toBe('calc(var(--gds-viewport-height, 100dvh) - var(--gds-layout-header-height, 60px) - var(--gds-safe-area-inset-bottom, 0px))');
    expect(canvas().style.minHeight).toBe('var(--gds-layout-browse-canvas-min-height, 360px)');
    expect(canvas().getAttribute('style')).not.toMatch(/max-height|clamp/);
  });

  it('fills its parent with fill="container"', () => {
    renderWithGds(<GdsBrowseCanvas list={list} fill="container" />);
    expect(canvas().style.height).toBe('100%');
  });

  it('keeps the rail at the token width with a token hairline', () => {
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} />);
    expect(pane('list').style.flex).toBe('0 0 var(--gds-layout-list-rail-width, 480px)');
    expect(pane('list').getAttribute('style')).toContain('--gds-border-card');
  });

  it.each([
    ['no', <StateBlock key="s" variant="empty" title="No results" />, 'No results'],
    ['one', <p key="s">Only result</p>, 'Only result'],
  ])('renders %s result in every mode', async (_count, content, text) => {
    const user = userEvent.setup();
    renderWithGds(<GdsBrowseCanvas list={content} mapAdapter={map} />);
    for (const name of ['List', 'Split', 'Map']) {
      await user.click(mode(name));
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(reveal).not.toHaveBeenCalled();
  });

  it('passes AsyncSurface states through in every mode and keeps retry operable', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    function Results() {
      const [state, setState] = useState<AsyncSurfaceState>('loading');
      return (
        <>
          {(['loading', 'empty', 'error', 'success'] as const).map((next) => <button key={next} type="button" onClick={() => setState(next)}>to {next}</button>)}
          <GdsBrowseCanvas
            mapAdapter={map}
            list={<AsyncSurface state={state} loadingTitle="Loading results" emptyTitle="No results" errorTitle="Failed" successContent={<p>Results ready</p>} onRetry={onRetry} />}
          />
        </>
      );
    }
    renderWithGds(<Results />);
    for (const name of ['List', 'Map', 'Split']) {
      await user.click(mode(name));
      for (const [next, text] of [['loading', 'Loading results'], ['empty', 'No results'], ['error', 'Failed'], ['success', 'Results ready']]) {
        await user.click(screen.getByRole('button', { name: `to ${next}` }));
        expect(screen.getByText(text)).toBeInTheDocument();
      }
    }
    await user.click(screen.getByRole('button', { name: 'to error' }));
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it.each([['de', de], ['ja', ja]] as const)('is translated in %s', (locale, messages) => {
    render(<GdsProvider locale={locale} messages={messages}><GdsBrowseCanvas list={list} mapAdapter={map} /></GdsProvider>);
    expect(mode(messages['gds.browseCanvas.splitModeLabel'])).toBeChecked();
    expect(screen.getByRole('group', { name: messages['gds.browseCanvas.modeSwitcherLabel'] })).toBeInTheDocument();
  });
});

describe('useGdsViewportFill', () => {
  const original = window.visualViewport;
  afterEach(() => Object.defineProperty(window, 'visualViewport', { configurable: true, value: original }));
  const stub = (height: number) => {
    const viewport = Object.assign(new EventTarget(), { height, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    return viewport;
  };

  it('follows the visible height below the element and ignores pinch zoom', () => {
    const viewport = stub(window.innerHeight);
    const element = document.createElement('div');
    element.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    const { result } = renderHook(() => useGdsViewportFill());
    act(() => result.current.ref(element as HTMLDivElement));
    expect(result.current.height).toBe(window.innerHeight - 100);
    expect(result.current.keyboardInset).toBe(0);
    act(() => { viewport.height = 450; viewport.dispatchEvent(new Event('resize')); });
    expect(result.current.height).toBe(350);
    expect(result.current.keyboardInset).toBe(window.innerHeight - 450);
    act(() => { viewport.height = 200; viewport.scale = 2; viewport.dispatchEvent(new Event('resize')); });
    expect(result.current.height).toBe(350);
  });

  it('returns the height and a least height as a style', () => {
    stub(window.innerHeight);
    const element = document.createElement('div');
    element.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    const { result } = renderHook(() => useGdsViewportFill({ minHeight: 'var(--gds-layout-pane-min-height)' }));
    expect(result.current.style).toEqual({ height: 'var(--gds-viewport-height, 100dvh)', minHeight: 'var(--gds-layout-pane-min-height)' });
    act(() => result.current.ref(element as HTMLDivElement));
    expect(result.current.style).toEqual({ height: window.innerHeight - 100, minHeight: 'var(--gds-layout-pane-min-height)' });
  });

  it('shrinks the canvas while the keyboard covers the viewport', () => {
    const viewport = stub(window.innerHeight);
    renderWithGds(<GdsBrowseCanvas list={list} />);
    act(() => { viewport.height = 420; viewport.dispatchEvent(new Event('resize')); });
    expect(canvas().style.height).toBe('calc(420px - var(--gds-safe-area-inset-bottom, 0px))');
  });
});
