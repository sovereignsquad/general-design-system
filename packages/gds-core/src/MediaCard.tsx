import type { ReactNode } from 'react';
import { ActionIcon, Badge, Card, Group, Stack, Text, CardSection } from '@mantine/core';
import { GdsIcons } from './icons';
import { resolveGdsCardContract, type GdsCardDensity, type GdsCardSize, type GdsCardVariant } from './CardContracts';
import { GeneratedMediaFallback } from './GeneratedMediaFallback';
import { GdsTitle } from './GdsExampleScope.client';

/** An icon action rendered in the media card's action row; `label` is used as the accessible name. */
export interface MediaCardAction {
  label: string;
  onClick?: () => void;
}

/** Props for {@link MediaCard}. */
export interface MediaCardProps {
  title: string;
  /** Media node rendered in the top card section. Without one a generated picture stands there. */
  image?: ReactNode;
  /** Stable identity seeding the generated picture. Defaults to `title`. */
  mediaSeed?: string;
  description?: ReactNode;
  /** Status badge shown beside the title. */
  status?: string;
  /** Content overlaid on the media, anchored top-right. */
  overlay?: ReactNode;
  actions?: MediaCardAction[];
  size?: GdsCardSize;
  density?: GdsCardDensity;
  variant?: GdsCardVariant;
}

/**
 * Media-forward card with a full-bleed media section on top, an optional overlay,
 * then a title/description block, status badge, and a row of icon actions. Padding,
 * gaps, and title level derive from the resolved card contract.
 */
export function MediaCard({
  title,
  image,
  mediaSeed,
  description,
  status,
  overlay,
  actions = [],
  size = 'md',
  density = 'comfortable',
  variant = 'media-top',
}: MediaCardProps) {
  const EyeIcon = GdsIcons.Eye;
  const contract = resolveGdsCardContract({ size, density, variant });

  return (
    <Card withBorder padding={contract.padding} {...contract.dataAttributes}>
      <CardSection pos="relative">
        {image ?? <GeneratedMediaFallback seed={mediaSeed ?? title} label={title} ratio={contract.mediaRatio} />}
        {overlay ? (
          <div style={{ position: 'absolute', inset: 12, display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start' }}>
            {overlay}
          </div>
        ) : null}
      </CardSection>
      <Stack gap={contract.gap} mt={contract.gap}>
        <Group justify="space-between" align="flex-start">
          <Stack gap="text-gap-tight">
            <GdsTitle order={contract.titleOrder}>{title}</GdsTitle>
            {description ? (
              <Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>
                {description}
              </Text>
            ) : null}
          </Stack>
          {status ? <Badge variant="light">{status}</Badge> : null}
        </Group>

        {actions.length ? (
          <Group justify="flex-end" gap="inline-gap-xtight">
            {actions.map((action) => (
              <ActionIcon key={action.label} variant="light" aria-label={action.label} onClick={action.onClick}>
                <EyeIcon size="1rem" />
              </ActionIcon>
            ))}
          </Group>
        ) : null}
      </Stack>
    </Card>
  );
}
