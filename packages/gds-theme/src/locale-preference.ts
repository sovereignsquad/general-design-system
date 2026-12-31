'use client';

import { useCallback, useState } from 'react';
import { useBrowserLayoutEffect, useGdsHydrating } from './hydration.client';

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

/** The supported locale the URL names, else the stored one. */
function readChoice(supported: readonly string[], storageKey: string, queryParam: string): string | undefined {
  const named = [new URLSearchParams(window.location.search).get(queryParam), readStored(storageKey)];
  return named.find((locale): locale is string => Boolean(locale) && supported.includes(locale as string));
}

/**
 * The reader's locale choice, kept across reloads and navigation: `?locale=` wins (a shared link
 * opens in its language), then the stored choice, then `fallback`. Choosing a locale stores it
 * and writes it to the URL without adding a history entry. SSR-safe: it returns `fallback` on
 * the server and while hydrating, and the reader's choice right after.
 */
export function useGdsLocalePreference({
  supported,
  fallback = 'en',
  storageKey = 'gds-locale',
  queryParam = 'locale',
}: UseGdsLocalePreferenceOptions): UseGdsLocalePreferenceResult {
  const hydrating = useGdsHydrating();
  const [locale, setLocaleState] = useState<string>(() => (
    (hydrating ? undefined : readChoice(supported, storageKey, queryParam)) ?? fallback
  ));

  // The server rendered `fallback`; the reader's choice follows before the first paint.
  useBrowserLayoutEffect(() => {
    if (hydrating) setLocaleState((current) => readChoice(supported, storageKey, queryParam) ?? current);
  }, [hydrating, supported, storageKey, queryParam]);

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
