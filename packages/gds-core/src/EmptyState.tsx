import type { ReactNode } from 'react';
import { Stack, Text, Box } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';

/** Props for {@link EmptyState}. */
export interface EmptyStateProps {
  /** Optional icon shown above the title. */
  icon?: ReactNode;
  /** Heading of the state, rendered at `titleOrder` in the size of that level. */
  title: string;
  /** Heading level of the title; defaults to 3. Set it to fit the surrounding outline. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
  description: string;
  /** Optional recovery/primary action shown below the description. */
  action?: ReactNode;
}

/**
 * Standardized EmptyState component.
 */
export function EmptyState({ icon, title, titleOrder = 3, description, action }: EmptyStateProps) {
  return (
    <Stack align="center" justify="center" gap="stack-gap" py="panel-padding-xloose" ta="center">
      {icon && <Box c="dimmed">{icon}</Box>}
      <GdsTitle order={titleOrder}>{title}</GdsTitle>
      <Text c="dimmed" maw={400}>
        {description}
      </Text>
      {action && <Box mt="section-gap">{action}</Box>}
    </Stack>
  );
}
