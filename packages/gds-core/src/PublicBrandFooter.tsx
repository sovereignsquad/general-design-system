import type { ReactNode } from 'react';
import { Anchor, Box, Divider, Grid, Group, Paper, Stack, Text, GridCol } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';

/** Layout preset controlling the relative column widths of the brand footer. */
export type PublicBrandFooterLayoutVariant = 'default' | 'immersive-media' | 'balanced-quote';

/** Per-slot class-name overrides for {@link PublicBrandFooter}. */
export interface PublicBrandFooterClassNames {
  root?: string;
  media?: string;
  primary?: string;
  secondary?: string;
  legal?: string;
}

/** A link in the {@link PublicBrandFooter} link row. */
export interface PublicBrandFooterLink {
  id: string;
  label: ReactNode;
  href: string;
}

/** Props for {@link PublicBrandFooter}. */
export interface PublicBrandFooterProps {
  /** Media/visual column content. */
  media?: ReactNode;
  brandTitle?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** A row of links under the description (GitHub, npm, issues, support), each a 44px tap target. */
  links?: PublicBrandFooterLink[];
  /** Secondary column content (links, quote, etc.). */
  secondary?: ReactNode;
  /** Legal/fine-print row shown below a divider. */
  legal?: ReactNode;
  /** Reduce padding and internal spacing. */
  compact?: boolean;
  layoutVariant?: PublicBrandFooterLayoutVariant;
  classNames?: PublicBrandFooterClassNames;
}

/**
 * Governed public brand footer: a responsive `<footer>` panel with optional
 * media, primary (brand/description/actions), and secondary columns whose spans
 * adapt to `layoutVariant`, plus an optional divided legal row.
 */
export function PublicBrandFooter({
  media,
  brandTitle,
  description,
  actions,
  links = [],
  secondary,
  legal,
  compact = false,
  layoutVariant = 'default',
  classNames,
}: PublicBrandFooterProps) {
  const mediaSpan = layoutVariant === 'immersive-media' ? 5 : 4;
  const primarySpan = media ? (layoutVariant === 'balanced-quote' ? 4 : 4) : secondary ? 6 : 12;
  const secondarySpan = media ? Math.max(3, 12 - mediaSpan - primarySpan) : Math.max(4, 12 - primarySpan);

  return (
    <Paper
      component="footer"
      withBorder
      p={compact ? 'card-padding-loose' : 'card-padding-xloose'}
      className={classNames?.root}
      data-layout-variant={layoutVariant}
    >
      <Stack gap="stack-gap-loose">
        <Grid style={{ gap: compact ? 'var(--gds-space-grid-gap-loose)' : 'var(--gds-space-grid-gap-xloose)', alignItems: 'flex-start' }}>
          {media ? (
            <GridCol span={{ base: 12, md: mediaSpan }}>
              <Box className={classNames?.media}>{media}</Box>
            </GridCol>
          ) : null}
          <GridCol span={{ base: 12, md: primarySpan }}>
            <Stack gap={compact ? 'stack-gap-xtight' : 'stack-gap-tight'} className={classNames?.primary}>
              {brandTitle ? <GdsTitle order={4}>{brandTitle}</GdsTitle> : null}
              {description ? <Text c="dimmed">{description}</Text> : null}
              {actions ? <Box>{actions}</Box> : null}
              {links.length > 0 ? (
                <Group component="ul" gap="inline-gap" wrap="wrap" m={0} p={0} style={{ listStyle: 'none' }} data-gds-footer-links="">
                  {links.map((link) => (
                    <li key={link.id}>
                      <Anchor
                        href={link.href}
                        style={{ display: 'inline-flex', alignItems: 'center', minHeight: 'var(--gds-control-height-md)' }}
                      >
                        {/* Lets a long address shrink and wrap inside the flex link. */}
                        <Box component="span" miw={0}>{link.label}</Box>
                      </Anchor>
                    </li>
                  ))}
                </Group>
              ) : null}
            </Stack>
          </GridCol>
          {secondary ? (
            <GridCol span={{ base: 12, md: secondarySpan }}>
              <Stack gap={compact ? 'stack-gap-xtight' : 'stack-gap-tight'} className={classNames?.secondary}>
                {secondary}
              </Stack>
            </GridCol>
          ) : null}
        </Grid>
        {legal ? (
          <>
            <Divider />
            <Group justify="space-between" gap="inline-gap-tight" wrap="wrap" className={classNames?.legal}>
              {typeof legal === 'string' ? (
                <Text size="sm" c="dimmed">
                  {legal}
                </Text>
              ) : (
                legal
              )}
            </Group>
          </>
        ) : null}
      </Stack>
    </Paper>
  );
}
