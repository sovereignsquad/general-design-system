'use client';

import { useCallback, useEffect, useState } from 'react';
import { normalizeGdsPhrase } from './dom-phrase-translation';
import type { GdsPhraseIndexLoader } from './dom-phrase-translation';

/** Options for {@link useGdsPhraseTranslation}. */
export interface UseGdsPhraseTranslationOptions {
  /** Active locale. */
  locale: string;
  /** Supplies the English→locale index, as for `useGdsDomPhraseTranslation`. Keep the function stable. */
  loadIndex: GdsPhraseIndexLoader;
}

/**
 * Translates a phrase while rendering. Use it for text a component measures, such as a poster headline
 * or the label of a drawn pack: `useGdsDomPhraseTranslation` replaces text after its size is set. A
 * phrase stays in English until its index is loaded, or when the index does not have it.
 */
export function useGdsPhraseTranslation({ locale, loadIndex }: UseGdsPhraseTranslationOptions): (phrase: string) => string {
  const [loaded, setLoaded] = useState<{ locale: string; index: Map<string, string> } | null>(null);
  useEffect(() => {
    let current = true;
    loadIndex(locale).then((index) => { if (current) setLoaded({ locale, index }); }).catch(() => {});
    return () => { current = false; };
  }, [locale, loadIndex]);
  const index = loaded?.locale === locale ? loaded.index : null;
  return useCallback((phrase: string) => index?.get(normalizeGdsPhrase(phrase)) ?? phrase, [index]);
}
