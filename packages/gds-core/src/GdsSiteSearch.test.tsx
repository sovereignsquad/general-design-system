import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSearchButton, GdsSiteSearch, rankGdsSearchItems, type GdsSearchItem } from './GdsSiteSearch.client';

const items: GdsSearchItem[] = [
  { id: 'page-releases', title: 'Release notes', href: '/releases', group: 'Pages', keywords: ['changelog', 'what is new'] },
  { id: 'c-dateinput', title: 'GdsDateInput', href: '/patterns/operations#entry-forms', group: 'Components', keywords: ['date picker', 'calendar'] },
  { id: 'c-confirm', title: 'ConfirmDialog', href: '/patterns/feedback#entry-modals', group: 'Components', keywords: ['dialog', 'modal'] },
  { id: 'c-table', title: 'DataTable', href: '/patterns/data#entry-admin-data-table', group: 'Components', keywords: ['table', 'grid'] },
  { id: 'p-tables', title: 'Simple data tables', href: '/patterns/data#entry-tables', group: 'Patterns', description: 'Rows and columns with loading, empty and error states.' },
  { id: 'p-cafe', title: 'Café listing', href: '/patterns/public#entry-cafe', group: 'Patterns' },
];

describe('rankGdsSearchItems', () => {
  it('finds things by the words people type, not only by their names', () => {
    expect(rankGdsSearchItems(items, 'date picker')[0].id).toBe('c-dateinput');
    expect(rankGdsSearchItems(items, 'changelog')[0].id).toBe('page-releases');
    expect(rankGdsSearchItems(items, 'dialog')[0].id).toBe('c-confirm');
  });

  it('ranks a title match above a keyword or description match', () => {
    expect(rankGdsSearchItems(items, 'table').map((item) => item.id)).toEqual(['c-table', 'p-tables']);
  });

  it('matches a run of title words only from a word start', () => {
    const shells: GdsSearchItem[] = [
      { id: 'p-stable', title: 'Stable Shell', href: '/patterns#entry-stable-shell', group: 'Patterns' },
      { id: 'c-table', title: 'DataTable', href: '/x', group: 'Components' },
    ];
    expect(rankGdsSearchItems(shells, 'table').map((item) => item.id)).toEqual(['c-table']);
    expect(rankGdsSearchItems(shells, 'datatable')[0].id).toBe('c-table');
  });

  it('ranks an item whose keyword is the whole query above partial title matches', () => {
    const providers: GdsSearchItem[] = [
      { id: 'c-form', title: 'GdsFormProvider', href: '/a', group: 'Components' },
      { id: 'c-toast', title: 'GdsToastProvider', href: '/b', group: 'Components' },
      { id: 's-provider', title: 'Add the provider', href: '/install#add-provider', group: 'Pages', keywords: ['GdsProvider'] },
    ];
    expect(rankGdsSearchItems(providers, 'GdsProvider')[0].id).toBe('s-provider');
  });

  it('reads camelCase component names as words', () => {
    expect(rankGdsSearchItems(items, 'date input')[0].id).toBe('c-dateinput');
  });

  it('requires every word, ignores case and accents, and honours the limit', () => {
    expect(rankGdsSearchItems(items, 'data zebra')).toEqual([]);
    expect(rankGdsSearchItems(items, 'CAFE')[0].id).toBe('p-cafe');
    expect(rankGdsSearchItems(items, 'd', 2)).toHaveLength(2);
    expect(rankGdsSearchItems(items, '   ')).toEqual([]);
  });
});

describe('GdsSiteSearch', () => {
  it('moves through results with the arrow keys and opens one with Enter', async () => {
    const onNavigate = vi.fn();
    renderWithGds(<GdsSiteSearch opened onClose={() => {}} items={items} onNavigate={onNavigate} />);
    const input = await screen.findByRole('combobox');
    await userEvent.type(input, 'table');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onNavigate).toHaveBeenCalledWith(expect.objectContaining({ id: 'p-tables' }));
  });

  it('lists groups in groupOrder and moves through them in the order shown', async () => {
    const onNavigate = vi.fn();
    renderWithGds(
      <GdsSiteSearch opened onClose={() => {}} items={items} onNavigate={onNavigate} groupOrder={['Patterns', 'Components']} />,
    );
    await userEvent.type(await screen.findByRole('combobox'), 'table');
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('data-gds-search-href'))).toEqual([
      '/patterns/data#entry-tables',
      '/patterns/data#entry-admin-data-table',
    ]);
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenCalledWith(expect.objectContaining({ id: 'p-tables' }));
  });

  it('labels the close button and closes from it', async () => {
    const onClose = vi.fn();
    renderWithGds(<GdsSiteSearch opened onClose={onClose} items={items} onNavigate={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tells the reader when nothing matches and while the index loads', async () => {
    const { rerender } = renderWithGds(<GdsSiteSearch opened onClose={() => {}} items={undefined} onNavigate={() => {}} />);
    expect(await screen.findByText('Loading the search index…')).toBeInTheDocument();
    rerender(<GdsSiteSearch opened onClose={() => {}} items={items} onNavigate={() => {}} />);
    await userEvent.type(screen.getByRole('combobox'), 'zebra');
    expect(screen.getByText('No results. Try another word.')).toBeInTheDocument();
  });
});

describe('GdsSearchButton', () => {
  it('opens on click and on Ctrl+K', async () => {
    const onOpen = vi.fn();
    renderWithGds(<GdsSearchButton onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search the site (Ctrl+K)' }));
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('leaves Ctrl+K alone when shortcut is false', async () => {
    const onOpen = vi.fn();
    renderWithGds(<GdsSearchButton onOpen={onOpen} shortcut={false} />);
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(onOpen).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Search the site' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
