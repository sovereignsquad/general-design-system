'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** The text sizes of the accessibility mode, in percent of the reader's own size. */
export const GDS_ACCESSIBILITY_TEXT_SIZES = [125, 150, 175, 200] as const;

/** One step of {@link GDS_ACCESSIBILITY_TEXT_SIZES}. */
export type GdsAccessibilityTextSize = (typeof GDS_ACCESSIBILITY_TEXT_SIZES)[number];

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

const DEFAULT_STORAGE_KEY = 'gds-accessibility-mode';
const ROOT_ATTRIBUTE = 'data-gds-accessibility-mode';
const SIZE_ATTRIBUTE = 'data-gds-text-size';
const LOCKED_ATTRIBUTE = 'data-gds-viewport-locked';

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

/** Removes the zoom lock (`maximum-scale`, `user-scalable`) from viewport meta content. */
export function unlockGdsViewportZoom(content: string): string {
  const parts = content.split(/[,;]/).map((part) => part.trim()).filter(Boolean);
  const open = parts.filter((part) => !/^(maximum-scale|user-scalable)\s*=/i.test(part));
  return open.length === parts.length ? content : open.join(', ');
}

/** Lifts the zoom lock from every viewport meta, including later rewrites; returns the restore function. */
function allowViewportZoom(doc: Document) {
  const unlock = () => {
    doc.querySelectorAll('meta[name="viewport"]').forEach((meta) => {
      const content = meta.getAttribute('content') ?? '';
      const open = unlockGdsViewportZoom(content);
      if (open === content) return;
      meta.setAttribute(LOCKED_ATTRIBUTE, content);
      meta.setAttribute('content', open);
    });
  };
  unlock();
  const observer = new MutationObserver(unlock);
  observer.observe(doc.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
  return () => {
    observer.disconnect();
    doc.querySelectorAll(`meta[${LOCKED_ATTRIBUTE}]`).forEach((meta) => {
      meta.setAttribute('content', meta.getAttribute(LOCKED_ATTRIBUTE) as string);
      meta.removeAttribute(LOCKED_ATTRIBUTE);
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
  const { defaultEnabled = false, defaultTextSize = 200, storageKey = DEFAULT_STORAGE_KEY, onChange, onTextSizeChange } = settings ?? {};
  const sizeKey = `${storageKey}-text-size`;
  const [choice, setChoice] = useState<boolean | null>(null);
  const [sizeChoice, setSizeChoice] = useState<GdsAccessibilityTextSize | null>(null);
  const enabled = choice ?? defaultEnabled;
  const textSize = sizeChoice ?? defaultTextSize;

  useEffect(() => {
    const stored = readStored(storageKey);
    if (stored === 'on' || stored === 'off') setChoice(stored === 'on');
    const storedSize = toTextSize(readStored(sizeKey));
    if (storedSize) setSizeChoice(storedSize);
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
    if (!applyDocument || !enabled) return undefined;
    document.documentElement.setAttribute(ROOT_ATTRIBUTE, 'on');
    document.documentElement.setAttribute(SIZE_ATTRIBUTE, String(textSize));
    const restoreViewport = allowViewportZoom(document);
    return () => {
      document.documentElement.removeAttribute(ROOT_ATTRIBUTE);
      document.documentElement.removeAttribute(SIZE_ATTRIBUTE);
      restoreViewport();
    };
  }, [applyDocument, enabled, textSize]);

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
