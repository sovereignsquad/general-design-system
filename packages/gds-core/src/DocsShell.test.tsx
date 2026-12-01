import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { DocsShell } from './DocsShell';

describe('DocsShell pageFooter', () => {
  it('renders the site footer after the page content, inside the main area', () => {
    renderWithGds(
      <DocsShell brand="GDS" pageFooter={<p>Site footer</p>}>
        <p>Page body</p>
      </DocsShell>,
    );
    const body = screen.getByText('Page body');
    const footer = screen.getByText('Site footer');
    expect(body.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(footer.closest('main')).not.toBeNull();
    expect(footer.closest('[data-gds-docs-shell-page-footer]')).not.toBeNull();
  });

  it('renders no page-footer wrapper without a pageFooter', () => {
    const { container } = renderWithGds(
      <DocsShell brand="GDS">
        <p>Page body</p>
      </DocsShell>,
    );
    expect(container.ownerDocument.querySelector('[data-gds-docs-shell-page-footer]')).toBeNull();
  });
});
