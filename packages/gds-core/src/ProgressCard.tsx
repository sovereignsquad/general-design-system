import type { ReactNode } from 'react';
import { Card, Group, Progress, Stack, Text } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';

/** Props for {@link ProgressCard}. */
export interface ProgressCardProps {
  label: string;
  value: ReactNode;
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
  progress,
  progressLabel,
  description,
  action,
}: ProgressCardProps) {
  return (
    <Card withBorder radius="lg" padding="card-padding-loose">
      <Stack gap="stack-gap">
        <Group justify="space-between" align="flex-start">
          <Stack gap="text-gap-tight">
            <Text size="sm" c="dimmed" fw={600}>
              {label}
            </Text>
            <GdsTitle order={3}>{value}</GdsTitle>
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
          <Progress value={progress} radius="xl" size="md" />
        </Stack>
      </Stack>
    </Card>
  );
}
