'use client';

import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useGdsInExample } from './GdsExampleScope.client';

const DocumentTitleSuffixContext = createContext<string | null>(null);

/** Props for {@link GdsDocumentTitleProvider}. */
export interface GdsDocumentTitleProviderProps {
  /** Appended to every page title, e.g. the site name: "Install · General Design System". */
  suffix: string;
  children: ReactNode;
}

/**
 * Turns on document titles for the pages inside it: each {@link GdsDocumentTitle} (rendered by
 * `DocsPageShell`) sets `document.title` to "Page · suffix". `DocsShell` provides it when given
 * `documentTitleSuffix`. Without a provider, page titles leave `document.title` alone.
 */
export function GdsDocumentTitleProvider({ suffix, children }: GdsDocumentTitleProviderProps) {
  return <DocumentTitleSuffixContext.Provider value={suffix}>{children}</DocumentTitleSuffixContext.Provider>;
}

/** Props for {@link GdsDocumentTitle}. */
export interface GdsDocumentTitleProps {
  /** The page title; an empty string, or one equal to the suffix (a home page), leaves only the suffix. */
  title: string;
}

/**
 * Sets `document.title` to "title · suffix" (the suffix alone when the title is empty or equals it) while mounted, inside a {@link GdsDocumentTitleProvider},
 * and restores the previous title when it unmounts. Does nothing inside a `GdsExampleScope`. Renders nothing.
 */
export function GdsDocumentTitle({ title }: GdsDocumentTitleProps) {
  const suffix = useContext(DocumentTitleSuffixContext);
  const inExample = useGdsInExample();
  useEffect(() => {
    if (suffix === null || inExample) return undefined;
    const previous = document.title;
    document.title = title && title.trim() !== suffix.trim() ? `${title} · ${suffix}` : suffix;
    return () => {
      document.title = previous;
    };
  }, [title, suffix, inExample]);
  return null;
}
