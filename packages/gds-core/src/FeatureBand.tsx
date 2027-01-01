'use client';

import type { ReactNode } from 'react';
import { Box, Group, Paper, SimpleGrid, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { EmptyState } from './EmptyState';
import { FeatureBandFacts } from './FeatureBandFacts';
import { GdsIcons } from './icons';
import { GdsTitle } from './GdsExampleScope.client';

/** A single feature entry rendered as a card within a `FeatureBand`. */
export interface FeatureBandItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  /** Icon shown in a themed circle when no `media` is provided. */
  icon?: ReactNode;
  /** Custom media rendered in place of the icon. */
  media?: ReactNode;
  /** Step badge label used by the `process` variant; defaults to "Step {n}". */
  stepLabel?: ReactNode;
}

/** Props for `FeatureBand`. */
export interface FeatureBandProps {
  items: FeatureBandItem[];
  /** Number of columns at the largest breakpoint; defaults to 3, or to the number of items (2 to 4) for `facts`. */
  columns?: 2 | 3 | 4;
  /** Draws a border around each card; defaults to true. */
  bordered?: boolean;
  /** Shows a skeleton placeholder grid while true. */
  loading?: boolean;
  /** Custom node shown when there are no items; falls back to a default empty state. */
  emptyState?: ReactNode;
  /**
   * Card layout style; defaults to `default`. `facts` is one full-width band without cards, where
   * each item is a term (`title`) and its value (`description`): opening hours, delivery, contact.
   */
  variant?: 'default' | 'process' | 'compact' | 'facts';
  /** Ground of the `facts` band: the theme's dark band (default) or its brand colour. */
  tone?: 'inverse' | 'brand';
  /** Accessible name of the section; defaults to a translated "Supporting features". Name each band when a page has more than one. */
  ariaLabel?: string;
}

function FeatureBandSkeleton({
  columns = 3,
  bordered = true,
  variant = 'default',
}: Pick<FeatureBandProps, 'columns' | 'bordered' | 'variant'>) {
  return (
    <SimpleGrid cols={{ base: 1, sm: Math.min(columns, 2), lg: columns }} spacing="grid-gap-loose">
      {Array.from({ length: columns }).map((_, index) => (
        <Paper key={index} radius="var(--gds-radius-card)" withBorder={bordered} p={variant === 'compact' ? 'card-padding' : 'card-padding-loose'}>
          <Stack gap="stack-gap">
            <Skeleton height={variant === 'process' ? 28 : 42} width={variant === 'process' ? 72 : 42} radius="var(--gds-radius-badge)" />
            <Stack gap="stack-gap-xtight">
              <Skeleton height={20} width="75%" radius="var(--gds-radius-md)" />
              <Skeleton height={14} width="100%" radius="var(--gds-radius-md)" />
              <Skeleton height={14} width="82%" radius="var(--gds-radius-md)" />
            </Stack>
          </Stack>
        </Paper>
      ))}
    </SimpleGrid>
  );
}

/** Responsive grid of supporting feature cards with loading skeletons and an empty state; supports default, process (numbered steps), and compact variants. */
export function FeatureBand({
  items,
  columns: requestedColumns,
  bordered = true,
  loading = false,
  emptyState,
  variant = 'default',
  tone = 'inverse',
  ariaLabel,
}: FeatureBandProps) {
  const columns = requestedColumns ?? 3;
  const { t } = useGdsTranslation();

  if (loading) {
    return <FeatureBandSkeleton columns={columns} bordered={bordered} variant={variant} />;
  }

  if (!items.length) {
    return emptyState ? (
      <>{emptyState}</>
    ) : (
      <EmptyState
        title={t('gds.featureBand.emptyTitle', 'No supporting details available')}
        description={t('gds.featureBand.emptyDescription', 'Add shared feature-band items when this public surface needs trust, service, or location context.')}
      />
    );
  }

  const sectionLabel = ariaLabel ?? t('gds.featureBand.sectionLabel', 'Supporting features');

  if (variant === 'facts') {
    return <FeatureBandFacts items={items} columns={requestedColumns} tone={tone} label={sectionLabel} />;
  }

  return (
    <Box component="section" aria-label={sectionLabel}>
      <SimpleGrid cols={{ base: 1, sm: Math.min(columns, 2), lg: columns }} spacing="grid-gap-loose">
        {items.map((item, index) => (
          <Paper key={item.id} radius="var(--gds-radius-card)" withBorder={bordered} p={variant === 'compact' ? 'card-padding' : 'card-padding-loose'}>
            <Stack gap="stack-gap">
              {variant === 'process' ? (
                <Group>
                  <Text
                    data-gds-primary-tint=""
                    fw={800}
                    size="sm"
                    px="panel-padding-tight"
                    py="pill-padding"
                    style={{ borderRadius: 'var(--gds-radius-pill)' }}
                  >
                    {item.stepLabel ?? `Step ${index + 1}`}
                  </Text>
                </Group>
              ) : item.media ? (
                item.media
              ) : item.icon ? (
                <Group>
                  <ThemeIcon size="xl" radius="var(--gds-radius-badge)" variant="light" data-gds-primary-tint="" aria-hidden>
                    {item.icon}
                  </ThemeIcon>
                </Group>
              ) : (
                <Group>
                  <ThemeIcon size="xl" radius="var(--gds-radius-badge)" variant="light" color="gray" aria-hidden>
                    <GdsIcons.Info size="1.25rem" />
                  </ThemeIcon>
                </Group>
              )}
              <Stack gap="stack-gap-xtight">
                <GdsTitle order={4}>{item.title}</GdsTitle>
                {item.description ? <Text c="dimmed">{item.description}</Text> : null}
                {item.meta ? (
                  <Text size="sm" c="dimmed">
                    {item.meta}
                  </Text>
                ) : null}
              </Stack>
            </Stack>
          </Paper>
        ))}
      </SimpleGrid>
    </Box>
  );
}
