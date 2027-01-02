import type { ReactElement, ReactNode } from 'react';
import { cloneElement, isValidElement } from 'react';
import { AspectRatio, Badge, Box, Card, Group, Skeleton, Stack, Text } from '@mantine/core';
import { GdsGeneratedThumbnail } from './GdsGeneratedThumbnail';
import { resolveGdsCardContract, type GdsCardDensity, type GdsCardSize, type GdsCardVariant } from './CardContracts';
import { GdsTitle } from './GdsExampleScope.client';

/** Availability state of a food item; drives the status badge and whether the primary action is disabled. */
export type FoodCardAvailabilityState = 'available' | 'preorder' | 'limited' | 'sold-out' | 'coming-soon';
/** Aspect ratio of the card's media area. */
export type FoodCardMediaRatio = 'square' | 'dish' | 'landscape';

/** A small labelled marker badge (e.g. dietary tag) shown above the food card body. */
export interface FoodCardMarker {
  id: string;
  label: string;
  /** Badge color intent. Defaults to `'default'`. */
  tone?: 'default' | 'positive' | 'warning' | 'muted';
}

/** A labelled metadata row (with optional icon) shown in the food card footer. */
export interface FoodCardMetadata {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
}

/** Props for {@link PublicFoodCard}. */
export interface PublicFoodCardProps {
  title: ReactNode;
  description?: ReactNode;
  /** Media node; a placeholder icon is shown when omitted. */
  image?: ReactNode;
  /** Stable identity seeding the generated picture. Defaults to a text `title`. */
  mediaSeed?: string;
  imageAlt?: string;
  price?: ReactNode;
  priceNote?: ReactNode;
  state: FoodCardAvailabilityState;
  helperText?: ReactNode;
  /** Pickup detail rendered as a labelled row. */
  pickupNote?: ReactNode;
  /** Freshness detail rendered as a labelled row. */
  freshnessNote?: ReactNode;
  markers?: FoodCardMarker[];
  metadata?: FoodCardMetadata[];
  /** Primary CTA; auto-disabled when the item is sold-out/coming-soon or the card is disabled. */
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  /** Short quantity/stock hint shown alongside the markers. */
  quantityHint?: ReactNode;
  mediaRatio?: FoodCardMediaRatio;
  size?: GdsCardSize;
  density?: GdsCardDensity;
  variant?: GdsCardVariant;
  /** Render the skeleton loading state. */
  loading?: boolean;
  disabled?: boolean;
}

const ratioMap: Record<FoodCardMediaRatio, number> = {
  square: 1,
  dish: 4 / 3,
  landscape: 16 / 9,
};

const stateConfig: Record<FoodCardAvailabilityState, { label: string; color: string }> = {
  available: { label: 'Available', color: 'teal' },
  preorder: { label: 'Preorder', color: 'violet' },
  limited: { label: 'Limited batch', color: 'yellow' },
  'sold-out': { label: 'Sold out', color: 'red' },
  'coming-soon': { label: 'Coming soon', color: 'gray' },
};

const markerToneMap: Record<NonNullable<FoodCardMarker['tone']>, string> = {
  default: 'gray',
  positive: 'teal',
  warning: 'orange',
  muted: 'dark',
};

function enhanceAction(action: ReactNode, disabled: boolean) {
  if (!isValidElement(action)) {
    return action;
  }

  return cloneElement(action as ReactElement<Record<string, unknown>>, {
    disabled: disabled || Boolean((action.props as { disabled?: boolean }).disabled),
    'aria-disabled': disabled || undefined,
  });
}

/**
 * Fallback when no image is supplied: deterministic branded art from the card's identity
 * (same seed, same composition every render), themed by the active preset.
 *
 * badges="none": title renders directly below, avoids duplicate text.
 */
function FoodImageFallback({ mediaRatio, seed, label }: { mediaRatio: FoodCardMediaRatio; seed: string; label: string }) {
  return (
    <GdsGeneratedThumbnail
      seed={seed}
      categories={[{ key: 'food', label, icon: 'Gallery' }]}
      aspectRatio={mediaRatio === 'square' ? '1:1' : mediaRatio === 'landscape' ? '16:9' : '4:3'}
      badges="none"
    />
  );
}

function LoadingFoodCard({ mediaRatio, size, density, variant }: { mediaRatio: FoodCardMediaRatio; size: GdsCardSize; density: GdsCardDensity; variant: GdsCardVariant }) {
  const contract = resolveGdsCardContract({ size, density, variant });

  return (
    <Card withBorder padding={contract.padding} {...contract.dataAttributes}>
      <Stack gap={contract.gap}>
        <AspectRatio ratio={ratioMap[mediaRatio]}>
          <Skeleton radius="var(--gds-radius-image)" />
        </AspectRatio>
        <Stack gap="stack-gap-xtight">
          <Skeleton height={20} radius="var(--gds-radius-sm)" width="72%" />
          <Skeleton height={14} radius="var(--gds-radius-sm)" width="96%" />
          <Skeleton height={14} radius="var(--gds-radius-sm)" width="78%" />
        </Stack>
        <Group justify="space-between" align="center">
          <Skeleton height={18} radius="var(--gds-radius-sm)" width={96} />
          <Skeleton height={36} radius="var(--gds-radius-button)" width={112} />
        </Group>
      </Stack>
    </Card>
  );
}

/**
 * Governed public-facing food/menu card: media, availability badge, markers,
 * price, pickup/freshness details, and metadata, resolved through the shared
 * card contract. Actions are automatically disabled for sold-out/coming-soon
 * states, and a skeleton is rendered while `loading`.
 */
export function PublicFoodCard({
  title,
  description,
  image,
  mediaSeed,
  price,
  priceNote,
  state,
  helperText,
  pickupNote,
  freshnessNote,
  markers = [],
  metadata = [],
  primaryAction,
  secondaryAction,
  quantityHint,
  mediaRatio = 'dish',
  size = 'md',
  density = 'comfortable',
  variant = 'default',
  loading = false,
  disabled = false,
}: PublicFoodCardProps) {
  const contract = resolveGdsCardContract({ size, density, variant });

  if (loading) {
    return <LoadingFoodCard mediaRatio={mediaRatio} size={size} density={density} variant={variant} />;
  }

  const stateBadge = stateConfig[state];
  const isActionDisabled = disabled || state === 'sold-out' || state === 'coming-soon';
  const resolvedPrimaryAction = enhanceAction(primaryAction, isActionDisabled);
  const resolvedSecondaryAction = enhanceAction(secondaryAction, disabled);

  return (
    <Card withBorder padding={contract.padding} {...contract.dataAttributes}>
      <Stack gap={contract.gap}>
        {image ?? <FoodImageFallback mediaRatio={mediaRatio} seed={mediaSeed ?? (typeof title === 'string' ? title : 'gds-food')} label={typeof title === 'string' ? title : 'Dish'} />}

        {(markers.length > 0 || quantityHint) ? (
          <Group justify="space-between" align="center" wrap="wrap" gap="inline-gap-xtight">
            <Group gap="inline-gap-xtight" wrap="wrap">
              {markers.map((marker) => (
                <Badge key={marker.id} variant="light" color={markerToneMap[marker.tone ?? 'default']}>
                  {marker.label}
                </Badge>
              ))}
            </Group>
            {quantityHint ? (
              <Text size="xs" fw={600} c="dimmed">
                {quantityHint}
              </Text>
            ) : null}
          </Group>
        ) : null}

        <Group justify="space-between" align="flex-start" gap="inline-gap-tight" wrap="nowrap">
          <Stack gap="text-gap-tight" style={{ minWidth: 0, flex: 1 }}>
            <GdsTitle order={contract.titleOrder} lineClamp={2}>
              {title}
            </GdsTitle>
            {description ? (
              <Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>
                {description}
              </Text>
            ) : null}
          </Stack>
          <Badge variant="light" color={stateBadge.color}>
            {stateBadge.label}
          </Badge>
        </Group>

        <Group justify="space-between" align="flex-end" gap="inline-gap-tight" wrap="nowrap">
          <Stack gap="text-gap-xtight" style={{ minWidth: 0, flex: 1 }}>
            {price ? (
              <Text fw={800} size={contract.size === 'xs' || contract.size === 'sm' ? 'md' : 'lg'}>
                {price}
              </Text>
            ) : null}
            {priceNote ? (
              <Text size="xs" c="dimmed">
                {priceNote}
              </Text>
            ) : null}
            {helperText ? (
              <Text size="sm" c="dimmed">
                {helperText}
              </Text>
            ) : null}
          </Stack>
          <Box component="span" display="contents" data-gds-primary-action-slot="">{resolvedPrimaryAction}</Box>
        </Group>

        {(pickupNote || freshnessNote || metadata.length > 0) ? (
          <Stack gap="text-gap">
            {pickupNote ? (
              <Group justify="space-between" align="flex-start" gap="inline-gap-tight">
                <Text size="sm" c="dimmed">
                  Pickup
                </Text>
                <Text size="sm" fw={500} ta="right">
                  {pickupNote}
                </Text>
              </Group>
            ) : null}
            {freshnessNote ? (
              <Group justify="space-between" align="flex-start" gap="inline-gap-tight">
                <Text size="sm" c="dimmed">
                  Freshness
                </Text>
                <Text size="sm" fw={500} ta="right">
                  {freshnessNote}
                </Text>
              </Group>
            ) : null}
            {metadata.map((item) => (
              <Group key={item.id} justify="space-between" align="flex-start" gap="inline-gap-tight">
                <Group gap="inline-gap-xtight" wrap="nowrap">
                  {item.icon}
                  <Text size="sm" c="dimmed">
                    {item.label}
                  </Text>
                </Group>
              </Group>
            ))}
          </Stack>
        ) : null}

        {resolvedSecondaryAction ? <Group justify="flex-end">{resolvedSecondaryAction}</Group> : null}
      </Stack>
    </Card>
  );
}
