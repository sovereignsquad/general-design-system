'use client';

import type { ReactNode } from 'react';
import { Box, Stack } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useGdsAccessibilityMode } from '@sovereignsquad/gds-theme';
import { gdsBreakpointByAlias, type GdsBreakpointAlias } from './breakpoints';

const inPixels = (em: number) => em * 16;

/**
 * The breakpoint in pixels times the accessibility text size, or `undefined` outside the mode.
 * Media queries do not follow the root font size, so a column that needs a width in `em` at 100%
 * text needs this width with larger text.
 */
export function useEnlargedBreakpoint(alias: string): number | undefined {
  const { enabled, textSize } = useGdsAccessibilityMode();
  const em = Number.parseFloat(gdsBreakpointByAlias[alias as GdsBreakpointAlias] ?? '');
  return enabled && em ? inPixels(em * textSize / 100) : undefined;
}

/** True in accessibility mode on a screen narrower than the raised breakpoint. */
export function useBelowEnlarged(alias: GdsBreakpointAlias) {
  const width = useEnlargedBreakpoint(alias);
  const below = useMediaQuery(`(max-width: ${width ?? 0}px)`);
  return width !== undefined && below === true;
}

/** The rail of a docs page, from `lg` up; with larger text only where the text beside it keeps its room. */
export function DocsPageRail({ children }: { children: ReactNode }) {
  return useBelowEnlarged('lg') ? null : (
    <Stack visibleFrom="lg" gap="stack-gap" w="var(--gds-layout-side-rail-width, 240px)">{children}</Stack>
  );
}

/** What a docs page shows in its text while it has no rail. */
export function DocsPageWithoutRail({ children }: { children: ReactNode }) {
  return <Box hiddenFrom={useBelowEnlarged('lg') ? undefined : 'lg'}>{children}</Box>;
}
