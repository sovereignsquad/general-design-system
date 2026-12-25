'use client';

import { useId, type ReactNode } from 'react';
import { Card, Group, Progress, Stack, Text } from '@mantine/core';
import { GdsStatFigureContent } from './GdsStatFigureContent.client';

/** Props for {@link ProgressCard}. */
export interface ProgressCardProps {
  /** Name of what progresses. It names the card, which is a `group`. Rendered as a `p`, or as a heading with `labelOrder`. */
  label: string;
  /** The current figure. Rendered in a `div` at `h3` size, not as a heading, so block content is allowed. */
  value: ReactNode;
  /** Render the label as a heading at this level. By default the card has no heading. */
  labelOrder?: 2 | 3 | 4 | 5 | 6;
  /** Progress percentage (0–100) shown by the bar and the rounded percent label. */
  progress: number;
  /** Label for the progress row. Defaults to "Progress". */
  progressLabel?: string;
  description?: ReactNode;
  /** Optional action rendered in the card header. */
  action?: ReactNode;
}

/**
 * Card that pairs a labelled `value` with a progress bar (`progress`, plus an
 * optional `progressLabel`) and optional description/action. Use it to show
 * movement toward a goal — quota usage, onboarding completion, task progress — as
 * a single governed, accessible tile.
 */
export function ProgressCard({
  label,
  value,
  labelOrder,
  progress,
  progressLabel,
  description,
  action,
}: ProgressCardProps) {
  const labelId = useId();
  return (
    <Card withBorder padding="card-padding-loose" role="group" aria-labelledby={labelId}>
      <Stack gap="stack-gap">
        <Group justify="space-between" align="flex-start">
          <Stack gap="text-gap-tight">
            <GdsStatFigureContent labelId={labelId} label={label} value={value} labelOrder={labelOrder} />
          </Stack>
          {action}
        </Group>

        {description ? (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        ) : null}

        <Stack gap="text-gap">
          <Group justify="space-between" gap="inline-gap-tight">
            <Text size="sm" fw={500}>
              {progressLabel ?? 'Progress'}
            </Text>
            <Text size="sm" c="dimmed">
              {Math.round(progress)}%
            </Text>
          </Group>
          <Progress value={progress} radius="var(--gds-radius-pill)" size="md" />
        </Stack>
      </Stack>
    </Card>
  );
}
