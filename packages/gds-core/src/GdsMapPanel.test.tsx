import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdsProvider, resetGdsDevWarnings } from '@sovereignsquad/gds-theme';
import type { GdsLatLngBounds, GdsMapProps } from './GdsMap.client';
import { hu } from './locales/hu';

const engine = { setView: vi.fn(), fitBounds: vi.fn(), zoomIn: vi.fn(), zoomOut: vi.fn() };
let props: GdsMapProps;
vi.mock('./GdsMap.client', async (original) => ({
  ...(await original<typeof import('./GdsMap.client')>()),
  GdsMap: (given: GdsMapProps) => {
    props = given;
    useImperativeHandle(given.mapRef, () => engine);
    return <div>{given.overlay}</div>;
  },
}));
const { GdsMapPanel, resolveGdsMapView, GDS_MAP_FALLBACK_VIEW, GDS_MAP_MAX_FIT_ZOOM, GDS_MAP_SINGLE_PIN_ZOOM } = await import('./GdsMapPanel.client');

const marker = (id: string, lat: number, lng: number) => ({ id, label: id, accent: 'teal' as const, position: { lat, lng } });
const A = marker('a', 47.5, 19);
const B = marker('b', 47.6, 19.2);
const AROUND: GdsLatLngBounds = { north: 48, south: 47, east: 20, west: 18 };
const ELSEWHERE: GdsLatLngBounds = { north: 10, south: 0, east: 10, west: 0 };
const view = { center: { lat: 47.5, lng: 19 }, zoom: 12 };

const ready = (bounds = AROUND) => act(() => { props.onViewportChange?.(view, 'programmatic', bounds); props.onStateChange?.('ready'); });
const pan = (bounds: GdsLatLngBounds) => act(() => props.onViewportChange?.(view, 'user', bounds));
const stateOf = (c: HTMLElement) => c.querySelector('[data-gds-map-panel]')?.getAttribute('data-gds-map-panel-state');
const renderPanel = (given: Partial<Parameters<typeof GdsMapPanel>[0]> = {}) => render(<GdsProvider><GdsMapPanel title="Budapest" markers={[A, B]} {...given} /></GdsProvider>);

beforeEach(() => { vi.clearAllMocks(); resetGdsDevWarnings(); });
afterEach(() => vi.restoreAllMocks());

describe('resolveGdsMapView (issue 686)', () => {
  it('shows the fallback without places', () => {
    expect(resolveGdsMapView([])).toEqual({ viewport: GDS_MAP_FALLBACK_VIEW });
    expect(resolveGdsMapView([], { fallbackView: view })).toEqual({ viewport: view });
  });
  it('centres one place', () => {
    expect(resolveGdsMapView([A])).toEqual({ viewport: { center: A.position, zoom: GDS_MAP_SINGLE_PIN_ZOOM } });
    expect(resolveGdsMapView([A], { singlePinZoom: 9 }).viewport?.zoom).toBe(9);
  });
  it('treats places at one point as one place', () => {
    expect(resolveGdsMapView([A, marker('c', 47.5, 19)])).toEqual(resolveGdsMapView([A]));
  });
  it('fits several places', () => {
    expect(resolveGdsMapView([A, B])).toEqual({ bounds: { north: 47.6, south: 47.5, east: 19.2, west: 19 } });
  });
});

describe('GdsMapPanel (issue 686)', () => {
  it('is a region named by its title, and passes the view on', () => {
    renderPanel({ status: <span>2 mapped</span> });
    expect(screen.getByRole('region', { name: 'Budapest' })).toBeInTheDocument();
    expect(screen.getByText('2 mapped')).toBeInTheDocument();
    expect(props).toMatchObject({ label: 'Budapest, map', listLabel: 'Budapest — list view', maxFitZoom: GDS_MAP_MAX_FIT_ZOOM, fitBounds: { north: 47.6, south: 47.5, east: 19.2, west: 19 } });
  });

  it('goes from loading to ready', () => {
    const { container } = renderPanel();
    expect(stateOf(container)).toBe('loading');
    expect(screen.getByText('The map is loading')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Zoom in' })).toBeNull();
    ready();
    expect(stateOf(container)).toBe('ready');
    expect(screen.queryByText('The map is loading')).toBeNull();
    expect(container.querySelector('[data-gds-map-panel-announcer]')).toBeEmptyDOMElement();
  });

  it('counts the places in view, not the places given, and comes back with the reset', async () => {
    const onReset = vi.fn();
    const { container } = renderPanel({ onReset });
    ready();
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(reset);
    expect(engine.fitBounds).not.toHaveBeenCalled();

    pan(ELSEWHERE);
    expect(stateOf(container)).toBe('empty');
    expect(screen.getAllByText('No places in this view')).toHaveLength(2);
    expect(reset).not.toHaveAttribute('aria-disabled');

    await userEvent.click(reset);
    expect(engine.fitBounds).toHaveBeenCalledWith({ north: 47.6, south: 47.5, east: 19.2, west: 19 });
    expect(onReset).toHaveBeenCalledTimes(1);
    ready();
    expect(stateOf(container)).toBe('ready');
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    expect(reset).toHaveFocus();
    expect(container.querySelector('[data-gds-map-panel-announcer]')).toHaveTextContent('2 places in view.');
  });

  it('goes back to one place by its centre', async () => {
    renderPanel({ markers: [A] });
    ready();
    pan(ELSEWHERE);
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(engine.setView).toHaveBeenCalledWith({ center: A.position, zoom: GDS_MAP_SINGLE_PIN_ZOOM });
  });

  it('says that no map images came, never that there are no places', () => {
    const { container } = renderPanel();
    ready();
    act(() => props.onTilesFailedChange?.(true));
    expect(stateOf(container)).toBe('tiles-unavailable');
    expect(screen.queryByText('No places in this view')).toBeNull();
    expect(container.querySelector('[data-gds-map-panel-announcer]')).toHaveTextContent('Map imagery could not be loaded');
    act(() => props.onTilesFailedChange?.(false));
    expect(stateOf(container)).toBe('ready');
  });

  it('says when the map itself failed, and when there is nothing to show', () => {
    const { container, rerender } = renderPanel();
    act(() => props.onStateChange?.('error'));
    expect(stateOf(container)).toBe('error');
    expect(screen.getByText('Every place is still in the list.')).toBeInTheDocument();
    rerender(<GdsProvider><GdsMapPanel key="none" title="Budapest" markers={[]} /></GdsProvider>);
    ready();
    expect(screen.getAllByText('No places on the map').length).toBeGreaterThan(0);
  });

  it('takes another message for an empty view', () => {
    renderPanel({ emptyState: <p>Try a wider area</p> });
    ready(ELSEWHERE);
    expect(screen.getByText('Try a wider area')).toBeInTheDocument();
  });

  it('leaves out a place without a valid position, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = renderPanel({ markers: [A, B, marker('broken', Number.NaN, 19), marker('swapped', 190, 47)] });
    expect(props.markers.map((m) => m.id)).toEqual(['a', 'b']);
    expect(container.querySelector('[data-gds-map-invalid]')).toHaveTextContent('2 places have no valid position and are not on the map.');
    expect(warn.mock.calls.flat().join(' ')).toContain('broken, swapped');
  });

  it('zooms by button, and has no controls when it is not interactive', async () => {
    const { rerender } = renderPanel();
    ready();
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(engine.zoomIn).toHaveBeenCalledTimes(1);
    expect(engine.zoomOut).toHaveBeenCalledTimes(1);
    rerender(<GdsProvider><GdsMapPanel title="Budapest" markers={[A, B]} interactive={false} /></GdsProvider>);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('speaks the reader\'s language', () => {
    render(<GdsProvider locale="hu" messages={hu}><GdsMapPanel markers={[A, B]} /></GdsProvider>);
    ready(ELSEWHERE);
    expect(screen.getByRole('region', { name: 'Térkép' })).toBeInTheDocument();
    expect(screen.getAllByText('Ezen a térképrészen nincs hely').length).toBeGreaterThan(0);
  });
});
