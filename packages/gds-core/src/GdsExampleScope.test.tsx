import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { DocsPageShell } from './DocsPageShell';
import { PageHeader } from './PageHeader';
import { ArticleShell } from './ArticleShell';
import { EditorialHero } from './EditorialHero';
import { GdsDocumentTitleProvider } from './GdsDocumentTitle.client';
import { GdsExampleScope } from './GdsExampleScope.client';
import { BoundedPreviewSurface } from './BoundedPreviewSurface';
import { PageTitle } from './Typography';

describe('GdsExampleScope', () => {
  it('keeps one h1 per page: shells inside an example title themselves with h2', () => {
    renderWithGds(
      <DocsPageShell title="Host page">
        <GdsExampleScope>
          <DocsPageShell title="Example docs page">Body</DocsPageShell>
          <PageHeader title="Example header" />
          <ArticleShell title="Example article">Body</ArticleShell>
          <EditorialHero title="Example hero" />
          <PageTitle>Example page title</PageTitle>
        </GdsExampleScope>
        <BoundedPreviewSurface>
          <PageHeader title="Example in a preview surface" />
        </BoundedPreviewSurface>
      </DocsPageShell>,
    );

    expect(screen.getAllByRole('heading', { level: 1 }).map((heading) => heading.textContent)).toEqual(['Host page']);
    for (const name of ['Example docs page', 'Example header', 'Example article', 'Example hero', 'Example page title', 'Example in a preview surface']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy();
    }
  });

  it('leaves document.title to the host page', () => {
    document.title = 'Before';
    renderWithGds(
      <GdsDocumentTitleProvider suffix="Site">
        <DocsPageShell title="Host page">
          <GdsExampleScope>
            <DocsPageShell title="Example docs page">Body</DocsPageShell>
          </GdsExampleScope>
        </DocsPageShell>
      </GdsDocumentTitleProvider>,
    );

    expect(document.title).toBe('Host page · Site');
  });
});
