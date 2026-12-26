'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Box, Stack } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { gdsBreakpointByAlias } from './breakpoints';
import { GdsSegmentedControl } from './GdsFormControls';
import { StateBlock } from './StateBlock';
import { useGdsViewportFill } from './useGdsViewportFill.client';

/** Which panes of {@link GdsBrowseCanvas} are shown. */
export type GdsBrowseViewMode = 'list' | 'split' | 'map';

/** What a `list` render function receives. */
export interface GdsBrowsePaneProps {
  /** `id` of the selected result, shared with the map pane. */
  selectedId?: string;
  /** Selects a result in both panes. */
  onSelect: (id: string) => void;
  /** The mode on screen; `split` becomes `list` on compact widths. */
  renderedMode: GdsBrowseViewMode;
}

/** What the map adapter receives; it closes over its own data. */
export interface GdsBrowseCanvasMapAdapterProps {
  /** `id` of the selected result, shared with the list pane. */
  selectedId?: string;
  /** Reports a pin or marker activation. */
  onSelect: (id: string) => void;
  /** `split` or `map`, so the adapter can adapt its controls. A hidden map receives `split`. */
  renderedMode: 'split' | 'map';
}

/** State options of {@link useGdsBrowseCanvasState}. */
export interface UseGdsBrowseCanvasStateOptions {
  /** Controlled view mode. */
  viewMode?: GdsBrowseViewMode;
  /** Defaults to `split`. */
  defaultViewMode?: GdsBrowseViewMode;
  onViewModeChange?: (mode: GdsBrowseViewMode) => void;
  /** Controlled selection. Passing the property, even as `undefined`, controls it. */
  selectedId?: string;
  defaultSelectedId?: string;
  onSelectedIdChange?: (id: string) => void;
}

/** View mode and selection of a {@link GdsBrowseCanvas}. */
export interface GdsBrowseCanvasState {
  viewMode: GdsBrowseViewMode;
  setViewMode: (mode: GdsBrowseViewMode) => void;
  selectedId: string | undefined;
  select: (id: string) => void;
}

/** View mode and selection of a {@link GdsBrowseCanvas}, controlled or uncontrolled. */
export function useGdsBrowseCanvasState(options: UseGdsBrowseCanvasStateOptions = {}): GdsBrowseCanvasState {
  const { viewMode, defaultViewMode = 'split', onViewModeChange, selectedId, defaultSelectedId, onSelectedIdChange } = options;
  const [ownMode, setOwnMode] = useState(defaultViewMode);
  const [ownId, setOwnId] = useState(defaultSelectedId);
  return {
    viewMode: viewMode ?? ownMode,
    setViewMode: (mode) => {
      setOwnMode(mode);
      onViewModeChange?.(mode);
    },
    selectedId: 'selectedId' in options ? selectedId : ownId,
    select: (id) => {
      setOwnId(id);
      onSelectedIdChange?.(id);
    },
  };
}

/** Props for {@link GdsBrowseCanvas}. */
export interface GdsBrowseCanvasProps extends UseGdsBrowseCanvasStateOptions {
  /**
   * The result list; the canvas owns its scrolling. Put `data-gds-browse-selected` on the element
   * of the selected result: the list scrolls it into view when the selection changes.
   */
  list: ReactNode | ((pane: GdsBrowsePaneProps) => ReactNode);
  /**
   * Renders the map into a pane of definite height, so size the map to it (`height="100%"`). The
   * map stays mounted while hidden, and an engine must re-measure when its container is resized
   * (`GdsMap` does). Without an adapter only the list is offered.
   */
  mapAdapter?: (pane: GdsBrowseCanvasMapAdapterProps) => ReactNode;
  /**
   * `viewport` (default) is the dynamic viewport height less `topOffset` and `bottomOffset`;
   * `container` is the height of the parent, for example inside `GdsViewportFrame`.
   */
  fill?: 'viewport' | 'container';
  /**
   * CSS length of the sticky chrome above the canvas. Below a `DiscoveryShell` header:
   * `var(--gds-layout-header-height, 60px)`. Defaults to `0px`.
   */
  topOffset?: string;
  /**
   * CSS length reserved below the canvas. Above a `BottomTabBar`:
   * `calc(var(--gds-layout-bottom-bar-height, 64px) + var(--gds-safe-area-inset-bottom, 0px))`.
   * Defaults to the bottom safe-area inset.
   */
  bottomOffset?: string;
  /** Shows the list, split and map switcher. Defaults to true. */
  showModeSwitcher?: boolean;
  /** Accessible name of the list region. Defaults to the translated "Results". */
  listLabel?: string;
  /** Accessible name of the map region. Defaults to the translated "Map". */
  mapLabel?: string;
}

/**
 * A full-height browse surface with list, split and map modes. Both panes stay mounted, so the
 * map instance and the list scroll position survive every switch, and both share one selection.
 * While the on-screen keyboard is open, `fill="viewport"` shrinks to the visible height.
 *
 * @example
 * <GdsBrowseCanvas
 *   list={({ selectedId, onSelect }) => <Results selectedId={selectedId} onSelect={onSelect} />}
 *   mapAdapter={({ selectedId, onSelect }) => <ResultsMap selectedId={selectedId} onSelect={onSelect} />}
 *   topOffset="var(--gds-layout-header-height, 60px)"
 * />
 */
export function GdsBrowseCanvas({
  list,
  mapAdapter,
  fill = 'viewport',
  topOffset = '0px',
  bottomOffset = 'var(--gds-safe-area-inset-bottom, 0px)',
  showModeSwitcher = true,
  listLabel,
  mapLabel,
  ...state
}: GdsBrowseCanvasProps) {
  const { t } = useGdsTranslation();
  const { viewMode, setViewMode, selectedId, select } = useGdsBrowseCanvasState(state);
  const wide = useMediaQuery(`(min-width: ${gdsBreakpointByAlias.md})`, true) ?? true;
  const renderedMode: GdsBrowseViewMode = !wide && viewMode === 'split' ? 'list' : viewMode;
  const listVisible = renderedMode !== 'map' || !mapAdapter;
  const mapVisible = renderedMode !== 'list';
  const { ref, height, keyboardInset } = useGdsViewportFill({ enabled: fill === 'viewport' });
  const switcher = useRef<HTMLDivElement>(null);
  const listPane = useRef<HTMLDivElement>(null);
  const mapPane = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const revealed = useRef<string | undefined>(undefined);

  // Some engines reset the scroll position of an element that was `display: none`.
  useLayoutEffect(() => {
    if (listVisible && listPane.current) listPane.current.scrollTop = listScroll.current;
  }, [listVisible]);

  // Focus held by a pane that is being hidden moves to the switcher.
  useLayoutEffect(() => {
    const hidden = [listVisible ? null : listPane.current, mapVisible ? null : mapPane.current];
    if (!hidden.some((element) => element?.contains(document.activeElement))) return;
    const target = switcher.current?.querySelector<HTMLElement>('input:checked')
      ?? (listVisible ? listPane.current : mapPane.current);
    target?.focus();
  }, [listVisible, mapVisible]);

  // Results can arrive after the selection, so an unmatched selection stays pending.
  useEffect(() => {
    if (!listVisible || revealed.current === selectedId) return undefined;
    const pane = listPane.current;
    if (selectedId === undefined || !pane) {
      revealed.current = selectedId;
      return undefined;
    }
    const reveal = () => {
      const card = pane.querySelector('[data-gds-browse-selected]');
      if (!card) return false;
      revealed.current = selectedId;
      card.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return true;
    };
    if (reveal()) return undefined;
    const observer = new MutationObserver(() => {
      if (reveal()) observer.disconnect();
    });
    observer.observe(pane, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-gds-browse-selected'] });
    return () => observer.disconnect();
  }, [selectedId, listVisible]);

  const modes: Array<{ value: GdsBrowseViewMode; label: string }> = [
    { value: 'list', label: t('gds.browseCanvas.listModeLabel', 'List') },
    ...(mapAdapter && wide ? [{ value: 'split' as const, label: t('gds.browseCanvas.splitModeLabel', 'Split') }] : []),
    ...(mapAdapter ? [{ value: 'map' as const, label: t('gds.browseCanvas.mapModeLabel', 'Map') }] : []),
  ];
  const size: CSSProperties = fill === 'container'
    ? { height: '100%' }
    : {
        height: height !== undefined && keyboardInset > 0
          ? `calc(${height}px - ${bottomOffset})`
          : `calc(var(--gds-viewport-height, 100dvh) - ${topOffset} - ${bottomOffset})`,
      };
  const rail = renderedMode === 'split';

  return (
    <Stack ref={ref} gap="stack-gap-xtight" data-gds-browse-canvas={renderedMode} style={{ ...size, minHeight: 'var(--gds-layout-browse-canvas-min-height, 360px)' }}>
      {showModeSwitcher ? (
        <Box ref={switcher} style={{ flexShrink: 0 }}>
          <GdsSegmentedControl
            ariaLabel={t('gds.browseCanvas.modeSwitcherLabel', 'View mode')}
            options={modes}
            value={mapAdapter ? renderedMode : 'list'}
            onChange={setViewMode}
          />
        </Box>
      ) : null}
      <Box style={{ display: 'flex', flexDirection: !mapAdapter && !wide ? 'column' : 'row', flex: '1 1 0', minHeight: 0 }}>
        <Box
          ref={listPane}
          component="section"
          tabIndex={-1}
          aria-label={listLabel ?? t('gds.browseCanvas.listLabel', 'Results')}
          data-gds-browse-pane="list"
          pe={rail ? 'inline-gap' : undefined}
          onScroll={(event) => { if (listVisible) listScroll.current = event.currentTarget.scrollTop; }}
          style={{
            display: listVisible ? 'block' : 'none',
            flex: rail ? '0 0 var(--gds-layout-list-rail-width, 480px)' : '1 1 0',
            minWidth: 0,
            minHeight: 0,
            overflowY: 'auto',
            borderInlineEnd: rail
              ? 'var(--gds-stroke-width, 1px) var(--gds-stroke-style, solid) var(--gds-border-card, var(--mantine-color-default-border))'
              : undefined,
          }}
        >
          {typeof list === 'function' ? list({ selectedId, onSelect: select, renderedMode }) : list}
        </Box>
        <Box
          ref={mapPane}
          component="section"
          tabIndex={-1}
          aria-label={mapLabel ?? t('gds.browseCanvas.mapLabel', 'Map')}
          data-gds-browse-pane="map"
          style={{ display: mapVisible ? 'block' : 'none', flex: '1 1 0', minWidth: 0, minHeight: 0, overflow: 'hidden', position: 'relative' }}
        >
          {mapAdapter ? mapAdapter({ selectedId, onSelect: select, renderedMode: renderedMode === 'map' ? 'map' : 'split' }) : (
            <StateBlock
              variant="empty"
              title={t('gds.browseCanvas.listOnlyTitle', 'Map not available')}
              description={t('gds.browseCanvas.listOnlyDescription', 'Use the list to browse the results.')}
            />
          )}
        </Box>
      </Box>
    </Stack>
  );
}
