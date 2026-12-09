import { siteFacts } from './generated-site-facts';

/** English is the source; every other locale is machine-translated. */
export function isMachineTranslatedLocale(locale: string): boolean {
  return locale !== 'en';
}

/** The issue a reader opens to report a translation error, prefilled with the locale and page. */
export function getTranslationErrorReportUrl(locale: string, pageUrl: string): string {
  const title = `Translation error (${locale}): `;
  const body = `Page: ${pageUrl}\n\nText on the page:\n\nWhat it should say:\n`;
  return `${siteFacts.issuesUrl}/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
