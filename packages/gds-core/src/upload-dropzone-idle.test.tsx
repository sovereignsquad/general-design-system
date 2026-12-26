import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { UploadDropzone } from './UploadDropzone';

const badge = (container: HTMLElement) => container.querySelector('[data-gds-upload-state]');

describe('UploadDropzone state badge (#1206)', () => {
  it('shows none while idle', () => {
    const { container } = renderWithGds(<UploadDropzone title="Add a file" />);
    expect(badge(container)).toBeNull();
    expect(container).not.toHaveTextContent('idle');
  });

  it.each(['selected', 'upload-pending', 'upload-failed', 'too-large'] as const)('shows %s', (state) => {
    const { container } = renderWithGds(<UploadDropzone title="Add a file" state={state} />);
    expect(badge(container)).toHaveAttribute('data-gds-upload-state', state);
  });
});
