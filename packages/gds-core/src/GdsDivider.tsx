import type { ReactNode } from 'react';
import { Divider } from '@mantine/core';

/** Props for {@link GdsDivider}. */
export interface GdsDividerProps {
  /** Short text on the line, such as "or" between two ways to sign in. Pass it translated. */
  label?: ReactNode;
  /** Accessible name when `label` is not a string. */
  ariaLabel?: string;
}

/**
 * Horizontal separator, with an optional label in the middle of the line. The line's width and style follow the
 * theme. A separator's content is not read on its own, so a text label is also its accessible name.
 */
export function GdsDivider({ label, ariaLabel }: GdsDividerProps) {
  return (
    <Divider
      data-gds-divider=""
      label={label}
      labelPosition="center"
      aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
      styles={{ label: { fontSize: 'var(--gds-font-size-sm)', color: 'var(--gds-text-muted, var(--mantine-color-dimmed))' } }}
    />
  );
}
