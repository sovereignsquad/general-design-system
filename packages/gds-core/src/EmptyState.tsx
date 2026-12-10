import type { ReactNode } from 'react';
import { Stack, Text, Box } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';

/** Props for {@link EmptyState}. */
export interface EmptyStateProps {
  /** Optional icon shown above the title. */
  icon?: ReactNode;
  title: string;
  description: string;
  /** Optional recovery/primary action shown below the description. */
  action?: ReactNode;
}

/**
 * Standardized EmptyState component.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Stack align="center" justify="center" gap="stack-gap" py="panel-padding-xloose" ta="center">
      {icon && <Box c="dimmed">{icon}</Box>}
      <GdsTitle order={3}>{title}</GdsTitle>
      <Text c="dimmed" maw={400}>
        {description}
      </Text>
      {action && <Box mt="section-gap">{action}</Box>}
    </Stack>
  );
}
