import type { ReactNode } from 'react';
import { Group, Stack, Text } from '@mantine/core';

/** Tone of a {@link PublicSiteFooter}. `inverse` is the theme's dark band. */
export type PublicSiteFooterTone = 'default' | 'inverse';

/** Props for {@link PublicSiteFooter}. */
export interface PublicSiteFooterProps {
  /** Main content line; text or block content. */
  children?: ReactNode;
  /** Secondary meta line (e.g. copyright), shown dimmed below the main content. */
  meta?: ReactNode;
  /**
   * `inverse` sets the footer on the theme's dark band, with its text and links in the colour of that
   * band. In the `footer` slot of `PublicShell` the band fills the full width and reaches the bottom of
   * a short page, while the content keeps the edges of the shell. Defaults to `default`.
   */
  tone?: PublicSiteFooterTone;
}

/** Minimal public `<footer>` with a primary content line and an optional dimmed meta line. */
export function PublicSiteFooter({ children, meta, tone = 'default' }: PublicSiteFooterProps) {
  return (
    <Stack component="footer" gap="stack-gap-xtight" data-gds-site-footer={tone}>
      {children ? <Text component="div" size="sm">{children}</Text> : null}
      {meta ? (
        <Group gap="inline-gap-tight">
          <Text component="div" size="xs" c="dimmed">
            {meta}
          </Text>
        </Group>
      ) : null}
    </Stack>
  );
}
