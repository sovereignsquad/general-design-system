import { ProgressRoot, ProgressSection } from '@mantine/core';
import type { MantineColor, MantineRadius, MantineSize } from '@mantine/core';
import { gdsAccentColor, type GdsAccentColorName } from './GdsAccentColor.shared';

/**
 * A static measurement, not an operation in flight — `role="meter"`. Mantine's top-level
 * `Progress` convenience component hardcodes `role="progressbar"` on the element that
 * actually carries ARIA semantics and does not expose a way to override it; this builds on
 * Mantine's lower-level `ProgressRoot`/`ProgressSection` compound API instead, with
 * `withAria={false}` on the section so this component supplies the ARIA block itself.
 */

/** Share of the tone in the track, in percent. The fill stays at 3:1 on it. */
export const GDS_METER_TRACK_PERCENT = 12;

/** Props for {@link GdsMeter}. */
export interface GdsMeterProps {
  /** Current value, within `[min, max]`. */
  value: number;
  /** Defaults to `0`. */
  min?: number;
  /** Defaults to `100`. */
  max?: number;
  /** Accessible name for the meter. */
  label: string;
  /** Announced value text. Defaults to `"{value} of {max}"`. */
  valueText?: string;
  /** Track height. Defaults to `'md'`. */
  size?: MantineSize | number;
  /** Key of `theme.radius` or any valid CSS value. Defaults to the `pill` radius step. */
  radius?: MantineRadius;
  /** Key of `theme.colors` or any valid CSS color. Defaults to `theme.primaryColor`. */
  color?: MantineColor;
  /**
   * A named colour that follows the theme: a brand or state role, or a category accent. The track
   * takes a trace of it. Wins over `color`. Colour is not announced: state its meaning in `label`
   * or `valueText`.
   */
  tone?: GdsAccentColorName;
  className?: string;
}

/**
 * Static score/measurement bar with real `role="meter"` semantics — not a progress
 * indicator for an operation in flight (use `ProgressCard`/`Progress` for that).
 *
 * @example
 * ```tsx
 * <GdsMeter value={72} max={100} label="Fit score" />
 * ```
 */
export function GdsMeter({ value, min = 0, max = 100, label, valueText, size = 'md', radius = 'var(--gds-radius-pill)', color, tone, className }: GdsMeterProps) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  // The accent as text holds 4.5:1; as a decorative fill it can fall under 3:1 on the track.
  const fill = tone && (tone === 'brand-accent' ? 'var(--gds-brand-accent-action)' : gdsAccentColor(tone));
  return (
    <ProgressRoot
      size={size}
      radius={radius}
      className={className}
      bg={fill && `color-mix(in srgb, ${fill} ${GDS_METER_TRACK_PERCENT}%, var(--gds-bg-page))`}
    >
      <ProgressSection
        value={Math.min(100, Math.max(0, percent))}
        color={fill ?? color}
        withAria={false}
        role="meter"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText ?? `${value} of ${max}`}
      />
    </ProgressRoot>
  );
}
