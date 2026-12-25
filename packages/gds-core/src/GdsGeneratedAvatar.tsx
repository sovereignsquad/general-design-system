'use client';

import { useId, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  gdsGeneratedPaletteCssRefs,
  gdsSeededRandom,
} from './generated-art-engine';
import type { GdsGeneratedPaletteColors, GdsGeneratedPaletteSource } from './generated-art-engine';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';
import { gdsAvatarInitials } from './GdsGeneratedAvatar.shared';

/**
 * Person avatar: a photo when `src` loads, otherwise gradient (theme palette) + initials,
 * seeded rotation so same-initial people still differ. role="img" named by the person's
 * name; photo and initials are hidden from assistive tech. The theme's `avatar` radius role
 * sets the shape.
 */

/** The set avatar sizes; each follows the theme's control height of the same step. */
export type GdsAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SET_SIZES: Record<GdsAvatarSize, string> = {
  xs: 'var(--gds-control-height-xs)',
  sm: 'var(--gds-control-height-sm)',
  md: 'var(--gds-control-height-md)',
  lg: 'var(--gds-control-height-lg)',
  xl: 'var(--gds-control-height-xl)',
};

/** Props for {@link GdsGeneratedAvatar}. */
export interface GdsGeneratedAvatarProps {
  /** Display name. Required — names the image for screen readers and derives the initials. */
  name: string;
  /**
   * Stable identity seeding the gradient variation. Defaults to `name`; supply it explicitly
   * when display names can change while the person does not, so their mark stays put.
   */
  seed?: string;
  /**
   * Photo of the person, cropped to the avatar's shape. The initials mark shows while it is absent,
   * loading, or failed to load.
   */
  src?: string;
  /**
   * Rendered size (width = height): a set size (`'xs'`-`'xl'`), a number in pixels, or a CSS
   * length. Defaults to `'2.5em'`.
   */
  size?: GdsAvatarSize | number | string;
  /** Defaults to `'theme'` — the mark follows the active theme like every generated surface. */
  paletteSource?: GdsGeneratedPaletteSource;
  /** Required when `paletteSource` is `'category'`. */
  category?: GdsBadgeAccentName;
  /** `'category'` mode only. */
  shade?: GdsBadgeAccentShade;
  /** Full palette override — the escape hatch the other generated surfaces already share. */
  colors?: GdsGeneratedPaletteColors;
  className?: string;
  style?: CSSProperties;
}

/**
 * Person avatar with a deterministic, theme-aware initials fallback. Same `seed`, same mark,
 * every render.
 *
 * @example
 * ```tsx
 * <GdsGeneratedAvatar name="Ada Lovelace" />
 * <GdsGeneratedAvatar name="Ada Lovelace" seed="user-42" size={64} />
 * <GdsGeneratedAvatar name="Ada Lovelace" src={user.photoUrl} size="lg" />
 * ```
 */
export function GdsGeneratedAvatar({
  name, seed, src, size = '2.5em', paletteSource, category, shade, colors, className, style,
}: GdsGeneratedAvatarProps) {
  const gradientId = useId();
  // Keyed by URL, so a new `src` is tried again.
  const [failedSrc, setFailedSrc] = useState<string>();
  const photo = src && src !== failedSrc ? src : undefined;
  const dimension = typeof size === 'string' && Object.hasOwn(SET_SIZES, size) ? SET_SIZES[size as GdsAvatarSize] : size;
  const palette = useMemo(
    () => gdsGeneratedPaletteCssRefs({ paletteSource, category, shade, colors }),
    [paletteSource, category, shade, colors],
  );
  const identity = seed ?? name;
  // Seed varies the gradient angle only; hue stays theme-controlled.
  const angle = useMemo(() => Math.round(gdsSeededRandom(identity)() * 360), [identity]);
  const initials = gdsAvatarInitials(name);
  const rad = (angle * Math.PI) / 180;
  const [x2, y2] = [Math.round(50 + Math.cos(rad) * 50), Math.round(50 + Math.sin(rad) * 50)];
  const [x1, y1] = [100 - x2, 100 - y2];

  return (
    <span
      data-gds-generated-avatar=""
      role="img"
      aria-label={name}
      className={className}
      style={{ display: 'inline-block', position: 'relative', flexShrink: 0, width: dimension, height: dimension, borderRadius: 'var(--gds-radius-avatar)', overflow: 'hidden', ...style }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
        <defs>
          <linearGradient id={gradientId} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
            <stop offset="0%" stopColor={palette.primary} />
            <stop offset="100%" stopColor={palette.accent} />
          </linearGradient>
        </defs>
        <rect width="48" height="48" fill={`url(#${gradientId})`} />
        {initials ? (
          <text
            x="24"
            y="25"
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="var(--mantine-font-family, sans-serif)"
            fontWeight={600}
            fontSize={initials.length > 1 ? 17 : 20}
            fill="var(--gds-text-on-inverse, var(--mantine-color-white, #ffffff))"
          >
            {initials}
          </text>
        ) : null}
      </svg>
      {photo ? (
        <img
          key={photo}
          // An image that failed before hydration never fires onError. A zero width alone does
          // not prove failure (an SVG may have no intrinsic size), so decode() decides.
          ref={(node) => {
            if (node?.complete && node.naturalWidth === 0) node.decode?.().catch(() => setFailedSrc(photo));
          }}
          src={photo}
          alt=""
          onError={() => setFailedSrc(photo)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : null}
    </span>
  );
}
