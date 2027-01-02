'use client';

import { useId, type ReactNode } from 'react';
import { Group, Stack, Text } from '@mantine/core';
import { SectionTitle, type GdsTitleRoleProps } from './Typography';

/** Ground of a {@link PageBand}. `brand-tint` is the `pageBand` colour of the theme, by default a light tint of the brand colour. */
export type PageBandTone = 'brand-tint';

/** Props for {@link PageBand}. */
export interface PageBandProps {
  /** Small label above `title`. It is not part of the heading. */
  eyebrow?: ReactNode;
  /** Heading of the band; it also names the section. */
  title?: ReactNode;
  /** Heading level of `title`. Defaults to `2`. */
  titleOrder?: GdsTitleRoleProps['order'];
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Header action, aligned opposite the title. */
  action?: ReactNode;
  /** Content below the heading. */
  children?: ReactNode;
  /** Ground of the band. Defaults to `brand-tint`. */
  tone?: PageBandTone;
  /** Accessible name of the section when it has no `title`. */
  ariaLabel?: string;
  /** Element id, such as an in-page anchor. */
  id?: string;
  /** Class name of the section. */
  className?: string;
}

/**
 * A section of a page on a coloured ground that reaches both sides of the window, while its content
 * keeps the edges of the content around it. Use it in the content or the `hero` slot of `PublicShell`.
 * A container that clips its overflow also clips the ground.
 *
 * @example
 * <PageBand eyebrow="This week" title="The harvest box" description="Six jars picked for the season.">
 *   <CtaButtonGroup actions={[{ label: 'Order the box', href: '/box' }]} />
 * </PageBand>
 */
export function PageBand({ eyebrow, title, titleOrder = 2, description, action, children, tone = 'brand-tint', ariaLabel, id, className }: PageBandProps) {
  const titleId = useId();
  return (
    <section
      id={id}
      className={className}
      data-gds-page-band={tone}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : ariaLabel}
    >
      <Stack gap="stack-gap-loose" data-gds-page-band-body="">
        {eyebrow || title || description || action ? (
          <Group justify="space-between" align="flex-start" gap="inline-gap">
            <Stack gap="text-gap-tight" miw={0}>
              {eyebrow ? <Text component="div" size="xs" fw={700} c="dimmed">{eyebrow}</Text> : null}
              {title ? <SectionTitle id={titleId} order={titleOrder}>{title}</SectionTitle> : null}
              {description ? <Text component="div" size="sm" c="dimmed">{description}</Text> : null}
            </Stack>
            {action}
          </Group>
        ) : null}
        {children}
      </Stack>
    </section>
  );
}
