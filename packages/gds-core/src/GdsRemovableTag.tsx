import type { ReactNode } from 'react';
import { Badge } from '@mantine/core';
import type { BadgeProps } from '@mantine/core';
import { GdsIcon } from './icons';

/**
 * GdsRemovableTag: the removable filter
 * token, consolidating the four formerly-independent inline copies
 * (`ListingPrimitives`' ActiveFilterChips, `DataToolbar`, `BrowseSurface`,
 * `gds-admin`'s ResponsiveDataView) into one shared, tested component.
 *
 * The whole chip is a real `<button>` (Mantine Badge's polymorphic
 * `component="button"`) with an explicit accessible name — the keyboard
 * contract established when the four copies' `<div onClick>` bug was fixed
 *. Activating it (click, Enter, or Space) fires `onRemove`.
 */

/** Semantic tone for a {@link GdsRemovableTag}; a closed union, no free color. */
export type GdsRemovableTagTone = 'neutral' | 'info' | 'success' | 'warning';

/** Props for {@link GdsRemovableTag}. */
export interface GdsRemovableTagProps extends Omit<BadgeProps, 'color' | 'children'> {
  /** Tag text — what filter/value this token represents. */
  label: ReactNode;
  /** Fired when the tag is activated (click / Enter / Space). */
  onRemove: () => void;
  /**
   * Accessible name for the remove action, e.g. `"Remove filter: Music"`.
   * Required and consumer-supplied so the string is localized where the
   * consumer's copy lives — the component bakes in no language.
   */
  removeLabel: string;
  /** Semantic tone; defaults to `neutral`. */
  tone?: GdsRemovableTagTone;
  /** Suppresses `onRemove` and renders an inert, dimmed state. Defaults to `false`. */
  disabled?: boolean;
}

// Each tone paints its contrast-checked soft badge pair, not a Mantine tint.
const toneLane = (tone: GdsRemovableTagTone) => ({
  background: `var(--gds-badge-soft-${tone})`,
  color: `var(--gds-badge-soft-${tone}-fg)`,
});

/**
 * Removable filter token: a keyboard-operable Badge-as-button whose whole
 * surface removes the tag, with a trailing canonical Close icon.
 *
 * @example
 * ```tsx
 * <GdsRemovableTag label="Music" removeLabel="Remove filter: Music" onRemove={() => clear('music')} />
 * ```
 */
export function GdsRemovableTag({
  label, onRemove, removeLabel, tone = 'neutral', disabled = false, ...props
}: GdsRemovableTagProps) {
  return (
    <Badge
      component="button"
      type="button"
      data-gds-badge-fixed-tone="true"
      data-gds-removable-tag=""
      variant="filled"
      aria-label={removeLabel}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={disabled ? undefined : onRemove}
      rightSection={<GdsIcon icon="Close" size="xs" />}
      style={{ minHeight: 'var(--gds-touch-target-min, 0px)', ...toneLane(tone), cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1 }}
      {...props}
    >
      {label}
    </Badge>
  );
}
