import { GDS_ACCENT_NAMES } from '@sovereignsquad/gds-theme';
import { GDS_BADGE_SHAPE_PATHS } from './badge-shapes';
import { gdsSeededRandom } from './generated-art-engine';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';

/**
 * The pure half of the logo fallback mark (issue 1089): initial, colour choice and geometry, shared by the
 * React component and its headless string twin so the two cannot drift.
 */

/** The silhouettes a fallback mark can take. `circle` is the neutral default; `shield` suits clubs, `squircle` brands. */
export type GdsLogoFallbackShape = 'circle' | 'squircle' | 'shield';

/**
 * First letter or digit of `name`, uppercased; `'?'` when the name has none (an emoji handle, punctuation).
 * Unicode aware: `'élan'` gives `'É'`, `'日本'` gives `'日'`, `'3x3'` gives `'3'`.
 */
export function gdsLogoInitial(name: string | null | undefined): string {
  const first = /[\p{L}\p{N}]/u.exec((name ?? '').normalize('NFC'))?.[0];
  if (!first) return '?';
  // A few letters upper-case to two (German sharp s gives SS); one initial means the first.
  return [...first.toLocaleUpperCase()][0] ?? '?';
}

/** `slate` is the neutral of the palette and reads as "no category", so a picked colour never uses it. */
const PICKABLE_ACCENTS: GdsBadgeAccentName[] = GDS_ACCENT_NAMES.filter((name) => name !== 'slate');

/**
 * Shades a PICKED colour may take. Measured against the default dark page background, `base` is 1.85 to 3.29:1
 * and `deep` 1.46 to 2.29:1, but `deeper` falls to 1.19 to 1.61 and `deepest` to 1.00 to 1.16: a mark that
 * vanishes on a dark surface. An explicit `shade` is still honoured as given.
 */
const PICKABLE_SHADES: GdsBadgeAccentShade[] = ['base', 'deep'];

/**
 * The accent and shade for a mark. An explicit `accent` wins (shade defaults to `base`); otherwise one of the
 * nine non-slate accents in `base` or `deep` is picked from the name alone, so the same name is the same
 * colour on every render, server and client, and case and surrounding spaces do not change it.
 */
export function resolveGdsLogoFallbackColors(options: {
  name: string | null | undefined;
  accent?: GdsBadgeAccentName;
  shade?: GdsBadgeAccentShade;
}): { accent: GdsBadgeAccentName; shade: GdsBadgeAccentShade } {
  if (options.accent) return { accent: options.accent, shade: options.shade ?? 'base' };
  const seed = (options.name ?? '').trim().normalize('NFC').toLocaleLowerCase();
  const index = Math.floor(gdsSeededRandom(seed)() * PICKABLE_ACCENTS.length * PICKABLE_SHADES.length);
  return {
    accent: PICKABLE_ACCENTS[Math.floor(index / PICKABLE_SHADES.length)],
    shade: options.shade ?? PICKABLE_SHADES[index % PICKABLE_SHADES.length],
  };
}

/**
 * Where the initial sits inside the cropped square viewBox. The silhouettes are Tabler outline paths on a
 * 24-unit canvas with a 3-unit margin, so every shape is drawn in `3 3 18 18`. A shield's mass sits above its
 * middle (it narrows to a point), so its initial sits higher and slightly smaller. Values are optical, set by
 * rendering each shape and looking at it.
 */
export const GDS_LOGO_FALLBACK_GEOMETRY: Readonly<Record<GdsLogoFallbackShape, { path: string; textY: number; fontSize: number }>> = {
  circle: { path: GDS_BADGE_SHAPE_PATHS.circle, textY: 12, fontSize: 9 },
  squircle: { path: GDS_BADGE_SHAPE_PATHS.squircle, textY: 12, fontSize: 9 },
  shield: { path: GDS_BADGE_SHAPE_PATHS.shield, textY: 11, fontSize: 8 },
};

/** The cropped viewBox every shape is drawn in. */
export const GDS_LOGO_FALLBACK_VIEWBOX = '3 3 18 18';
