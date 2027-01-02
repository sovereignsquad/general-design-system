import type { ReactNode } from 'react';
import { Container, Group, Stack, Text } from '@mantine/core';
import { GdsPageTitle } from './GdsExampleScope.client';

/** Props for the `ArticleShell` component. */
export interface ArticleShellProps {
  /** Uppercase overline above the title. */
  eyebrow?: string;
  title: string;
  /** Lead/intro paragraph shown beneath the title. */
  lead?: ReactNode;
  /** Byline/metadata row shown below the lead. */
  meta?: ReactNode;
  /**
   * Optional right-hand rail, shown only from the `lg` breakpoint up. For secondary, on-page
   * content: a table of contents for this article, related links, metadata. It renders after the
   * article column in DOM order, in a plain stack with no landmark, and is hidden below `lg`, so
   * its content must be non-essential or repeated inline. Section and site navigation goes in a
   * shell navigation slot (`DocsShell` `primaryNavigation`), not here.
   */
  sideRail?: ReactNode;
  children: ReactNode;
}

/** Long-form article layout: a centered content column with eyebrow/title/lead/meta header and an optional right side rail on large screens. */
export function ArticleShell({ eyebrow, title, lead, meta, sideRail, children }: ArticleShellProps) {
  return (
    <Container w="100%" size="var(--gds-layout-content-width, var(--container-size-lg))" py="section-gap-xloose">
      <Group align="flex-start" justify="center" gap="inline-gap-xloose" wrap="nowrap">
        <Stack gap="stack-gap-loose" miw={0} maw="var(--gds-layout-reading-max-width, 760px)" flex={1} data-gds-fit="reading">
          <Stack gap="stack-gap-tight">
            {eyebrow ? (
              <Text size="sm" c="dimmed" data-gds-text-role="overline">
                {eyebrow}
              </Text>
            ) : null}
            <GdsPageTitle>{title}</GdsPageTitle>
            {lead ? (
              <Text size="lg" c="dimmed">
                {lead}
              </Text>
            ) : null}
            {meta ? <Group gap="inline-gap">{meta}</Group> : null}
          </Stack>
          <Stack gap="stack-gap">{children}</Stack>
        </Stack>
        {sideRail ? (
          <Stack visibleFrom="lg" gap="stack-gap" w="var(--gds-layout-side-rail-width, 240px)">
            {sideRail}
          </Stack>
        ) : null}
      </Group>
    </Container>
  );
}
