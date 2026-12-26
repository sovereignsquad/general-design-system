import type { ReactNode } from 'react';
import { gdsDevWarnOnce } from '@sovereignsquad/gds-theme/server';

interface GdsProseBaseProps {
  /** Language of the content when it differs from the page. */
  lang?: string;
  /** Writing direction of the content. */
  dir?: 'ltr' | 'rtl' | 'auto';
  /** Body text step; `sm` also tightens headings and block spacing. Defaults to `md`. */
  size?: 'sm' | 'md' | 'lg';
  /** Text, headings and links take the surrounding colour, for content on a tinted background. */
  inheritColor?: boolean;
  /** Root element. Defaults to `div`; name an `article` or `section` from the consumer. */
  component?: 'div' | 'article' | 'section';
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/** Props for {@link GdsProse}: React nodes or an HTML string, never both. */
export type GdsProseProps = GdsProseBaseProps & (
  | { children?: ReactNode; trustedHtml?: never }
  | {
      /**
       * HTML inserted exactly as given. GdsProse does not sanitise it: event-handler attributes
       * run. Sanitise anything a person or a remote system wrote before passing it.
       */
      trustedHtml?: string;
      children?: never;
    }
);

/**
 * Typography for long-form content: headings, paragraphs, lists, tables, code, quotes, links and
 * media, styled from theme tokens by the `.gds-prose` rules in `@sovereignsquad/gds-theme/styles.css`.
 * Server-safe.
 */
export function GdsProse({ children, trustedHtml, size = 'md', inheritColor = false, component: Root = 'div', ...rest }: GdsProseProps) {
  const hasChildren = children !== undefined && children !== null;
  if (hasChildren && trustedHtml !== undefined) {
    gdsDevWarnOnce('GdsProse:both-inputs', 'GdsProse: pass `children` or `trustedHtml`, not both. `children` is rendered.');
  }
  const root = { ...rest, className: 'gds-prose', 'data-gds-prose': '', 'data-size': size, 'data-inherit-color': inheritColor || undefined };
  return !hasChildren && trustedHtml !== undefined
    ? <Root {...root} dangerouslySetInnerHTML={{ __html: trustedHtml }} />
    : <Root {...root}>{children}</Root>;
}
