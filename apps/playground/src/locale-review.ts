import { siteFacts } from './generated-site-facts';
import type { SiteLocaleId } from './site-copy';

/** A site locale whose translated copy a fluent speaker has reviewed. */
export interface SiteLocaleReview {
  locale: SiteLocaleId;
  reviewer: string;
  /** ISO date of the review. */
  reviewedOn: string;
}

// Add a locale only after a fluent reviewer has checked its site copy; every other locale is
// shown as machine-translated.
export const reviewedSiteLocales: readonly SiteLocaleReview[] = [];

/** English is the source; any other locale without a recorded review is machine-translated. */
export function isMachineTranslatedLocale(locale: string): boolean {
  return locale !== 'en' && !reviewedSiteLocales.some((review) => review.locale === locale);
}

/** The issue a reader opens to report a translation error, prefilled with the locale and page. */
export function getTranslationErrorReportUrl(locale: string, pageUrl: string): string {
  const title = `Translation error (${locale}): `;
  const body = `Page: ${pageUrl}\n\nText on the page:\n\nWhat it should say:\n`;
  return `${siteFacts.issuesUrl}/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
