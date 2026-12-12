'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';

/** The preset and scheme a `GdsVibeThemeScope` applies to its subtree. */
export interface GdsThemeScope {
  preset: string;
  colorScheme: 'light' | 'dark';
}

const GdsThemeScopeContext = createContext<GdsThemeScope | null>(null);

export function GdsThemeScopeProvider({ preset, colorScheme, children }: GdsThemeScope & { children: ReactNode }) {
  const value = useMemo(() => ({ preset, colorScheme }), [preset, colorScheme]);
  return <GdsThemeScopeContext.Provider value={value}>{children}</GdsThemeScopeContext.Provider>;
}

/** The innermost `GdsVibeThemeScope`, or `null` outside one. */
export function useGdsThemeScope(): GdsThemeScope | null {
  return useContext(GdsThemeScopeContext);
}
