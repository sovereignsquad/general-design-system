'use client';

import { useId, type ReactNode } from 'react';
import { Button, Text } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsTitle } from './GdsExampleScope.client';

/** Props for {@link GdsConsentBanner}. */
export interface GdsConsentBannerProps {
  /** What is asked, in the app's own words: what is stored, why, and for whom. */
  description: ReactNode;
  /** Defaults to "Your privacy". */
  title?: ReactNode;
  /** Called when the reader accepts; store the answer here. */
  onAccept: () => void;
  /** Called when the reader rejects; store the answer here. */
  onReject: () => void;
  /** Defaults to "Accept". */
  acceptLabel?: string;
  /** Defaults to "Reject". */
  rejectLabel?: string;
  /** More to read or choose, such as a list of purposes or a policy link, folded away until opened. */
  details?: ReactNode;
  /** Defaults to "Details". */
  detailsLabel?: string;
  className?: string;
}

/**
 * Asks for consent with two equal buttons. It stores nothing: the app keeps the answer it gets from
 * `onAccept` or `onReject`, decides when to ask, and removes the banner. Nothing is preselected, the
 * page stays usable, and the banner takes no focus.
 *
 * It stands where it is rendered and covers nothing: first in the page content, or in the bottom
 * block of a `GdsAnchoredLayout` to keep it in view at the bottom.
 *
 * @example
 * {consent === undefined ? (
 *   <GdsConsentBanner description="We count visits to improve the shop." onAccept={() => save(true)} onReject={() => save(false)} />
 * ) : null}
 */
export function GdsConsentBanner({ description, title, onAccept, onReject, acceptLabel, rejectLabel, details, detailsLabel, className }: GdsConsentBannerProps) {
  const { t } = useGdsTranslation();
  const titleId = useId();
  return (
    <section data-gds-consent="" aria-labelledby={titleId} className={className}>
      <div data-gds-consent-text="" tabIndex={0} role="group" aria-labelledby={titleId}>
        <GdsTitle order={2} size="h4" id={titleId}>{title ?? t('gds.consent.title', 'Your privacy')}</GdsTitle>
        <Text component="div" size="sm">{description}</Text>
        {details ? (
          <details>
            <summary>{detailsLabel ?? t('gds.consent.details', 'Details')}</summary>
            <Text component="div" size="sm">{details}</Text>
          </details>
        ) : null}
      </div>
      <div data-gds-consent-actions="">
        <Button size="md" onClick={onReject}>{rejectLabel ?? t('gds.consent.reject', 'Reject')}</Button>
        <Button size="md" onClick={onAccept}>{acceptLabel ?? t('gds.consent.accept', 'Accept')}</Button>
      </div>
    </section>
  );
}
