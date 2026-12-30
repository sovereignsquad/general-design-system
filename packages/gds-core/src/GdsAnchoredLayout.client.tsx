'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Box } from '@mantine/core';
import { GdsJumpToLatest } from './GdsJumpToLatest.client';
import { useReadingPosition } from './useReadingPosition.client';

/** Props for {@link GdsAnchoredLayout}. */
export interface GdsAnchoredLayoutProps {
  /** The part that scrolls. */
  children: ReactNode;
  /** Held at the bottom as one block, such as a message box. It never scrolls away. */
  bottom?: ReactNode;
  /**
   * For a conversation or a log: opens at the end, stays there while the reader is there, and
   * otherwise offers a button back to it. Leave off around a `GdsMessageThread` with
   * `height="100%"`, which does this itself. Defaults to false.
   */
  followLatest?: boolean;
  /** With `followLatest`, a new value goes to the end again, such as after the reader sends. */
  followKey?: string | number;
  /** Names the scrolling part for assistive technology and makes it a region. */
  label?: string;
}

/**
 * A scrolling part above a bottom block, both placed by layout: no height is measured. It fills a
 * parent of definite height or a flex column, such as `DiscoveryShell contentLayout="anchored"`,
 * which also keeps it above the phone keyboard.
 *
 * @example
 * <GdsAnchoredLayout bottom={<GdsChatComposer value={text} onChange={setText} onSend={send} />}>
 *   <GdsMessageThread ariaLabel="Messages" selfId={me} messages={messages} height="100%" />
 * </GdsAnchoredLayout>
 */
export function GdsAnchoredLayout({ children, bottom, followLatest = false, followKey, label }: GdsAnchoredLayoutProps) {
  const { viewportRef, contentRef, atEnd, remember, follow, toEnd } = useReadingPosition(followLatest);
  const lastFollowKey = useRef(followKey);

  useLayoutEffect(() => {
    if (lastFollowKey.current === followKey) return;
    lastFollowKey.current = followKey;
    if (followLatest) follow();
  });

  return (
    <Box
      data-gds-anchored-layout=""
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gds-space-stack-gap-tight)', flex: '1 1 0%', height: '100%', minHeight: 0, minWidth: 0 }}
    >
      <Box
        ref={viewportRef}
        role={label ? 'region' : undefined}
        aria-label={label}
        tabIndex={0}
        onScroll={followLatest ? remember : undefined}
        data-gds-anchored-scroll=""
        data-gds-message-viewport={followLatest ? '' : undefined}
        data-gds-pull-ignore={followLatest ? '' : undefined}
        style={{ position: 'relative', flex: '1 1 0%', minHeight: 0, overflowY: 'auto', overflowAnchor: followLatest ? 'none' : undefined, overscrollBehavior: 'contain' }}
      >
        {followLatest ? <div ref={contentRef}>{children}</div> : children}
      </Box>
      {followLatest && !atEnd ? <GdsJumpToLatest onJump={toEnd} /> : null}
      {bottom ? <Box data-gds-anchored-bottom="" style={{ flex: 'none' }}>{bottom}</Box> : null}
    </Box>
  );
}
