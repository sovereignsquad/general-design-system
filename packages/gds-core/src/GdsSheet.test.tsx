import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSheet } from './OverlayManager.client';

const contentOf = () => screen.getByRole('dialog');

describe('GdsSheet top radius (#1019)', () => {
  it('rounds the top corners of a bottom sheet from --gds-layout-sheet-top-radius', async () => {
    renderWithGds(<GdsSheet opened onClose={() => {}} title="Filters">Body</GdsSheet>);
    const style = (await screen.findByRole('dialog')).getAttribute('style') ?? '';
    expect(style).toContain('border-top-left-radius: var(--gds-layout-sheet-top-radius)');
    expect(style).toContain('border-top-right-radius: var(--gds-layout-sheet-top-radius)');
  });

  it('leaves a sheet anchored elsewhere, and an explicit content radius, alone', async () => {
    renderWithGds(
      <GdsSheet opened onClose={() => {}} title="Side" position="right">Body</GdsSheet>,
    );
    expect((await screen.findByRole('dialog')).getAttribute('style') ?? '').not.toContain('--gds-layout-sheet-top-radius');
  });

  it('lets styles.content override the token', async () => {
    renderWithGds(
      <GdsSheet opened onClose={() => {}} title="Custom" styles={{ content: { borderTopLeftRadius: 0 } }}>Body</GdsSheet>,
    );
    const style = contentOf().getAttribute('style') ?? '';
    expect(style).toContain('border-top-left-radius: 0');
  });
});
