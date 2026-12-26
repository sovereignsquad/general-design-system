'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Box, Stack } from '@mantine/core';
import { useMediaQuery, useReducedMotion } from '@mantine/hooks';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { gdsBreakpointByAlias } from './breakpoints';
import { GdsSegmentedControl } from './GdsFormControls';
import { StateBlock } from './StateBlock';
import { useGdsViewportFill } from './useGdsViewportFill.client';

/** Smallest height of the canvas, in pixels. */
export const GDS_BROWSE_CANVAS_MIN_HEIGHT_PX = 360;

/** Which panes of {@link GdsBrowseCanvas} are shown. */
export type GdsBrowseViewMode = 'list' | 'split' | 'map';

/** What both panes receive to stay in step. */
export interface GdsBrowsePaneProps {
  /** `id` of the selected result, or null. */
  selectedId: string | null;
  /** Selects a result in both panes. */
  onSelect: (id: string | null) => void;
  /** The mode on screen; `split` becomes `list` on compact widths. */
  renderedMode: GdsBrowseViewMode;
}

/** State options of {@link useGdsBrowseCanvasState}. */
export interface UseGdsBrowseCanvasStateOptions {
  viewMode?: GdsBrowseViewMode;
  /** Defaults to `split`. */
  defaultViewMode?: GdsBrowseViewMode;
  onViewModeChange?: (mode: GdsBrowseViewMode) => void;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
}

/** View mode and selection of a {@link GdsBrowseCanvas}, controlled or uncontrolled. */
export function useGdsBrowseCanvasState({
  viewMode,
  defaultViewMode = 'split',
  onViewModeChange,
  selectedId,
  defaultSelectedId = null,
  onSelectedIdChange,
}: UseGdsBrowseCanvasStateOptions = {}) {
  const [ownMode, setOwnMode] = useState(defaultViewMode);
  const [ownId, setOwnId] = useState(defaultSelectedId);
  return {
    viewMode: viewMode ?? ownMode,
    setViewMode: (mode: GdsBrowseViewMode) => {
      setOwnMode(mode);
      onViewModeChange?.(mode);
    },
    selectedId: selectedId === undefined ? ownId : selectedId,
    setSelectedId: (id: string | null) => {
      setOwnId(id);
      onSelectedIdChange?.(id);
    },
  };
}

/** Props for {@link GdsBrowseCanvas}. */
export interface GdsBrowseCanvasProps extends UseGdsBrowseCanvasStateOptions {
  /** The result list. Put `data-gds-browse-selected` on the selected entry to have it revealed. */
  list: ReactNode | ((pane: GdsBrowsePaneProps) => ReactNode);
  /** Renders the map; without it the map pane explains that only the list is available. */
  mapAdapter?: (pane: GdsBrowsePaneProps) => ReactNode;
  /** `viewport` fills the visible viewport below the canvas top; `container` fills its parent. */
  fill?: 'viewport' | 'container';
  /** Height of sticky chrome above the canvas, used until it is measured. Defaults to `0px`. */
  topOffset?: string;
  /** Height reserved below the canvas. Defaults to the bottom safe-area inset. */
  bottomOffset?: string;
}

/**
 * A full-height browse surface with list, split and map modes. Both panes stay mounted, so the
 * map instance and the list scroll position survive every switch, and both share one selection.
 *
 * @example
 * <GdsBrowseCanvas list={({ selectedId, onSelect }) => <Results selectedId={selectedId} onSelect={onSelect} />}
 *   mapAdapter={({ selectedId, onSelect }) => <ResultsMap selectedId={selectedId} onSelect={onSelect} />} />
 */
export function GdsBrowseCanvas({ list, mapAdapter, fill = 'viewport', topOffset = '0px', bottomOffset = 'var(--gds-safe-area-inset-bottom, 0px)', ...state }: GdsBrowseCanvasProps) {
  const { t } = useGdsTranslation();
  const { viewMode, setViewMode, selectedId, setSelectedId } = useGdsBrowseCanvasState(state);
  const wide = useMediaQuery(`(min-width: ${gdsBreakpointByAlias.md})`, true) ?? true;
  const reducedMotion = useReducedMotion();
  const renderedMode: GdsBrowseViewMode = !wide && viewMode === 'split' ? 'list' : viewMode;
  const { ref, height } = useGdsViewportFill({ enabled: fill === 'viewport' });
  const switcher = useRef<HTMLDivElement>(null);
  const listPane = useRef<HTMLDivElement>(null);
  const focusedPane = useRef<'list' | 'map' | null>(null);
  const pane: GdsBrowsePaneProps = { selectedId, onSelect: setSelectedId, renderedMode };

  useEffect(() => {
    if (selectedId === null || renderedMode === 'map') return;
    listPane.current?.querySelector('[data-gds-browse-selected]')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [selectedId, renderedMode, reducedMotion]);

  // Hiding the pane that holds focus moves focus to the mode switcher.
  useEffect(() => {
    const held = focusedPane.current;
    if (!held || renderedMode === 'split' || renderedMode === held) return;
    focusedPane.current = null;
    switcher.current?.querySelector<HTMLElement>('input:checked')?.focus();
  }, [renderedMode]);

  const modes: Array<{ value: GdsBrowseViewMode; label: string }> = [
    { value: 'list', label: t('gds.browseCanvas.listModeLabel', 'List') },
    ...(wide ? [{ value: 'split' as const, label: t('gds.browseCanvas.splitModeLabel', 'Split') }] : []),
    { value: 'map', label: t('gds.browseCanvas.mapModeLabel', 'Map') },
  ];
  const size: CSSProperties = fill === 'container'
    ? { height: '100%' }
    : { height: height === undefined ? `calc(100dvh - ${topOffset} - ${bottomOffset})` : `calc(${height}px - ${bottomOffset})` };

  return (
    <Stack ref={ref} gap="stack-gap-xtight" data-gds-browse-canvas={renderedMode} style={{ ...size, minHeight: GDS_BROWSE_CANVAS_MIN_HEIGHT_PX }}>
      <Box ref={switcher} style={{ flexShrink: 0 }}>
        <GdsSegmentedControl ariaLabel={t('gds.browseCanvas.modeSwitcherLabel', 'View')} options={modes} value={renderedMode} onChange={setViewMode} />
      </Box>
      <Box style={{ display: 'flex', flex: '1 1 0', minHeight: 0, gap: 'var(--gds-space-stack-gap)' }}>
        <Box
          ref={listPane}
          component="section"
          aria-label={t('gds.browseCanvas.listLabel', 'Results')}
          data-gds-browse-pane="list"
          onFocus={() => { focusedPane.current = 'list'; }}
          style={{
            display: renderedMode === 'map' ? 'none' : 'block',
            flex: renderedMode === 'split' ? '0 1 var(--gds-layout-list-rail-width, 480px)' : '1 1 0',
            minWidth: 0,
            overflowY: 'auto',
          }}
        >
          {typeof list === 'function' ? list(pane) : list}
        </Box>
        <Box
          component="section"
          aria-label={t('gds.browseCanvas.mapLabel', 'Map')}
          data-gds-browse-pane="map"
          onFocus={() => { focusedPane.current = 'map'; }}
          style={{ display: renderedMode === 'list' ? 'none' : 'block', flex: '1 1 0', minWidth: 0, overflow: 'hidden', position: 'relative' }}
        >
          {mapAdapter ? mapAdapter(pane) : (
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
