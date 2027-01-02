import type { ReactNode } from 'react';
import { Badge, Card, CardSection, Group, Menu, Stack, Text, ThemeIcon, ActionIcon, MenuDropdown, MenuItem, MenuTarget } from '@mantine/core';
import { GdsIcons } from './icons';
import { resolveGdsCardContract, type GdsCardDensity, type GdsCardSize, type GdsCardVariant } from './CardContracts';
import { GeneratedMediaFallback } from './GeneratedMediaFallback';
import { GdsTitle } from './GdsExampleScope.client';

/** A label/value pair shown in the card's metadata list. */
export interface ProductCardMetaItem {
  label: string;
  value: ReactNode;
}

/** A secondary action rendered in the card's overflow menu. */
export interface ProductCardAction {
  label: string;
  onClick?: () => void;
  /** Renders the item as a link when set, instead of a button. */
  href?: string;
  color?: string;
}

/** Props for {@link ProductCard}. */
export interface ProductCardProps {
  /** Small label above `title`, such as a category. It is not part of the heading. */
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  /**
   * Optional media rendered at the top of the card. Without it a `media-top` or `media-left` card
   * shows a generated picture, and any other card has no media area.
   */
  media?: ReactNode;
  /** Stable identity seeding the generated picture. Defaults to `title`. */
  mediaSeed?: string;
  /**
   * `edge` lets the media reach the top and side edges of the card, and a picture or video fill that
   * width. `inset` (default) keeps it inside the padding of the card.
   */
  mediaFit?: 'inset' | 'edge';
  /** Optional leading icon shown in a theme-icon badge. */
  icon?: ReactNode;
  /** Status indicator; strings render as a light badge, otherwise rendered as-is. */
  status?: ReactNode;
  /** Label/value pairs listed in the card body. */
  metadata?: ProductCardMetaItem[];
  /**
   * Primary action. It stands at the bottom of the card together with `footer`, so the actions of
   * cards of equal height are level.
   */
  primaryAction?: ReactNode;
  /** Actions collapsed into an overflow ("More actions") menu. */
  secondaryActions?: ProductCardAction[];
  footer?: ReactNode;
  /** Card size token from the GDS card contract. Defaults to "md". */
  size?: GdsCardSize;
  /** Card density token from the GDS card contract. Defaults to "comfortable". */
  density?: GdsCardDensity;
  /** Card variant token from the GDS card contract. Defaults to "default". */
  variant?: GdsCardVariant;
}

/**
 * Governed product card composing media, an optional icon, title/description, a
 * status badge, a metadata list, a primary action, and secondary actions collapsed
 * into an overflow menu. Padding, gap, and title level come from the card contract. In a grid
 * (`SimpleGrid`, or alone in a `Grid.Col` or list item) the cards of a row are equally tall.
 */
export function ProductCard({
  eyebrow,
  title,
  description,
  media: suppliedMedia,
  mediaSeed,
  mediaFit = 'inset',
  icon,
  status,
  metadata = [],
  primaryAction,
  secondaryActions = [],
  footer,
  size = 'md',
  density = 'comfortable',
  variant = 'default',
}: ProductCardProps) {
  const MoreIcon = GdsIcons.Menu;
  const contract = resolveGdsCardContract({ size, density, variant });
  const media = suppliedMedia ?? (variant === 'media-top' || variant === 'media-left'
    ? <GeneratedMediaFallback seed={mediaSeed ?? title} label={title} ratio={contract.mediaRatio} />
    : undefined);

  return (
    <Card withBorder padding={contract.padding} data-gds-product-card="" {...contract.dataAttributes}>
      {media && mediaFit === 'edge' ? <CardSection data-gds-card-media="edge" mb={contract.gap}>{media}</CardSection> : null}
      <Stack gap={contract.gap} flex={1}>
        {mediaFit === 'edge' ? null : media}

        <Stack gap="text-gap-tight" data-gds-card-header="">
          <Group justify="space-between" align="flex-start">
            {/* Status and menu keep their size; when they leave the title less than this, they take a row of their own. */}
            <Group align="flex-start" gap="inline-gap-tight" wrap="nowrap" flex={1} miw="55%">
              {icon ? (
                <ThemeIcon variant="light" size="xl" radius="var(--gds-radius-badge)" aria-hidden>
                  {icon}
                </ThemeIcon>
              ) : null}
              <Stack gap="text-gap-tight" miw={0}>
                {eyebrow ? (
                  <Text component="div" size="xs" fw={700} c="dimmed">
                    {eyebrow}
                  </Text>
                ) : null}
                <GdsTitle order={contract.titleOrder}>{title}</GdsTitle>
              </Stack>
            </Group>

            <Group gap="inline-gap-xtight" align="center" wrap="nowrap" flex="none" maw="100%" ms="auto">
              {typeof status === 'string' ? (
                <Badge variant="light" miw={0} h="auto" mih="var(--badge-height)" styles={{ label: { whiteSpace: 'normal', overflowWrap: 'anywhere', textAlign: 'center' } }}>{status}</Badge>
              ) : (
                status
              )}
              {secondaryActions.length ? (
                <Menu position="bottom-end" withinPortal>
                  <MenuTarget>
                    <ActionIcon variant="subtle" size="xl" aria-label="More actions">
                      <MoreIcon size="1rem" />
                    </ActionIcon>
                  </MenuTarget>
                  <MenuDropdown>
                    {secondaryActions.map((action) =>
                      action.href ? (
                        <MenuItem key={action.label} component="a" href={action.href} color={action.color}>
                          {action.label}
                        </MenuItem>
                      ) : (
                        <MenuItem key={action.label} onClick={action.onClick} color={action.color}>
                          {action.label}
                        </MenuItem>
                      ),
                    )}
                  </MenuDropdown>
                </Menu>
              ) : null}
            </Group>
          </Group>
          {description ? (
            <Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>
              {description}
            </Text>
          ) : null}
        </Stack>

        {metadata.length ? (
          <Stack gap="text-gap">
            {metadata.map((item) => (
              <Group key={item.label} justify="space-between" gap="inline-gap-tight">
                <Text size="sm" c="dimmed">
                  {item.label}
                </Text>
                <Text component="div" size="sm" fw={500} ta="right">
                  {item.value}
                </Text>
              </Group>
            ))}
          </Stack>
        ) : null}

        {primaryAction || footer ? (
          <Stack gap={contract.gap} mt="auto" data-gds-card-footer="">
            {primaryAction ? <Group justify="space-between" data-gds-primary-action-slot="">{primaryAction}</Group> : null}
            {footer}
          </Stack>
        ) : null}
      </Stack>
    </Card>
  );
}
