'use client';

import { useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { gdsBreakpointByAlias, type GdsBreakpointAlias } from './breakpoints';

/**
 * Whether the viewport is at least as wide as a breakpoint of the active theme.
 *
 * The width comes from `theme.breakpoints`, so it follows a theme that moves a breakpoint.
 * The server render and the first client render return `false`; the measured value follows
 * after mount.
 *
 * @example
 * ```tsx
 * const wide = useGdsBreakpoint('md');
 * return wide ? <SideBySide /> : <Stacked />;
 * ```
 */
export function useGdsBreakpoint(alias: GdsBreakpointAlias): boolean {
  const theme = useMantineTheme();
  return useMediaQuery(`(min-width: ${theme.breakpoints[alias] ?? gdsBreakpointByAlias[alias]})`, false) ?? false;
}
