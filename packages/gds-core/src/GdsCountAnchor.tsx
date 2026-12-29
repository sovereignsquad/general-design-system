import type { ReactNode } from 'react';

/**
 * Keeps the anchor at its own size and places `pill` on its top end corner. The pill is decorative
 * and takes no pointer events; the anchoring control states the count in its accessible name.
 */
export function GdsCountAnchor({ children, pill, dot }: { children: ReactNode; pill: ReactNode; dot?: boolean }) {
  return (
    <span data-gds-count-anchor="">
      {children}
      {pill ? (
        <span data-gds-count-anchor-slot={dot ? 'dot' : 'value'} aria-hidden="true">
          {pill}
        </span>
      ) : null}
    </span>
  );
}

/** The text of a count pill: a non-negative integer, `{cap}+` above the cap. */
export function formatGdsCount(value: number | undefined, cap = 99): { count: number; display: string } {
  const count = Number.isFinite(value) ? Math.max(0, Math.floor(value as number)) : 0;
  const limit = Math.max(1, Math.floor(cap));
  return { count, display: count > limit ? `${limit}+` : String(count) };
}
