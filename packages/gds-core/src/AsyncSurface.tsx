'use client';

import { useState, type ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Button } from '@mantine/core';
import { StateBlock } from './StateBlock';
import type { StateBlockVariant } from './StateBlock';
import type { SurfacePresentationProps } from './SurfacePresentation';

/** The async lifecycle state an {@link AsyncSurface} renders. */
export type AsyncSurfaceState =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error'
  | 'refreshing';

/** Props for {@link AsyncSurface}. */
export interface AsyncSurfaceProps extends SurfacePresentationProps {
  state: AsyncSurfaceState;
  /** Content shown once `state` is `success`. */
  successContent?: ReactNode;
  /** Content shown in the `idle` state; falls back to `successContent`. */
  idleContent?: ReactNode;
  loadingTitle?: string;
  loadingDescription?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  errorTitle?: string;
  errorDescription?: ReactNode;
  refreshingTitle?: string;
  refreshingDescription?: ReactNode;
  /**
   * Builds the default retry button shown in the empty and error states. When it returns a
   * promise, the button is disabled and shows a loader until the promise settles.
   */
  onRetry?: () => void;
  /** Label of the default retry button; defaults to the translated "Retry". */
  retryLabel?: string;
  /** Custom retry action; overrides the default button built from `onRetry`. */
  retryAction?: ReactNode;
  compact?: boolean;
  /** Heading level of the state block title; defaults to 3, or 4 when `compact`. Set it to fit the surrounding outline. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
}

function RetryButton({ label, onRetry }: { label: string; onRetry: () => unknown }) {
  const [pending, setPending] = useState(false);

  // A rejection is left to propagate, as it would from a plain click handler.
  const handleClick = async () => {
    const result = onRetry();
    if (!(result instanceof Promise)) {
      return;
    }
    setPending(true);
    try {
      await result;
    } finally {
      setPending(false);
    }
  };

  return (
    <Button variant="light" size="md" loading={pending} onClick={handleClick}>
      {label}
    </Button>
  );
}

function renderStateBlock({
  variant,
  title,
  description,
  compact,
  presentation,
  minHeight,
  contentAlign,
  contentJustify,
  action,
  titleOrder,
}: {
  variant: StateBlockVariant;
  title: string;
  description?: ReactNode;
  compact: boolean;
  presentation?: SurfacePresentationProps['presentation'];
  minHeight?: SurfacePresentationProps['minHeight'];
  contentAlign?: SurfacePresentationProps['contentAlign'];
  contentJustify?: SurfacePresentationProps['contentJustify'];
  action?: ReactNode;
  titleOrder?: 2 | 3 | 4 | 5 | 6;
}) {
  return (
    <StateBlock
      variant={variant}
      title={title}
      description={description}
      action={action}
      compact={compact}
      titleOrder={titleOrder}
      presentation={presentation}
      minHeight={minHeight}
      contentAlign={contentAlign}
      contentJustify={contentJustify}
    />
  );
}

/**
 * State gate for any data-backed surface: given an async `state`, it renders the
 * matching governed loading / empty / error / refreshing placeholder — each with
 * a title, description, and optional retry action — or the `successContent` once
 * ready. Use it to wrap list, detail, and report regions so every async state has
 * a consistent, accessible presentation instead of ad-hoc spinners and blank gaps.
 */
export function AsyncSurface({
  state,
  successContent,
  idleContent,
  loadingTitle: loadingTitleProp,
  loadingDescription: loadingDescriptionProp,
  emptyTitle: emptyTitleProp,
  emptyDescription: emptyDescriptionProp,
  errorTitle: errorTitleProp,
  errorDescription: errorDescriptionProp,
  refreshingTitle: refreshingTitleProp,
  refreshingDescription: refreshingDescriptionProp,
  onRetry,
  retryLabel: retryLabelProp,
  retryAction,
  compact = false,
  titleOrder,
  presentation = 'inline',
  minHeight,
  contentAlign,
  contentJustify,
}: AsyncSurfaceProps) {
  const { t } = useGdsTranslation();
  const loadingTitle = loadingTitleProp ?? t('gds.asyncSurface.loadingTitle', "Loading");
  const loadingDescription = loadingDescriptionProp ?? t('gds.asyncSurface.loadingDescription', "This surface is still synchronizing.");
  const emptyTitle = emptyTitleProp ?? t('gds.asyncSurface.emptyTitle', "No results");
  const emptyDescription = emptyDescriptionProp ?? t('gds.asyncSurface.emptyDescription', "No data is available for this surface yet.");
  const errorTitle = errorTitleProp ?? t('gds.asyncSurface.errorTitle', "Unable to load");
  const errorDescription = errorDescriptionProp ?? t('gds.asyncSurface.errorDescription', "Something went wrong while preparing this surface.");
  const refreshingTitle = refreshingTitleProp ?? t('gds.asyncSurface.refreshingTitle', "Refreshing");
  const refreshingDescription = refreshingDescriptionProp ?? t('gds.asyncSurface.refreshingDescription', "The latest data is being fetched.");

  const retryLabel = retryLabelProp ?? t('gds.asyncSurface.retry', 'Retry');
  const fallbackRetryAction = retryAction ?? (onRetry ? <RetryButton label={retryLabel} onRetry={onRetry} /> : undefined);

  if (state === 'success') {
    return <>{successContent}</>;
  }

  if (state === 'idle') {
    return <>{idleContent ?? successContent ?? null}</>;
  }

  if (state === 'loading') {
    return renderStateBlock({
      variant: 'loading',
      title: loadingTitle,
      description: loadingDescription,
      compact,
      titleOrder,
      presentation,
      minHeight,
      contentAlign,
      contentJustify,
    });
  }

  if (state === 'empty') {
    return renderStateBlock({
      variant: 'empty',
      title: emptyTitle,
      description: emptyDescription,
      compact,
      titleOrder,
      presentation,
      minHeight,
      contentAlign,
      contentJustify,
      action: fallbackRetryAction,
    });
  }

  if (state === 'error') {
    return renderStateBlock({
      variant: 'error',
      title: errorTitle,
      description: errorDescription,
      compact,
      titleOrder,
      presentation,
      minHeight,
      contentAlign,
      contentJustify,
      action: fallbackRetryAction,
    });
  }

  return renderStateBlock({
    variant: 'info',
    title: refreshingTitle,
    description: refreshingDescription,
    compact,
    titleOrder,
    presentation,
    minHeight,
    contentAlign,
    contentJustify,
  });
}

