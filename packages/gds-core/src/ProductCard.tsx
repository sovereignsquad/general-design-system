import type { ReactNode } from 'react';
import { Badge, Card, Group, Menu, Stack, Text, ThemeIcon, ActionIcon, MenuDropdown, MenuItem, MenuTarget } from '@mantine/core';
import { GdsIcons } from './icons';
import { resolveGdsCardContract, type GdsCardDensity, type GdsCardSize, type GdsCardVariant } from './CardContracts';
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
  title: string;
  description?: ReactNode;
  /** Optional media rendered at the top of the card. */
  media?: ReactNode;
  /** Optional leading icon shown in a theme-icon badge. */
  icon?: ReactNode;
  /** Status indicator; strings render as a light badge, otherwise rendered as-is. */
  status?: ReactNode;
  /** Label/value pairs listed in the card body. */
  metadata?: ProductCardMetaItem[];
  /** Primary action rendered in the card footer. */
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
 * into an overflow menu. Padding, gap, and title level come from the card contract.
 */
export function ProductCard({
  title,
  description,
  media,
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

  return (
    <Card withBorder padding={contract.padding} {...contract.dataAttributes}>
      <Stack gap={contract.gap}>
        {media}

        <Group justify="space-between" align="flex-start" data-gds-card-header="">
          {/* Status and menu keep their size; when they leave the title less than this, they take a row of their own. */}
          <Group align="flex-start" gap="inline-gap-tight" wrap="nowrap" flex={1} miw="55%">
            {icon ? (
              <ThemeIcon variant="light" size="xl" radius="var(--gds-radius-badge)" aria-hidden>
                {icon}
              </ThemeIcon>
            ) : null}
            <Stack gap="text-gap-tight" miw={0}>
              <GdsTitle order={contract.titleOrder}>{title}</GdsTitle>
              {description ? (
                <Text size="sm" c="dimmed" lineClamp={contract.descriptionClamp}>
                  {description}
                </Text>
              ) : null}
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

        {primaryAction ? <Group justify="space-between" data-gds-primary-action-slot="">{primaryAction}</Group> : null}
        {footer}
      </Stack>
    </Card>
  );
}
