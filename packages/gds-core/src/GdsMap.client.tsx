'use client';

// Leaflet is never exposed. It reads resolved colours at DOM construction, so a theme switch
// requires an explicit destroy/re-init keyed on theme identity — the CSS cascade cannot fix it.

import { useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Box, Button, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { useGdsTranslation, useGdsAmbientTheme, computeGdsThemeIdentity, gdsDevWarnOnce, resolveGdsAccentTokens, useGdsReducedMotion, type GdsAccentName, type GdsThemePresetId } from '@sovereignsquad/gds-theme';
import type { GdsBadgeAccentShade } from './GdsBadge.shared';
import { GDS_OSM_TILE_SOURCE, assertGdsTileSource, type GdsMapTileSource } from './map-tile-policy';
import { StateBlock } from './StateBlock';
import { GdsInlineLink } from './GdsInlineLink';
import { createPortal } from 'react-dom';
import type { ReactNode, Ref } from 'react';
import { GDS_PIN_SILHOUETTE_PATH } from './badge-shapes';
import { GDS_PIN_EMPHASIS_STROKE, GDS_PIN_APPROXIMATE_DASH, GDS_PIN_SELECTED_SCALE, GDS_PIN_NEUTRAL_COLOR, GDS_PIN_HEAD_CENTER_OFFSET, GDS_PIN_ICON_SCALE, resolveGdsMapPinColors } from './GdsMapPinBadge.shared';
import type { GdsMapPinColors } from './GdsMapPinBadge.shared';
import { renderGdsGlyph } from './glyph';
import type { GdsGlyphKey } from './glyph';

/** A geographic point. */
export interface GdsLatLng { lat: number; lng: number }

/** A geographic rectangle. */
export interface GdsLatLngBounds { north: number; south: number; east: number; west: number }

/** What the map is centred on and how far it is zoomed. */
export interface GdsMapViewport { center: GdsLatLng; zoom: number }

/** One placed marker. */
export interface GdsMapMarker {
  id: string;
  position: GdsLatLng;
  accent: GdsAccentName;
  /** Accessible name. Required; never derive from an icon's import name. */
  label: string;
  shade?: GdsBadgeAccentShade;
  /** Explicit brand colours for this pin; they win over `accent` and `shade`, as on `GdsMapPinBadge`. */
  colors?: GdsMapPinColors;
  /** Mark drawn in the pin: a `GdsIcons` or pictogram key, or an icon element. Without one the pin has a dot. */
  icon?: GdsGlyphKey | ReactNode;
  /** The position is approximate; rendered distinctly rather than implying false precision. */
  approximate?: boolean;
  selected?: boolean;
}

/** Moves the map from outside, through `mapRef`. Nothing happens before the map is ready. */
export interface GdsMapHandle {
  /** Goes to a centre and zoom. Reported as `programmatic`. */
  setView: (viewport: GdsMapViewport) => void;
  /** Shows the whole rectangle, no closer than `maxFitZoom`. Reported as `programmatic`. */
  fitBounds: (bounds: GdsLatLngBounds) => void;
  /** One step closer. Reported as `user`, for a zoom button. */
  zoomIn: () => void;
  /** One step further out. Reported as `user`. */
  zoomOut: () => void;
}

/** Lifecycle state, surfaced so a consumer can render its own loading and error affordances. */
export type GdsMapState = 'initializing' | 'ready' | 'error';

/** Props for {@link GdsMap}. */
export interface GdsMapProps {
  /** Markers to place. Re-placed imperatively when this changes, because Leaflet owns their DOM. */
  markers: GdsMapMarker[];
  /** Controlled viewport. When supplied the map does not self-manage its view. */
  viewport?: GdsMapViewport;
  /** Initial viewport when uncontrolled. Ignored once `viewport` is supplied. */
  defaultViewport?: GdsMapViewport;
  /** Fit to these bounds on mount. Mutually exclusive with `defaultViewport`. */
  fitBounds?: GdsLatLngBounds;
  /** Closest zoom a fit to bounds may choose. Defaults to `maxZoom`. */
  maxFitZoom?: number;
  /** Handle that moves the map. */
  mapRef?: Ref<GdsMapHandle>;
  /** Content over the map, such as zoom buttons or a message. Give each part its own position. */
  overlay?: ReactNode;
  /** Closest-out zoom the user may reach. Defaults to 3 — far enough out to show a continent. */
  minZoom?: number;
  /** Closest-in zoom. Clamped to what the tile source actually serves, so tiles never 404. */
  maxZoom?: number;
  /** Restricts panning, so a user cannot lose the map entirely. */
  maxBounds?: GdsLatLngBounds;
  /**
   * Fired after the view settles. `reason` distinguishes a user gesture from a programmatic
   * move, so a consumer syncing URL state does not fight its own updates. `bounds` is what the map
   * shows.
   */
  onViewportChange?: (viewport: GdsMapViewport, reason: 'user' | 'programmatic', bounds: GdsLatLngBounds) => void;
  /** Fired when the map images fail to load, and when they load again. */
  onTilesFailedChange?: (failed: boolean) => void;
  /** Fired when a marker is activated. Receives the marker id, never the engine's object. */
  onMarkerSelect?: (markerId: string) => void;
  /** Currently selected marker id, for a consumer driving selection from outside the map. */
  selectedMarkerId?: string;
  /** `false` renders a non-interactive map. */
  interactive?: boolean;
  /** Preset and scheme the map is themed by; drives the destroy/re-init on a theme switch. */
  preset?: GdsThemePresetId | string;
  /** Colour scheme the map is themed by; part of the identity that triggers re-initialisation. */
  colorScheme?: 'light' | 'dark';
  /** Accessible name for the map region. Required, for the same reason marker labels are. */
  label: string;
  /** Heading and name of the place list. Defaults to the map's `label` with "list view". */
  listLabel?: string;
  /** Reports lifecycle transitions, so a consumer can render its own loading or error affordance. */
  onStateChange?: (state: GdsMapState) => void;
  /**
   * Height of the map surface. Defaults to a governed token. A percentage is the height of the
   * whole component, place list included, within a parent of definite height.
   */
  height?: string;
  /** Tile source. Defaults to OpenStreetMap; any replacement must carry its own attribution. */
  tileSource?: GdsMapTileSource;
  /** Placement of the text-equivalent marker list. No value removes it; presence isn't configurable. */
  listPlacement?: 'below' | 'above';
  /** On-map preview for a selected marker. Renders inside a Leaflet popup via a React portal. */
  renderMarkerPreview?: (markerId: string) => ReactNode;
  /** No tile access expected (air-gapped/restricted network). Renders markers/list without tiles, as the intended state. */
  offline?: boolean;
}

/** A tile <img> error carries no status; the browser only exposes offline vs not — other causes (network, CSP, host down) are indistinguishable. */
export function classifyGdsTileFailure(onLine: boolean): 'offline' | 'indeterminate' {
  return onLine ? 'indeterminate' : 'offline';
}

/** Consecutive errors with zero successful loads before tiles are treated as failed; partial errors don't degrade the surface. */
export const GDS_TILE_FAILURE_THRESHOLD = 4;

/** Bounded auto-retry delays (ms), jittered ±25% at use. Two attempts, then only manual retry. */
export const GDS_TILE_RETRY_DELAYS_MS = [4000, 12000];

/** Marker colours can come from data and are written into markup, so characters that end an attribute are dropped. */
const toAttributeValue = (value: string) => value.replace(/["'<>&]/g, '');

// The pin's box in px; fitBounds pads by it so a pin on the bounds edge is drawn whole.
const PIN_ICON_PX = 30;

/** The smallest bounds holding every marker, for `fitBounds`; `undefined` with no markers. */
export function getGdsMarkerBounds(markers: Array<Pick<GdsMapMarker, 'position'>>): GdsLatLngBounds | undefined {
  if (markers.length === 0) return undefined;
  const lats = markers.map((marker) => marker.position.lat);
  const lngs = markers.map((marker) => marker.position.lng);
  return { north: Math.max(...lats), south: Math.min(...lats), east: Math.max(...lngs), west: Math.min(...lngs) };
}

const DEFAULT_VIEWPORT: GdsMapViewport = { center: { lat: 51.505, lng: -0.09 }, zoom: 13 };

interface LeafletView {
  getCenter: () => { lat: number; lng: number };
  getZoom: () => number;
  getBounds: () => { getNorth: () => number; getSouth: () => number; getEast: () => number; getWest: () => number };
  getSize: () => { x: number; y: number };
  setView: (center: [number, number], zoom: number, options?: { animate?: boolean }) => void;
  fitBounds: (bounds: [[number, number], [number, number]], options: { padding: [number, number]; maxZoom?: number; animate?: boolean }) => void;
  zoomIn: (delta?: number, options?: { animate?: boolean }) => void;
  zoomOut: (delta?: number, options?: { animate?: boolean }) => void;
  invalidateSize: (options?: { animate?: boolean }) => void;
  on: (event: string, handler: () => void) => void;
}

/**
 * Map surface backed by Leaflet and OpenStreetMap raster tiles.
 *
 * Exported from a dedicated subpath, not the main barrel, since Leaflet is browser-only.
 * Renders a placeholder on the server and during initialisation.
 */
export function GdsMap({
  markers, viewport, defaultViewport, fitBounds, minZoom = 3, maxZoom = 18, maxBounds,
  onViewportChange, onMarkerSelect, selectedMarkerId, interactive = true,
  // rem-based via --mantine-scale, not a fixed pixel count.
  preset, colorScheme, label, onStateChange, height = 'calc(26.25rem * var(--mantine-scale, 1))',
  tileSource = GDS_OSM_TILE_SOURCE, listPlacement = 'below', offline = false,
  renderMarkerPreview, maxFitZoom, mapRef, overlay, onTilesFailedChange, listLabel: listLabelProp,
}: GdsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LeafletView | null>(null);
  const { prefersReducedMotion } = useGdsReducedMotion();
  const callbacksRef = useRef({ onViewportChange, onTilesFailedChange });
  callbacksRef.current = { onViewportChange, onTilesFailedChange };
  // Set before the component moves the map itself; the next settled move takes it.
  const ownMoveRef = useRef(false);
  // The view a person moved to survives a rebuild of the engine, until the view asked for changes.
  const keptViewRef = useRef<{ key: string; viewport: GdsMapViewport } | null>(null);
  const viewKey = JSON.stringify([defaultViewport, fitBounds]);
  const viewKeyRef = useRef(viewKey);
  viewKeyRef.current = viewKey;

  const fitEngine = useCallback((engine: LeafletView, bounds: GdsLatLngBounds, animate: boolean) => {
    ownMoveRef.current = true;
    keptViewRef.current = null;
    engine.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]], { padding: [PIN_ICON_PX, PIN_ICON_PX], maxZoom: maxFitZoom, animate });
  }, [maxFitZoom]);

  useImperativeHandle(mapRef, () => {
    const animate = !prefersReducedMotion;
    return {
      setView: (next) => {
        const engine = engineRef.current;
        if (!engine) return;
        ownMoveRef.current = true;
        keptViewRef.current = { key: viewKeyRef.current, viewport: next };
        engine.setView([next.center.lat, next.center.lng], next.zoom, { animate });
      },
      fitBounds: (bounds) => { if (engineRef.current) fitEngine(engineRef.current, bounds, animate); },
      zoomIn: () => engineRef.current?.zoomIn(undefined, { animate }),
      zoomOut: () => engineRef.current?.zoomOut(undefined, { animate }),
    };
  }, [prefersReducedMotion, fitEngine]);
  const [state, setState] = useState<GdsMapState>('initializing');
  const regionId = useId();
  const { t } = useGdsTranslation();

  // Ambient theme by default (props still override); needed because Leaflet bakes resolved
  // colours into engine-injected markup.
  const ambient = useGdsAmbientTheme();
  const activePreset = preset ?? ambient.preset;
  const activeScheme = colorScheme ?? ambient.colorScheme;

  // Counters live in a ref to avoid state thrash per tile; the failed flag is state because it renders.
  const [tilesFailed, setTilesFailed] = useState(false);
  const tileHealthRef = useRef({ loads: 0, errors: 0, autoRetries: 0 });
  const tileLayerRef = useRef<{ redraw: () => void } | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Leaflet owns the popup DOM lifecycle; React portals content into a per-marker host div.
  const popupHostsRef = useRef(new Map<string, HTMLElement>());
  // Same split for the icon of a pin: Leaflet owns the marker, React draws into the host.
  const [iconHosts, setIconHosts] = useState<ReadonlyMap<string, HTMLElement>>(new Map());
  const [openPopupMarkerId, setOpenPopupMarkerId] = useState<string | null>(null);
  // Below 480px width the preview docks full-width under the map instead of a pin-anchored
  // balloon, which clips on phone-sized containers.
  const [dockPreview, setDockPreview] = useState(false);

  const retryTiles = useCallback(() => {
    tileHealthRef.current.loads = 0;
    tileHealthRef.current.errors = 0;
    setTilesFailed(false);
    tileLayerRef.current?.redraw();
  }, []);
  useEffect(() => () => { if (retryTimerRef.current) clearTimeout(retryTimerRef.current); }, []);
  useEffect(() => { callbacksRef.current.onTilesFailedChange?.(tilesFailed); }, [tilesFailed]);

  // themeIdentity forces a full re-init; Leaflet reads resolved values at pane construction,
  // not via CSS variables.
  const themeIdentity = computeGdsThemeIdentity({ preset: activePreset, colorScheme: activeScheme });

  useEffect(() => {
    let disposed = false;
    let map: { remove: () => void } | null = null;
    popupHostsRef.current.clear();
    setOpenPopupMarkerId(null);

    let resizeObserver: ResizeObserver | undefined;

    (async () => {
      try {
        // Dynamic import: Leaflet throws at import time under SSR (no window).
        const L = (await import('leaflet')).default ?? (await import('leaflet'));
        if (disposed || !containerRef.current) return;

        const kept = !viewport && keptViewRef.current?.key === viewKey ? keptViewRef.current.viewport : undefined;
        const initial = viewport ?? kept ?? defaultViewport ?? DEFAULT_VIEWPORT;
        map = (L as typeof import('leaflet')).map(containerRef.current, {
          center: [initial.center.lat, initial.center.lng],
          zoom: initial.zoom,
          minZoom,
          maxZoom,
          // Leaflet's default chrome is suppressed, not restyled; GDS controls replace it.
          zoomControl: false,
          attributionControl: false,
          dragging: interactive,
          scrollWheelZoom: interactive,
          doubleClickZoom: interactive,
          keyboard: interactive,
          // The observer below follows the container; the engine's own handler would report a move by the user.
          trackResize: typeof ResizeObserver === 'undefined',
          ...(maxBounds
            ? { maxBounds: [[maxBounds.south, maxBounds.west], [maxBounds.north, maxBounds.east]] as [[number, number], [number, number]] }
            : {}),
        }) as unknown as { remove: () => void };
        const engine = map as unknown as LeafletView;
        engineRef.current = engine;

        // Tile source validated before use; attribution is an ODbL licence condition.
        const source = assertGdsTileSource(tileSource);
        // Offline mode skips the tile layer entirely rather than requesting tiles that will
        // never arrive.
        if (!offline) {
          const tiles = (L as typeof import('leaflet')).tileLayer(source.url, {
            maxZoom: Math.min(maxZoom, source.maxZoom),
            // Leaflet's attribution control is disabled; credit renders as GDS UI below instead.
            attribution: '',
          }).addTo(map as never);
          tileLayerRef.current = tiles as unknown as { redraw: () => void };
          tiles.on('tileload', () => {
            tileHealthRef.current.loads += 1;
            if (tileHealthRef.current.errors > 0) tileHealthRef.current.errors = 0;
            setTilesFailed(false);
          });
          tiles.on('tileerror', () => {
            const health = tileHealthRef.current;
            health.errors += 1;
            if (health.loads === 0 && health.errors >= GDS_TILE_FAILURE_THRESHOLD) {
              setTilesFailed(true);
              // Jittered so multiple clients don't retry a struggling host in lockstep.
              if (health.autoRetries < GDS_TILE_RETRY_DELAYS_MS.length && !retryTimerRef.current) {
                const base = GDS_TILE_RETRY_DELAYS_MS[health.autoRetries];
                health.autoRetries += 1;
                retryTimerRef.current = setTimeout(() => {
                  retryTimerRef.current = null;
                  tileHealthRef.current.loads = 0;
                  tileHealthRef.current.errors = 0;
                  setTilesFailed(false);
                  tileLayerRef.current?.redraw();
                }, base + (Math.random() - 0.5) * base * 0.5);
              }
            }
          });
        }

        // Marker SVG built from GDS_PIN_SILHOUETTE_PATH (same path GdsBadgeShapePin renders)
        // with live var() colour refs, so a theme switch re-resolves them via the cascade.
        // Pin box is 2.5× the sm space step (30px at default density), anchored at the tail tip.
        const accentTokens = resolveGdsAccentTokens(undefined, activeScheme, activePreset);
        const layer = (L as typeof import('leaflet')).layerGroup().addTo(map as never);
        const placedIconHosts = new Map<string, HTMLElement>();
        const placedById = new Map<string, { openPopup: () => void }>();
        for (const marker of orderedMarkers) {
          const resolved = resolveGdsMapPinColors({ accent: marker.accent, shade: marker.shade, colors: marker.colors, accentTokens });
          const pin = { accent: toAttributeValue(resolved.accent), onAccent: toAttributeValue(resolved.onAccent) };
          const selected = marker.id === selectedMarkerId;
          const stroke = selected ? GDS_PIN_EMPHASIS_STROKE : 1.75;
          const dash = marker.approximate ? ` stroke-dasharray="${GDS_PIN_APPROXIMATE_DASH}"` : '';
          const strokeColour = marker.approximate ? GDS_PIN_NEUTRAL_COLOR : pin.accent;
          const hasIcon = marker.icon !== undefined && marker.icon !== null;
          const scale = selected ? ` transform:scale(${GDS_PIN_SELECTED_SCALE}); transform-origin:50% 100%;` : '';
          const icon = (L as typeof import('leaflet')).divIcon({
            className: 'gds-map-pin',
            // Glyph is aria-hidden; the marker's accessible name carries the meaning.
            html: `<span style="position:relative;display:block;width:calc(var(--gds-space-sm, 0.75rem) * 2.5);height:calc(var(--gds-space-sm, 0.75rem) * 2.5);${scale}"><svg aria-hidden="true" viewBox="0 0 24 24" style="display:block;width:100%;height:100%;filter:drop-shadow(var(--gds-elevation-1))"><path d="${GDS_PIN_SILHOUETTE_PATH}" fill="${pin.accent}" stroke="${strokeColour}" stroke-width="${stroke}"${dash} stroke-linecap="round" stroke-linejoin="round"/>${hasIcon ? '' : `<circle cx="12" cy="11" r="3" fill="${pin.onAccent}"/>`}</svg>${hasIcon ? `<span data-gds-map-pin-icon="" aria-hidden="true" style="position:absolute;inset:0;line-height:0;color:${pin.onAccent};transform:${GDS_PIN_HEAD_CENTER_OFFSET} scale(${GDS_PIN_ICON_SCALE})"></span>` : ''}</span>`,
            iconSize: [PIN_ICON_PX, PIN_ICON_PX],
            // Tail tip (12, 21.4 of 24) is the geographic point; anchoring at box centre would
            // offset ~9px north.
            iconAnchor: [15, 27],
            popupAnchor: [0, -28],
          });
          const placed = (L as typeof import('leaflet'))
            .marker([marker.position.lat, marker.position.lng], { icon, title: marker.label, alt: marker.label, keyboard: interactive })
            .addTo(layer);
          const iconHost = hasIcon ? placed.getElement()?.querySelector<HTMLElement>('[data-gds-map-pin-icon]') : null;
          if (iconHost) placedIconHosts.set(marker.id, iconHost);
          if (onMarkerSelect) placed.on('click', () => onMarkerSelect(marker.id));
          // When renderMarkerPreview is supplied, selection opens a Leaflet popup with a portalled host.
          if (renderMarkerPreview) {
            const host = document.createElement('div');
            host.setAttribute('data-gds-map-popup-host', marker.id);
            // Leaflet measures popup width before React portals content in, so the width is
            // set up front (18rem floor, 76vw cap for phone viewports).
            host.style.width = 'clamp(15rem, 18rem, 76vw)';
            placed.bindPopup(host, { closeButton: false, minWidth: 200, maxWidth: 380, maxHeight: 300, className: 'gds-map-popup' });
            placed.on('popupopen', () => setOpenPopupMarkerId(marker.id));
            placed.on('popupclose', () => setOpenPopupMarkerId((current) => (current === marker.id ? null : current)));
            popupHostsRef.current.set(marker.id, host);
            placedById.set(marker.id, placed as unknown as { openPopup: () => void });
          }
        }
        setIconHosts(placedIconHosts);

        const report = (reason: 'user' | 'programmatic') => {
          const c = engine.getCenter();
          const settled = { center: { lat: c.lat, lng: c.lng }, zoom: engine.getZoom() };
          if (reason === 'user') keptViewRef.current = { key: viewKeyRef.current, viewport: settled };
          const b = engine.getBounds();
          callbacksRef.current.onViewportChange?.(settled, reason, { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() });
        };
        engine.on('moveend', () => {
          const reason = ownMoveRef.current ? 'programmatic' : 'user';
          ownMoveRef.current = false;
          report(reason);
        });

        // A fit in a box without a size has no meaning, so it waits for the first real one.
        let fitPending = Boolean(fitBounds) && !kept && !viewport;
        // Leaflet measures the container once at init and lays tiles out against that
        // measurement. invalidateSize() re-measures and re-lays.
        const revalidate = () => {
          if (disposed) return;
          try {
            ownMoveRef.current = true;
            engine.invalidateSize({ animate: false });
            ownMoveRef.current = false;
            const size = engine.getSize();
            if (fitPending && fitBounds && size.x > 0 && size.y > 0) {
              fitPending = false;
              fitEngine(engine, fitBounds, false);
            }
          } catch { /* torn down */ }
        };
        revalidate();
        report('programmatic');
        // Re-run a frame later too: a freshly-mounted flex/grid parent may still be zero-height.
        requestAnimationFrame(() => {
          revalidate();
          const box = containerRef.current;
          if (!disposed && box?.offsetParent && box.clientHeight === 0) {
            gdsDevWarnOnce('GdsMap:no-height', `GdsMap "${label}" has no height, so nothing shows. Give its parent a height, or set \`height\`.`);
          }
        });

        // Popup reopened a frame after size revalidation; opening against pre-measure geometry
        // breaks Leaflet's autoPan on phone viewports.
        if (selectedMarkerId && renderMarkerPreview) {
          requestAnimationFrame(() => {
            if (disposed) return;
            const width = containerRef.current?.getBoundingClientRect().width ?? 0;
            // Docked containers never open the balloon; the docked overlay renders instead.
            if (width >= 480) placedById.get(selectedMarkerId)?.openPopup();
          });
        }

        const measureDock = () => {
          if (containerRef.current) setDockPreview(containerRef.current.getBoundingClientRect().width < 480);
        };
        measureDock();
        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          resizeObserver = new ResizeObserver(() => { revalidate(); measureDock(); });
          resizeObserver.observe(containerRef.current);
        }

        if (!disposed) {
          setState('ready');
          onStateChange?.('ready');
        }
      } catch {
        // Reports error state rather than failing silently into an empty box.
        if (!disposed) {
          setState('error');
          onStateChange?.('error');
        }
      }
    })();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      // Explicit destroy: without it Leaflet leaks document-level listeners and its tile cache.
      try { map?.remove(); } catch { /* already torn down */ }
      engineRef.current = null;
    };
    // themeIdentity dependency forces rebuild on theme switch.
    // markers included because Leaflet places them imperatively, not via re-render.
  // renderMarkerPreview intentionally excluded: inline closures change identity every render;
  // the portal reads the latest closure at render time regardless.
  }, [themeIdentity, interactive, minZoom, maxZoom, markers, selectedMarkerId, activeScheme, activePreset, offline]);

  // Sorted by label (not insertion order) so the list is predictably navigable.
  const orderedMarkers = useMemo(
    () => [...markers].sort((a, b) => a.label.localeCompare(b.label)),
    [markers],
  );

  // Throttled: unthrottled would spam the live region during continuous panning (moveend fires repeatedly).
  const [announcement, setAnnouncement] = useState('');
  const announceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announce = useCallback((message: string) => {
    if (announceTimer.current) clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(() => setAnnouncement(message), 600);
  }, []);
  useEffect(() => () => { if (announceTimer.current) clearTimeout(announceTimer.current); }, []);

  useEffect(() => {
    // "N places in view" rather than a coordinate readout.
    announce(
      orderedMarkers.length === 1
        ? t('gds.gdsMap.placeInView', '1 place in view.')
        : t('gds.gdsMap.placesInView', '{count} places in view.').replace('{count}', String(orderedMarkers.length)),
    );
  }, [orderedMarkers.length, announce]);

  const listLabel = listLabelProp ?? t('gds.gdsMap.listLabel', '{label} — list view').replace('{label}', () => label);
  const list = (
    <Stack gap="text-gap-tight" component="section" aria-label={listLabel}>
      <Text size="sm" fw={600}>{listLabel}</Text>
      {orderedMarkers.length === 0 ? (
        <Text size="sm" c="dimmed">{t('gds.gdsMap.noPlaces', 'No places in view.')}</Text>
      ) : (
        <Stack gap="text-gap-xtight" component="ul" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {orderedMarkers.map((marker) => (
            <li key={marker.id}>
              <UnstyledButton
                onClick={() => {
                  onMarkerSelect?.(marker.id);
                  announce(t('gds.gdsMap.selectedAnnouncement', '{label} selected.').replace('{label}', () => marker.label));
                }}
                aria-pressed={selectedMarkerId === marker.id}
                data-gds-map-list-item={marker.id}
                style={{
                  display: 'block',
                  width: '100%',
                  minHeight: 'var(--gds-touch-target-min, 0px)',
                  padding: 'var(--gds-space-list-item-padding-2xtight) var(--gds-space-list-item-padding)',
                  borderRadius: 'var(--gds-radius-chip)',
                  // Visible border, not just background tint: under forced-colors mode a
                  // background alone would vanish.
                  border: `var(--gds-focus-ring-width) ${selectedMarkerId === marker.id ? 'solid' : 'dashed'} ${selectedMarkerId === marker.id ? 'var(--gds-focus-ring-color)' : 'transparent'}`,
                  background: selectedMarkerId === marker.id ? 'var(--gds-badge-soft-info)' : 'transparent',
                  color: selectedMarkerId === marker.id ? 'var(--gds-badge-soft-info-fg)' : 'var(--gds-text-body)',
                }}
              >
                <Group gap="text-gap-tight" wrap="nowrap">
                  <Text size="sm">{marker.label}</Text>
                  {marker.approximate ? <Text size="xs" c="dimmed">{t('gds.gdsMap.approximate', '(approximate location)')}</Text> : null}
                  {selectedMarkerId === marker.id ? <Text size="xs" c="dimmed">{t('gds.gdsMap.selected', '— selected')}</Text> : null}
                </Group>
              </UnstyledButton>
            </li>
          ))}
        </Stack>
      )}
    </Stack>
  );

  // A percentage height is the height of the whole component: the map takes what the place list
  // and status leave, and a long list scrolls on its own.
  const fills = height.endsWith('%');
  const placedList = fills
    ? <Box style={{ flex: '0 1 auto', minHeight: 0, maxHeight: '40%', overflowY: 'auto' }}>{list}</Box>
    : list;

  return (
    <Stack gap="stack-gap-xtight" style={fills ? { height, minHeight: 0 } : undefined}>
      {listPlacement === 'above' ? placedList : null}
      <Box style={fills ? { position: 'relative', flex: '1 1 0%', minHeight: 0, display: 'flex', flexDirection: 'column' } : { position: 'relative' }}>
        <Box
          ref={containerRef}
          role="region"
          aria-label={label}
          aria-describedby={`${regionId}-state`}
          data-gds-map=""
          data-gds-map-state={state}
          data-gds-theme-identity={themeIdentity}
          style={{
            ...(fills ? { flex: '1 1 0%', minHeight: 0 } : { height }),
            // Keeps Leaflet's pane z-indexes inside the map, below sticky page chrome.
            isolation: 'isolate',
            borderRadius: 'var(--gds-radius-panel)',
            overflow: 'hidden',
            background: 'var(--gds-map-backdrop, var(--gds-bg-surface))',
            border: '1px solid var(--gds-border-card)',
          }}
        />
        {overlay}
        {dockPreview && renderMarkerPreview && selectedMarkerId ? (
          // Under the map, in the flow ([data-gds-map-preview-dock] in gds-theme/styles.css).
          <Box data-gds-map-preview-dock="">
            {renderMarkerPreview(selectedMarkerId)}
          </Box>
        ) : null}
      </Box>
      {/* Banner beside the map, not a replacement: markers/list stay functional without tiles. */}
      {offline ? (
        <StateBlock
          variant="empty"
          compact
          title={t('gds.gdsMap.offlineTitle', 'Map imagery is off')}
          description={t('gds.gdsMap.offlineDescription', 'This environment does not load map tiles. Every place still appears as a marker and in the list.')}
        />
      ) : tilesFailed ? (
        <StateBlock
          variant="error"
          compact
          title={t('gds.gdsMap.tilesFailedTitle', 'Map imagery could not be loaded')}
          description={
            classifyGdsTileFailure(typeof navigator === 'undefined' ? true : navigator.onLine) === 'offline'
              ? t('gds.gdsMap.tilesFailedOffline', 'You appear to be offline. Every place still appears as a marker and in the list.')
              : t('gds.gdsMap.tilesFailedIndeterminate', 'The tile host could not be reached — the browser cannot tell whether the cause is the network, a content security policy, or the host itself. Every place still appears as a marker and in the list.')
          }
          action={(
            <Button variant="default" data-gds-map-tile-retry="" onClick={retryTiles}>
              {t('gds.gdsMap.tilesRetryLabel', 'Try loading imagery again')}
            </Button>
          )}
        />
      ) : null}
      {/* State is announced via role=status, not just styled. */}
      <Text id={`${regionId}-state`} size="sm" c="dimmed" role="status" aria-live="polite">
        {state === 'ready'
          ? (markers.length === 1
              ? t('gds.gdsMap.markerCountOne', '{label}: 1 marker.')
              : t('gds.gdsMap.markerCount', '{label}: {count} markers.').replace('{count}', String(markers.length))
            ).replace('{label}', () => label)
          : state === 'error'
            ? t('gds.gdsMap.failed', '{label} could not be loaded.').replace('{label}', () => label)
            : t('gds.gdsMap.loading', '{label} is loading.').replace('{label}', () => label)}
      </Text>
      {/* ODbL attribution, required whenever a map renders; not configurable away. */}
      {listPlacement === 'below' ? placedList : null}
      {/* Single live region for both selection and count changes. */}
      <Text
        data-gds-map-announcer=""
        role="status"
        aria-live="polite"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}
      >
        {announcement}
      </Text>
      {orderedMarkers.map((marker) => {
        const host = iconHosts.get(marker.id);
        return host?.isConnected ? createPortal(renderGdsGlyph(marker.icon), host, marker.id) : null;
      })}
      {/* Popup content portalled into Leaflet's popup DOM. */}
      {renderMarkerPreview && openPopupMarkerId && popupHostsRef.current.get(openPopupMarkerId)
        ? createPortal(renderMarkerPreview(openPopupMarkerId), popupHostsRef.current.get(openPopupMarkerId) as HTMLElement)
        : null}
      <Text size="xs" c="dimmed" data-gds-map-attribution="">
        <GdsInlineLink href={tileSource.attributionHref} external>{tileSource.attributionText}</GdsInlineLink>
      </Text>
    </Stack>
  );
}
