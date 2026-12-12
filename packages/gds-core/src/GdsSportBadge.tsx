import type { CSSProperties } from 'react';
import { GdsIconBadge } from './GdsIconBadge';
import { resolveGdsSportIdentity } from './GdsSportIdentity';

/** Props for {@link GdsSportBadge}. */
export interface GdsSportBadgeProps {
  /** A sport name or any text that mentions one; resolved by `resolveGdsSportIdentity`. */
  sport?: string | null;
  /** Accessible name when the badge stands alone. Omitted = decorative. */
  label?: string;
  /** Rendered diameter. Defaults to `'1.5em'`. */
  size?: number | string;
  className?: string;
  style?: CSSProperties;
}

/**
 * A sport as an accent disc with its own glyph: `GdsIconBadge` fed from the sport table, so every surface that
 * shows a sport shows the same colour and icon.
 *
 * @example
 * ```tsx
 * <GdsSportBadge sport="Basketball" label="Basketball" />
 * ```
 */
export function GdsSportBadge({ sport, label, size, className, style }: GdsSportBadgeProps) {
  const identity = resolveGdsSportIdentity(sport);
  const Icon = identity.icon;
  return (
    <GdsIconBadge
      accent={identity.accent}
      shade={identity.shade}
      icon={<Icon size="65%" stroke={1.75} aria-hidden="true" />}
      label={label}
      size={size}
      className={className}
      style={style}
    />
  );
}
