'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GDS_ACCESSIBILITY_ATTRIBUTE,
  GDS_ACCESSIBILITY_STORAGE_KEY,
  GDS_ACCESSIBILITY_TEXT_SIZES,
  GDS_TEXT_SIZE_ATTRIBUTE,
  GDS_VIEWPORT_LOCKED_ATTRIBUTE,
  gdsTextSizeStorageKey,
  unlockGdsViewportZoom,
  type GdsAccessibilityTextSize,
} from './appearance';

export { GDS_ACCESSIBILITY_TEXT_SIZES, unlockGdsViewportZoom, type GdsAccessibilityTextSize };

/** The `accessibilityMode` setting of `GdsProvider`. */
export interface GdsAccessibilityModeSettings {
  /** Initial state on a device with no stored choice; defaults to `false`. */
  defaultEnabled?: boolean;
  /** Text size on a device with no stored choice; defaults to `200`. */
  defaultTextSize?: GdsAccessibilityTextSize;
  /** Called when the reader changes the text size. */
  onTextSizeChange?: (textSize: GdsAccessibilityTextSize) => void;
  /** localStorage key of the reader's choice; the text size is stored under the key with `-text-size`. Default `'gds-accessibility-mode'`. */
  storageKey?: string;
  /** Called when the reader changes the mode. */
  onChange?: (enabled: boolean) => void;
}

/** State returned by {@link useGdsAccessibilityMode}. */
export interface GdsAccessibilityModeState {
  enabled: boolean;
  /** Turns the mode on or off and remembers the choice on the device. */
  setEnabled: (enabled: boolean) => void;
  /** The text size applied while the mode is on. */
  textSize: GdsAccessibilityTextSize;
  /** Chooses the text size and remembers it on the device. */
  setTextSize: (textSize: GdsAccessibilityTextSize) => void;
}

const GdsAccessibilityModeContext = createContext<GdsAccessibilityModeState | null>(null);

const OFF: GdsAccessibilityModeState = { enabled: false, setEnabled: () => {}, textSize: 200, setTextSize: () => {} };

const toTextSize = (value: string | null) => GDS_ACCESSIBILITY_TEXT_SIZES.find((size) => String(size) === value);

function readStored(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the choice lasts for this page load */
  }
}

/** The accessibility mode of the surrounding `GdsProvider`; off and inert without one. */
export function useGdsAccessibilityMode(): GdsAccessibilityModeState {
  return useContext(GdsAccessibilityModeContext) ?? OFF;
}

/** Lifts the zoom lock from every viewport meta, including later rewrites; returns the restore function. */
function allowViewportZoom(doc: Document) {
  const unlock = () => {
    doc.querySelectorAll('meta[name="viewport"]').forEach((meta) => {
      const content = meta.getAttribute('content') ?? '';
      const open = unlockGdsViewportZoom(content);
      if (open === content) return;
      meta.setAttribute(GDS_VIEWPORT_LOCKED_ATTRIBUTE, content);
      meta.setAttribute('content', open);
    });
  };
  unlock();
  const observer = new MutationObserver(unlock);
  observer.observe(doc.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
  return () => {
    observer.disconnect();
    doc.querySelectorAll(`meta[${GDS_VIEWPORT_LOCKED_ATTRIBUTE}]`).forEach((meta) => {
      meta.setAttribute('content', meta.getAttribute(GDS_VIEWPORT_LOCKED_ATTRIBUTE) as string);
      meta.removeAttribute(GDS_VIEWPORT_LOCKED_ATTRIBUTE);
    });
  };
}

interface ModeProps {
  settings?: GdsAccessibilityModeSettings;
  /** Whether the mode is written to the document; off for a scoped preview provider. */
  applyDocument: boolean;
  children: React.ReactNode;
}

function RootAccessibilityMode({ settings, applyDocument, children }: ModeProps) {
  const { defaultEnabled = false, defaultTextSize = 200, storageKey = GDS_ACCESSIBILITY_STORAGE_KEY, onChange, onTextSizeChange } = settings ?? {};
  const sizeKey = gdsTextSizeStorageKey(storageKey);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [sizeChoice, setSizeChoice] = useState<GdsAccessibilityTextSize | null>(null);
  // The document is left as the pre-paint script set it until the stored choice has been read.
  const [loaded, setLoaded] = useState(false);
  const enabled = choice ?? defaultEnabled;
  const textSize = sizeChoice ?? defaultTextSize;

  useEffect(() => {
    const stored = readStored(storageKey);
    if (stored === 'on' || stored === 'off') setChoice(stored === 'on');
    const storedSize = toTextSize(readStored(sizeKey));
    if (storedSize) setSizeChoice(storedSize);
    setLoaded(true);
  }, [storageKey, sizeKey]);

  const setEnabled = useCallback((next: boolean) => {
    setChoice(next);
    store(storageKey, next ? 'on' : 'off');
    onChange?.(next);
  }, [storageKey, onChange]);

  const setTextSize = useCallback((next: GdsAccessibilityTextSize) => {
    setSizeChoice(next);
    store(sizeKey, String(next));
    onTextSizeChange?.(next);
  }, [sizeKey, onTextSizeChange]);

  useEffect(() => {
    if (!loaded || !applyDocument || !enabled) return undefined;
    document.documentElement.setAttribute(GDS_ACCESSIBILITY_ATTRIBUTE, 'on');
    document.documentElement.setAttribute(GDS_TEXT_SIZE_ATTRIBUTE, String(textSize));
    const restoreViewport = allowViewportZoom(document);
    return () => {
      document.documentElement.removeAttribute(GDS_ACCESSIBILITY_ATTRIBUTE);
      document.documentElement.removeAttribute(GDS_TEXT_SIZE_ATTRIBUTE);
      restoreViewport();
    };
  }, [loaded, applyDocument, enabled, textSize]);

  const state = useMemo(
    () => ({ enabled, setEnabled, textSize, setTextSize }),
    [enabled, setEnabled, textSize, setTextSize],
  );
  return <GdsAccessibilityModeContext.Provider value={state}>{children}</GdsAccessibilityModeContext.Provider>;
}

/** Holds the mode for the outermost `GdsProvider`; a nested provider shares it. */
export function GdsAccessibilityModeProvider(props: ModeProps) {
  const inherited = useContext(GdsAccessibilityModeContext);
  return inherited ? <>{props.children}</> : <RootAccessibilityMode {...props} />;
}
