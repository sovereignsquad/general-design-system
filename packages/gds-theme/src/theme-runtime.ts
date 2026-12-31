'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useBrowserLayoutEffect, useGdsHydrating } from './hydration.client';
import { useGdsThemeScope } from './theme-scope.client';
import { useSafeMantineTheme } from '@mantine/core';
import type { MantineThemeOverride } from '@mantine/core';
import { GDS_STATIC_FONT_LANE, isGdsFontLaneId, resolveGdsFontLane, type GdsFontLaneId } from './font-lanes';
import { getGdsThemePresets, resolveGdsThemePreset, type GdsThemePresetId } from './theme-presets';
import { getGdsThemeFontLanes, getGdsThemeLayoutStructure, getGdsVibeThemeCssVariables, isGdsThemeSketch } from './vibe-themes';
import type { GdsLayoutStructure } from './axes';
import { normalizeGdsThemePresetId } from './presets/aliases';
import { normalizeGdsStyleProfile, type GdsStyleProfile } from './style-profiles';

/** Requested color scheme: fixed `'light'`/`'dark'`, or `'auto'` to follow the OS. */
export type GdsThemeScheme = 'light' | 'dark' | 'auto';

/** The serializable theme selection persisted to storage. */
export interface GdsStoredThemePresetState {
  /** Selected theme preset. */
  preset: GdsThemePresetId;
  /** Selected color scheme. */
  colorScheme: GdsThemeScheme;
  /** Body font lane in effect: the user's choice, or the preset's own body lane. */
  fontLane: GdsFontLaneId;
  /** `theme` (default): the preset's typography axis decides the fonts. `user`: `fontLane` overrides them. */
  fontLaneSource?: 'theme' | 'user';
  /** Identity/cache key derived from the whole selection. */
  runtimeKey?: string;
  /** Primary color for the `'brand'` preset lane. */
  brandPrimary?: string;
  /** Flat-surfaces flag for the `'brand'` preset lane. */
  brandFlatSurfaces?: boolean;
  /** Editorial-serif flag for the `'brand'` preset lane. */
  brandEditorialSerif?: boolean;
  /** Style profile applied to the preset's shape, density and elevation axes. Defaults to `default`. */
  styleProfile?: GdsStyleProfile;
}

/** A stored selection plus the resolved Mantine theme it produces. */
export interface GdsThemePresetSelection extends GdsStoredThemePresetState {
  /** Resolved Mantine theme override for the current selection. */
  theme: MantineThemeOverride;
}

/** Options for `useGdsThemePresetState`. */
export interface UseGdsThemePresetStateOptions {
  /** localStorage key used to persist the selection. */
  storageKey?: string;
  /** Initial selection applied when nothing is stored. */
  initialSelection?: Partial<GdsStoredThemePresetState>;
  /** When `true` (default), writes scheme/preset/font attributes and vibe CSS variables to `<html>`. */
  applyToDocument?: boolean;
}

/** Return value of `useGdsThemePresetState`: the current selection and setters for each facet. */
export interface UseGdsThemePresetStateResult {
  /** Current resolved selection. */
  selection: GdsThemePresetSelection;
  /** Replaces the selection from a partial stored state. */
  setSelection: (selection: Partial<GdsStoredThemePresetState>) => void;
  /** Updates the preset only. */
  setPreset: (preset: GdsThemePresetId) => void;
  /** Updates the color scheme only. */
  setScheme: (scheme: GdsThemeScheme) => void;
  /** Updates the font lane only. */
  /** Overrides the preset's fonts with a lane; `null` returns to the preset's own fonts. */
  setFontLane: (fontLane: GdsFontLaneId | null) => void;
  /** Updates the style profile only. */
  setStyleProfile: (styleProfile: GdsStyleProfile) => void;
  /** Updates the brand-lane options only. */
  setBrandOptions: (options: Pick<GdsStoredThemePresetState, 'brandPrimary' | 'brandFlatSurfaces' | 'brandEditorialSerif'>) => void;
  /** Resets to the initial selection. */
  reset: () => void;
}

const defaultStorageKey = 'gds-theme-preset-selection';

function isThemePresetId(value: unknown): value is GdsThemePresetId {
  return typeof value === 'string' && getGdsThemePresets().some((preset) => preset.id === value);
}

function isScheme(value: unknown): value is GdsThemeScheme {
  return value === 'light' || value === 'dark' || value === 'auto';
}

/**
 * Normalizes a partial stored selection into a full selection: each field is
 * validated and defaulted (`default` preset, `light` scheme, `inter` font,
 * `blue` brand primary, flat surfaces on, serif off), a `runtimeKey` is derived,
 * and the resolved Mantine theme (preset + font lane) is attached.
 */
export function createGdsThemePresetSelection(stored: Partial<GdsStoredThemePresetState> = {}): GdsThemePresetSelection {
  // A deprecated preset id, e.g. one stored before the rename, resolves to its replacement.
  const requested = typeof stored.preset === 'string' ? normalizeGdsThemePresetId(stored.preset) : stored.preset;
  const preset = isThemePresetId(requested) ? requested : 'default';
  const colorScheme = isScheme(stored.colorScheme) ? stored.colorScheme : 'light';
  const fontLaneSource = stored.fontLaneSource === 'user' && isGdsFontLaneId(stored.fontLane) ? 'user' : 'theme';
  const fontLane = fontLaneSource === 'user' ? stored.fontLane as GdsFontLaneId : getGdsThemeFontLanes(preset).body as GdsFontLaneId;
  const brandPrimary = typeof stored.brandPrimary === 'string' ? stored.brandPrimary : 'blue';
  const brandFlatSurfaces = typeof stored.brandFlatSurfaces === 'boolean' ? stored.brandFlatSurfaces : true;
  const brandEditorialSerif = typeof stored.brandEditorialSerif === 'boolean' ? stored.brandEditorialSerif : false;
  const styleProfile = normalizeGdsStyleProfile(stored.styleProfile);
  // The default profile adds nothing, so keys stored before style profiles existed stay valid.
  const runtimeKey = `${preset}-${colorScheme}-${brandPrimary}-${brandFlatSurfaces}-${brandEditorialSerif}-${fontLane}${styleProfile === 'default' ? '' : `-${styleProfile}`}`;
  const presetTheme = resolveGdsThemePreset(preset, {
    brandPrimary,
    brandFlatSurfaces,
    brandEditorialSerif,
  });

  return {
    preset,
    colorScheme,
    theme: fontLaneSource === 'user' ? overrideThemeFontLane(presetTheme, fontLane) : presetTheme,
    fontLane,
    fontLaneSource,
    runtimeKey,
    brandPrimary,
    brandFlatSurfaces,
    brandEditorialSerif,
    styleProfile,
  };
}

function readStoredSelection(storageKey: string, initialSelection?: Partial<GdsStoredThemePresetState>) {
  if (typeof window === 'undefined') {
    return createGdsThemePresetSelection(initialSelection);
  }

  try {
    const stored = window.localStorage.getItem(storageKey);
    return createGdsThemePresetSelection(stored ? JSON.parse(stored) as Partial<GdsStoredThemePresetState> : initialSelection);
  } catch {
    return createGdsThemePresetSelection(initialSelection);
  }
}

function persistSelection(storageKey: string, selection: GdsThemePresetSelection) {
  if (typeof window === 'undefined') {
    return;
  }

  const stored: GdsStoredThemePresetState = {
    preset: selection.preset,
    colorScheme: selection.colorScheme,
    fontLane: selection.fontLane,
    fontLaneSource: selection.fontLaneSource,
    runtimeKey: selection.runtimeKey,
    brandPrimary: selection.brandPrimary,
    brandFlatSurfaces: selection.brandFlatSurfaces,
    brandEditorialSerif: selection.brandEditorialSerif,
    styleProfile: selection.styleProfile,
  };

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(stored));
  } catch {
    // Runtime theme application must continue when preference storage is blocked.
  }
}

function resolveDocumentScheme(selection: GdsThemePresetSelection) {
  if (selection.colorScheme !== 'auto') {
    return selection.colorScheme;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const FONT_LANE_LINK_ID = 'gds-font-lane-stylesheet';

/**
 * Ensures one non-blocking `<link rel="stylesheet">` per font lane in use, matching each lane's
 * declared `loadStrategy: 'non-blocking-stylesheet'` (see font-lanes.ts): links are added for
 * lanes that need one and removed for lanes no longer in use. The `'inter'` lane is loaded
 * statically by the package stylesheet, and lanes with no `cssImportUrl` need no link.
 * The first lane keeps the id `gds-font-lane-stylesheet`; others get `-2`, `-3`.
 */
function applyFontLaneStylesheets(fontLaneIds: readonly string[]) {
  const wanted = [...new Set(fontLaneIds)]
    .filter((id) => id !== GDS_STATIC_FONT_LANE)
    .map((id) => resolveGdsFontLane(id))
    .filter((lane) => Boolean(lane.cssImportUrl));
  const existing = [...document.querySelectorAll<HTMLLinkElement>(`link[id^="${FONT_LANE_LINK_ID}"]`)];
  const current = existing.map((link) => link.getAttribute('data-gds-font-lane'));
  if (current.length === wanted.length && wanted.every((lane, i) => current[i] === lane.id)) return;
  existing.forEach((link) => link.remove());
  wanted.forEach((lane, i) => {
    const link = document.createElement('link');
    link.id = i === 0 ? FONT_LANE_LINK_ID : `${FONT_LANE_LINK_ID}-${i + 1}`;
    link.rel = 'stylesheet';
    link.href = lane.cssImportUrl as string;
    link.setAttribute('data-gds-font-lane', lane.id);
    document.head.appendChild(link);
  });
}

/** Vibe variables a preset may omit; cleared on apply when the new preset does not emit them. */
const OPTIONAL_VIBE_VARIABLES = ['--gds-vibe-card'];

/**
 * A visitor's font lane overrides the preset's body and display lanes. The preset's mono lane
 * stays, and the families stay `var()` references so the override reaches every component
 * through the typography axis variables.
 */
function overrideThemeFontLane(theme: MantineThemeOverride, laneId: GdsFontLaneId): MantineThemeOverride {
  return { ...theme, other: { ...theme.other, gdsFontLane: laneId, gdsFontLaneSource: 'user' } };
}

function applyDocumentRuntime(selection: GdsThemePresetSelection) {
  const documentScheme = resolveDocumentScheme(selection);
  const vibeVariables = getGdsVibeThemeCssVariables(selection.preset, documentScheme, { styleProfile: selection.styleProfile });
  if (selection.fontLaneSource === 'user') {
    const lane = resolveGdsFontLane(selection.fontLane);
    vibeVariables['--gds-font-family-body'] = lane.body;
    vibeVariables['--gds-font-family-display'] = lane.heading;
    vibeVariables['--gds-font-lane-body'] = lane.id;
    vibeVariables['--gds-font-lane-display'] = lane.id;
  }

  document.documentElement.setAttribute('data-mantine-color-scheme', documentScheme);
  document.documentElement.setAttribute('data-gds-theme-preset', selection.preset);
  document.documentElement.setAttribute('data-gds-theme-runtime', selection.runtimeKey ?? `${selection.preset}-${selection.colorScheme}`);
  document.documentElement.setAttribute('data-gds-font-lane', selection.fontLane);
  document.documentElement.setAttribute('data-gds-style-profile', selection.styleProfile ?? 'default');
  document.documentElement.toggleAttribute('data-gds-sketch', isGdsThemeSketch(selection.preset));
  const themeLanes = getGdsThemeFontLanes(selection.preset);
  applyFontLaneStylesheets(selection.fontLaneSource === 'user'
    ? [selection.fontLane, themeLanes.mono]
    : [themeLanes.display, themeLanes.body, themeLanes.mono]);

  Object.entries(vibeVariables).forEach(([property, value]) => {
    document.documentElement.style.setProperty(property, value);
  });
  // Emitted only for a preset and scheme with an opaque surface; a switch away must clear it.
  for (const property of OPTIONAL_VIBE_VARIABLES) {
    if (!(property in vibeVariables)) document.documentElement.style.removeProperty(property);
  }

  return documentScheme;
}


/** What {@link useGdsAmbientTheme} resolves: the preset and scheme the document is actually themed by. */
export interface GdsAmbientTheme {
  preset: string;
  colorScheme: 'light' | 'dark';
}

const AMBIENT_ATTRIBUTES = ['data-gds-theme-preset', 'data-mantine-color-scheme'];

function subscribeToAmbientTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: AMBIENT_ATTRIBUTES });
  return () => observer.disconnect();
}

const readAmbientAttributes = () => AMBIENT_ATTRIBUTES.map((name) => document.documentElement.getAttribute(name) ?? '').join('|');

/**
 * The ambient theme, for components that must bake resolved values.
 *
 * Most components read `var(--gds-*)` and the cascade re-resolves them on a theme switch for
 * free. A component whose output leaves the cascade — engine-injected markup (Leaflet
 * markers), SVG data URIs — must resolve concrete values, which requires knowing which theme
 * is active.
 *
 * Source of truth is the pair of attributes the runtime writes to `<html>`
 * (`data-gds-theme-preset`, `data-mantine-color-scheme`), readable under any provider that
 * owns theming. A MutationObserver keeps the value live, so a baked-value component keyed on
 * it re-renders on a theme switch. On the server and while hydrating it returns the preset of the
 * provider's theme (`getGdsThemePresetDocument` records it), else `default`, in light; the
 * attributes follow right after hydration.
 */
export function useGdsAmbientTheme(): GdsAmbientTheme {
  const themePreset = useSafeMantineTheme().other?.gdsPresetId as string | undefined;
  const attributes = useSyncExternalStore(subscribeToAmbientTheme, readAmbientAttributes, () => '|');
  return useMemo(() => {
    const [preset, colorScheme] = attributes.split('|');
    return { preset: preset || themePreset || 'default', colorScheme: colorScheme === 'dark' ? 'dark' : 'light' };
  }, [attributes, themePreset]);
}

/**
 * The page structure of the ambient theme preset: where navigation sits, how the header
 * aligns and how wide content runs. Shells read it so selecting a theme re-lays out the page.
 * Follows {@link useGdsAmbientTheme}, so it updates when the runtime switches presets. A Mantine
 * theme from `createBrandTheme` that declares geometry (`archetype` or `axes`) carries its own
 * structure in `other.gdsLayoutStructure`, which wins over the ambient preset. Inside a
 * `GdsVibeThemeScope`, the scoped preset's structure wins over both.
 */
export function useGdsLayoutStructure(): GdsLayoutStructure {
  const { preset } = useGdsAmbientTheme();
  const scope = useGdsThemeScope();
  const brandStructure = useSafeMantineTheme().other?.gdsLayoutStructure as GdsLayoutStructure | undefined;
  if (scope) return { ...getGdsThemeLayoutStructure(scope.preset), ...scope.structure };
  return brandStructure ?? getGdsThemeLayoutStructure(preset);
}

/**
 * Client hook managing theme-preset selection: hydrates from localStorage,
 * persists changes, and (when `applyToDocument`) writes the scheme/preset/font
 * attributes and vibe CSS variables to `<html>` — reconciling `'auto'` scheme
 * with the OS preference and guarding the color-scheme attribute against
 * external mutation. Returns the selection and per-facet setters.
 */
export function useGdsThemePresetState({
  storageKey = defaultStorageKey,
  initialSelection,
  applyToDocument = true,
}: UseGdsThemePresetStateOptions = {}): UseGdsThemePresetStateResult {
  const hydrating = useGdsHydrating();
  const [selection, setSelection] = useState<GdsThemePresetSelection>(() => (
    hydrating ? createGdsThemePresetSelection(initialSelection) : readStoredSelection(storageKey, initialSelection)
  ));

  // The server cannot read storage, so it rendered `initialSelection`. The stored selection follows
  // before the first paint, and only then is anything written to the document or to storage.
  useBrowserLayoutEffect(() => {
    if (hydrating) setSelection(readStoredSelection(storageKey, initialSelection));
  }, [hydrating, storageKey, initialSelection]);

  useEffect(() => {
    if (hydrating) return undefined;
    let expectedDocumentScheme: 'light' | 'dark' | undefined;
    let schemeObserver: MutationObserver | undefined;

    if (applyToDocument) {
      expectedDocumentScheme = applyDocumentRuntime(selection);

      schemeObserver = new MutationObserver(() => {
        if (
          expectedDocumentScheme
          && document.documentElement.getAttribute('data-mantine-color-scheme') !== expectedDocumentScheme
        ) {
          document.documentElement.setAttribute('data-mantine-color-scheme', expectedDocumentScheme);
        }
      });
      schemeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-mantine-color-scheme'],
      });
    }

    persistSelection(storageKey, selection);

    if (!applyToDocument || selection.colorScheme !== 'auto') {
      return () => {
        schemeObserver?.disconnect();
      };
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      expectedDocumentScheme = applyDocumentRuntime(selection);
    };
    mediaQuery.addEventListener('change', handleChange);

    return () => {
      schemeObserver?.disconnect();
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [applyToDocument, hydrating, selection, storageKey]);

  const setRuntimeSelection = useCallback((nextSelection: Partial<GdsStoredThemePresetState>) => {
    setSelection(createGdsThemePresetSelection(nextSelection));
  }, []);

  const setPreset = useCallback((preset: GdsThemePresetId) => {
    setSelection((current) => createGdsThemePresetSelection({ ...current, preset }));
  }, []);

  const setScheme = useCallback((colorScheme: GdsThemeScheme) => {
    setSelection((current) => createGdsThemePresetSelection({ ...current, colorScheme }));
  }, []);

  const setFontLane = useCallback((fontLane: GdsFontLaneId | null) => {
    setSelection((current) => createGdsThemePresetSelection(
      fontLane ? { ...current, fontLane, fontLaneSource: 'user' } : { ...current, fontLaneSource: 'theme' },
    ));
  }, []);

  const setStyleProfile = useCallback((styleProfile: GdsStyleProfile) => {
    setSelection((current) => createGdsThemePresetSelection({ ...current, styleProfile }));
  }, []);

  const setBrandOptions = useCallback((options: Pick<GdsStoredThemePresetState, 'brandPrimary' | 'brandFlatSurfaces' | 'brandEditorialSerif'>) => {
    setSelection((current) => createGdsThemePresetSelection({ ...current, ...options }));
  }, []);

  const reset = useCallback(() => {
    setSelection(createGdsThemePresetSelection(initialSelection));
  }, [initialSelection]);

  return {
    selection,
    setSelection: setRuntimeSelection,
    setPreset,
    setScheme,
    setFontLane,
    setStyleProfile,
    setBrandOptions,
    reset,
  };
}
