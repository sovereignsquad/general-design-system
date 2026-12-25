'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** The `accessibilityMode` setting of `GdsProvider`. */
export interface GdsAccessibilityModeSettings {
  /** Initial state on a device with no stored choice; defaults to `false`. */
  defaultEnabled?: boolean;
  /** localStorage key of the reader's choice. Default `'gds-accessibility-mode'`. */
  storageKey?: string;
  /** Called when the reader changes the mode. */
  onChange?: (enabled: boolean) => void;
}

/** State returned by {@link useGdsAccessibilityMode}. */
export interface GdsAccessibilityModeState {
  enabled: boolean;
  /** Turns the mode on or off and remembers the choice on the device. */
  setEnabled: (enabled: boolean) => void;
}

const DEFAULT_STORAGE_KEY = 'gds-accessibility-mode';
const ROOT_ATTRIBUTE = 'data-gds-accessibility-mode';
const LOCKED_ATTRIBUTE = 'data-gds-viewport-locked';

const GdsAccessibilityModeContext = createContext<GdsAccessibilityModeState | null>(null);

const OFF: GdsAccessibilityModeState = { enabled: false, setEnabled: () => {} };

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
  const { defaultEnabled = false, storageKey = DEFAULT_STORAGE_KEY, onChange } = settings ?? {};
  const [choice, setChoice] = useState<boolean | null>(null);
  const enabled = choice ?? defaultEnabled;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored === 'on' || stored === 'off') setChoice(stored === 'on');
    } catch {
      /* storage unavailable: the choice lasts for this page load */
    }
  }, [storageKey]);

  const setEnabled = useCallback((next: boolean) => {
    setChoice(next);
    try {
      window.localStorage.setItem(storageKey, next ? 'on' : 'off');
    } catch {
      /* storage unavailable: the choice lasts for this page load */
    }
    onChange?.(next);
  }, [storageKey, onChange]);

  useEffect(() => {
    if (!applyDocument || !enabled) return undefined;
    document.documentElement.setAttribute(ROOT_ATTRIBUTE, 'on');
    const restoreViewport = allowViewportZoom(document);
    return () => {
      document.documentElement.removeAttribute(ROOT_ATTRIBUTE);
      restoreViewport();
    };
  }, [applyDocument, enabled]);

  const state = useMemo(() => ({ enabled, setEnabled }), [enabled, setEnabled]);
  return <GdsAccessibilityModeContext.Provider value={state}>{children}</GdsAccessibilityModeContext.Provider>;
}

/** Holds the mode for the outermost `GdsProvider`; a nested provider shares it. */
export function GdsAccessibilityModeProvider(props: ModeProps) {
  const inherited = useContext(GdsAccessibilityModeContext);
  return inherited ? <>{props.children}</> : <RootAccessibilityMode {...props} />;
}
