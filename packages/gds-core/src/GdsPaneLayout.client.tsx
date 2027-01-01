'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { Box, Button } from '@mantine/core';
import { useUncontrolled } from '@mantine/hooks';
import { GdsIcons } from './icons';
import { useGdsLayoutClass } from './useGdsLayoutClass.client';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** A pane of a {@link GdsPaneLayout}. */
export type GdsPaneName = 'list' | 'content' | 'info';

const PANES: readonly GdsPaneName[] = ['list', 'content', 'info'];

/** A pane beside the main content. */
export interface GdsPane {
  /** Accessible name of the pane, such as "Conversations". */
  label: string;
  /** What the pane shows. */
  content: ReactNode;
}

/** Props for {@link GdsPaneLayout}. */
export interface GdsPaneLayoutProps {
  /** The main content, such as a conversation or a board. */
  children: ReactNode;
  /** Accessible name of the main content. */
  label: string;
  /** What the reader chooses from, at the start side. Leave it out for a page without a list. */
  list?: GdsPane;
  /** About the chosen item, at the end side. Leave it out when there is nothing to show. */
  info?: GdsPane;
  /**
   * The pane the reader is in. It decides what shows while there is not room for all panes: on its
   * own on `stack`, and beside the list on `split`, where `list` and `content` both show the content.
   */
  view?: GdsPaneName;
  /**
   * First `view` when it is not controlled. Defaults to `list`, or to `content` without a list and
   * for `variant="sections"`.
   */
  defaultView?: GdsPaneName;
  /** Called when a `GdsPaneButton` or `setView` goes to another pane. */
  onViewChange?: (view: GdsPaneName) => void;
  /**
   * `sections` is for a page of sections of cards, such as settings or help: the list is a
   * `GdsTabNav` of the sections, on top of the content on `stack` and a narrow column beside it
   * otherwise. Defaults to `panes`.
   */
  variant?: 'panes' | 'sections';
  /** What the content shows, such as the id of the section. A new value scrolls it back to its top. */
  contentKey?: string | number;
}

/** What {@link useGdsPanes} returns. */
export interface GdsPanesState {
  /** The pane the reader is in. */
  view: GdsPaneName;
  /** Goes to a pane. */
  setView: (view: GdsPaneName) => void;
  /** Whether the list is on screen: leave out a way back to it while it is. */
  listVisible: boolean;
  /** Whether the information pane is on screen. */
  infoVisible: boolean;
}

const GdsPanesContext = createContext<GdsPanesState | null>(null);

/**
 * The state of the enclosing {@link GdsPaneLayout}. On the server and while hydrating only the pane
 * of `view` counts as visible; the measured value follows before the first paint. For a button to
 * another pane use {@link GdsPaneButton}, which the stylesheet hides without waiting for it.
 */
export function useGdsPanes(): GdsPanesState {
  const state = useContext(GdsPanesContext);
  if (!state) throw new Error('useGdsPanes and GdsPaneButton need a GdsPaneLayout around them.');
  return state;
}

const shown = (pane: HTMLElement | null | undefined) => Boolean(pane && getComputedStyle(pane).visibility !== 'hidden');

/**
 * A list, its content and information about it, side by side as far as the screen allows: one pane on
 * `stack`, list and content on `split`, all three on `full` (`gdsLayoutClassQuery`), and fewer where
 * enlarged text leaves no room. The panes fill the width and height, and each scrolls on its own. All
 * of them stay mounted and keep their scroll position when the device turns.
 *
 * With `variant="sections"` the list stays on screen on `stack` too, above the content.
 *
 * It fills a parent of definite height or a flex column, such as `DiscoveryShell
 * contentLayout="anchored"` with `shellPadding={0}`. Requires `@sovereignsquad/gds-theme/styles.css`.
 *
 * @example
 * <GdsPaneLayout
 *   view={view}
 *   onViewChange={setView}
 *   list={{ label: 'Conversations', content: <Conversations onOpen={() => setView('content')} /> }}
 *   label="Conversation"
 *   info={{ label: 'Details', content: <Details /> }}
 * >
 *   <GdsPaneButton to="list">Conversations</GdsPaneButton>
 *   <Conversation />
 * </GdsPaneLayout>
 *
 * @example
 * <GdsPaneLayout
 *   variant="sections"
 *   contentKey={section}
 *   list={{ label: 'Sections', content: <GdsTabNav ariaLabel="Settings" activeHref={section} items={sections} /> }}
 *   label="Settings"
 * >
 *   <GdsGrid columns="auto-fit" minColumnWidth="card">{cards}</GdsGrid>
 * </GdsPaneLayout>
 */
export function GdsPaneLayout({ children, label, list, info, view: viewProp, defaultView, onViewChange, variant = 'panes', contentKey }: GdsPaneLayoutProps) {
  const sections = variant === 'sections' && Boolean(list);
  const [requested, setView] = useUncontrolled<GdsPaneName>({
    value: viewProp,
    defaultValue: defaultView,
    finalValue: list && !sections ? 'list' : 'content',
    onChange: onViewChange,
  });
  // A pane that is not there cannot be shown.
  const view = (requested === 'list' && !list) || (requested === 'info' && !info) ? 'content' : requested;
  const layoutClass = useGdsLayoutClass();
  const row = useRef<HTMLDivElement>(null);
  const focusedPane = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState({ list: view === 'list' || (sections && view === 'content'), info: view === 'info' });
  const pane = useCallback((name: GdsPaneName) => row.current?.querySelector<HTMLElement>(`:scope > [data-gds-pane="${name}"]`), []);

  // The stylesheet decides which panes show; this reads the answer, and moves the focus out of a
  // pane that has gone.
  const measure = useCallback(() => {
    const next = { list: shown(pane('list')), info: shown(pane('info')) };
    setVisible((current) => (current.list === next.list && current.info === next.info ? current : next));
    if (!focusedPane.current || shown(focusedPane.current)) return;
    focusedPane.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && !row.current?.contains(active)) return;
    pane(view)?.focus({ preventScroll: true });
  }, [pane, view]);

  useIsomorphicLayoutEffect(measure, [measure, layoutClass, sections, Boolean(list), Boolean(info)]);
  const shownKey = useRef(contentKey);
  useIsomorphicLayoutEffect(() => {
    if (shownKey.current === contentKey) return;
    shownKey.current = contentKey;
    const content = pane('content');
    if (content) content.scrollTop = 0;
  }, [contentKey, pane]);
  useEffect(() => {
    if (!row.current || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(row.current);
    return () => observer.disconnect();
  }, [measure]);

  const state = useMemo(
    () => ({ view, setView, listVisible: visible.list, infoVisible: visible.info }),
    [view, setView, visible],
  );
  const parts: Record<GdsPaneName, GdsPane | undefined> = { list, content: { label, content: children }, info };

  return (
    <GdsPanesContext.Provider value={state}>
      <Box data-gds-panes="">
        <Box
          ref={row}
          data-gds-panes-row=""
          data-view={view}
          data-list={list ? '' : undefined}
          data-sections={sections ? '' : undefined}
          data-info={info ? '' : undefined}
          onFocus={(event: FocusEvent<HTMLElement>) => {
            focusedPane.current = PANES.map(pane).find((node) => node?.contains(event.target)) ?? null;
          }}
          onBlur={() => {
            if (shown(focusedPane.current)) focusedPane.current = null;
          }}
        >
          {PANES.map((name) => {
            const part = parts[name];
            return part ? (
              <Box key={name} component="section" aria-label={part.label} tabIndex={0} data-gds-pane={name}>
                {part.content}
              </Box>
            ) : null;
          })}
        </Box>
      </Box>
    </GdsPanesContext.Provider>
  );
}

/** Props for {@link GdsPaneButton}. */
export interface GdsPaneButtonProps {
  /** The pane it goes to. */
  to: GdsPaneName;
  /** Visible label, such as the name of the pane. */
  children: ReactNode;
}

/**
 * Goes to another pane of the enclosing {@link GdsPaneLayout}, and is not shown while that pane is on
 * screen: the way back to the list of an opened item, or the way to its details. Focus moves to the
 * pane it opens.
 */
export function GdsPaneButton({ to, children }: GdsPaneButtonProps) {
  const { view, setView } = useGdsPanes();
  const back = PANES.indexOf(to) < PANES.indexOf(view === 'list' ? 'content' : view);
  return (
    <Button
      variant="subtle"
      leftSection={back ? <GdsIcons.Back size="1rem" aria-hidden="true" data-gds-pane-back="" /> : undefined}
      onClick={() => setView(to)}
      data-gds-pane-to={to}
    >
      {children}
    </Button>
  );
}
