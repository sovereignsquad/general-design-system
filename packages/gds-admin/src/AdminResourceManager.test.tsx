import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGdsVocabularyPack, GdsIcons } from '@sovereignsquad/gds-core';
import { renderWithGds } from '../../../test-utils/render';
import { AdminResourceCard, AdminResourceGrid, AdminResourceManager, type AdminResourceAction, type AdminResourceRecord } from './AdminResourceManager';

const record: AdminResourceRecord = { id: 'setup', title: 'Studio setup' };

const actions: AdminResourceAction<AdminResourceRecord>[] = [
  { id: 'edit', label: 'Edit Setup', kind: 'secondary' },
  { id: 'duplicate', label: 'Duplicate', kind: 'secondary' },
  { id: 'toggle-active', label: 'Archive / Unarchive', kind: 'danger' },
  { id: 'stats', label: 'Stats', kind: 'icon' },
  { id: 'qr', label: 'QR', kind: 'icon' },
];

const glyph = (name: string) => screen.getByRole('button', { name }).querySelector('svg')?.innerHTML;

function iconMarkup(Icon: (typeof GdsIcons)[keyof typeof GdsIcons]) {
  const { container, unmount } = renderWithGds(<Icon size="1rem" stroke={1.75} />);
  const markup = container.querySelector('svg')?.innerHTML;
  unmount();
  return markup;
}

describe('AdminResourceCard actions', () => {
  let error: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    error = vi.spyOn(console, 'error');
  });
  afterEach(() => {
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('shows and announces the caller labels and forwards ids', () => {
    const { container } = renderWithGds(<AdminResourceCard record={record} actions={actions} />);

    for (const label of ['Edit Setup', 'Duplicate', 'Archive / Unarchive']) {
      const button = screen.getByRole('button', { name: label });
      expect(button).toHaveTextContent(label);
      expect(button).toHaveAttribute('aria-label', label);
    }
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stats' })).toHaveAttribute('data-gds-action-id', 'stats');
    expect(screen.getByRole('button', { name: 'QR' })).toHaveAttribute('data-gds-action-id', 'qr');
    expect(container.querySelector('#toggle-active')).toBeNull();
  });

  it('shows the caller label on the primary action and calls it with the record', async () => {
    const onSelect = vi.fn();
    renderWithGds(<AdminResourceCard record={record} actions={[{ id: 'open', label: 'Open setup', kind: 'primary', onSelect }]} />);

    await userEvent.click(screen.getByRole('button', { name: 'Open setup' }));
    expect(onSelect).toHaveBeenCalledWith(record);
  });

  it('keeps the kind-based glyphs when semanticAction is omitted', () => {
    renderWithGds(<AdminResourceCard record={record} actions={actions} />);

    expect(glyph('Edit Setup')).toBe(iconMarkup(GdsIcons.Edit));
    expect(glyph('Archive / Unarchive')).toBe(iconMarkup(GdsIcons.Delete));
    expect(glyph('Stats')).toBe(iconMarkup(GdsIcons.Settings));
  });

  it('selects the glyph from semanticAction', () => {
    renderWithGds(
      <AdminResourceCard
        record={record}
        actions={[
          { id: 'open', label: 'Duplicate setup', kind: 'primary', semanticAction: 'duplicate' },
          { id: 'restore', label: 'Bring back', kind: 'danger', semanticAction: 'restore' },
          { id: 'stats', label: 'Stats', kind: 'icon', semanticAction: 'analytics' },
        ]}
      />,
    );

    expect(glyph('Duplicate setup')).toBe(iconMarkup(GdsIcons.Duplicate));
    expect(glyph('Bring back')).toBe(iconMarkup(GdsIcons.Restore));
    expect(glyph('Stats')).toBe(iconMarkup(GdsIcons.Analytics));
  });

  it('forwards vocabulary packs through the manager, grid and card', () => {
    const packs = [createGdsVocabularyPack('camera', { archive: { defaultMessage: 'Archive', icon: GdsIcons.Inbox } })];
    const archive: AdminResourceAction<AdminResourceRecord>[] = [{ id: 'a', label: 'Archive setup', kind: 'secondary', semanticAction: 'camera:archive' }];

    renderWithGds(
      <>
        <AdminResourceManager records={[record]} actions={archive} vocabularyPacks={packs} />
        <AdminResourceGrid records={[record]} actions={archive} vocabularyPacks={packs} />
        <AdminResourceCard record={record} actions={archive} vocabularyPacks={packs} />
      </>,
    );

    expect(screen.getAllByRole('button', { name: 'Archive setup' })).toHaveLength(3);
  });

  it('forwards statusTone and statusWrapper from the record', () => {
    const { container } = renderWithGds(
      <AdminResourceGrid
        records={[
          { ...record, status: 'Active', statusTone: 'success' },
          { id: 'plain', title: 'Plain', status: 'Parked', statusWrapper: 'none' },
        ]}
      />,
    );

    expect(container.querySelectorAll('.mantine-Badge-root')).toHaveLength(1);
    expect(container.querySelector('[data-gds-status-tone="success"]')).toHaveTextContent('Active');
    expect(screen.getByText('Parked')).toBeInTheDocument();
  });
});
