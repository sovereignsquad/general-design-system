import { resolveGdsAccentTokens } from '@sovereignsquad/gds-theme';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';
import {
  GDS_LOGO_FALLBACK_GEOMETRY,
  GDS_LOGO_FALLBACK_VIEWBOX,
  gdsLogoInitial,
  resolveGdsLogoFallbackColors,
} from './GdsLogoFallback.shared';
import type { GdsLogoFallbackShape } from './GdsLogoFallback.shared';

/**
 * Headless, non-React twin of `GdsLogoFallback` (issue 1089): a plain function returning a complete,
 * self-contained `<svg>` string, for an `<img src>` data URI, an email, or a server route that answers with an
 * image. Colour tokens are resolved to hex through `resolveGdsAccentTokens`, because `var(...)` does not
 * resolve outside a live DOM (see `generated-art-svg.ts`). Geometry, initial and colour choice come from the
 * same `GdsLogoFallback.shared` module the React component reads, and a test holds the two renderings equal.
 *
 * Unlike the other headless twins this one needs no `react-dom/server`, so it is exported from every entry.
 */

/** Options for {@link buildGdsLogoFallbackSvg}. */
export interface GdsLogoFallbackSvgOptions {
  /** Whose logo this stands in for; see `GdsLogoFallbackProps.name`. */
  name: string;
  shape?: GdsLogoFallbackShape;
  accent?: GdsBadgeAccentName;
  shade?: GdsBadgeAccentShade;
  /** Which resolved token set to read. Defaults to `'light'`. */
  colorScheme?: 'light' | 'dark';
  /** Rendered width and height in px. Defaults to 48. */
  size?: number;
  /** Accessible name when the image stands alone. Omitted = decorative. */
  label?: string;
}

const DEFAULT_SIZE = 48;
// An SVG shown as an image cannot load the page's fonts: Inter shows only where the device has it.
const FONT_FAMILY = 'Inter, Arial, Helvetica, sans-serif';

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Builds the fallback mark as an SVG string.
 *
 * @example
 * ```ts
 * const svg = buildGdsLogoFallbackSvg({ name: 'Atlas Cycling', shape: 'shield', accent: 'forest', shade: 'deep' });
 * ```
 */
export function buildGdsLogoFallbackSvg(options: GdsLogoFallbackSvgOptions): string {
  const { name, shape = 'circle', accent, shade, colorScheme = 'light', size = DEFAULT_SIZE, label } = options;
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error(`buildGdsLogoFallbackSvg: \`size\` must be a positive, finite number (received ${size}).`);
  }
  const colors = resolveGdsLogoFallbackColors({ name, accent, shade });
  const tokens = resolveGdsAccentTokens(undefined, colorScheme);
  const geometry = GDS_LOGO_FALLBACK_GEOMETRY[shape];
  const a11y = label ? `role="img" aria-label="${escapeXml(label)}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${GDS_LOGO_FALLBACK_VIEWBOX}" width="${size}" height="${size}" ${a11y}>`
    + (label ? `<title>${escapeXml(label)}</title>` : '')
    + `<path d="${geometry.path}" fill="${tokens[`--gds-accent-${colors.accent}-${colors.shade}`]}"/>`
    + `<text x="12" y="${geometry.textY}" text-anchor="middle" dominant-baseline="central" font-family="${FONT_FAMILY}" font-weight="700" font-size="${geometry.fontSize}" fill="${tokens[`--gds-accent-${colors.accent}-${colors.shade}-on`]}">${escapeXml(gdsLogoInitial(name))}</text>`
    + '</svg>';
}

/** {@link buildGdsLogoFallbackSvg} as a `data:image/svg+xml` URI, ready for `<img src>`. */
export function buildGdsLogoFallbackDataUri(options: GdsLogoFallbackSvgOptions): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildGdsLogoFallbackSvg(options))}`;
}
