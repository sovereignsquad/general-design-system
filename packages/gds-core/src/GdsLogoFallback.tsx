import type { CSSProperties } from 'react';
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
 * Stand-in for a logo that is missing or cannot be loaded: a solid shape with the first letter of the name.
 * Drawn, never stored: a consumer renders it where the logo would be and keeps the record without a logo.
 */

// Non-DOM fallback only, like GdsIconBadge; the live value always follows the active theme via the var() reference.
const resolvedAccentTokens = resolveGdsAccentTokens(undefined, 'light');

/** Props for {@link GdsLogoFallback}. */
export interface GdsLogoFallbackProps {
  /** Whose logo this stands in for. Its first letter or digit is the initial; it also picks the colour when `accent` is omitted. */
  name: string;
  /** Silhouette. Defaults to `'circle'`. */
  shape?: GdsLogoFallbackShape;
  /** Explicit accent, for a mark that should carry a category colour (a club passes its sport's). Omitted = picked from the name. */
  accent?: GdsBadgeAccentName;
  /** Shade. With an explicit `accent` it defaults to `'base'`; without one the accent and shade are picked from the name, and a given shade replaces the picked one. */
  shade?: GdsBadgeAccentShade;
  /** Rendered size (width = height). Defaults to `'2.5em'`. */
  size?: number | string;
  /** Accessible name when the mark stands alone. Omitted = decorative, the common case (the name is written next to it). */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Solid-fill fallback mark in an accent colour with one initial.
 *
 * @example
 * ```tsx
 * <GdsLogoFallback name="Atlas Cycling" />
 * <GdsLogoFallback name="Atlas Cycling" shape="shield" accent="forest" shade="deep" label="Atlas Cycling" />
 * ```
 */
export function GdsLogoFallback({ name, shape = 'circle', accent, shade, size = '2.5em', label, className, style }: GdsLogoFallbackProps) {
  const colors = resolveGdsLogoFallbackColors({ name, accent, shade });
  const geometry = GDS_LOGO_FALLBACK_GEOMETRY[shape];
  const fillKey = `--gds-accent-${colors.accent}-${colors.shade}`;
  const onKey = `--gds-accent-${colors.accent}-${colors.shade}-on`;
  return (
    <span
      data-gds-logo-fallback=""
      data-shape={shape}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ display: 'inline-block', width: size, height: size, lineHeight: 0, flexShrink: 0, ...style }}
    >
      <svg viewBox={GDS_LOGO_FALLBACK_VIEWBOX} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
        <path d={geometry.path} fill={`var(${fillKey}, ${resolvedAccentTokens[fillKey]})`} />
        <text
          x="12"
          y={geometry.textY}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="var(--mantine-font-family, sans-serif)"
          fontWeight={700}
          fontSize={geometry.fontSize}
          fill={`var(${onKey}, ${resolvedAccentTokens[onKey]})`}
        >
          {gdsLogoInitial(name)}
        </text>
      </svg>
    </span>
  );
}
