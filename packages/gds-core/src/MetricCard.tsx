'use client';

import { useId, type ReactNode } from 'react';
import { Badge, Card, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { GdsStatFigureContent } from './GdsStatFigureContent.client';

/** Props for {@link MetricCard}. */
export interface MetricCardProps {
  /** Name of the metric. It names the card, which is a `group`. Rendered as a `p`, or as a heading with `labelOrder`. */
  label: string;
  /**
   * One numeric KPI: a count, amount, ratio or duration, with an optional unit. Rendered in a
   * `div` at `h3` size, not as a heading. Not for identifiers, addresses, selections, categorical
   * labels such as "Level 3", or placeholders such as `-`; omit the card when there is no value.
   */
  value: ReactNode;
  /** Render the label as a heading at this level. By default the card has no heading. */
  labelOrder?: 2 | 3 | 4 | 5 | 6;
  /** Supporting text under the value. */
  description?: ReactNode;
  /** Optional trend indicator rendered as a tone-colored badge. */
  trend?: {
    label: string;
    tone?: 'positive' | 'negative' | 'neutral';
  };
  /** Decorative icon beside the value; hidden from assistive technology. */
  icon?: ReactNode;
  /** Content rendered at the foot of the card. */
  footer?: ReactNode;
}

type MetricTrendTone = NonNullable<NonNullable<MetricCardProps['trend']>['tone']>;

// Trend badges paint the contrast-checked soft badge pair for their tone.
const trendLane: Record<MetricTrendTone, 'success' | 'danger' | 'neutral'> = {
  positive: 'success',
  negative: 'danger',
  neutral: 'neutral',
};

/**
 * Compact KPI card: a labelled headline `value` with an optional trend indicator
 * (`positive`/`negative`/`neutral`) and supporting description, icon, and footer.
 * Use it in dashboard metric rows to present a single number and its movement in
 * a consistent, accessible tile.
 *
 * The value is one numeric KPI. Label/value text that is not a metric goes to
 * `DetailFactsTable` with a `facts` schema, a categorical label to `GdsBadge`, and a static
 * measurement within a known range to `GdsMeter`. The card has no empty or loading state; omit it
 * when there is no value. Selection rules: COMPONENTS_AND_PATTERNS.md, "Component Selection Rules".
 */
export function MetricCard({ label, value, labelOrder, description, trend, icon, footer }: MetricCardProps) {
  const labelId = useId();
  return (
    <Card withBorder padding="card-padding-loose" role="group" aria-labelledby={labelId}>
      <Stack gap="stack-gap">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap="text-gap-tight">
            <GdsStatFigureContent labelId={labelId} label={label} value={value} labelOrder={labelOrder} />
          </Stack>
          {icon ? (
            <ThemeIcon variant="light" size="xl" radius="var(--gds-radius-badge)" aria-hidden>
              {icon}
            </ThemeIcon>
          ) : null}
        </Group>

        {(description || trend) ? (
          <Group justify="space-between" align="center" gap="inline-gap-tight">
            {description ? (
              <Text size="sm" c="dimmed" flex={1}>
                {description}
              </Text>
            ) : (
              <span />
            )}
            {trend ? (
              <Badge
                variant="filled"
                style={{
                  background: `var(--gds-badge-soft-${trendLane[trend.tone ?? 'neutral']})`,
                  color: `var(--gds-badge-soft-${trendLane[trend.tone ?? 'neutral']}-fg)`,
                }}
              >
                {trend.label}
              </Badge>
            ) : null}
          </Group>
        ) : null}

        {footer}
      </Stack>
    </Card>
  );
}
