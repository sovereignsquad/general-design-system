import { Children, isValidElement, type ReactNode } from 'react';

function holdsElement(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsElement);
  // `$$typeof` also marks a portal, and a lazy node a Server Component sends.
  return isValidElement(value) || (typeof value === 'object' && value !== null && '$$typeof' in value);
}

/** What a cell without a custom renderer shows: an element as it is, everything else as text. */
export function tableCellContent(value: unknown): ReactNode {
  if (!holdsElement(value)) return String(value ?? '');
  return Array.isArray(value) ? Children.toArray(value as ReactNode[]) : (value as ReactNode);
}

/** The text of a cell, for sorting, search and the phone cards. An element gives the text of its children. */
export function tableCellText(value: unknown): string {
  if (!holdsElement(value)) return String(value ?? '');
  if (Array.isArray(value)) return value.map(tableCellText).join('');
  return isValidElement<{ children?: unknown }>(value)
    ? Children.toArray(value.props.children as ReactNode).map(tableCellText).join('')
    : '';
}
