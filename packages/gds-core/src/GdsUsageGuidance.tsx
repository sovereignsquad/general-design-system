'use client';

import type { ReactNode } from 'react';
import { Group, List, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsIcons } from './icons';

/** A named variant or state with what it is for. */
export interface GdsUsageGuidanceItem {
  name: string;
  description: ReactNode;
}

/** Props for {@link GdsUsageGuidance}. */
export interface GdsUsageGuidanceProps {
  /** When to reach for the component. */
  whenToUse: ReactNode;
  /** When to use something else instead, and what. */
  whenNotToUse?: ReactNode;
  /** The variants a reader chooses between. */
  variants?: GdsUsageGuidanceItem[];
  /** The states the component shows (loading, empty, error, disabled ...). */
  states?: GdsUsageGuidanceItem[];
  /** Practices to follow. */
  dos?: ReactNode[];
  /** Practices to avoid. */
  donts?: ReactNode[];
  /** Heading level of the section titles. Default 4. */
  headingOrder?: 3 | 4 | 5 | 6;
}

function ItemList({ items }: { items: GdsUsageGuidanceItem[] }) {
  return (
    <Stack gap="xs">
      {items.map((item) => (
        <Text key={item.name} size="sm">
          <Text component="span" fw={600}>{item.name}</Text>
          {' — '}
          {item.description}
        </Text>
      ))}
    </Stack>
  );
}

/**
 * Design guidance for a component or pattern: when to use it, its variants and states, and
 * do's and don'ts. Sections without content are left out.
 */
export function GdsUsageGuidance({ whenToUse, whenNotToUse, variants = [], states = [], dos = [], donts = [], headingOrder = 4 }: GdsUsageGuidanceProps) {
  const { t } = useGdsTranslation();
  return (
    <Stack gap="md" data-gds-usage-guidance="">
      <Stack gap={4}>
        <Title order={headingOrder}>{t('gds.usageGuidance.whenToUse', 'When to use')}</Title>
        <Text size="sm">{whenToUse}</Text>
        {whenNotToUse ? <Text size="sm" c="dimmed">{whenNotToUse}</Text> : null}
      </Stack>
      {variants.length > 0 ? (
        <Stack gap={4}>
          <Title order={headingOrder}>{t('gds.usageGuidance.variants', 'Variants')}</Title>
          <ItemList items={variants} />
        </Stack>
      ) : null}
      {states.length > 0 ? (
        <Stack gap={4}>
          <Title order={headingOrder}>{t('gds.usageGuidance.states', 'States')}</Title>
          <ItemList items={states} />
        </Stack>
      ) : null}
      {dos.length > 0 || donts.length > 0 ? (
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {dos.length > 0 ? (
            <Stack gap={4}>
              <Group gap="xs">
                <GdsIcons.Success size="1rem" aria-hidden />
                <Title order={headingOrder}>{t('gds.usageGuidance.do', 'Do')}</Title>
              </Group>
              <List size="sm" spacing={4}>
                {dos.map((item, index) => <List.Item key={index}>{item}</List.Item>)}
              </List>
            </Stack>
          ) : null}
          {donts.length > 0 ? (
            <Stack gap={4}>
              <Group gap="xs">
                <GdsIcons.Close size="1rem" aria-hidden />
                <Title order={headingOrder}>{t('gds.usageGuidance.dont', "Don't")}</Title>
              </Group>
              <List size="sm" spacing={4}>
                {donts.map((item, index) => <List.Item key={index}>{item}</List.Item>)}
              </List>
            </Stack>
          ) : null}
        </SimpleGrid>
      ) : null}
    </Stack>
  );
}
