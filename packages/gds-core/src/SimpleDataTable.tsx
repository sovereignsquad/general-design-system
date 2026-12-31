'use client';

import type { ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { ScrollArea, Table } from '@mantine/core';
import { StateBlock } from './StateBlock';
import { tableCellContent } from './table-cell';

/** A column definition for {@link SimpleDataTable}: the row key, a header, and an optional custom cell renderer. */
export interface SimpleTableColumn<T extends Record<string, unknown>> {
  key: keyof T | string;
  header: string;
  /** Custom cell renderer. Without it a React element shows as it is and any other value as text. */
  render?: (row: T) => ReactNode;
}

/** Props for {@link SimpleDataTable}. */
export interface SimpleDataTableProps<T extends Record<string, unknown>> {
  columns: SimpleTableColumn<T>[];
  rows: T[];
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Derives a stable React key per row; defaults to the row index. */
  getRowKey?: (row: T, index: number) => React.Key;
  /** Gives a row an `id`, so a link can point at it (`#id`). Return undefined to leave a row without one. */
  getRowId?: (row: T, index: number) => string | undefined;
  /** Heading level of the loading, error and empty state titles; defaults to 4. Set it to fit the surrounding outline. */
  stateTitleOrder?: 2 | 3 | 4 | 5 | 6;
}

/**
 * Lightweight read-only table: renders `rows` against `columns` (`{ key, header,
 * render? }`) with governed loading, empty, and error states and no interactivity.
 * Use it for static tabular data (summaries, detail sub-tables); reach for
 * {@link GdsDataTable} when you need sorting, filtering, pagination, or selection.
 */
export function SimpleDataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  loading = false,
  error = null,
  emptyTitle: emptyTitleProp,
  emptyDescription: emptyDescriptionProp,
  getRowKey,
  getRowId,
  stateTitleOrder,
}: SimpleDataTableProps<T>) {
  const { t } = useGdsTranslation();
  const emptyTitle = emptyTitleProp ?? t('gds.simpleDataTable.emptyTitle', "No data available");
  const emptyDescription = emptyDescriptionProp ?? t('gds.simpleDataTable.emptyDescription', "There is no live data to show yet.");

  if (error) {
    return <StateBlock variant="error" title={t('gds.simpleDataTable.errorTitle', "Unable to load data")} description={error} compact titleOrder={stateTitleOrder} />;
  }

  if (loading) {
    return <StateBlock variant="loading" title={t('gds.simpleDataTable.loadingTitle', "Loading data")} description={t('gds.simpleDataTable.loadingDescription', "Please wait while the shared dataset is prepared.")} compact titleOrder={stateTitleOrder} />;
  }

  if (!rows.length) {
    return <StateBlock variant="empty" title={emptyTitle} description={emptyDescription} compact titleOrder={stateTitleOrder} />;
  }

  return (
    <ScrollArea>
      <Table striped highlightOnHover withTableBorder withColumnBorders>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => (
              <Table.Th key={String(column.key)}>{column.header}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row, index) => (
            <Table.Tr key={getRowKey ? getRowKey(row, index) : index} id={getRowId?.(row, index)}>
              {columns.map((column) => (
                <Table.Td key={String(column.key)}>
                  {column.render ? column.render(row) : tableCellContent(row[column.key as keyof T])}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
