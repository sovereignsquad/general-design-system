'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import type { GdsSafeArea } from './safe-area';

const MAIN_SELECTOR = 'main, [role="main"]';
const ACTIVE_MAIN_SELECTOR = 'main:not([role="presentation"]), [role="main"]';

/** A skip link beside "Skip to main content". */
export interface GdsSkipLink {
  /** `id` of the element that takes the focus, such as the message box of a chat. */
  targetId: string;
  /** Link text, translated, such as "Skip to message box". */
  label: string;
}

/** Focuses an element, also one that is not focusable by itself. */
function focusElement(target: HTMLElement) {
  target.focus();
  if (target.ownerDocument.activeElement === target || target.hasAttribute('tabindex')) return;
  // Focusable only while focused, so a click in the content never focuses the whole region.
  target.setAttribute('tabindex', '-1');
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  target.focus();
}

function focusTarget(event: MouseEvent<HTMLAnchorElement>, targetId: string) {
  const target = event.currentTarget.ownerDocument.getElementById(targetId);
  if (!target) return;
  event.preventDefault();
  focusElement(target);
}

const GdsShellContext = createContext(false);

/** True inside a GDS shell, which already provides the page's main landmark and skip link. */
export function useGdsInsideShell() {
  return useContext(GdsShellContext);
}

/**
 * True when the shell's main region must give up its landmark: the page has a `main` around it,
 * inside it, or elsewhere that no GDS shell rendered, or an earlier GDS shell holds the landmark.
 */
function hasCompetingMain(region: HTMLElement) {
  return Array.from(region.ownerDocument.querySelectorAll(MAIN_SELECTOR)).some((other) => {
    if (other === region) return false;
    if (region.contains(other) || other.contains(region)) return true;
    if (!other.hasAttribute('data-gds-main')) return true;
    return Boolean(other.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
}

/**
 * The main landmark and skip links of a GDS shell. The outermost shell renders them; a shell nested
 * in another renders none. A `main` rendered by the application takes the landmark over.
 */
export function useGdsShellLandmark({ skipLink = true, skipLinks = [], safeArea }: { skipLink?: boolean; skipLinks?: GdsSkipLink[]; safeArea?: GdsSafeArea } = {}) {
  const nested = useGdsInsideShell();
  const { t } = useGdsTranslation();
  const generatedId = `gds-main-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [region, setRegion] = useState<HTMLElement | null>(null);
  const [demoted, setDemoted] = useState(false);
  const regionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (nested || !region) return undefined;
    const update = () => setDemoted(hasCompetingMain(region));
    update();
    const observer = new MutationObserver(update);
    observer.observe(region.ownerDocument.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [nested, region]);

  const focusContent = (event: MouseEvent<HTMLAnchorElement>) => {
    const root = regionRef.current;
    if (!root) return;
    event.preventDefault();
    const target = root.querySelector<HTMLElement>(ACTIVE_MAIN_SELECTOR) ?? root;
    focusElement(target);
    target.scrollIntoView?.({ block: 'start' });
  };

  const mainProps = {
    ref: (node: HTMLElement | null) => {
      regionRef.current = node;
      setRegion(node);
    },
    id: generatedId,
    component: (nested ? 'div' : 'main') as 'main',
    'data-gds-main': nested ? undefined : '',
    role: demoted ? 'presentation' : undefined,
  };

  return {
    mainProps,
    skipLink: nested ? null : (
      <>
        {skipLink ? (
          <a className="gds-skip-link" href={`#${generatedId}`} onClick={focusContent} data-gds-safe-area={safeArea}>
            {t('gds.shell.skipToContent', 'Skip to main content')}
          </a>
        ) : null}
        {skipLinks.map(({ targetId, label }) => (
          <a key={targetId} className="gds-skip-link" href={`#${targetId}`} onClick={(event) => focusTarget(event, targetId)} data-gds-safe-area={safeArea}>
            {label}
          </a>
        ))}
      </>
    ),
    scope: (children: ReactNode) => <GdsShellContext.Provider value>{children}</GdsShellContext.Provider>,
  };
}
