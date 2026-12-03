import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { DocsShell } from './DocsShell';
import { DocsPageShell } from './DocsPageShell';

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

describe('DocsShell documentTitleSuffix', () => {
  it('titles the document after the page inside a shell that sets a suffix, and restores it on unmount', () => {
    document.title = 'Before';
    const { unmount } = renderWithGds(
      <DocsShell brand="GDS" documentTitleSuffix="General Design System">
        <DocsPageShell title="Install">body</DocsPageShell>
      </DocsShell>,
    );
    expect(document.title).toBe('Install · General Design System');
    unmount();
    expect(document.title).toBe('Before');
  });

  it('uses the suffix alone for a page titled the same as the suffix', () => {
    renderWithGds(
      <DocsShell brand="GDS" documentTitleSuffix="General Design System">
        <DocsPageShell title="General Design System">body</DocsPageShell>
      </DocsShell>,
    );
    expect(document.title).toBe('General Design System');
  });

  it('leaves the document title alone without a suffix', () => {
    document.title = 'Untouched';
    renderWithGds(
      <DocsShell brand="GDS">
        <DocsPageShell title="Install">body</DocsPageShell>
      </DocsShell>,
    );
    expect(document.title).toBe('Untouched');
  });
});

describe('DocsPageShell actions', () => {
  it('renders up to three links as buttons, the first one filled', () => {
    renderWithGds(
      <DocsPageShell
        title="Home"
        actions={[
          { label: 'Install', href: '/install' },
          { label: 'Components', href: '/components' },
        ]}
      >
        body
      </DocsPageShell>,
    );
    const install = screen.getByRole('link', { name: 'Install' });
    const components = screen.getByRole('link', { name: 'Components' });
    expect(install).toHaveAttribute('href', '/install');
    expect(components).toHaveAttribute('href', '/components');
    // The theme's default variant (filled) carries no data-variant; the secondary action is 'default'.
    expect(install.getAttribute('data-variant') ?? 'filled').toBe('filled');
    expect(components).toHaveAttribute('data-variant', 'default');
  });

  it('renders no action row without actions', () => {
    renderWithGds(<DocsPageShell title="Plain">body</DocsPageShell>);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});
