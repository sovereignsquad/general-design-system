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
import { CardTitle, PageTitle, SectionTitle } from './Typography';
import { SectionPanel } from './SectionPanel';
import { GdsTitle, useGdsHeadingOrder } from './GdsExampleScope.client';
import { renderHook } from '@testing-library/react';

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

  it('moves every GDS heading inside an example one level down and keeps its size', () => {
    const { container } = renderWithGds(
      <>
        <GdsTitle order={2} data-testid="host-h2">Host section</GdsTitle>
        <GdsExampleScope>
          <SectionTitle>Example section</SectionTitle>
          <CardTitle>Example card</CardTitle>
          <SectionPanel title="Example panel">Body</SectionPanel>
          <GdsTitle order={3} size="h5">Explicit size</GdsTitle>
          <GdsTitle order={6}>Deepest</GdsTitle>
        </GdsExampleScope>
      </>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Host section' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Example section' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 4, name: 'Example card' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 4, name: 'Explicit size' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 6, name: 'Deepest' })).toBeTruthy();
    expect(screen.getByText('Example panel').tagName).not.toBe('H2');

    const typeVars = (el: HTMLElement) => [el.style.getPropertyValue('--title-fz'), el.style.getPropertyValue('--title-fw')];
    expect(typeVars(screen.getByRole('heading', { level: 3, name: 'Example section' }))).toEqual(typeVars(screen.getByTestId('host-h2')));
    expect(typeVars(screen.getByRole('heading', { level: 4, name: 'Explicit size' }))[0]).toBe('var(--mantine-h5-font-size)');

    const marker = container.querySelector('[data-gds-example-scope]') as HTMLElement;
    expect(marker.style.display).toBe('contents');
    expect(marker.contains(screen.getByText('Example section'))).toBe(true);
  });

  it('reports the rendered heading level', () => {
    expect(renderHook(() => useGdsHeadingOrder(2)).result.current).toBe(2);
    expect(renderHook(() => useGdsHeadingOrder(2), { wrapper: GdsExampleScope }).result.current).toBe(3);
    expect(renderHook(() => useGdsHeadingOrder(6), { wrapper: GdsExampleScope }).result.current).toBe(6);
  });
});
