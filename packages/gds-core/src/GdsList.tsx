import type { ReactElement, ReactNode } from 'react';
import { Text } from '@mantine/core';

const TextRole = Text as unknown as (props: Record<string, unknown>) => ReactElement;

/** Props for {@link GdsList}. */
export interface GdsListProps {
  /** `GdsListItem`s. */
  children: ReactNode;
  /** Numbers the items, for steps or a ranking. Bullets otherwise. */
  ordered?: boolean;
  /** First number of an ordered list. Defaults to 1. */
  start?: number;
  /** Set on the element, for a link or a label that points at it. */
  id?: string;
  /** Name of the list, where no heading names it. */
  'aria-label'?: string;
  /** `id` of the heading that names the list. */
  'aria-labelledby'?: string;
}

/** Props for {@link GdsListItem}. */
export interface GdsListItemProps {
  /** Text or nodes; a nested `GdsList` goes after the text. */
  children: ReactNode;
  /** Set on the element, for a link or a label that points at it. */
  id?: string;
}

/**
 * Bulleted or numbered list in body text. Long items wrap beside their marker, and nested lists indent. For
 * written content that also has headings or paragraphs, use `GdsProse`. Server-safe.
 */
export function GdsList({ children, ordered = false, start, ...rest }: GdsListProps) {
  return (
    <TextRole {...rest} component={ordered ? 'ol' : 'ul'} start={ordered ? start : undefined} data-gds-list={ordered ? 'numbered' : 'bulleted'} size="sm" lh={1.55}>
      {children}
    </TextRole>
  );
}

/** One item of a {@link GdsList}. */
export function GdsListItem({ children, id }: GdsListItemProps) {
  return <li id={id}>{children}</li>;
}
