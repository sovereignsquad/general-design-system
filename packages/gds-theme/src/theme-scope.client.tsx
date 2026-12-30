'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { GdsLayoutStructure } from './axes';

/** The preset and scheme a `GdsVibeThemeScope` applies to its subtree. */
export interface GdsThemeScope {
  preset: string;
  colorScheme: 'light' | 'dark';
  /** Parts of the page structure that replace the preset's own. */
  structure?: Partial<GdsLayoutStructure>;
}

const GdsThemeScopeContext = createContext<GdsThemeScope | null>(null);

export function GdsThemeScopeProvider({ preset, colorScheme, structure, children }: GdsThemeScope & { children: ReactNode }) {
  const value = useMemo(() => ({ preset, colorScheme, structure }), [preset, colorScheme, structure]);
  return <GdsThemeScopeContext.Provider value={value}>{children}</GdsThemeScopeContext.Provider>;
}

/** The innermost `GdsVibeThemeScope`, or `null` outside one. */
export function useGdsThemeScope(): GdsThemeScope | null {
  return useContext(GdsThemeScopeContext);
}
