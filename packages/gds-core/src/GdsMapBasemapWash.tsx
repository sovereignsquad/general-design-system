import type { CSSProperties, ReactNode } from 'react';

/**
 * Basemap wash: `backdrop-filter: saturate(…)` desaturates tiles, composited with a translucent
 * tint of `--gds-vibe-canvas` (falling back to `--gds-bg-canvas`).
 *
 * Wraps the map content: `renderMap={() => <GdsMapBasemapWash><GdsMap …/></GdsMapBasemapWash>}`.
 * Over a `GdsMap` only the tiles are washed: pins, previews, the place list and the credit keep their
 * colours. Over any other content the layer covers it all.
 * The wash layer is `pointer-events: none` and `aria-hidden`; with no children it renders
 * nothing, so it never paints over `MapPanel`'s state blocks.
 */

/** Canvas-colour tint strength over the tiles. Exported so documentation reads it directly. */
export const GDS_MAP_WASH_TINT = 0.28;

/** Tile saturation retained. Not 0 — full desaturation makes water/parks/roads indistinguishable. */
export const GDS_MAP_WASH_SATURATION = 0.35;

/** Props for {@link GdsMapBasemapWash}. */
export interface GdsMapBasemapWashProps {
  /** The map content the wash composes over — typically `<GdsMap …/>`. */
  children?: ReactNode;
  /** Tint strength override, 0–1. Defaults to {@link GDS_MAP_WASH_TINT}. `0` disables the tint but keeps the desaturation. */
  tint?: number;
}

const washStyle = (tint: number): CSSProperties => ({
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  // Uses the live var(), not a pre-resolved colour, so a theme switch re-resolves it.
  background: `color-mix(in srgb, var(--gds-vibe-canvas, var(--gds-bg-canvas)) ${Math.round(tint * 100)}%, transparent)`,
  backdropFilter: `saturate(${GDS_MAP_WASH_SATURATION})`,
  zIndex: 450,
});

// A GdsMap inside washes its own tiles with these (gds-theme/styles.css), and the layer above is not drawn.
const hostStyle = (tint: number) => ({
  position: 'relative',
  '--gds-map-wash-tint': tint,
  '--gds-map-wash-saturation': GDS_MAP_WASH_SATURATION,
}) as CSSProperties;

/**
 * Theme-driven wash over consumer-rendered map tiles — see the module docs for the recipe and
 * the composition contract.
 *
 * @example
 * ```tsx
 * <MapPanel
 *   title="Nearby clubs"
 *   renderMap={() => (
 *     <GdsMapBasemapWash>
 *       <GdsMap center={[47.4979, 19.0402]} zoom={13} height={320} label="Map of nearby clubs" />
 *     </GdsMapBasemapWash>
 *   )}
 * />
 * ```
 */
export function GdsMapBasemapWash({ children, tint = GDS_MAP_WASH_TINT }: GdsMapBasemapWashProps) {
  if (children === undefined || children === null || children === false) return null;
  return (
    <div data-gds-map-basemap-wash-host style={hostStyle(tint)}>
      {children}
      <div data-gds-map-basemap-wash aria-hidden style={washStyle(tint)} />
    </div>
  );
}
