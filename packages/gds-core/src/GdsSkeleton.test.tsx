import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsSkeleton } from './GdsSkeleton';

function preferReducedMotion(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: matches && query.includes('reduce'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe('GdsSkeleton (issue 1200)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('announces the group once and hides the shapes', () => {
    renderWithGds(<GdsSkeleton count={4} />);
    expect(screen.getByRole('status').textContent).toBe('Loading');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const items = document.querySelectorAll('[data-gds-skeleton-item]');
    expect(items).toHaveLength(4);
    for (const item of items) expect(item.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it('draws list rows with an avatar and two lines', () => {
    renderWithGds(<GdsSkeleton count={1} />);
    expect(document.querySelectorAll('[data-gds-skeleton-item] .mantine-Skeleton-root')).toHaveLength(3);
  });

  it('draws cards with media, text and an action, and drops media on request', () => {
    const { unmount } = renderWithGds(<GdsSkeleton shape="card" count={2} label="Loading orders" />);
    expect(screen.getByRole('status').textContent).toBe('Loading orders');
    expect(document.querySelectorAll('[data-gds-skeleton-item] .mantine-Skeleton-root')).toHaveLength(10);
    unmount();
    renderWithGds(<GdsSkeleton shape="card" count={2} media={false} />);
    expect(document.querySelectorAll('[data-gds-skeleton-item] .mantine-Skeleton-root')).toHaveLength(8);
  });

  it('stops the shimmer under reduced motion', () => {
    preferReducedMotion(false);
    const { unmount } = renderWithGds(<GdsSkeleton count={1} />);
    expect(document.querySelectorAll('.mantine-Skeleton-root[data-animate]').length).toBe(3);
    unmount();
    preferReducedMotion(true);
    renderWithGds(<GdsSkeleton count={1} />);
    expect(document.querySelectorAll('.mantine-Skeleton-root[data-animate]').length).toBe(0);
  });
});
