import { AccentPanel } from './AccentPanel';
import { GdsInlineLink } from './GdsInlineLink';
import { GdsStack } from './LayoutPrimitives';

/** A link `ReferenceLocaleNotice` renders below its detail, such as a way to report a translation error. */
export interface ReferenceLocaleNoticeLink {
  href: string;
  label: string;
  /** Opens in a new tab with `rel="noopener noreferrer"`. */
  external?: boolean;
}

/** Props for `ReferenceLocaleNotice`. */
export interface ReferenceLocaleNoticeProps {
  /** Locale name shown as the panel badge. */
  localeLabel: string;
  /** Localization status detail rendered as the panel body. */
  detail: string;
  /** Panel title. Defaults to "Localization status". */
  title?: string;
  /** Optional link below the detail. */
  link?: ReferenceLocaleNoticeLink;
}

/** Amber accent panel announcing the localization status for a given locale. */
export function ReferenceLocaleNotice({ localeLabel, detail, title = 'Localization status', link }: ReferenceLocaleNoticeProps) {
  return (
    <AccentPanel tone="amber" variant="soft-outline" title={title} badge={localeLabel}>
      {link ? (
        <GdsStack gap="stack-gap-xtight">
          <span>{detail}</span>
          <span>
            <GdsInlineLink href={link.href} external={link.external}>{link.label}</GdsInlineLink>
          </span>
        </GdsStack>
      ) : detail}
    </AccentPanel>
  );
}
