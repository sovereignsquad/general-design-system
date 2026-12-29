'use client';

import { Box, Button } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';

/** The way back to the newest message. It takes its own row, so it never covers content. */
export function GdsJumpToLatest({ onJump }: { onJump: () => void }) {
  const { t } = useGdsTranslation();
  return (
    <Box data-gds-jump-latest="" style={{ flex: 'none', display: 'flex', justifyContent: 'center' }}>
      <Button
        mih="var(--gds-control-height-md)"
        // Keeps focus, and the on-screen keyboard, in the field.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onJump}
      >
        {t('gds.messageThread.jumpToLatest', 'Jump to latest')}
      </Button>
    </Box>
  );
}
