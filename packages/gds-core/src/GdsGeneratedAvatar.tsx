'use client';

import { useId, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  gdsGeneratedPaletteCssRefs,
  gdsSeededRandom,
} from './generated-art-engine';
import type { GdsGeneratedPaletteColors, GdsGeneratedPaletteSource } from './generated-art-engine';
import type { GdsBadgeAccentName, GdsBadgeAccentShade } from './GdsBadge.shared';
import { gdsAccentColor, type GdsAccentColorName } from './GdsAccentColor.shared';
import { gdsAvatarInitials } from './GdsGeneratedAvatar.shared';

/**
 * Person avatar: a photo when `src` loads, otherwise gradient (theme palette) + initials,
 * seeded rotation so same-initial people still differ. role="img" named by the person's
 * name; photo and initials are hidden from assistive tech. The theme's `avatar` radius role
 * sets the shape.
 */

/**
 * The set avatar sizes, from `--gds-avatar-size-*`: `xs` to `xl` follow the theme's control height
 * of the same step, `2xs` is 24px and `2xl` is 96px. These are not Mantine's `Avatar` sizes.
 */
export type GdsAvatarSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SET_SIZES: Record<GdsAvatarSize, string> = {
  '2xs': 'var(--gds-avatar-size-2xs, 24px)',
  xs: 'var(--gds-avatar-size-xs, var(--gds-control-height-xs))',
  sm: 'var(--gds-avatar-size-sm, var(--gds-control-height-sm))',
  md: 'var(--gds-avatar-size-md, var(--gds-control-height-md))',
  lg: 'var(--gds-avatar-size-lg, var(--gds-control-height-lg))',
  xl: 'var(--gds-avatar-size-xl, var(--gds-control-height-xl))',
  '2xl': 'var(--gds-avatar-size-2xl, 96px)',
};

/**
 * Share of each palette colour kept under the initials; the rest is black. At 45% even a white
 * palette colour leaves white text at 4.74:1, so any theme, category or custom colour passes.
 */
export const GDS_AVATAR_FILL_PERCENT = 45;

/** A ring colour: a brand or state role, or a category accent. */
export type GdsAvatarRingTone = GdsAccentColorName;

function ringStyle(tone: GdsAvatarRingTone): CSSProperties {
  // An outline, not a shadow: it follows the avatar's shape and survives forced colours.
  return {
    outline: `var(--gds-avatar-ring-width, 0.125rem) solid ${gdsAccentColor(tone)}`,
    outlineOffset: 'var(--gds-avatar-ring-width, 0.125rem)',
    // An outline takes no room, and a scrolling part cuts off what lies outside it.
    margin: 'calc(2 * var(--gds-avatar-ring-width, 0.125rem))',
  };
}

/** One colour and the text on it. Custom colours have no text token, so they are darkened under white. */
function flatPaint(
  palette: GdsGeneratedPaletteColors,
  { paletteSource, category, shade = 'base', colors }: Pick<GdsGeneratedAvatarProps, 'paletteSource' | 'category' | 'shade' | 'colors'>,
  underText: (color: string) => string,
) {
  if (colors) return { fill: underText(palette.primary), text: 'var(--mantine-color-white)' };
  return {
    fill: palette.primary,
    text: paletteSource === 'category' ? `var(--gds-accent-${category}-${shade}-on)` : 'var(--gds-brand-primary-fg)',
  };
}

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
   * Enlarges the photo around `imagePosition`, for a picture with room around the face. `1` (the
   * default) fills the avatar.
   */
  imageZoom?: number;
  /** The point of the photo that stays in place, as a CSS `object-position`. Defaults to the centre. */
  imagePosition?: string;
  /**
   * `none` shows the picture alone, without the avatar's rounded shape and without the initials
   * behind it, for a drawn portrait with a transparent background. Initials keep the avatar shape.
   * Defaults to `avatar`.
   */
  shape?: 'avatar' | 'none';
  /**
   * Rendered size (width = height): a set size (`'2xs'`-`'2xl'`), a number in pixels, or a CSS
   * length. Defaults to `'2.5em'`. A clickable avatar smaller than 44px needs a 44px target
   * around it.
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
  /**
   * `gradient` (default) runs between the two palette colours. `flat` paints one colour with the
   * text colour that belongs to it, and suits a brand whose gradient ends in a pale tone.
   */
  fill?: 'gradient' | 'flat';
  /**
   * Draws a ring around the avatar. Colour is not announced: state what the ring means in text
   * or in `name`.
   */
  ringTone?: GdsAvatarRingTone;
  /**
   * Decorative artwork laid over the avatar, such as a wreath or a badge frame. Its box reaches
   * 12.5% past each edge (`--gds-avatar-frame-overhang`) without changing the layout size. It is
   * hidden from assistive technology and takes no pointer events; give it `width` and `height`
   * of 100%.
   */
  frame?: ReactNode;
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
  name, seed, src, size = '2.5em', paletteSource, category, shade, colors, fill = 'gradient', ringTone, frame, imageZoom = 1, imagePosition = 'center', shape = 'avatar', className, style,
}: GdsGeneratedAvatarProps) {
  const gradientId = useId();
  // Keyed by URL, so a new `src` is tried again.
  const [failedSrc, setFailedSrc] = useState<string>();
  const photo = src && src !== failedSrc ? src : undefined;
  const bare = shape === 'none' && photo !== undefined;
  const dimension = typeof size === 'string' && Object.hasOwn(SET_SIZES, size) ? SET_SIZES[size as GdsAvatarSize] : size;
  const palette = useMemo(
    () => gdsGeneratedPaletteCssRefs({ paletteSource, category, shade, colors }),
    [paletteSource, category, shade, colors],
  );
  const identity = seed ?? name;
  // Seed varies the gradient angle only; hue stays theme-controlled.
  const angle = useMemo(() => Math.round(gdsSeededRandom(identity)() * 360), [identity]);
  const initials = gdsAvatarInitials(name);
  const underText = (color: string) => `color-mix(in srgb, ${color} ${GDS_AVATAR_FILL_PERCENT}%, black)`;
  const rad = (angle * Math.PI) / 180;
  const [x2, y2] = [Math.round(50 + Math.cos(rad) * 50), Math.round(50 + Math.sin(rad) * 50)];
  const [x1, y1] = [100 - x2, 100 - y2];

  const flat = fill === 'flat' ? flatPaint(palette, { paletteSource, category, shade, colors }, underText) : undefined;
  const content = (
    <>
      {bare ? null : <svg viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
        {flat ? null : (
          <defs>
            <linearGradient id={gradientId} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
              <stop offset="0%" stopColor={underText(palette.primary)} />
              <stop offset="100%" stopColor={underText(palette.accent)} />
            </linearGradient>
          </defs>
        )}
        <rect width="48" height="48" fill={flat ? flat.fill : `url(#${gradientId})`} />
        {initials ? (
          <text
            x="24"
            y="25"
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="var(--mantine-font-family, sans-serif)"
            fontWeight={600}
            fontSize={initials.length > 1 ? 17 : 20}
            fill={flat ? flat.text : 'var(--mantine-color-white)'}
          >
            {initials}
          </text>
        ) : null}
      </svg>}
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
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: imagePosition, ...(imageZoom === 1 ? undefined : { transform: `scale(${imageZoom})`, transformOrigin: imagePosition }) }}
        />
      ) : null}
    </>
  );
  const root = {
    'data-gds-generated-avatar': '',
    role: 'img',
    'aria-label': name,
    className,
  };
  const box: CSSProperties = { display: 'inline-block', position: 'relative', flexShrink: 0, width: dimension, height: dimension, borderRadius: bare ? 'var(--gds-radius-none)' : 'var(--gds-radius-avatar)' };
  const ring = ringTone ? ringStyle(ringTone) : undefined;

  if (!frame) {
    return (
      <span {...root} style={{ ...box, overflow: 'hidden', ...ring, ...style }}>
        {content}
      </span>
    );
  }

  return (
    <span {...root} style={{ ...box, ...ring, ...style }}>
      <span style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', overflow: 'hidden' }}>{content}</span>
      <span
        data-gds-avatar-frame=""
        aria-hidden="true"
        style={{ position: 'absolute', inset: 'calc(-1 * var(--gds-avatar-frame-overhang, 12.5%))', pointerEvents: 'none' }}
      >
        {frame}
      </span>
    </span>
  );
}
