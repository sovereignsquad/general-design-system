import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdvancedDataTable } from './AdvancedDataTable.client';
import { GdsDataTable, createGdsTableAdapter } from './GdsDataTable.client';
import { SimpleDataTable } from './SimpleDataTable';
import { tableCellText } from './table-cell';

const show = (node: ReactElement) => render(<MantineProvider>{node}</MantineProvider>).container;
const rows = [
  { id: 'b', name: <strong>Bravo</strong>, tags: [<i key="x">one</i>, 'two'], when: new Date(0), done: false },
  { id: 'a', name: <strong>Alpha</strong>, tags: ['x', 'y'], when: null, done: true },
];

afterEach(() => vi.restoreAllMocks());

describe('table cells without a renderer (#1326)', () => {
  it('SimpleDataTable shows an element as it is and any other value as text', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = show(
      <SimpleDataTable
        columns={['name', 'tags', 'when', 'done'].map((key) => ({ key, header: key }))}
        rows={rows}
        getRowKey={(row) => row.id}
      />,
    );
    expect(screen.getByText('Bravo').tagName).toBe('STRONG');
    const cells = [...container.querySelectorAll('td')].map((cell) => cell.textContent);
    expect(cells).toEqual(['Bravo', 'onetwo', String(new Date(0)), 'false', 'Alpha', 'x,y', '', 'true']);
    expect(error).not.toHaveBeenCalled();
  });

  it('AdvancedDataTable shows, sorts and lists elements by their text', () => {
    const container = show(
      <AdvancedDataTable columns={[{ key: 'name', label: 'Name', sortable: true }, { key: 'tags', label: 'Tags' }]} rows={rows} rowId={(row) => row.id} sortBy="name" sortDirection="asc" />,
    );
    expect(container.textContent).not.toContain('[object');
    expect([...container.querySelectorAll('td strong')].map((node) => node.textContent)).toEqual(['Alpha', 'Bravo']);
    expect(screen.getByRole('heading', { name: 'Bravo' })).toBeInTheDocument();
  });

  it('GdsDataTable shows, searches and lists elements by their text', async () => {
    const columns = [{ key: 'name', label: 'Name' }, { key: 'tags', label: 'Tags' }];
    const container = show(
      <GdsDataTable columns={columns} rowId={(row) => row.id} adapter={createGdsTableAdapter(rows, columns)} initialQuery={{ search: 'brav' }} />,
    );
    expect(await screen.findByRole('heading', { name: 'Bravo' })).toBeInTheDocument();
    expect(container.querySelector('td strong')).toHaveTextContent('Bravo');
    expect(container.textContent).not.toMatch(/\[object|Alpha/);
  });

  it('reads the text of nested children', () => {
    expect(tableCellText(<p>Total <b>{3}</b></p>)).toBe('Total 3');
    expect(tableCellText(undefined)).toBe('');
  });
});
