'use client';

import { useCallback, useState } from 'react';

/** Options for {@link useGdsLocalePreference}. */
export interface UseGdsLocalePreferenceOptions {
  /** Locale ids the app supports; anything else is ignored. */
  supported: readonly string[];
  /** Used when neither the URL nor storage names a supported locale. Default `'en'`. */
  fallback?: string;
  /** localStorage key for the reader's choice. Default `'gds-locale'`. */
  storageKey?: string;
  /** URL query parameter that selects a locale for a shared link. Default `'locale'`. */
  queryParam?: string;
}

/** Result of {@link useGdsLocalePreference}. */
export interface UseGdsLocalePreferenceResult {
  locale: string;
  /** Selects a supported locale, remembers it and reflects it in the URL. Unsupported ids are ignored. */
  setLocale: (locale: string) => void;
}

function readStored(storageKey: string): string | null {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

/**
 * The reader's locale choice, kept across reloads and navigation: `?locale=` wins (a shared link
 * opens in its language), then the stored choice, then `fallback`. Choosing a locale stores it
 * and writes it to the URL without adding a history entry. SSR-safe: on the server it returns
 * `fallback`.
 */
export function useGdsLocalePreference({
  supported,
  fallback = 'en',
  storageKey = 'gds-locale',
  queryParam = 'locale',
}: UseGdsLocalePreferenceOptions): UseGdsLocalePreferenceResult {
  const [locale, setLocaleState] = useState<string>(() => {
    if (typeof window === 'undefined') return fallback;
    const requested = new URLSearchParams(window.location.search).get(queryParam);
    if (requested && supported.includes(requested)) return requested;
    const stored = readStored(storageKey);
    return stored && supported.includes(stored) ? stored : fallback;
  });

  const setLocale = useCallback((next: string) => {
    if (!supported.includes(next)) return;
    setLocaleState(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      /* storage unavailable: the choice lasts for this page load */
    }
    const url = new URL(window.location.href);
    url.searchParams.set(queryParam, next);
    window.history.replaceState(window.history.state, '', url);
  }, [supported, storageKey, queryParam]);

  return { locale, setLocale };
}
