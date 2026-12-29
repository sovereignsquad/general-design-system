import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { GdsDivider } from './GdsDivider';

describe('GdsDivider', () => {
  it('is a separator named by its text label', async () => {
    const { container } = renderWithGds(<GdsDivider label="or" />);
    expect(screen.getByRole('separator', { name: 'or' })).toHaveTextContent('or');
    await expectNoAxeViolations(container);
  });

  it('has no name without a label, and takes one for a label that is not text', () => {
    const { unmount } = renderWithGds(<GdsDivider />);
    expect(screen.getByRole('separator')).not.toHaveAttribute('aria-label');
    unmount();
    renderWithGds(<GdsDivider label={<b>or</b>} ariaLabel="or" />);
    expect(screen.getByRole('separator', { name: 'or' })).toBeInTheDocument();
  });
});
