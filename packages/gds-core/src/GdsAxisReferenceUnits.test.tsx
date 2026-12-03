import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsDensitySpacingSystemReference } from './GdsDensitySpacingSystemReference';
import { GdsTypographySystemReference } from './GdsTypographySystemReference';

describe('axis references show lengths in px', () => {
  it('prints spacing steps in px and keeps the token expression as the title', () => {
    renderWithGds(<GdsDensitySpacingSystemReference />);
    const xs = screen.getByText('10px');
    expect(xs.closest('[title]')?.getAttribute('title')).toBe('calc(0.625rem * var(--mantine-scale))');
    expect(screen.queryByText(/var\(--mantine-scale\)/)).toBeNull();
  });

  it('prints text sizes in px', () => {
    renderWithGds(<GdsTypographySystemReference />);
    expect(screen.getAllByText('16px').length).toBeGreaterThan(0);
    expect(screen.queryByText(/var\(--mantine-scale\)/)).toBeNull();
  });
});
