import type { ReactElement } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { EditorialHero } from './EditorialHero';
import { GdsGeneratedThumbnail } from './GdsGeneratedThumbnail';
import { ListingCard } from './ListingCard';
import { MediaCard } from './MediaCard';
import { MediaPreviewCard } from './MediaPreviewCard';
import { MediaWithFallback } from './MediaWithFallback';
import { ProductCard } from './ProductCard';
import { PublicFoodCard } from './PublicFoodCard';
import { PublicProductCard } from './PublicProductCard';

const pictureOf = (container: HTMLElement) => container.querySelector('[data-gds-generated-thumbnail]');

/** What the seed decides: where the motif stands. */
function motif(ui: ReactElement) {
  const { container, unmount } = renderWithGds(ui);
  const transform = pictureOf(container)?.querySelector('g')?.getAttribute('transform')?.replace(/translate\([^)]*\) /, '').replace(/scale.*/, '');
  unmount();
  return transform;
}
const seeded = (seed: string) => motif(<GdsGeneratedThumbnail seed={seed} categories={[{ key: 'x', label: 'x', icon: 'Gallery' }]} badges="none" />);

const LISTING = { title: 'Pool', primaryAction: <button type="button">Open</button> };

describe('a media slot without media draws a generated picture (issue 714)', () => {
  it.each<[string, ReactElement, string]>([
    ['ListingCard, mediaSeed', <ListingCard key="1" {...LISTING} mediaSeed="a" href="/b" imageAlt="c" />, 'a'],
    ['ListingCard, href', <ListingCard key="2" {...LISTING} href="/b" imageAlt="c" />, '/b'],
    ['ListingCard, imageAlt', <ListingCard key="3" {...LISTING} imageAlt="c" />, 'c'],
    ['ListingCard, title', <ListingCard key="4" {...LISTING} />, 'Pool'],
    ['ListingCard, title that is not text', <ListingCard key="5" {...LISTING} title={<em>Pool</em>} />, 'gds-listing'],
    ['MediaWithFallback, fallbackSeed', <MediaWithFallback key="6" alt="c" fallbackLabel="b" fallbackSeed="a" />, 'a'],
    ['MediaWithFallback, fallbackLabel', <MediaWithFallback key="7" alt="c" fallbackLabel="b" />, 'b'],
    ['MediaWithFallback, alt', <MediaWithFallback key="8" alt="c" />, 'c'],
    ['MediaWithFallback, empty alt', <MediaWithFallback key="9" alt="" />, ''],
    ['MediaCard, mediaSeed', <MediaCard key="10" title="Pool" mediaSeed="a" />, 'a'],
    ['MediaCard, title', <MediaCard key="11" title="Pool" />, 'Pool'],
    ['MediaPreviewCard, mediaSeed', <MediaPreviewCard key="12" title="Pool" alt="c" mediaSeed="a" />, 'a'],
    ['MediaPreviewCard, title', <MediaPreviewCard key="13" title="Pool" alt="c" />, 'Pool'],
    ['MediaPreviewCard, title that is not text', <MediaPreviewCard key="14" title={<em>Pool</em>} alt="c" />, 'c'],
    ['ProductCard media-top', <ProductCard key="15" title="Pool" variant="media-top" mediaSeed="a" />, 'a'],
    ['ProductCard media-left', <ProductCard key="16" title="Pool" variant="media-left" />, 'Pool'],
    ['PublicProductCard, mediaSeed', <PublicProductCard key="17" title="Pool" primaryAction="add" mediaSeed="a" />, 'a'],
    ['PublicProductCard, title', <PublicProductCard key="18" title="Pool" primaryAction="add" />, 'Pool'],
    ['PublicFoodCard, mediaSeed', <PublicFoodCard state="available" key="19" title="Soup" mediaSeed="a" />, 'a'],
    ['PublicFoodCard, title', <PublicFoodCard state="available" key="20" title="Soup" />, 'Soup'],
    ['PublicFoodCard, title that is not text', <PublicFoodCard state="available" key="21" title={<em>Soup</em>} />, 'gds-food'],
    ['EditorialHero, mediaSeed', <EditorialHero key="22" title="Hero" mediaAlt="c" mediaSeed="a" />, 'a'],
    ['EditorialHero, mediaAlt', <EditorialHero key="23" title="Hero" mediaAlt="c" />, 'c'],
    ['EditorialHero, title', <EditorialHero key="24" title="Hero" />, 'Hero'],
  ])('%s', (_name, ui, seed) => {
    expect(motif(ui)).toBe(seeded(seed));
  });

  it('asks the network for nothing', () => {
    const { container } = renderWithGds(<><MediaCard title="a" /><MediaWithFallback alt="b" /><MediaPreviewCard title="c" alt="c" /><ProductCard title="d" variant="media-top" /></>);
    expect(container.querySelectorAll('[data-gds-generated-thumbnail]')).toHaveLength(4);
    expect(container.querySelector('img')).toBeNull();
  });

  it('renders supplied media alone', () => {
    const photo = <img src="/a.jpg" alt="Photo" />;
    for (const ui of [<MediaCard key="a" title="a" image={photo} />, <ProductCard key="b" title="b" variant="media-top" media={photo} />, <PublicFoodCard state="available" key="c" title="c" image={photo} />]) {
      const { container, unmount } = renderWithGds(ui);
      expect(pictureOf(container)).toBeNull();
      expect(screen.getByAltText('Photo')).toBeInTheDocument();
      unmount();
    }
  });

  it('leaves a ProductCard without a media variant without a media area', () => {
    for (const variant of ['default', 'compact'] as const) {
      const { container, unmount } = renderWithGds(<ProductCard title="Plan" variant={variant} />);
      expect(pictureOf(container)).toBeNull();
      unmount();
    }
  });
});

describe('MediaWithFallback fallback', () => {
  it('takes over when the picture fails, named as the picture was', () => {
    renderWithGds(<MediaWithFallback src="/broken.jpg" alt="Pool hall" />);
    fireEvent.error(screen.getByAltText('Pool hall'));
    expect(pictureOf(screen.getByRole('img', { name: 'Pool hall' }))).not.toBeNull();
  });

  it('is decorative with an empty alt, named by fallbackLabel, and replaced by fallback', () => {
    const plain = renderWithGds(<MediaWithFallback alt="" />);
    expect(screen.queryByRole('img')).toBeNull();
    plain.unmount();
    const named = renderWithGds(<MediaWithFallback alt="" fallbackLabel="Bright Kids" />);
    expect(screen.getByRole('img', { name: 'Bright Kids' })).toBeInTheDocument();
    named.unmount();
    const own = renderWithGds(<MediaWithFallback alt="x" fallback={<p>Own</p>} />);
    expect(screen.getByText('Own')).toBeInTheDocument();
    expect(pictureOf(own.container)).toBeNull();
  });
});

describe('MediaPreviewCard without media', () => {
  it('says so over the picture', () => {
    const { container } = renderWithGds(<MediaPreviewCard title="Pool" alt="Pool" />);
    expect(container.querySelector('[data-gds-media-missing]')).toHaveTextContent('No media');
  });

  it('keeps its loading, error and hidden states', () => {
    for (const [props, text] of [[{ state: 'loading' }, 'Loading preview'], [{ state: 'error' }, 'Preview unavailable'], [{ hideWhenNoMedia: true }, null]] as const) {
      const { container, unmount } = renderWithGds(<MediaPreviewCard title="Pool" alt="Pool" {...props} />);
      expect(pictureOf(container)).toBeNull();
      if (text) expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
  });
});
