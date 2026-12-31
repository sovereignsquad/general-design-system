// The Chinese, Japanese and Korean fonts, loaded with the first page in that language.
const stylesheets: Record<string, (() => Promise<unknown>) | undefined> = {
  zh: () => import('@sovereignsquad/gds-theme/fonts/zh.css'),
  ja: () => import('@sovereignsquad/gds-theme/fonts/ja.css'),
  ko: () => import('@sovereignsquad/gds-theme/fonts/ko.css'),
};

export const loadLanguageFont = (locale: string) => stylesheets[locale]?.();
