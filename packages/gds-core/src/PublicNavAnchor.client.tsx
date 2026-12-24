'use client';

import { Anchor, type AnchorProps } from '@mantine/core';

/** Anchor or button of a PublicNav item, reporting selection by id. */
export function PublicNavAnchor({ itemId, onNavItemSelect, ...props }: AnchorProps & {
  itemId: string;
  onNavItemSelect?: (id: string) => void;
  children: string;
  href?: string;
  target?: string;
  rel?: string;
  component?: 'button';
  type?: 'button';
  'aria-current'?: 'page';
  'data-gds-link-tone'?: 'text';
}) {
  return <Anchor {...(props as AnchorProps)} onClick={() => onNavItemSelect?.(itemId)} />;
}
