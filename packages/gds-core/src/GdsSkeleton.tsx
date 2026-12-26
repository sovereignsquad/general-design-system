'use client';

import { useEffect, useState } from 'react';
import { AspectRatio, Box, Card, Group, Skeleton, Stack, VisuallyHidden } from '@mantine/core';
import { useGdsReducedMotion, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { resolveGdsCardContract } from './CardContracts';
import { GdsGrid } from './LayoutPrimitives';

/** The content a {@link GdsSkeleton} stands in for. */
export type GdsSkeletonShape = 'list' | 'card';

/** Props for {@link GdsSkeleton}. */
export interface GdsSkeletonProps {
  /** `list` draws rows with an avatar and two text lines; `card` draws cards with media, text and an action. */
  shape?: GdsSkeletonShape;
  /** Number of rows or cards. Defaults to 3. */
  count?: number;
  /** What a screen reader hears, once for the whole group. Defaults to the `gds.skeleton.label` message. */
  label?: string;
  /** Include the avatar in list rows, or the media block in cards. Defaults to `true`. */
  media?: boolean;
  /** Cards per row from the `sm` breakpoint up; one per row below it. Ignored for `list`. Defaults to 1. */
  columns?: 1 | 2 | 3 | 4;
}

const line = 'var(--gds-font-size-md)';
const smallLine = 'var(--gds-font-size-sm)';

/**
 * Loading placeholder shaped like the list rows or cards that replace it. The shapes are
 * hidden from assistive technology and the group is announced once through a status region.
 * The shimmer stops when the user prefers reduced motion.
 */
export function GdsSkeleton({ shape = 'list', count = 3, label, media = true, columns = 1 }: GdsSkeletonProps) {
  const { t } = useGdsTranslation();
  const { prefersReducedMotion } = useGdsReducedMotion();
  const text = label ?? t('gds.skeleton.label', 'Loading');
  // A status region announces changes only, so the text arrives after the region exists.
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => setAnnouncement(text), [text]);

  const animate = !prefersReducedMotion;
  const items = Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => index);
  const contract = resolveGdsCardContract({});

  return (
    <Box data-gds-skeleton={shape}>
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
      <Box aria-hidden="true">
        {shape === 'list' ? (
          <Stack gap="stack-gap-xtight">
            {items.map((index) => (
              <Group key={index} data-gds-skeleton-item="" gap="inline-gap-tight" wrap="nowrap" py="list-item-padding" px="panel-padding-tight">
                {media ? (
                  <Skeleton animate={animate} height="var(--gds-control-height-md)" width="var(--gds-control-height-md)" radius="var(--gds-radius-avatar)" style={{ flex: 'none' }} />
                ) : null}
                <Stack gap="text-gap-tight" style={{ flex: 1, minWidth: 0 }}>
                  <Skeleton animate={animate} height={line} width="45%" radius="var(--gds-radius-sm)" />
                  <Skeleton animate={animate} height={smallLine} width="80%" radius="var(--gds-radius-sm)" />
                </Stack>
              </Group>
            ))}
          </Stack>
        ) : (
          <GdsGrid columns={{ base: 1, sm: columns }} gap="stack-gap">
            {items.map((index) => (
              <Card key={index} data-gds-skeleton-item="" withBorder padding={contract.padding} {...contract.dataAttributes}>
                <Stack gap={contract.gap}>
                  {media ? (
                    <AspectRatio ratio={contract.mediaRatio}>
                      <Skeleton animate={animate} radius="var(--gds-radius-image)" />
                    </AspectRatio>
                  ) : null}
                  <Stack gap="stack-gap-xtight">
                    <Skeleton animate={animate} height={line} width="70%" radius="var(--gds-radius-sm)" />
                    <Skeleton animate={animate} height={smallLine} width="100%" radius="var(--gds-radius-sm)" />
                    <Skeleton animate={animate} height={smallLine} width="85%" radius="var(--gds-radius-sm)" />
                  </Stack>
                  <Skeleton animate={animate} height="var(--gds-control-height-md)" width="35%" radius="var(--gds-radius-button)" />
                </Stack>
              </Card>
            ))}
          </GdsGrid>
        )}
      </Box>
    </Box>
  );
}
