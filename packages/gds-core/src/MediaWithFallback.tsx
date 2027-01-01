'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AspectRatio, Box, Text } from '@mantine/core';

/**
 * MediaWithFallback .
 *
 * Image primitive that guarantees a stable, branded box. On load failure or a
 * missing `src` it renders a branded fallback instead of collapsing to null, so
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
  /** Custom fallback node; defaults to a branded box with initials/label. */
  fallback?: ReactNode;
  /** Short text shown in the default fallback (e.g. provider name/initials). */
  fallbackLabel?: string;
  /** Show a loading shimmer while the image loads. Defaults to true. */
  showShimmer?: boolean;
  /** Passthrough error hook for analytics. */
  onError?: () => void;
}

type MediaState = 'loading' | 'loaded' | 'error';

function initialsFor(label?: string): string {
  if (!label) return '';
  return label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/** Renders `src` inside a fixed aspect-ratio box, showing a branded fallback (and an optional loading shimmer) on load error or missing `src`, so a broken image never collapses the layout. */
export function MediaWithFallback({
  src,
  alt,
  ratio = 4 / 3,
  fallback,
  fallbackLabel,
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
                role="img"
                aria-label={alt || fallbackLabel || 'No image available'}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--gds-bg-inverse, var(--mantine-color-dark-6))',
                  color: 'var(--gds-text-on-inverse, var(--mantine-color-white))',
                }}
              >
                <Text fw={700} fz="xl">
                  {initialsFor(fallbackLabel) || '—'}
                </Text>
              </Box>
            )
          : null}
      </Box>
    </AspectRatio>
  );
}
