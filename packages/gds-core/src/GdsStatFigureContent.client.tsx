'use client';

import { useId } from 'react';
import { Box, Card, Stack, Text, Title } from '@mantine/core';
import { useGdsHeadingOrder } from './GdsExampleScope.client';
import type { GdsStatFigureProps, GdsStatFigureTone } from './GdsStatFigure.client';

const toneLane: Record<GdsStatFigureTone, 'success' | 'danger' | 'neutral'> = {
  positive: 'success',
  negative: 'danger',
  neutral: 'neutral',
};

/** Label and value of one figure, for a component that supplies its own labelled group. */
export function GdsStatFigureContent({
  label,
  value,
  labelId,
  size = 'h3',
  tone,
  labelOrder,
  appearance = 'metric',
}: GdsStatFigureProps & { labelId: string; appearance?: 'metric' | 'block' }) {
  const headingOrder = useGdsHeadingOrder(labelOrder ?? 2);
  const toned = tone
    ? {
        background: `var(--gds-badge-soft-${toneLane[tone]})`,
        color: `var(--gds-badge-soft-${toneLane[tone]}-fg)`,
        borderRadius: 'var(--gds-radius-surface)',
      }
    : undefined;
  const figure = tone ? (
    <Box component="span" display="inline-block" px="inline-gap-xtight" style={toned}>
      {value}
    </Box>
  ) : value;

  return (
    <>
      <Text
        id={labelId}
        component={labelOrder ? `h${headingOrder}` : 'p'}
        size="sm"
        c="dimmed"
        fw={appearance === 'metric' ? 600 : undefined}
      >
        {label}
      </Text>
      {appearance === 'block' ? (
        <Title order={4} size={size} renderRoot={(props) => <div {...props} />}>
          {figure}
        </Title>
      ) : (
        <Text component="div" fz={size} lh={size} style={{ fontWeight: 'var(--gds-weight-semibold)' }}>
          {figure}
        </Text>
      )}
    </>
  );
}

/** One item of the `stats` layout block: a card that is a group named by its label. */
export function GdsStatBlockCard({ label, value }: { label: string; value: string }) {
  const labelId = useId();
  return (
    <Card withBorder role="group" aria-labelledby={labelId}>
      <Stack gap="text-gap-xtight">
        <GdsStatFigureContent labelId={labelId} label={label} value={value} size="h4" appearance="block" />
      </Stack>
    </Card>
  );
}
