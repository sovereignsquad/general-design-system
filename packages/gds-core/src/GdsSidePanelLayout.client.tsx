'use client';

import type { ReactNode } from 'react';
import { useId } from 'react';
import { Box, CloseButton, Group, Paper, Stack, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { gdsBreakpointByAlias, type GdsBreakpointAlias } from './breakpoints';
import { GdsTitle } from './GdsExampleScope.client';
import { GdsSidePanel } from './OverlayManager.client';

/** Props for {@link GdsSidePanelLayout}. */
export interface GdsSidePanelLayoutProps {
  /** Stable id of the panel, shared with the overlay manager when the panel slides over. */
  id: string;
  /** The main content, which keeps its state while the panel opens, closes, docks or slides over. */
  children: ReactNode;
  /** The panel body. It is remounted when the viewport crosses `dockFrom`. */
  panel: ReactNode;
  /** Whether the panel is shown. */
  opened: boolean;
  /** Called by the panel's close button and, when it slides over, by Escape and outside clicks. */
  onClose: () => void;
  /** Panel heading and accessible name. */
  title: ReactNode;
  /** Narrowest breakpoint at which the panel sits beside the content. Defaults to `'xxl'`. */
  dockFrom?: GdsBreakpointAlias;
  /** Panel width, docked or sliding over. Defaults to the `--gds-layout-list-rail-width` token. */
  panelWidth?: string;
  /** Element that opened the panel; focus returns to it on close. */
  invokerId?: string;
  /**
   * Fills the height of the surrounding container: the content and the docked panel each scroll
   * on their own. The container needs a definite height (or be a flex column).
   */
  fillHeight?: boolean;
}

/**
 * Main content with a supporting panel. From `dockFrom` up the panel is a labelled region
 * beside the content, which narrows to make room; below it, the panel is a
 * {@link GdsSidePanel} over the content.
 */
export function GdsSidePanelLayout({
  id,
  children,
  panel,
  opened,
  onClose,
  title,
  dockFrom = 'xxl',
  panelWidth = 'var(--gds-layout-list-rail-width, 480px)',
  invokerId,
  fillHeight = false,
}: GdsSidePanelLayoutProps) {
  const theme = useMantineTheme();
  const { t } = useGdsTranslation();
  const titleId = useId();
  // Undefined until measured, so an initially open panel never flashes as an overlay.
  const docks = useMediaQuery(`(min-width: ${theme.breakpoints[dockFrom] ?? gdsBreakpointByAlias[dockFrom]})`);
  const docked = docks === true && opened;

  function handleDockedClose() {
    onClose();
    if (invokerId) document.getElementById(invokerId)?.focus();
  }

  return (
    <>
      <Group
        gap="inline-gap"
        wrap="nowrap"
        align="stretch"
        h={fillHeight ? '100%' : undefined}
        flex={fillHeight ? 1 : undefined}
        mih={fillHeight ? 0 : undefined}
        data-gds-side-panel-fill={fillHeight || undefined}
        data-gds-side-panel-layout={docked ? 'docked' : 'full'}
      >
        <Box flex={1} miw={0} mih={fillHeight ? 0 : undefined} style={fillHeight ? { overflow: 'auto' } : undefined}>
          {children}
        </Box>
        {docked ? (
          <Paper
            component="section"
            withBorder
            p="card-padding"
            w={panelWidth}
            miw={0}
            aria-labelledby={titleId}
            data-gds-side-panel-docked={id}
            style={{ flexShrink: 0, ...(fillHeight ? { overflow: 'auto' } : undefined) }}
          >
            <Stack gap="stack-gap">
              <Group justify="space-between" align="center" wrap="nowrap">
                <Box id={titleId} miw={0}>
                  <GdsTitle order={2} size="h3">{title}</GdsTitle>
                </Box>
                <CloseButton aria-label={t('gds.overlay.close', 'Close')} onClick={handleDockedClose} />
              </Group>
              {panel}
            </Stack>
          </Paper>
        ) : null}
      </Group>
      {docks === false ? (
        <GdsSidePanel id={id} opened={opened} onClose={onClose} title={title} invokerId={invokerId} size={panelWidth}>
          {panel}
        </GdsSidePanel>
      ) : null}
    </>
  );
}
