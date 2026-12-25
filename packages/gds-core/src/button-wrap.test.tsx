import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { renderWithGds } from '../../../test-utils/render';
import { SemanticButton } from './SemanticButton';

describe('SemanticButton wrap', () => {
  it('marks the button only when asked, feedback states included', () => {
    renderWithGds(
      <>
        <SemanticButton action="save" wrap feedbackState="success" data-testid="wrapped" data-gds-fixed-tone />
        <SemanticButton action="cancel" data-testid="plain" />
      </>,
    );
    expect(screen.getByTestId('wrapped')).toHaveAttribute('data-gds-button-wrap');
    expect(screen.getByTestId('wrapped')).toHaveAttribute('data-gds-fixed-tone');
    expect(screen.getByTestId('plain')).not.toHaveAttribute('data-gds-button-wrap');
  });

  it('marks the server render, before the translated label mounts', () => {
    expect(renderToString(<MantineProvider><SemanticButton action="save" wrap /></MantineProvider>)).toContain('data-gds-button-wrap');
  });
});
