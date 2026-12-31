import { gdsDevWarnOnce } from './dev-warnings';
import { getGdsCjkFontFamilies } from './font-lanes';

/** Time for a stylesheet that the app imports together with the language. */
const SETTLE_MS = 5000;

/**
 * In development, warns when the app shows Chinese, Japanese or Korean without the stylesheet of
 * that language, so the text falls back to a device font. Returns the clean-up.
 */
export function warnMissingLanguageFont(locale: string): (() => void) | undefined {
  if (typeof document === 'undefined' || typeof document.fonts?.forEach !== 'function') return undefined;
  const language = locale.split('-')[0].toLowerCase();
  if (language !== 'zh' && language !== 'ja' && language !== 'ko') return undefined;
  const families = getGdsCjkFontFamilies(language).split(', ').slice(0, 2);
  const timer = setTimeout(() => {
    let declared = false;
    document.fonts.forEach((face) => { declared ||= families.includes(`"${face.family.replace(/["']/g, '')}"`); });
    if (!declared) {
      gdsDevWarnOnce(`language-font-${language}`, `The page is in "${locale}" and no stylesheet declares its font, so the text uses a device font. Import '@sovereignsquad/gds/fonts/${language}.css' (split install: '@sovereignsquad/gds-theme/fonts/${language}.css').`);
    }
  }, SETTLE_MS);
  return () => clearTimeout(timer);
}
