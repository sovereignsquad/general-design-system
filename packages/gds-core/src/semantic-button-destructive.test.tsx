import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { SemanticButton } from './SemanticButton';

describe('SemanticButton destructive (#1035)', () => {
  it('paints an irreversible action in the danger colour', () => {
    renderWithGds(<SemanticButton action="delete" destructive />);
    expect(screen.getByRole('button', { name: /Delete/ }).getAttribute('style')).toContain('--mantine-color-red');
  });

  it('defers to an explicit color or brandVariant', () => {
    renderWithGds(
      <>
        <SemanticButton action="delete" destructive color="gray" />
        <SemanticButton action="save" destructive brandVariant="primary" />
      </>,
    );
    expect(screen.getByRole('button', { name: /Delete/ }).getAttribute('style') ?? '').not.toContain('--mantine-color-red');
    expect(screen.getByRole('button', { name: /Save/ }).getAttribute('style') ?? '').not.toContain('--mantine-color-red');
  });

  it('is not destructive by default', () => {
    renderWithGds(<SemanticButton action="delete" />);
    expect(screen.getByRole('button', { name: /Delete/ }).getAttribute('style') ?? '').not.toContain('--mantine-color-red');
  });
});
