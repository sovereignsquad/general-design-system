import type { ReactNode } from 'react';
import { Box } from '@mantine/core';
import { gdsInset } from './safe-area';

/** Props for {@link GdsPageFrame}. */
export interface GdsPageFrameProps {
  children: ReactNode;
  /**
   * Root element. Defaults to `main`, the page's main landmark. Use `div` around a GDS shell, such as
   * `AuthShell`, which brings its own.
   */
  component?: 'main' | 'div';
  /** Set on the element, for a link or a label that points at it. */
  id?: string;
}

/**
 * A page without a header or navigation, such as a loading, invitation or not-found screen: the theme's page
 * background, at least the height of the viewport, and clear of the safe area on all four sides. It adds no
 * padding or width of its own; `GdsContainer` inside it does. Server-safe.
 */
export function GdsPageFrame({ children, component = 'main', id }: GdsPageFrameProps) {
  return (
    <Box
      component={component as 'main'}
      id={id}
      data-gds-page-frame=""
      bg="var(--gds-bg-page)"
      c="var(--gds-text-primary)"
      mih="var(--gds-viewport-height, 100dvh)"
      style={{ paddingTop: gdsInset('top'), paddingRight: gdsInset('right'), paddingBottom: gdsInset('bottom'), paddingLeft: gdsInset('left') }}
    >
      {children}
    </Box>
  );
}
