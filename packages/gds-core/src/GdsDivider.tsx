import type { ReactNode } from 'react';
import { Divider } from '@mantine/core';

/** Props for {@link GdsDivider}. */
export type GdsDividerProps = {
  /** Accessible name when `label` is not a string. */
  ariaLabel?: string;
} & (
  | {
      orientation?: 'horizontal';
      /** Short text on the line, such as "or" between two ways to sign in. Pass it translated. */
      label?: ReactNode;
    }
  | {
      /** A line between two items of a row, such as a `Group`. It is as tall as the row. */
      orientation: 'vertical';
      label?: never;
    }
);

/**
 * Separator, horizontal by default, with an optional label in the middle of a horizontal line. The line's width and
 * style follow the theme. A separator's content is not read on its own, so a text label is also its accessible name.
 */
export function GdsDivider({ label, ariaLabel, orientation = 'horizontal' }: GdsDividerProps) {
  return (
    <Divider
      data-gds-divider=""
      orientation={orientation}
      aria-orientation={orientation}
      label={label}
      labelPosition="center"
      aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
      styles={{ label: { fontSize: 'var(--gds-font-size-sm)', color: 'var(--gds-text-secondary)' } }}
    />
  );
}
