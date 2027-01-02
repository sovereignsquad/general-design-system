'use client';

import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Box, Text } from '@mantine/core';
import { GeneratedMediaFallback } from './GeneratedMediaFallback';
import { StateBlock } from './StateBlock';

/** The media area of a `MediaPreviewCard` without a picture to show. Client-only for its translated texts. */
export function MediaPreviewPlaceholder({ state, seed, label }: { state: 'loading' | 'error' | 'missing'; seed: string; label: string }) {
  const { t } = useGdsTranslation();
  if (state === 'missing') {
    return (
      <Box pos="relative" data-gds-media-missing="">
        <GeneratedMediaFallback seed={seed} label={label} />
        <Box pos="absolute" bg="var(--gds-bg-card)" px="list-item-padding" py="list-item-padding-2xtight" style={{ insetInline: 0, insetBlockEnd: 0 }}>
          <Text size="sm" fw={600} ta="center" c="var(--gds-text-body)">{t('gds.mediaPreviewCard.missing', 'No media')}</Text>
        </Box>
      </Box>
    );
  }
  return (
    <Box bg="var(--mantine-color-gray-light)" style={{ display: 'grid', placeItems: 'center' }}>
      <StateBlock
        variant={state}
        title={state === 'error' ? t('gds.mediaPreviewCard.error', 'Preview unavailable') : t('gds.mediaPreviewCard.loading', 'Loading preview')}
        description={state === 'error' ? t('gds.mediaPreviewCard.errorDescription', 'The media preview could not be rendered.') : undefined}
        compact
      />
    </Box>
  );
}
