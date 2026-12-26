'use client';

import { Group, Modal, Text } from '@mantine/core';
import { gdsZIndexToken, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { SemanticButton } from './SemanticButton';

/** Asks the guard whether a navigation may happen: `proceed` performs it, `cancel` abandons it. */
export type GdsNavigationRequest = (proceed: () => void, cancel?: () => void) => void;

/**
 * Connects a router to {@link useGdsUnsavedChangesGuard}. It is called while there are unsaved
 * changes: hold every navigation it sees, pass it to `request`, and return a function that stops
 * holding.
 */
export type GdsNavigationAdapter = (request: GdsNavigationRequest) => () => void;

/** The absolute URL a click would open in this tab, or `null` when the click is not such a navigation. */
function clickedUrl(event: MouseEvent): URL | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!anchor || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
  return samePage && url.hash ? null : url;
}

/**
 * Adapter for links: holds clicks on same-origin links before the router handles them, and calls
 * `navigate` with the path when the reader chooses to leave. The path includes any base path the
 * app is served under; remove it for a router that adds it again. It does not see the back and
 * forward buttons or navigation started from code.
 *
 * @example
 * ```tsx
 * const router = useRouter();
 * const adapter = useMemo(() => createGdsLinkNavigationAdapter((href) => router.push(href)), [router]);
 * const guard = useGdsUnsavedChangesGuard({ when: isDirty, adapter });
 * ```
 */
export function createGdsLinkNavigationAdapter(navigate: (href: string) => void): GdsNavigationAdapter {
  return (request) => {
    const hold = (event: MouseEvent) => {
      const url = clickedUrl(event);
      if (!url) return;
      event.preventDefault();
      request(() => navigate(`${url.pathname}${url.search}${url.hash}`));
    };
    // Capture phase: router links skip a click whose default is already prevented.
    document.addEventListener('click', hold, true);
    return () => document.removeEventListener('click', hold, true);
  };
}

/** Options for {@link useGdsUnsavedChangesGuard}. */
export interface GdsUnsavedChangesGuardOptions {
  /** Whether there are unsaved changes. Nothing is held or asked while `false`. */
  when: boolean;
  /** Router connection. Without one, only `request` and leaving the document are guarded. */
  adapter?: GdsNavigationAdapter;
}

/** What {@link useGdsUnsavedChangesGuard} returns. */
export interface GdsUnsavedChangesGuard {
  /** Whether a navigation is waiting for an answer. */
  pending: boolean;
  /** Runs `proceed` at once when nothing is unsaved, otherwise holds it and asks. */
  request: GdsNavigationRequest;
  /** Keeps the reader on the page and drops the held navigation. */
  stay: () => void;
  /** Performs the held navigation. */
  leave: () => void;
}

/**
 * Warns before unsaved changes are lost: the browser's own prompt on reload, close or leaving the
 * site, and a held navigation inside the app, answered with {@link GdsUnsavedChangesDialog}.
 * A held navigation is performed, and the dialog closes, when `when` turns `false` before an answer.
 *
 * With a router that can block, forward its blocked state to `request`:
 *
 * @example
 * ```tsx
 * const blocker = useBlocker(isDirty);
 * const guard = useGdsUnsavedChangesGuard({ when: isDirty });
 * useEffect(() => {
 *   if (blocker.state === 'blocked') guard.request(blocker.proceed, blocker.reset);
 * }, [blocker.state]);
 * return <GdsUnsavedChangesDialog guard={guard} />;
 * ```
 */
export function useGdsUnsavedChangesGuard({ when, adapter }: GdsUnsavedChangesGuardOptions): GdsUnsavedChangesGuard {
  const [pending, setPending] = useState(false);
  const held = useRef<{ proceed: () => void; cancel?: () => void } | null>(null);
  // The URL an accepted navigation started from, while its document may still be unloading.
  const leaving = useRef<string | null>(null);
  const dirty = useRef(when);
  dirty.current = when;

  const request = useCallback<GdsNavigationRequest>((proceed, cancel) => {
    if (!dirty.current) {
      proceed();
      return;
    }
    held.current = { proceed, cancel };
    setPending(true);
  }, []);

  const answer = useCallback((accepted: boolean) => {
    const navigation = held.current;
    held.current = null;
    setPending(false);
    if (!accepted) {
      navigation?.cancel?.();
      return;
    }
    // A held navigation that reloads the document must not bring up the browser's prompt too.
    leaving.current = window.location.href;
    setTimeout(() => { leaving.current = null; }, 1000);
    navigation?.proceed();
  }, []);
  const stay = useCallback(() => answer(false), [answer]);
  const leave = useCallback(() => answer(true), [answer]);

  useEffect(() => {
    if (!when) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      // A changed URL means the accepted navigation stayed in this document, so this is another unload.
      if (leaving.current === window.location.href) return;
      event.preventDefault();
      // Chromium before 119 asks only when `returnValue` is set.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);

  useEffect(() => {
    if (!when && held.current) answer(true);
  }, [when, answer]);

  useEffect(() => (when ? adapter?.(request) : undefined), [when, adapter, request]);

  return { pending, request, stay, leave };
}

/** Props for {@link GdsUnsavedChangesDialog}. */
export interface GdsUnsavedChangesDialogProps {
  /** The guard from {@link useGdsUnsavedChangesGuard}. */
  guard: GdsUnsavedChangesGuard;
  /** Dialog heading. Defaults to the translated "Unsaved changes". */
  title?: string;
  /** Body text. */
  children?: ReactNode;
  /** Label of the button that keeps the page. Defaults to the translated "Stay". */
  stayLabel?: string;
  /** Label of the button that discards the changes and leaves. Defaults to the translated "Leave". */
  leaveLabel?: string;
}

/** The dialog for a held navigation. Stay takes focus first; Escape also stays. */
export function GdsUnsavedChangesDialog({ guard, title, children, stayLabel, leaveLabel }: GdsUnsavedChangesDialogProps) {
  const { t } = useGdsTranslation();
  return (
    <Modal
      opened={guard.pending}
      onClose={guard.stay}
      title={title ?? t('gds.unsavedChanges.title', 'Unsaved changes')}
      centered
      trapFocus
      zIndex={gdsZIndexToken.nestedModal}
      closeButtonProps={{ 'aria-label': t('gds.overlay.close', 'Close') }}
    >
      <Text component="div" size="sm" mb="section-gap-xloose">
        {children ?? t('gds.unsavedChanges.message', 'Your changes are not saved. If you leave this page, they are lost.')}
      </Text>
      <Group justify="flex-end">
        <SemanticButton action="cancel" label={stayLabel ?? t('gds.unsavedChanges.stay', 'Stay')} variant="default" onClick={guard.stay} data-autofocus />
        <SemanticButton action="confirm" label={leaveLabel ?? t('gds.unsavedChanges.leave', 'Leave')} destructive onClick={guard.leave} />
      </Group>
    </Modal>
  );
}
