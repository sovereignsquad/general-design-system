'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ActionIcon, Box, Button, Group, Stack, Text, VisuallyHidden } from '@mantine/core';
import { gdsDevWarnOnce, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsMap, getGdsMarkerBounds } from './GdsMap.client';
import type { GdsLatLng, GdsLatLngBounds, GdsMapHandle, GdsMapMarker, GdsMapProps, GdsMapState, GdsMapViewport } from './GdsMap.client';
import { GdsTitle } from './GdsExampleScope.client';
import { GdsIcons } from './icons';
import { renderGdsGlyph } from './glyph';
import type { GdsGlyphKey } from './glyph';
import { StateBlock } from './StateBlock';
import { getSemanticActionLabel } from './vocabulary';

/** Zoom for one place, or for several at the same point: the streets around it. */
export const GDS_MAP_SINGLE_PIN_ZOOM = 14;

/** Closest zoom a fit to several places may choose. */
export const GDS_MAP_MAX_FIT_ZOOM = 15;

/** What the map shows without a single place: the whole world. */
export const GDS_MAP_FALLBACK_VIEW: GdsMapViewport = { center: { lat: 20, lng: 0 }, zoom: 3 };

/** Options of {@link resolveGdsMapView}. */
export interface GdsMapViewOptions {
  /** View without places. Defaults to {@link GDS_MAP_FALLBACK_VIEW}. */
  fallbackView?: GdsMapViewport;
  /** Defaults to {@link GDS_MAP_SINGLE_PIN_ZOOM}. */
  singlePinZoom?: number;
}

/** The first view of a map: a centre and zoom, or a rectangle to fit. */
export type GdsMapResolvedView = { viewport: GdsMapViewport; bounds?: undefined } | { bounds: GdsLatLngBounds; viewport?: undefined };

/**
 * The view that shows the given places: their rectangle, one place at `singlePinZoom`, or the
 * fallback. Places that all share one point count as one place. A set that crosses the 180° meridian
 * is fitted the long way round.
 */
export function resolveGdsMapView(markers: Array<Pick<GdsMapMarker, 'position'>>, { fallbackView = GDS_MAP_FALLBACK_VIEW, singlePinZoom = GDS_MAP_SINGLE_PIN_ZOOM }: GdsMapViewOptions = {}): GdsMapResolvedView {
  const bounds = getGdsMarkerBounds(markers);
  if (!bounds) return { viewport: fallbackView };
  if (bounds.north === bounds.south && bounds.east === bounds.west) {
    return { viewport: { center: { lat: bounds.north, lng: bounds.east }, zoom: singlePinZoom } };
  }
  return { bounds };
}

const isValidPosition = ({ lat, lng }: GdsLatLng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

const isInside = ({ lat, lng }: GdsLatLng, bounds: GdsLatLngBounds) => lat <= bounds.north && lat >= bounds.south && lng <= bounds.east && lng >= bounds.west;

/** Props for {@link GdsMapPanel}. */
export interface GdsMapPanelProps extends Omit<GdsMapProps, 'label' | 'listLabel' | 'viewport' | 'defaultViewport' | 'fitBounds' | 'mapRef' | 'overlay'>, GdsMapViewOptions {
  /** Heading and accessible name, such as the area the map shows. Defaults to a localized "Map". */
  title?: string;
  /** Heading level of `title`. Defaults to 3. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
  /** Decorative mark ahead of the title. Defaults to the location pin; `null` leaves it out. */
  icon?: GdsGlyphKey | null;
  /** Coverage facts beside the title, such as a badge with "531 mapped". */
  status?: ReactNode;
  /** Called after the map went back to its first view. */
  onReset?: () => void;
  /** Replaces the message that shows while no place is in view. */
  emptyState?: ReactNode;
}

/**
 * A map with its frame: a heading, coverage facts, a reset, zoom buttons, and a message of its own
 * for each of "loading", "no place in this view", "no map images" and "no map". It opens on the
 * places it shows and goes back there with the reset. The place list, the credit and every other
 * `GdsMap` prop stay.
 *
 * @example
 * ```tsx
 * <GdsMapPanel title="Budapest" markers={venues} status={<GdsBadge tone="neutral" label="531 mapped" />} />
 * ```
 */
export function GdsMapPanel({
  title, titleOrder = 3, icon = 'Location', status, onReset, emptyState,
  markers, fallbackView, singlePinZoom, maxFitZoom = GDS_MAP_MAX_FIT_ZOOM,
  onViewportChange, onStateChange, onTilesFailedChange, interactive = true, height = 'calc(26.25rem * var(--mantine-scale, 1))',
  ...mapProps
}: GdsMapPanelProps) {
  const { t } = useGdsTranslation();
  const titleId = useId();
  const mapRef = useRef<GdsMapHandle>(null);
  const [state, setState] = useState<GdsMapState>('initializing');
  const [tilesFailed, setTilesFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const [shown, setShown] = useState<GdsLatLngBounds | null>(null);

  const placed = useMemo(() => markers.filter((marker) => isValidPosition(marker.position)), [markers]);
  const invalid = markers.length - placed.length;
  useEffect(() => {
    if (invalid > 0) {
      const ids = markers.filter((marker) => !isValidPosition(marker.position)).map((marker) => marker.id).join(', ');
      gdsDevWarnOnce(`GdsMapPanel:position:${ids}`, `GdsMapPanel left out markers without a valid latitude and longitude: ${ids}.`);
    }
  }, [invalid, markers]);

  const home = useMemo(() => resolveGdsMapView(placed, { fallbackView, singlePinZoom }), [placed, fallbackView, singlePinZoom]);
  const homeKey = JSON.stringify(home);
  useEffect(() => setMoved(false), [homeKey]);

  const inView = useMemo(() => (shown ? placed.filter((marker) => isInside(marker.position, shown)).length : null), [placed, shown]);
  const empty = state === 'ready' && inView === 0;
  const panelState = state === 'error' ? 'error' : state === 'initializing' ? 'loading' : tilesFailed ? 'tiles-unavailable' : empty ? 'empty' : 'ready';

  const handleViewportChange = useCallback<NonNullable<GdsMapProps['onViewportChange']>>((viewport, reason, bounds) => {
    setShown(bounds);
    if (reason === 'user') setMoved(true);
    onViewportChange?.(viewport, reason, bounds);
  }, [onViewportChange]);
  const handleStateChange = useCallback((next: GdsMapState) => {
    setState(next);
    onStateChange?.(next);
  }, [onStateChange]);
  const handleTilesFailed = useCallback((failed: boolean) => {
    setTilesFailed(failed);
    onTilesFailedChange?.(failed);
  }, [onTilesFailedChange]);

  const canReset = moved && state === 'ready';
  const reset = () => {
    if (!canReset) return;
    if (home.bounds) mapRef.current?.fitBounds(home.bounds);
    else mapRef.current?.setView(home.viewport);
    setMoved(false);
    onReset?.();
  };

  const name = title ?? t('gds.gdsMapPanel.title', 'Map');
  const emptyTitle = placed.length === 0 ? t('gds.gdsMapPanel.noPlacesTitle', 'No places on the map') : t('gds.gdsMapPanel.emptyTitle', 'No places in this view');
  const message: Record<typeof panelState, string> = {
    loading: '',
    error: t('gds.gdsMapPanel.errorTitle', 'The map could not be loaded'),
    'tiles-unavailable': t('gds.gdsMap.tilesFailedTitle', 'Map imagery could not be loaded'),
    empty: emptyTitle,
    ready: inView === 1 ? t('gds.gdsMap.placeInView', '1 place in view.') : t('gds.gdsMap.placesInView', '{count} places in view.').replace('{count}', String(inView ?? 0)),
  };
  // Only a change is announced; the map itself announces how it starts.
  const previousState = useRef(panelState);
  const [announcement, setAnnouncement] = useState('');
  const text = message[panelState];
  useEffect(() => {
    if (previousState.current === panelState) return;
    const first = previousState.current === 'loading' && panelState === 'ready';
    previousState.current = panelState;
    if (!first) setAnnouncement(text);
  }, [panelState, text]);

  const note =
    panelState === 'loading' ? (
      <StateBlock variant="loading" compact title={t('gds.gdsMapPanel.loadingTitle', 'The map is loading')} />
    ) : panelState === 'error' ? (
      <StateBlock variant="error" compact title={message.error} description={t('gds.gdsMapPanel.errorDescription', 'Every place is still in the list.')} />
    ) : empty ? (
      emptyState ?? (
        <StateBlock
          variant="empty"
          compact
          title={emptyTitle}
          description={placed.length === 0
            ? t('gds.gdsMapPanel.noPlacesDescription', 'A place shows here once its address is mapped. Until then it is only in the results.')
            : t('gds.gdsMapPanel.emptyDescription', 'The list still has every place. Reset shows them all on the map again.')}
        />
      )
    ) : null;

  const overlay = (
    <>
      {note ? <Box data-gds-map-note={panelState === 'loading' ? 'cover' : ''}>{note}</Box> : null}
      {interactive && state === 'ready' ? (
        <Stack gap="text-gap-tight" data-gds-map-zoom="">
          <ActionIcon variant="default" size="xl" aria-label={t('gds.gdsMapPanel.zoomIn', 'Zoom in')} onClick={() => mapRef.current?.zoomIn()}>
            <GdsIcons.Add size="1.25rem" stroke={1.75} aria-hidden="true" />
          </ActionIcon>
          <ActionIcon variant="default" size="xl" aria-label={t('gds.gdsMapPanel.zoomOut', 'Zoom out')} onClick={() => mapRef.current?.zoomOut()}>
            <GdsIcons.Remove size="1.25rem" stroke={1.75} aria-hidden="true" />
          </ActionIcon>
        </Stack>
      ) : null}
    </>
  );

  const fills = height.endsWith('%');

  return (
    <Stack
      component="section"
      aria-labelledby={titleId}
      gap="stack-gap-tight"
      data-gds-map-panel=""
      data-gds-map-panel-state={panelState}
      style={fills ? { height, minHeight: 0 } : undefined}
    >
      <Group justify="space-between" gap="inline-gap-tight" wrap="wrap">
        <Group gap="inline-gap-tight" wrap="wrap" style={{ minWidth: 0 }}>
          {icon ? <Box component="span" display="inline-flex" aria-hidden="true">{renderGdsGlyph(icon, '1.25rem')}</Box> : null}
          <GdsTitle order={titleOrder} id={titleId}>{name}</GdsTitle>
          {status}
        </Group>
        {interactive ? (
          // Stays focusable while there is nothing to reset, so focus is not lost on pressing it.
          <Button
            variant="default"
            leftSection={<GdsIcons.Reset size="1rem" stroke={1.75} aria-hidden="true" />}
            aria-disabled={!canReset || undefined}
            data-disabled={!canReset || undefined}
            onClick={reset}
          >
            {getSemanticActionLabel('reset', t)}
          </Button>
        ) : null}
      </Group>
      {invalid > 0 ? (
        <Text size="sm" c="dimmed" data-gds-map-invalid="">
          {invalid === 1
            ? t('gds.gdsMapPanel.invalidOne', '1 place has no valid position and is not on the map.')
            : t('gds.gdsMapPanel.invalid', '{count} places have no valid position and are not on the map.').replace('{count}', String(invalid))}
        </Text>
      ) : null}
      <Box style={fills ? { flex: '1 1 0%', minHeight: 0 } : undefined}>
        <GdsMap
          {...mapProps}
          markers={placed}
          mapRef={mapRef}
          label={t('gds.gdsMapPanel.surface', '{title}, map').replace('{title}', () => name)}
          listLabel={t('gds.gdsMap.listLabel', '{label} — list view').replace('{label}', () => name)}
          defaultViewport={home.viewport}
          fitBounds={home.bounds}
          maxFitZoom={maxFitZoom}
          interactive={interactive}
          height={fills ? '100%' : height}
          overlay={overlay}
          onViewportChange={handleViewportChange}
          onStateChange={handleStateChange}
          onTilesFailedChange={handleTilesFailed}
        />
      </Box>
      <VisuallyHidden role="status" aria-live="polite" data-gds-map-panel-announcer="">{announcement}</VisuallyHidden>
    </Stack>
  );
}
