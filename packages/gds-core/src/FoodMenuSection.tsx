import type { ReactNode } from 'react';
import { Box, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import { EmptyState } from './EmptyState';
import { PublicFoodCard } from './PublicFoodCard';
import type { PublicFoodCardProps } from './PublicFoodCard';
import { GdsTitle } from './GdsExampleScope.client';

/** One menu item: {@link PublicFoodCard} props plus a stable `id`. */
export type FoodMenuItem = PublicFoodCardProps & { id: string };

/** A titled group of menu items, with optional description and helper note. */
export type FoodMenuCategory = {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  helperNote?: ReactNode;
  items: FoodMenuItem[];
};

/** Props for {@link FoodMenuSection}. */
export interface FoodMenuSectionProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  categories: FoodMenuCategory[];
  sectionNote?: ReactNode;
  action?: ReactNode;
  /** Node shown when no category has visible items; defaults to a built-in {@link EmptyState}. */
  emptyState?: ReactNode;
  columns?: 1 | 2 | 3 | 4;
  /** Also render categories that have no items; defaults to hiding them. */
  showEmptyCategories?: boolean;
}

/**
 * Renders a grouped food menu: a section header plus each category's items in a
 * responsive card grid. Empty categories are hidden unless `showEmptyCategories`
 * is set, and an {@link EmptyState} (or the provided `emptyState`) shows when no
 * category has visible items.
 */
export function FoodMenuSection({
  title,
  description,
  eyebrow,
  categories,
  sectionNote,
  action,
  emptyState,
  columns = 3,
  showEmptyCategories = false,
}: FoodMenuSectionProps) {
  const normalizedCategories = (categories ?? []).filter(Boolean);
  const visibleCategories = showEmptyCategories
    ? normalizedCategories
    : normalizedCategories.filter((category) => category.items.length > 0);

  if (!visibleCategories.length) {
    return emptyState ? (
      <>{emptyState}</>
    ) : (
      <EmptyState
        title="No active menu available"
        description="Publish grouped menu categories here when the current weekly or seasonal menu is ready."
      />
    );
  }

  return (
    <Box component="section" aria-label={typeof title === 'string' ? title : 'Food menu section'}>
      <Stack gap="stack-gap-xloose">
        <Group justify="space-between" align="flex-start" gap="inline-gap" wrap="wrap">
          <Stack gap="text-gap-tight">
            {eyebrow ? (
              <Text size="xs" c="dimmed" data-gds-text-role="overline">
                {eyebrow}
              </Text>
            ) : null}
            <GdsTitle order={2}>{title}</GdsTitle>
            {description ? (
              <Text size="sm" c="dimmed" maw={760}>
                {description}
              </Text>
            ) : null}
            {sectionNote ? (
              <Text size="sm" c="dimmed">
                {sectionNote}
              </Text>
            ) : null}
          </Stack>
          {action}
        </Group>

        <Stack gap="stack-gap-xloose">
          {visibleCategories.map((category) => (
            <Stack key={category.id} gap="stack-gap">
              <Stack gap="text-gap-tight">
                <GdsTitle order={3}>{category.title}</GdsTitle>
                {category.description ? (
                  <Text size="sm" c="dimmed">
                    {category.description}
                  </Text>
                ) : null}
                {category.helperNote ? (
                  <Text size="sm" c="dimmed">
                    {category.helperNote}
                  </Text>
                ) : null}
              </Stack>

              {category.items.length ? (
                <SimpleGrid cols={{ base: 1, sm: Math.min(columns, 2), lg: columns }} spacing="grid-gap-loose">
                  {category.items.map((item) => (
                    <PublicFoodCard key={item.id} {...item} />
                  ))}
                </SimpleGrid>
              ) : (
                <EmptyState
                  title="No items in this category"
                  description="This category is defined, but it does not currently have any visible dishes or bundles."
                />
              )}
            </Stack>
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}
