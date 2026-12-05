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
      detail="This page was translated from English by machine, and no fluent speaker has reviewed it yet. Some wording may be wrong."
      link={{ href: getTranslationErrorReportUrl(locale, pageUrl), label: 'Report a translation error', external: true }}
    />
  );
}
