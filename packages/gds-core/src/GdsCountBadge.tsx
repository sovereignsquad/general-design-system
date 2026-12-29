import type { ReactNode } from 'react';
import { Badge, VisuallyHidden } from '@mantine/core';
import type { BadgeProps } from '@mantine/core';
import { GdsBadgeStack, GdsBadgeStackLayer } from './GdsBadgeStack';
import { formatGdsCount, GdsCountAnchor } from './GdsCountAnchor';

/**
 * Numeric/dot badge, optionally anchored to a parent's corner via `GdsBadgeStack`.
 *
 * role="status" only announces changes to elements already in the DOM, so the live region
 * always mounts; at zero (without `showZero`) only the visual pill hides. Announced order:
 * "{count} {label}".
 */

/** Semantic tone for the count pill; a closed union, no free color. */
export type GdsCountBadgeTone = 'danger' | 'info' | 'neutral';

interface GdsCountBadgeBaseProps extends Omit<BadgeProps, 'color' | 'children' | 'variant'> {
  /** Semantic tone; defaults to `danger` (the attention-count convention). */
  tone?: GdsCountBadgeTone;
  /** Stack box size when `anchor` is given and `anchorFit` is `scaled`. */
  anchorSize?: number | string;
  /**
   * Announce changes through a `role="status"` region; defaults to `true`. Set `false` inside a
   * link or button: browsers leave a status region out of the control's accessible name.
   */
  live?: boolean;
}

/** How the pill and its anchor are sized, and with that who names the count. */
type GdsCountBadgeAnchoring =
  | {
      /**
       * `scaled` (default): the anchor is a small glyph drawn in a box of `anchorSize`, with the
       * pill scaled to it, and the composed mark is one image named "{count} {label}".
       */
      anchorFit?: 'scaled';
      /**
       * Element to anchor to. The badge is layered on its top end corner.
       */
      anchor?: ReactNode;
      /**
       * What is being counted, for assistive tech, e.g. `"unread messages"`. Announced after the
       * number: "99+ unread messages".
       */
      label: string;
    }
  | {
      /**
       * `full`: the anchor (a button, icon button or tab icon) keeps its own size and role, and the
       * pill sits at its normal size on the top end corner. The badge adds no image role and no
       * live region, so state the count in the control's accessible name.
       */
      anchorFit: 'full';
      anchor: ReactNode;
      /** Not announced with `anchorFit="full"`. */
      label?: string;
    };

/**
 * Props for {@link GdsCountBadge}: `value` (numeric) and `dot` (presence-only)
 * are mutually exclusive at the type level — a dot has no number to cap, so
 * `cap`/`showZero` don't typecheck with it.
 */
export type GdsCountBadgeProps = GdsCountBadgeAnchoring & (
  | (GdsCountBadgeBaseProps & {
      /** The count; clamped to a non-negative integer. */
      value: number;
      /** Maximum shown before displaying `{cap}+`; defaults to 99. */
      cap?: number;
      /** Keep the pill visible at zero; default hides it (live region stays mounted). */
      showZero?: boolean;
      dot?: never;
    })
  | (GdsCountBadgeBaseProps & {
      /** Presence-only dot: "there is something", without a number. */
      dot: true;
      value?: never;
      cap?: never;
      showZero?: never;
    })
);

// --gds-badge-solid-* pairs are derived per preset/scheme against the fill they land on.
const toneColor: Record<GdsCountBadgeTone, { bg: string; fg: string }> = {
  danger: { bg: 'var(--gds-badge-solid-danger)', fg: 'var(--gds-badge-solid-danger-fg)' },
  info: { bg: 'var(--gds-badge-solid-info)', fg: 'var(--gds-badge-solid-info-fg)' },
  neutral: { bg: 'var(--gds-badge-solid-neutral)', fg: 'var(--gds-badge-solid-neutral-fg)' },
};

/**
 * Numeric or dot count badge with an always-mounted `role="status"` live
 * region (see module docs for why), optionally corner-anchored to `anchor`.
 *
 * @example
 * ```tsx
 * <GdsCountBadge value={126} cap={99} label="notifications" />
 * <GdsCountBadge dot label="unread messages" anchor={<GdsIcon icon="Notifications" size="lg" />} />
 * <GdsCountBadge anchorFit="full" value={3} anchor={<GdsActionIcon aria-label="Inbox, 3 unread">...</GdsActionIcon>} />
 * ```
 */
export function GdsCountBadge(props: GdsCountBadgeProps) {
  const { label, tone = 'danger', anchor, anchorFit = 'scaled', anchorSize = '1.5em', live = true, value, cap, showZero, dot, style, ...rest } =
    props as GdsCountBadgeBaseProps & {
      label?: string;
      anchor?: ReactNode;
      anchorFit?: 'scaled' | 'full';
      value?: number;
      cap?: number;
      showZero?: boolean;
      dot?: boolean;
    };

  const colors = toneColor[tone];
  const { count, display } = dot ? { count: 0, display: '' } : formatGdsCount(value, cap);
  const visible = dot || showZero || count > 0;
  const announcement = dot ? (label ?? '') : `${display} ${label}`;

  const pill = visible ? (
    <Badge
      data-gds-badge-fixed-tone="true"
      data-gds-count-badge={dot ? 'dot' : 'value'}
      variant="filled"
      size={dot ? 'xs' : rest.size}
      circle={dot || undefined}
      aria-hidden="true"
      {...rest}
      // Mantine's badge grid lets the label shrink below its text, which clips "99+".
      style={{ backgroundColor: colors.bg, color: colors.fg, border: 'none', minWidth: dot ? undefined : 'max-content', ...style }}
    >
      {dot ? '​' : display}
    </Badge>
  ) : null;

  if (anchor && anchorFit === 'full') {
    return (
      <GdsCountAnchor pill={pill} dot={dot}>
        {anchor}
      </GdsCountAnchor>
    );
  }

  // Live region always mounts; its text, not the decorative pill, is what AT hears.
  const liveRegion = (
    <span role={live ? 'status' : undefined}>
      <VisuallyHidden>{visible ? announcement : ''}</VisuallyHidden>
    </span>
  );

  if (anchor) {
    return (
      <GdsBadgeStack size={anchorSize} label={visible ? announcement : label}>
        <GdsBadgeStackLayer cutout={visible ? 'top-end' : undefined}>{anchor}</GdsBadgeStackLayer>
        {pill ? (
          <GdsBadgeStackLayer corner="top-end" scale={dot ? 0.4 : 0.6}>
            {pill}
          </GdsBadgeStackLayer>
        ) : null}
        {liveRegion}
      </GdsBadgeStack>
    );
  }

  return (
    <span data-gds-count-badge-root="">
      {pill}
      {liveRegion}
    </span>
  );
}
