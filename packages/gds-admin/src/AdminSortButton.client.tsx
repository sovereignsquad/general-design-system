'use client';

import type { ReactNode } from 'react';
import { Group, UnstyledButton } from '@mantine/core';
import { GdsIcons } from '@sovereignsquad/gds-core';
import type { AdminDataTableSort } from './AdminDataTable';

/** Sort control of an AdminDataTable column header. */
export function AdminSortButton({ columnKey, header, sort, onSortChange }: {
  columnKey: string;
  header: ReactNode;
  sort?: AdminDataTableSort;
  onSortChange?: (sort: AdminDataTableSort) => void;
}) {
  const direction = sort?.key === columnKey && sort.direction === 'asc' ? 'desc' : 'asc';
  return (
    <UnstyledButton
      type="button"
      onClick={() => onSortChange?.({ key: columnKey, direction })}
      aria-label={`Sort by ${typeof header === 'string' ? header : columnKey}`}
    >
      <Group gap="text-gap-tight" wrap="nowrap">
        <span>{header}</span>
        <GdsIcons.Sort size="0.9rem" aria-hidden />
      </Group>
    </UnstyledButton>
  );
}
