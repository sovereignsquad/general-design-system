import { describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GDS_SPACE_ROLES, GDS_SPACE_STEPS } from '@sovereignsquad/gds-theme';
import { GDS_THEME_GEOMETRY_CHECKS, GdsThemeGeometryReference } from './GdsThemeGeometryReference';

describe('GdsThemeGeometryReference (#1068)', () => {
  it('declares unique check ids, each reading a --gds-* token', () => {
    const ids = GDS_THEME_GEOMETRY_CHECKS.map((check) => check.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const check of GDS_THEME_GEOMETRY_CHECKS) expect(check.token).toMatch(/^--gds-/);
  });

  it('measures every spacing step except none and every space role (#1071, #1078)', () => {
    const ids = new Set(GDS_THEME_GEOMETRY_CHECKS.map((check) => check.id));
    for (const step of GDS_SPACE_STEPS.filter((s) => s !== 'none')) expect(ids).toContain(`space.step.${step}`);
    for (const role of GDS_SPACE_ROLES) expect(ids).toContain(`space.role.${role}`);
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
