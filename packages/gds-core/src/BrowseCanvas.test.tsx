import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GdsBrowseCanvas, type GdsBrowseCanvasProps } from './BrowseCanvas.client';
import { useGdsViewportFill } from './useGdsViewportFill.client';

const list: GdsBrowseCanvasProps['list'] = ({ selectedId, onSelect }) => (
  <button type="button" data-gds-browse-selected={selectedId === 'a' ? '' : undefined} onClick={() => onSelect('a')}>Card {selectedId}</button>
);
const map: GdsBrowseCanvasProps['mapAdapter'] = ({ selectedId, renderedMode }) => <div>Pins {selectedId} {renderedMode}</div>;
const pane = (name: string) => document.querySelector(`[data-gds-browse-pane="${name}"]`) as HTMLElement;

const widthMatches = (matches: boolean) => vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
  matches: query.includes('min-width') ? matches : false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
}));

describe('GdsBrowseCanvas (#1198, #707)', () => {
  beforeEach(() => { widthMatches(true); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('shows split as list on a compact width', () => {
    widthMatches(false);
    renderWithGds(<GdsBrowseCanvas list={list} />);
    expect(screen.queryByRole('radio', { name: 'Split' })).not.toBeInTheDocument();
    expect(pane('map').style.display).toBe('none');
  });

  it('keeps both panes mounted through every mode', async () => {
    const user = userEvent.setup();
    const onViewModeChange = vi.fn();
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} onViewModeChange={onViewModeChange} />);
    const [listNode, mapNode] = [pane('list'), pane('map')];
    for (const mode of ['Map', 'List', 'Split']) {
      await user.click(screen.getByRole('radio', { name: mode }));
      expect(pane('list')).toBe(listNode);
      expect(pane('map')).toBe(mapNode);
      expect(listNode.style.display).toBe(mode === 'Map' ? 'none' : 'block');
      expect(mapNode.style.display).toBe(mode === 'List' ? 'none' : 'block');
    }
    expect(onViewModeChange.mock.calls.map(([mode]) => mode)).toEqual(['map', 'list', 'split']);
  });

  it('shares one selection and reveals the selected entry', async () => {
    const user = userEvent.setup();
    const reveal = vi.fn();
    Element.prototype.scrollIntoView = reveal;
    renderWithGds(<GdsBrowseCanvas list={list} mapAdapter={map} />);
    await user.click(screen.getByRole('button', { name: 'Card' }));
    expect(screen.getByText(/Pins a/)).toBeInTheDocument();
    expect(reveal).toHaveBeenCalled();
  });

  it('moves focus to the switcher when the focused pane is hidden', async () => {
    const view = renderWithGds(<GdsBrowseCanvas list={list} viewMode="split" />);
    act(() => screen.getByRole('button', { name: 'Card' }).focus());
    view.rerender(<GdsBrowseCanvas list={list} viewMode="map" />);
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Map' })).toHaveFocus());
  });

  it('explains a missing map and has no maximum height', () => {
    renderWithGds(<GdsBrowseCanvas list={list} fill="container" />);
    expect(screen.getByText('Map not available')).toBeInTheDocument();
    const root = document.querySelector('[data-gds-browse-canvas]') as HTMLElement;
    expect(root.style.height).toBe('100%');
    expect(root.style.minHeight).toBe('360px');
    expect(root.getAttribute('style')).not.toMatch(/max-height|clamp/);
  });
});

describe('useGdsViewportFill (#1198)', () => {
  const original = window.visualViewport;
  afterEach(() => Object.defineProperty(window, 'visualViewport', { configurable: true, value: original }));

  it('follows the visible height below the element and ignores pinch zoom', () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    const element = document.createElement('div');
    element.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    const { result } = renderHook(() => useGdsViewportFill());
    act(() => result.current.ref(element as HTMLDivElement));
    expect(result.current.height).toBe(700);
    act(() => { viewport.height = 450; viewport.dispatchEvent(new Event('resize')); });
    expect(result.current.height).toBe(350);
    act(() => { viewport.height = 200; viewport.scale = 2; viewport.dispatchEvent(new Event('resize')); });
    expect(result.current.height).toBe(350);
  });
});
