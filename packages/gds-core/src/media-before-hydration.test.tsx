import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { MediaWithFallback } from './MediaWithFallback';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
});

/** Server markup whose image is in `state` before React attaches to it. */
async function hydrate(state: { complete: boolean; naturalWidth: number; decode?: () => Promise<void> }) {
  const onError = vi.fn();
  const onRecoverableError = vi.fn();
  const app = <GdsProvider><MediaWithFallback src="/a.png" alt="Fig jam" fallbackLabel="Fig Jam" onError={onError} /></GdsProvider>;
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = renderToString(app);
  const image = host.querySelector('img')!;
  for (const [name, value] of Object.entries(state)) Object.defineProperty(image, name, { value });
  const shimmer = () => host.querySelector('[data-gds-media-shimmer]');
  expect(shimmer()).not.toBeNull();
  await act(async () => { root = hydrateRoot(host, app, { onRecoverableError }); });
  expect(onRecoverableError).not.toHaveBeenCalled();
  return { host, image, shimmer, onError };
}

describe('MediaWithFallback before hydration (#1342)', () => {
  it('uncovers an image that has loaded', async () => {
    const { image, shimmer, onError } = await hydrate({ complete: true, naturalWidth: 640 });
    expect(shimmer()).toBeNull();
    expect(image.isConnected).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });

  it('uncovers a loaded SVG that has no size of its own', async () => {
    const { image, shimmer, onError } = await hydrate({ complete: true, naturalWidth: 0, decode: () => Promise.resolve() });
    expect(shimmer()).toBeNull();
    expect(image.isConnected).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });

  it('shows the fallback of an image that has failed, and reports it once', async () => {
    const { host, shimmer, onError } = await hydrate({ complete: true, naturalWidth: 0, decode: () => Promise.reject(new Error('broken')) });
    expect(shimmer()).toBeNull();
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('[data-gds-generated-thumbnail]')).not.toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('keeps the shimmer over an image that still loads', async () => {
    const { shimmer, image } = await hydrate({ complete: false, naturalWidth: 0 });
    expect(shimmer()).not.toBeNull();
    act(() => { image.dispatchEvent(new Event('load')); });
    expect(shimmer()).toBeNull();
  });
});
