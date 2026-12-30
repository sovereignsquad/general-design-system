import type { GdsBadgeAccentName } from './GdsBadge.shared';

/** A named colour: a brand or state role, or a category accent. It follows the active theme. */
export type GdsAccentColorName = 'brand' | 'brand-accent' | 'success' | 'warning' | 'danger' | 'info' | GdsBadgeAccentName;

const ROLE_COLORS: Partial<Record<GdsAccentColorName, string>> = {
  brand: 'var(--gds-brand-primary)',
  'brand-accent': 'var(--gds-brand-accent)',
  success: 'var(--gds-state-success)',
  warning: 'var(--gds-state-warning)',
  danger: 'var(--gds-state-danger)',
  info: 'var(--gds-state-info)',
};

/** The CSS value of a {@link GdsAccentColorName}. */
export const gdsAccentColor = (name: GdsAccentColorName) => ROLE_COLORS[name] ?? `var(--gds-accent-${name}-base)`;
