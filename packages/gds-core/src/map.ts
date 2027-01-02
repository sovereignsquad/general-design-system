// Dedicated subpath, not in the main barrel: Leaflet is browser-only (~40KB) and window-
// dependent, so bundling it in the main entry would cost every consumer and break server bundles.
export { GdsMap, getGdsMarkerBounds } from './GdsMap.client';
export { GdsMapPanel, resolveGdsMapView, GDS_MAP_SINGLE_PIN_ZOOM, GDS_MAP_MAX_FIT_ZOOM, GDS_MAP_FALLBACK_VIEW } from './GdsMapPanel.client';
export type { GdsMapPanelProps, GdsMapResolvedView, GdsMapViewOptions } from './GdsMapPanel.client';
export { GDS_OSM_TILE_SOURCE, assertGdsTileSource, GdsTileAttributionError } from './map-tile-policy';
export type { GdsMapTileSource } from './map-tile-policy';
export type {
  GdsMapProps, GdsMapHandle, GdsMapMarker, GdsMapViewport, GdsMapState, GdsLatLng, GdsLatLngBounds,
} from './GdsMap.client';
