'use client';

import { useEffect } from 'react';
import { translateGdsDom } from './dom-phrase-translation';
import type { GdsPhraseIndexLoader } from './dom-phrase-translation';

/** Options for {@link useGdsDomPhraseTranslation}. */
export interface UseGdsDomPhraseTranslationOptions {
  /** The subtree to keep translated. */
  root: HTMLElement | null;
  /** Active locale; `'en'` restores the remembered source text. */
  locale: string;
  /** Supplies the English→locale index. The reference site passes its generated packs. */
  loadIndex: GdsPhraseIndexLoader;
  /** Re-run key for route changes — a new page mounts new nodes the observer must sweep. */
  routeKey?: string;
  /**
   * Also translates dialogs, drawers, menus, tooltips and notifications, which are rendered next to
   * `root` in the page body. Defaults to `false`.
   */
  overlays?: boolean;
}

/** Where Mantine renders an overlay: a direct child of the page body. */
const OVERLAY = '[data-portal]';

/**
 * One initial translation pass, then a MutationObserver keeps later-mounted and app-updated
 * nodes in the active locale.
 */
export function useGdsDomPhraseTranslation({ root, locale, loadIndex, routeKey, overlays = false }: UseGdsDomPhraseTranslationOptions) {
  useEffect(() => {
    if (!root) return undefined;

    const stops: Array<() => void> = [];
    const keepTranslated = (node: Element) => {
      const run = () => { translateGdsDom(node, locale, loadIndex).catch(() => {}); };
      run();
      const observer = new MutationObserver(run);
      observer.observe(node, { childList: true, subtree: true, characterData: true });
      return () => observer.disconnect();
    };
    stops.push(keepTranslated(root));

    if (overlays) {
      const { body } = root.ownerDocument;
      const kept = new Map<Element, () => void>();
      const find = () => {
        kept.forEach((stop, node) => {
          if (node.parentElement === body) return;
          stop();
          kept.delete(node);
        });
        for (const node of body.children) {
          if (kept.has(node) || !node.matches(OVERLAY) || node.contains(root)) continue;
          kept.set(node, keepTranslated(node));
        }
      };
      find();
      const observer = new MutationObserver(find);
      observer.observe(body, { childList: true });
      stops.push(() => observer.disconnect(), () => kept.forEach((stop) => stop()));
    }

    return () => stops.forEach((stop) => stop());
  }, [root, locale, loadIndex, routeKey, overlays]);
}
