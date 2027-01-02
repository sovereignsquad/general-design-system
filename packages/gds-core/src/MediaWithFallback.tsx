'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AspectRatio, Box } from '@mantine/core';
import { GeneratedMediaFallback } from './GeneratedMediaFallback';

/**
 * MediaWithFallback .
 *
 * Image primitive that guarantees a stable, branded box. On load failure or a
 * missing `src` it renders a generated picture instead of collapsing to null, so
 * a broken image never drops a card or breaks result counts. The aspect-ratio
 * box reserves space to avoid layout shift.
 */

/** Props for {@link MediaWithFallback}. */
export interface MediaWithFallbackProps {
  src?: string;
  /** Required for accessibility. Use `alt=""` for decorative images. */
  alt: string;
  /** Aspect ratio width/height, e.g. 16/9. Defaults to 4/3. */
  ratio?: number;
  /** Custom fallback node; defaults to a generated picture in the colours of the theme. */
  fallback?: ReactNode;
  /** Names the default fallback when `alt` is empty, such as the provider's name. */
  fallbackLabel?: string;
  /** Stable identity seeding the generated picture. Defaults to `src`, then `fallbackLabel`, then `alt`. */
  fallbackSeed?: string;
  /** Show a loading shimmer while the image loads. Defaults to true. */
  showShimmer?: boolean;
  /** Passthrough error hook for analytics. */
  onError?: () => void;
}

type MediaState = 'loading' | 'loaded' | 'error';

/** Renders `src` inside a fixed aspect-ratio box, showing a generated picture (and an optional loading shimmer) on load error or missing `src`, so a broken image never collapses the layout. */
export function MediaWithFallback({
  src,
  alt,
  ratio = 4 / 3,
  fallback,
  fallbackLabel,
  fallbackSeed,
  showShimmer = true,
  onError,
}: MediaWithFallbackProps) {
  const [state, setState] = useState<MediaState>(src ? 'loading' : 'error');

  useEffect(() => {
    setState(src ? 'loading' : 'error');
  }, [src]);

  // An image in server-rendered markup can load or fail before hydration attaches its handlers.
  const imageRef = useRef<HTMLImageElement>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    const image = imageRef.current;
    if (!image?.complete) return;
    if (image.naturalWidth > 0) {
      setState('loaded');
      return;
    }
    // Firefox reports width 0 for a loaded SVG without a size of its own; decoding tells it from a broken image.
    const source = image.src;
    const current = () => imageRef.current === image && image.src === source;
    image.decode().then(
      () => { if (current()) setState('loaded'); },
      () => {
        if (!current()) return;
        setState('error');
        onErrorRef.current?.();
      },
    );
  }, []);

  const showFallback = state === 'error';
  const accessibleName = alt || fallbackLabel || '';

  return (
    // Fills its container's width: an aspect-ratio box has no intrinsic width, so in a flex row
    // it would otherwise shrink to its content.
    <AspectRatio ratio={ratio} w="100%">
      <Box
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          borderRadius: 'var(--gds-radius-image)',
          background: 'var(--gds-bg-surface, var(--mantine-color-gray-1))',
        }}
      >
        {!showFallback && src ? (
          <img
            ref={imageRef}
            src={src}
            alt={alt}
            loading="lazy"
            onLoad={() => setState('loaded')}
            onError={() => {
              setState('error');
              onError?.();
            }}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : null}

        {state === 'loading' && showShimmer ? (
          <Box
            aria-hidden
            data-gds-media-shimmer
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(90deg, var(--gds-bg-surface, var(--mantine-color-gray-2)) 25%, color-mix(in srgb, var(--gds-bg-surface, var(--mantine-color-gray-2)) 80%, var(--mantine-color-white)) 50%, var(--gds-bg-surface, var(--mantine-color-gray-2)) 75%)',
            }}
          />
        ) : null}

        {showFallback
          ? fallback ?? (
              <Box
                role={accessibleName ? 'img' : undefined}
                aria-label={accessibleName || undefined}
                aria-hidden={accessibleName ? undefined : true}
                style={{ width: '100%', height: '100%' }}
              >
                <GeneratedMediaFallback seed={fallbackSeed ?? src ?? fallbackLabel ?? alt} label={accessibleName} />
              </Box>
            )
          : null}
      </Box>
    </AspectRatio>
  );
}
