import type { ReactNode } from 'react';
import { Anchor, Box, Button, Container, Group, Stack, Text } from '@mantine/core';
import { GdsPageTitle } from './GdsExampleScope.client';
import { CtaButtonGroup } from './CtaButtonGroup';
import { GdsBreadcrumbs, type GdsBreadcrumbItem } from './GdsBreadcrumbs';
import { GdsDocumentTitle } from './GdsDocumentTitle.client';
import { GdsBackToTop, GdsPageContents } from './GdsPageNavigation.client';

/** Breadcrumb item for the docs shell; alias of {@link GdsBreadcrumbItem}. */
export type BreadcrumbItem = GdsBreadcrumbItem;

/** Props for {@link DocsPageShell}. */
export interface DocsPageShellProps {
  /** Breadcrumb trail rendered above the title. */
  breadcrumbs?: BreadcrumbItem[];
  /** Page heading; inside a `DocsShell` with `documentTitleSuffix` it also sets the document title. */
  title: string;
  /** Lead paragraph shown under the title. */
  lead?: ReactNode;
  /** Small kicker label above the title. */
  eyebrow?: string;
  /** Meta row (dates, tags, etc.) under the lead. */
  meta?: ReactNode;
  /**
   * Up to three links shown as buttons under the meta row: the page's next steps. The first is the
   * primary action (filled); the others use the default variant.
   */
  actions?: Array<{ label: string; href: string }>;
  /**
   * Optional right-hand rail, shown from the `lg` breakpoint up. For secondary, on-page content: a
   * table of contents for this page, related links, version or edit metadata. It renders after the
   * article in DOM order, in a plain stack with no landmark, and is hidden below `lg`, so its
   * content must be non-essential or repeated inline. Section and site navigation goes in
   * `DocsShell` `primaryNavigation` as a `SidebarNav`, not here.
   */
  sideRail?: ReactNode;
  /** "Next" link rendered at the foot of the article. */
  footerNext?: { label: string; href: string };
  /**
   * Adds a section list built from the article's section headings (`GdsPageContents`): a
   * collapsed disclosure under the title block below the `lg` breakpoint, and an open list at the
   * top of the side rail from `lg` up. Also adds a "Back to top" button once the reader scrolls
   * past the first screen (`GdsBackToTop`). For long pages. Defaults to `false`.
   */
  pageNavigation?: boolean;
  children: ReactNode;
}

/**
 * Documentation page layout: a breadcrumb trail, title block (eyebrow/lead/meta),
 * the article body, an optional "next" footer link, and an optional right side rail
 * that appears only on wide viewports. It renders the page body only; the site header and
 * section navigation come from `DocsShell`, whose `primaryNavigation` takes a `SidebarNav`.
 * `DocsPageShell` is also exported from `/server`; `DocsShell` is exported from the root and
 * `/client` only.
 */
export function DocsPageShell({
  breadcrumbs = [],
  title,
  lead,
  eyebrow,
  meta,
  actions,
  sideRail,
  footerNext,
  pageNavigation = false,
  children,
}: DocsPageShellProps) {
  const rail = pageNavigation ? <><GdsPageContents collapsible={false} />{sideRail}</> : sideRail;
  return (
    <Container fluid py="section-gap-xloose" px={{ base: 'page-gutter', md: 'page-gutter-loose', lg: 'page-gutter-xloose' }} w="100%" maw="100%" data-gds-docs-page="">
      <GdsDocumentTitle title={title} />
      <Group align="flex-start" gap="inline-gap-xloose" wrap="nowrap">
        <Stack component="article" gap="stack-gap-loose" flex={1} miw={0}>
          <GdsBreadcrumbs items={breadcrumbs} />
          <Stack gap="stack-gap-tight">
            {eyebrow ? (
              <Text size="sm" fw={700} c="dimmed">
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
            {actions?.length ? (
              <CtaButtonGroup
                primary={<Button component="a" href={actions[0].href}>{actions[0].label}</Button>}
                secondary={actions[1] ? <Button component="a" href={actions[1].href} variant="default">{actions[1].label}</Button> : undefined}
                tertiary={actions[2] ? <Button component="a" href={actions[2].href} variant="default">{actions[2].label}</Button> : undefined}
              />
            ) : null}
          </Stack>
          {pageNavigation ? <Box hiddenFrom="lg"><GdsPageContents /></Box> : null}
          <Stack gap="stack-gap">{children}</Stack>
          {footerNext ? (
            <Anchor href={footerNext.href} fw={600}>
              {footerNext.label}
            </Anchor>
          ) : null}
        </Stack>
        {rail ? (
          <Stack visibleFrom="lg" gap="stack-gap" w="var(--gds-layout-side-rail-width, 240px)">
            {rail}
          </Stack>
        ) : null}
      </Group>
      {pageNavigation ? <GdsBackToTop /> : null}
    </Container>
  );
}
