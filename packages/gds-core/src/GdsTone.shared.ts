/**
 * Semantic tone paint shared by `GdsButton`, `GdsActionIcon`, `SemanticButton` and `GdsBadge`.
 * Every fill is paired with a foreground derived against it. Text on a transparent background is
 * the tone colour mixed toward the body text, so it holds 4.5:1 on raised surfaces too.
 */

/** Semantic colour of a control: what it means, never a colour name. */
export type GdsTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

/** Share of the tone colour in toned text on a transparent background, in percent. */
export const GDS_TONE_TEXT_MIX = 65;

/** Variants a toned control paints. */
export type GdsToneVariant = 'filled' | 'light' | 'outline' | 'subtle';

/** Tones that replace the theme's own paint; `primary` is the theme's own. */
export type GdsPaintedTone = Exclude<GdsTone, 'primary'>;

const STATE_TEXT = {
  success: 'var(--gds-state-success-text)',
  warning: 'var(--gds-state-warning-text)',
  danger: 'var(--gds-state-danger-text)',
};

const toneText = (tone: keyof typeof STATE_TEXT) => `color-mix(in srgb, ${STATE_TEXT[tone]} ${GDS_TONE_TEXT_MIX}%, var(--gds-text-primary))`;

interface TonePaint {
  solid: { bg: string; fg: string };
  soft: { bg: string; fg: string };
  text: string;
  outline: string;
}

const statePaint = (tone: 'success' | 'warning' | 'danger'): TonePaint => ({
  solid: { bg: `var(--gds-badge-solid-${tone})`, fg: `var(--gds-badge-solid-${tone}-fg)` },
  soft: { bg: `var(--gds-badge-soft-${tone})`, fg: `var(--gds-badge-soft-${tone}-fg)` },
  text: toneText(tone),
  outline: toneText(tone),
});

export const gdsTonePaint: Record<GdsPaintedTone, TonePaint> = {
  success: statePaint('success'),
  warning: statePaint('warning'),
  danger: statePaint('danger'),
  neutral: {
    solid: { bg: 'var(--gds-badge-solid-neutral)', fg: 'var(--gds-badge-solid-neutral-fg)' },
    soft: { bg: 'color-mix(in srgb, var(--gds-text-primary) 8%, var(--gds-badge-soft-neutral))', fg: 'var(--gds-text-primary)' },
    text: 'var(--gds-text-primary)',
    outline: 'var(--gds-text-meta)',
  },
};

/**
 * The style variables that paint a toned `Button` (`button`) or `ActionIcon` (`ai`). Hover keeps
 * the resting colours, so its contrast equals the resting one; the stylesheet adds an inset ring.
 */
export function gdsToneVariables(prefix: 'button' | 'ai', tone: GdsPaintedTone, variant: GdsToneVariant): Record<string, string> {
  const paint = gdsTonePaint[tone];
  const bg = variant === 'filled' ? paint.solid.bg : variant === 'light' ? paint.soft.bg : 'transparent';
  const color = variant === 'filled' ? paint.solid.fg : variant === 'light' ? paint.soft.fg : paint.text;
  const border = variant === 'outline' ? paint.outline : 'transparent';
  return {
    [`--${prefix}-bg`]: bg,
    [`--${prefix}-hover`]: bg,
    [`--${prefix}-color`]: color,
    [`--${prefix}-hover-color`]: color,
    [`--${prefix}-bd`]: `var(--gds-stroke-width-control) solid ${border}`,
  };
}

/**
 * Attributes and style of a toned control. `primary` and variants outside the toned set keep the
 * theme's paint; the others opt out of preset repaint.
 */
export function gdsToneProps(prefix: 'button' | 'ai', tone: GdsTone | undefined, variant: string | undefined) {
  const resolved = variant ?? 'filled';
  if (!tone || tone === 'primary' || !['filled', 'light', 'outline', 'subtle'].includes(resolved)) return undefined;
  return {
    attributes: { 'data-gds-tone': tone, 'data-gds-fixed-tone': true },
    style: gdsToneVariables(prefix, tone, resolved as GdsToneVariant),
  };
}
