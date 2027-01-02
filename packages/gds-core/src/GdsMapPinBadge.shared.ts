import { getGdsRelativeLuminance, gdsTheme, pickGdsAutoForeground, resolveGdsAccentTokens } from '@sovereignsquad/gds-theme';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';

/** Stroke weight for hovered/selected states. Idle keeps 1.75. Exported for the map's marker renderer, which can't compose this component. */
export const GDS_PIN_EMPHASIS_STROKE = 2.25;

/** Selected-state scale step. Applied around the tail tip so the anchored map point holds still. */
export const GDS_PIN_SELECTED_SCALE = 1.15;

/** Dash pattern for the approximate-location stroke, in the pin's 24-unit path space. Exported for the map's marker renderer. */
export const GDS_PIN_APPROXIMATE_DASH = '3 2.5';

/** Solved pin-head centring offset. Exported so documentation reads it directly, not retyped. */
export const GDS_PIN_HEAD_CENTER_OFFSET = 'translateY(-4.1667%)';

/** Icon scale bound: widest shipped glyphs (e.g. IconMasksTheater, IconBike) overflow the pin's circle above ~0.48. */
export const GDS_PIN_ICON_SCALE = 0.46;

/**
 * Emoji scale, derived from `GDS_PIN_ICON_SCALE` rather than set independently, so both move
 * together. 0.9 factor: a Tabler glyph paints ~0.83 of its box, an emoji paints nearly its
 * whole em, so equal scale would render the emoji visibly larger.
 */
export const GDS_PIN_EMOJI_SCALE = GDS_PIN_ICON_SCALE * 0.9;

/** Neutral of the approximate pin's dashed edge, with a literal fallback where no stylesheet is loaded. */
export const GDS_PIN_NEUTRAL_COLOR = `var(--mantine-color-dark-7, ${gdsTheme.colors?.dark?.[7] ?? gdsTheme.black})`;

/**
 * Explicit colours for a pin, for a brand whose colour is not one of the curated accents. The
 * `{ primary, accent }` pair of the generated thumbnails can be passed as it is.
 */
export interface GdsMapPinColors {
  /** Colour of the pin: its fill when filled, its outline and icon otherwise. Any CSS colour or `var()`. */
  accent: string;
  /**
   * Icon colour on a filled pin. By default the more readable of white and black on `accent`.
   */
  onAccent?: string;
}

/** The three colours a pin is painted with. */
export interface GdsResolvedMapPinColors {
  accent: string;
  /** Edge colour of the hovered pin: one step darker than `accent`. */
  hover: string;
  onAccent: string;
}

const accentFallback = resolveGdsAccentTokens(undefined, 'light');

const DEEPER_SHADE: Record<GdsBadgeAccentShade, GdsBadgeAccentShade> = {
  base: 'deep', deep: 'deeper', deeper: 'deepest', deepest: 'deepest',
};

// White reaches 4.5:1 on every colour up to this CIE lightness, and black on every colour above it.
const WHITE_TEXT_MAX_LIGHTNESS = 49.9;

/** White or black, whichever reads better. A colour only the browser can resolve is compared in CSS. */
function readableOn(color: string): string {
  try {
    getGdsRelativeLuminance(color);
  } catch {
    return `lab(from ${color} calc((${WHITE_TEXT_MAX_LIGHTNESS} - l) * 1000) 0 0)`;
  }
  return pickGdsAutoForeground(color);
}

/**
 * Colours of a pin from its curated accent or from explicit `colors`, which win. Shared by
 * `GdsMapPinBadge` and the markers of `GdsMap`.
 */
export function resolveGdsMapPinColors(options: {
  accent?: GdsBadgeAccentName;
  shade?: GdsBadgeAccentShade;
  colors?: GdsMapPinColors;
  /** Accent tokens of the active theme, used as the `var()` fallbacks. */
  accentTokens?: Record<string, string>;
}): GdsResolvedMapPinColors {
  const { accent, shade = 'base', colors, accentTokens = accentFallback } = options;
  if (colors) {
    return {
      accent: colors.accent,
      hover: `color-mix(in srgb, ${colors.accent} 80%, black)`,
      onAccent: colors.onAccent ?? readableOn(colors.accent),
    };
  }
  if (!accent) {
    throw new Error('GdsMapPinBadge: pass `accent`, or `colors` for a colour outside the curated accents.');
  }
  const token = (step: GdsBadgeAccentShade) =>
    `var(--gds-accent-${accent}-${step}, ${accentTokens[`--gds-accent-${accent}-${step}`] ?? 'currentColor'})`;
  return {
    accent: token(shade),
    hover: token(DEEPER_SHADE[shade]),
    onAccent: `var(--gds-accent-${accent}-${shade}-on, var(--gds-accent-${accent}-on, ${accentTokens[`--gds-accent-${accent}-${shade}-on`] ?? 'var(--mantine-color-white)'}))`,
  };
}
