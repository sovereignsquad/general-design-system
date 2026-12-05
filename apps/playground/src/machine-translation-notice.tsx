import { ReferenceLocaleNotice } from '@sovereignsquad/gds-core';
import { getTranslationErrorReportUrl } from './locale-review';

export interface MachineTranslationNoticeProps {
  locale: string;
  localeLabel: string;
  pageUrl: string;
}

export function MachineTranslationNotice({ locale, localeLabel, pageUrl }: MachineTranslationNoticeProps) {
  return (
    <ReferenceLocaleNotice
      localeLabel={localeLabel}
      title="Machine translation"
      detail="This page was machine-translated from English and has not yet been checked by a fluent speaker of this language. Some wording may be wrong."
      link={{ href: getTranslationErrorReportUrl(locale, pageUrl), label: 'Report a translation error', external: true }}
    />
  );
}
