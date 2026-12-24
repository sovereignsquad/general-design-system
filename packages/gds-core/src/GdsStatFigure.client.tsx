'use client';

import { useId, type ReactNode } from 'react';
import { Stack } from '@mantine/core';
import { GdsStatFigureContent } from './GdsStatFigureContent.client';

/** Meaning of a stat value: paints it with the matching soft badge tokens. */
export type GdsStatFigureTone = 'positive' | 'negative' | 'neutral';

/** Props for {@link GdsStatFigure}. */
export interface GdsStatFigureProps {
  /** Name of the figure; it names the group. Rendered as a `p`, or as a heading with `labelOrder`. */
  label: string;
  /** The figure. Rendered in a `div`, never as a heading, so block content is allowed. */
  value: ReactNode;
  /** Visual size of the value, from the typography scale. Defaults to `'h3'`. */
  size?: 'h1' | 'h2' | 'h3' | 'h4';
  /** Meaning of the value. Without it the value takes the surrounding text colour. */
  tone?: GdsStatFigureTone;
  /** Render the label as a heading at this level. Without it the figure adds no heading. */
  labelOrder?: 2 | 3 | 4 | 5 | 6;
}

/**
 * A statistic that adds no heading: a label and a large value, exposed as a group named by the
 * label. Use it for a figure outside a card; `MetricCard` is the card form.
 */
export function GdsStatFigure(props: GdsStatFigureProps) {
  const labelId = useId();
  return (
    <Stack gap="text-gap-tight" role="group" aria-labelledby={labelId}>
      <GdsStatFigureContent {...props} labelId={labelId} />
    </Stack>
  );
}
