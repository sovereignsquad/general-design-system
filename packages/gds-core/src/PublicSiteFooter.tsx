import type { ReactNode } from 'react';
import { Group, Stack, Text } from '@mantine/core';

/** Props for {@link PublicSiteFooter}. */
export interface PublicSiteFooterProps {
  /** Main content line; text or block content. */
  children?: ReactNode;
  /** Secondary meta line (e.g. copyright), shown dimmed below the main content. */
  meta?: ReactNode;
}

/** Minimal public `<footer>` with a primary content line and an optional dimmed meta line. */
export function PublicSiteFooter({ children, meta }: PublicSiteFooterProps) {
  return (
    <Stack component="footer" gap="stack-gap-xtight">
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
