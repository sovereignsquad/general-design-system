import { describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GDS_THEME_GEOMETRY_CHECKS, GdsThemeGeometryReference } from './GdsThemeGeometryReference';

describe('GdsThemeGeometryReference (#1068)', () => {
  it('declares unique check ids, each reading a --gds-* token', () => {
    const ids = GDS_THEME_GEOMETRY_CHECKS.map((check) => check.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const check of GDS_THEME_GEOMETRY_CHECKS) expect(check.token).toMatch(/^--gds-/);
  });

  it('renders one row per check with a component sample and a probe in the same cell', () => {
    const { container } = renderWithGds(<GdsThemeGeometryReference />);
    const rows = container.querySelectorAll('[data-gds-geometry-row]');
    expect([...rows].map((row) => row.getAttribute('data-gds-geometry-row'))).toEqual(GDS_THEME_GEOMETRY_CHECKS.map((check) => check.id));
    for (const row of rows) {
      expect(row.querySelector('[data-gds-geometry-probe]')).not.toBeNull();
      const sample = row.querySelector('[data-gds-geometry-sample]');
      expect(sample?.querySelector('input, [data-sample]')).not.toBeNull();
    }
  });

  it('marks itself measured and reports a declared and rendered value on every row', async () => {
    const { container } = renderWithGds(<GdsThemeGeometryReference />);
    const root = container.querySelector('[data-gds-theme-geometry-reference]');
    await waitFor(() => expect(root?.getAttribute('data-measured')).toBe('true'));
    for (const row of container.querySelectorAll('[data-gds-geometry-row]')) {
      expect(row.getAttribute('data-declared')).not.toBeNull();
      expect(row.getAttribute('data-rendered')).not.toBeNull();
      expect(['true', 'false']).toContain(row.getAttribute('data-match'));
    }
  });
});
