'use client';

import type { ReactNode } from 'react';
import { Anchor, Badge, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsTitle } from './GdsExampleScope.client';

/** One card in a {@link ReferenceLinkGrid}: a linked title and description with optional badge and meta. */
export interface ReferenceLinkGridItem {
  id: string;
  title: ReactNode;
  description: ReactNode;
  href: string;
  badge?: ReactNode;
  meta?: ReactNode;
}

/** Props for {@link ReferenceLinkGrid}. */
export interface ReferenceLinkGridProps {
  items: ReferenceLinkGridItem[];
  columns?: 2 | 3 | 4;
}

/** Renders a responsive grid of reference link cards, each ending with a governed "Open section" link. */
export function ReferenceLinkGrid({
  items,
  columns = 3,
}: ReferenceLinkGridProps) {
  const { t } = useGdsTranslation();

  return (
    <SimpleGrid cols={{ base: 1, sm: Math.min(columns, 2), lg: columns }} spacing="grid-gap-loose" miw={0}>
      {items.map((item) => (
        <Paper key={item.id} radius="var(--gds-radius-card)" withBorder p="card-padding-loose" miw={0}>
          <Stack gap="stack-gap" miw={0}>
            <Group justify="space-between" align="flex-start" gap="inline-gap-tight" wrap="wrap">
              <Stack gap="text-gap" maw={540} miw={0}>
                <GdsTitle order={4}>
                  <Anchor
                    href={item.href}
                    underline="never"
                    data-gds-link-tone="text"
                    className="gds-touch-target-pad-link"
                    data-gds-target-exception="reference-link-grid-card"
                  >
                    {item.title}
                  </Anchor>
                </GdsTitle>
                <Text size="sm" c="dimmed">
                  {item.description}
                </Text>
              </Stack>
              {item.badge ? (
                typeof item.badge === 'string' ? (
                  <Badge variant="light" color="violet">
                    {item.badge}
                  </Badge>
                ) : (
                  item.badge
                )
              ) : null}
            </Group>
            {item.meta ? (
              <Text size="sm" c="dimmed">
                {item.meta}
              </Text>
            ) : null}
            <Anchor
              href={item.href}
              fw={600}
              className="gds-touch-target-pad-link"
              data-gds-target-exception="reference-link-grid-card"
            >
              {t('gds.reference.openSection', 'Open section')}
            </Anchor>
          </Stack>
        </Paper>
      ))}
    </SimpleGrid>
  );
}
