'use client';

import type { ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { AspectRatio, Badge, Box, Card, Group, Image, Stack, Text } from '@mantine/core';
import { ActionBar, type ActionBarProps } from './ActionBar';
import { StateBlock } from './StateBlock';
import { StatusBadge, type StatusVariant } from './StatusBadge';
import { GeneratedMediaFallback } from './GeneratedMediaFallback';
import { GdsTitle } from './GdsExampleScope.client';

/** `object-fit` policy for the preview image. */
export type MediaFit = 'contain' | 'cover';
/** Rendering state of the preview: loading, ready, missing media, error, or read-only. */
export type MediaPreviewState = 'loading' | 'ready' | 'missing' | 'error' | 'readonly';
/** Supported aspect ratios for the preview frame. */
export type MediaPreviewAspectRatio = '1:1' | '4:3' | '16:9' | '3:4';

/** A labeled metadata pair shown beneath the preview. */
export interface MediaPreviewMetadata {
  label: ReactNode;
  value: ReactNode;
}

/** Props for {@link MediaPreviewCard}. */
export interface MediaPreviewCardProps {
  title: ReactNode;
  /** Full-resolution media source. */
  src?: string;
  /** Thumbnail source; preferred over `src` for display when present. */
  thumbnailSrc?: string;
  /** Alt text for the media. */
  alt: string;
  /** Stable identity seeding the picture of a record without media. Defaults to a text `title`, then `alt`. */
  mediaSeed?: string;
  caption?: ReactNode;
  fit?: MediaFit;
  aspectRatio?: MediaPreviewAspectRatio;
  /** Explicit state; defaults to `'ready'` when a source exists, else `'missing'`. */
  state?: MediaPreviewState;
  metadata?: MediaPreviewMetadata[];
  /** Action bar rendered under the metadata. */
  actions?: ActionBarProps;
  /** Status shown beside the title, inside a badge unless `statusWrapper` is `'none'`. */
  status?: ReactNode;
  /** Renders the status as a `StatusBadge` of this tone. Ignored when `statusWrapper` is `'none'`. */
  statusTone?: StatusVariant;
  /** `'none'` renders `status` as given, for a caller-built badge. Defaults to `'badge'`. */
  statusWrapper?: 'badge' | 'none';
  /**
   * When true, omit the media area entirely (no image, no placeholder block)
   * for records with no `src`/`thumbnailSrc`, rendering title/metadata/actions only.
   * Has no effect when `state` is `'loading'` or `'error'` — those states still
   * need a visible surface to communicate progress or failure.
   */
  hideWhenNoMedia?: boolean;
}

const aspectRatios: Record<MediaPreviewAspectRatio, number> = {
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '3:4': 3 / 4,
};

/**
 * Card that previews a single media item with a fixed aspect ratio, falling back
 * to a state block while it loads or after it failed, and to a generated picture marked "No media"
 * when there is none.
 * Optionally shows a caption, labeled metadata, a status badge, and an action bar,
 * and can omit the media area entirely via `hideWhenNoMedia`.
 */
export function MediaPreviewCard({
  title,
  src,
  thumbnailSrc,
  alt,
  mediaSeed,
  caption,
  fit = 'cover',
  aspectRatio = '1:1',
  state = src || thumbnailSrc ? 'ready' : 'missing',
  metadata = [],
  actions,
  status,
  statusTone,
  statusWrapper = 'badge',
  hideWhenNoMedia = false,
}: MediaPreviewCardProps) {
  const { t } = useGdsTranslation();
  const noMedia = t('gds.mediaPreviewCard.missing', 'No media');
  const displaySrc = thumbnailSrc ?? src;
  const mediaState = !displaySrc && state === 'ready' ? 'missing' : state;
  const suppressMediaArea = hideWhenNoMedia && mediaState === 'missing';

  return (
    <Card withBorder padding="card-padding">
      <Stack gap="stack-gap">
        {suppressMediaArea ? null : (
          <AspectRatio ratio={aspectRatios[aspectRatio]}>
            {mediaState === 'ready' || mediaState === 'readonly' ? (
              <Image
                src={displaySrc}
                alt={alt}
                fit={fit}
                radius="var(--gds-radius-image)"
                fallbackSrc=""
              />
            ) : mediaState === 'missing' ? (
              <Box pos="relative" data-gds-media-missing="">
                <GeneratedMediaFallback seed={mediaSeed ?? (typeof title === 'string' ? title : alt)} label={alt} />
                <Box pos="absolute" bg="var(--gds-bg-card)" px="list-item-padding" py="list-item-padding-2xtight" style={{ insetInline: 0, insetBlockEnd: 0 }}>
                  <Text size="sm" fw={600} ta="center" c="var(--gds-text-body)">{noMedia}</Text>
                </Box>
              </Box>
            ) : (
              <Box bg="var(--mantine-color-gray-light)" style={{ display: 'grid', placeItems: 'center' }}>
                <StateBlock
                  variant={mediaState}
                  title={mediaState === 'error' ? t('gds.mediaPreviewCard.error', 'Preview unavailable') : t('gds.mediaPreviewCard.loading', 'Loading preview')}
                  description={mediaState === 'error' ? t('gds.mediaPreviewCard.errorDescription', 'The media preview could not be rendered.') : undefined}
                  compact
                />
              </Box>
            )}
          </AspectRatio>
        )}
        {caption ? <Text size="xs" c="dimmed">{caption}</Text> : null}
        <Group justify="space-between" align="flex-start" gap="inline-gap">
          <Stack gap="text-gap-tight">
            {typeof title === 'string' ? <GdsTitle order={4}>{title}</GdsTitle> : title}
            {metadata.length ? (
              <Stack gap="text-gap-xtight">
                {metadata.map((item, index) => (
                  <Text key={index} size="xs" c="dimmed">
                    <Text span fw={600}>{item.label}: </Text>
                    {item.value}
                  </Text>
                ))}
              </Stack>
            ) : null}
          </Stack>
          {!status ? null : statusWrapper === 'none' ? (
            status
          ) : statusTone ? (
            <StatusBadge status={statusTone} data-gds-status-tone={statusTone}>{status}</StatusBadge>
          ) : (
            <Badge variant="light">{status}</Badge>
          )}
        </Group>
        {actions ? <ActionBar {...actions} /> : null}
      </Stack>
    </Card>
  );
}
