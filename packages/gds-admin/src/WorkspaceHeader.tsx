import type { ReactNode } from 'react';
import { Box, Breadcrumbs, Group, Stack, Text } from '@mantine/core';
import { GdsPageTitle } from '@sovereignsquad/gds-core';

/** Props for {@link WorkspaceHeader}. */
export interface WorkspaceHeaderProps {
  /** Breadcrumb trail rendered above the header. */
  breadcrumbs?: ReactNode[];
  /** Uppercased eyebrow label above the title. */
  eyebrow?: string;
  /** Workspace title (rendered as an `h1`). */
  title: string;
  /** Supporting description under the title. */
  description?: string;
  /** Primary action rendered on the trailing edge. */
  primaryAction?: ReactNode;
  /** Secondary actions rendered before the primary action. */
  secondaryActions?: ReactNode;
}

/**
 * Governed workspace header: an optional breadcrumb trail and eyebrow above the
 * title/description, with secondary and primary actions on the trailing edge.
 */
export function WorkspaceHeader({
  breadcrumbs,
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryActions,
}: WorkspaceHeaderProps) {
  return (
    <Stack gap="stack-gap-tight" mb="section-gap-xloose">
      {breadcrumbs?.length ? <Breadcrumbs>{breadcrumbs}</Breadcrumbs> : null}
      {eyebrow ? (
        <Text size="sm" c="dimmed" data-gds-text-role="overline">
          {eyebrow}
        </Text>
      ) : null}
      <Group justify="space-between" align="flex-start" gap="inline-gap">
        <Stack gap="text-gap">
          <GdsPageTitle>{title}</GdsPageTitle>
          {description ? (
            <Text c="dimmed" maw="var(--gds-layout-lede-max-width, 640px)">
              {description}
            </Text>
          ) : null}
        </Stack>
        <Group gap="inline-gap-tight">
          {secondaryActions}
          {primaryAction ? <Box component="span" display="contents" data-gds-primary-action-slot="">{primaryAction}</Box> : null}
        </Group>
      </Group>
    </Stack>
  );
}
