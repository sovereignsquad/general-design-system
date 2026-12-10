import type { ReactNode } from 'react';
import { Badge, Group, Stack } from '@mantine/core';
import { GdsRemovableTag } from './GdsRemovableTag';

/** A removable active-filter chip shown in the toolbar's filter summary row. */
export interface DataToolbarFilterChip {
  label: string;
  /** When provided, the chip renders a remove affordance that calls this. */
  onRemove?: () => void;
}

/** Props for {@link DataToolbar}; each `*Slot`/`*Action` is a caller-supplied control placed into the toolbar layout. */
export interface DataToolbarProps {
  /** Search control, left-aligned. */
  searchSlot?: ReactNode;
  /** Filter control, left-aligned after search. */
  filterSlot?: ReactNode;
  /** Sort control, left-aligned after filters. */
  sortSlot?: ReactNode;
  /** Reset control, right-aligned. */
  resetAction?: ReactNode;
  /** Primary create control, right-aligned. */
  createAction?: ReactNode;
  /** Active filters rendered as removable chips below the controls. */
  activeFilters?: DataToolbarFilterChip[];
}

/**
 * Governed data-table toolbar: arranges search/filter/sort controls and
 * reset/create actions on one row, with an optional row of removable active-filter
 * chips beneath. Controls themselves are passed in as slots.
 */
export function DataToolbar({
  searchSlot,
  filterSlot,
  sortSlot,
  resetAction,
  createAction,
  activeFilters = [],
}: DataToolbarProps) {
  return (
    <Stack gap="stack-gap-tight">
      <Group justify="space-between" align="flex-start" gap="inline-gap-tight">
        <Group flex={1} align="flex-start" gap="inline-gap-tight">
          {searchSlot}
          {filterSlot}
          {sortSlot}
        </Group>
        <Group gap="inline-gap-tight">
          {resetAction}
          {createAction}
        </Group>
      </Group>

      {activeFilters.length ? (
        <Group gap="inline-gap-xtight">
          {activeFilters.map((filter) =>
            filter.onRemove ? (
              <GdsRemovableTag
                key={filter.label}
                label={filter.label}
                onRemove={filter.onRemove}
                removeLabel={`Remove ${filter.label} filter`}
              />
            ) : (
              <Badge key={filter.label} variant="light">
                {filter.label}
              </Badge>
            ),
          )}
        </Group>
      ) : null}
    </Stack>
  );
}
