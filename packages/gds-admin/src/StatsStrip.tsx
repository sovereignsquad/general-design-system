import { Badge, SimpleGrid, Paper, Text, Group, Box } from '@mantine/core';

/** A single stat rendered by {@link StatsStrip}. */
export interface StatItem {
  /** Uppercased stat label. */
  label: string;
  /** Stat value. */
  value: string | number;
  /** Percentage delta; positive renders teal with a `+`, negative renders red. */
  diff?: number;
}

/** Props for {@link StatsStrip}. */
export interface StatsStripProps {
  /** Stats to render as cards. */
  stats: StatItem[];
}

/** Responsive 1/2/3-column grid of stat cards, each showing a label, value, and optional signed delta. */
export function StatsStrip({ stats }: StatsStripProps) {
  const items = stats.map((stat, index) => (
    <Paper key={index} p="card-padding-loose" withBorder radius="var(--gds-radius-surface)">
      <Group justify="space-between" align="flex-end" gap="inline-gap-xtight">
        <Box>
          <Text c="dimmed" size="xs" data-gds-text-role="overline">
            {stat.label}
          </Text>
          <Text fw={700} size="xl" mt="section-gap-tight">
            {stat.value}
          </Text>
        </Box>
        {stat.diff !== undefined && (
          <Badge
            variant="filled"
            style={{
              background: `var(--gds-badge-soft-${stat.diff > 0 ? 'success' : stat.diff < 0 ? 'danger' : 'neutral'})`,
              color: `var(--gds-badge-soft-${stat.diff > 0 ? 'success' : stat.diff < 0 ? 'danger' : 'neutral'}-fg)`,
            }}
          >
            {stat.diff > 0 ? '+' : ''}{stat.diff}%
          </Badge>
        )}
      </Group>
    </Paper>
  ));

  return (
    <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="grid-gap">
      {items}
    </SimpleGrid>
  );
}
