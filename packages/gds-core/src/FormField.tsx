'use client';

import { Children, Fragment, cloneElement, isValidElement, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Box, Card, Flex, Grid, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { gdsDevWarnOnce } from '@sovereignsquad/gds-theme';
import { GDS_ERROR_TEXT_COLOR } from './error-text';

/** Props for {@link FormField}. */
export interface FormFieldProps {
  /**
   * The field label. A string renders in GDS dimmed field-label typography; a node is rendered
   * as-is inside the label element, so it must be phrasing content (no `Text`, `Stack`, `Group`).
   * Label the field here only, not also on the control.
   */
  label: ReactNode;
  /** Optional helper text shown below the label and above the control. */
  description?: ReactNode;
  /** Optional inline error message shown below the control (a string renders in the GDS error color). */
  error?: ReactNode;
  /**
   * Shows the required marker after the label. Defaults to the control's own `required`; pass
   * `false` when the label already says so. It does not make the control itself required.
   */
  required?: boolean;
  /** The form control this field labels. */
  children: ReactNode;
}

type ControlProps = {
  id?: string;
  label?: unknown;
  error?: unknown;
  required?: unknown;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
};

const LABELABLE = new Set(['input', 'select', 'textarea', 'button', 'meter', 'output', 'progress']);
const LAYOUTS: unknown[] = [Card, Flex, Grid, Group, Paper, SimpleGrid, Stack];

function findControl(children: ReactNode): ReactElement<ControlProps> | null {
  const items = Children.toArray(children);
  const item = items.length === 1 ? items[0] : null;
  if (!isValidElement<ControlProps & { component?: unknown }>(item) || item.type === Fragment) return null;
  if (typeof item.type === 'string') return LABELABLE.has(item.type) ? item : null;
  return LAYOUTS.includes(item.type) && !item.props.component ? null : item;
}

function isLabelable(element: Element) {
  return LABELABLE.has(element.tagName.toLowerCase()) && element.getAttribute('type') !== 'hidden';
}

function joinIds(...lists: Array<string | null | undefined>) {
  return Array.from(new Set(lists.join(' ').split(/\s+/).filter(Boolean))).join(' ') || undefined;
}

/** A description or error keeps its own element id; otherwise it gets `fallbackId`. */
function renderMessage(node: ReactNode, fallbackId: string, color: string) {
  if (!node) return { id: undefined, element: null };
  if (typeof node === 'string') {
    return { id: fallbackId, element: <Text id={fallbackId} size="xs" c={color}>{node}</Text> };
  }
  const ownId = isValidElement<{ id?: string }>(node) ? node.props.id : undefined;
  return ownId ? { id: ownId, element: node } : { id: fallbackId, element: <div id={fallbackId}>{node}</div> };
}

/** `ids` are the description ids added here, not those the element already carried. */
type Wiring = { element: Element; ids: string[]; invalidBefore?: string | null };

function describedByWithout(element: Element, ids: string[]) {
  return (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && !ids.includes(id));
}

function setDescribedBy(element: Element, ids: string[]) {
  if (ids.length) element.setAttribute('aria-describedby', ids.join(' '));
  else element.removeAttribute('aria-describedby');
}

function restoreInvalid(element: Element, before: string | null | undefined) {
  if (before === undefined || element.getAttribute('aria-invalid') !== 'true') return;
  if (before === null) element.removeAttribute('aria-invalid');
  else element.setAttribute('aria-invalid', before);
}

function unwireElement({ element, ids, invalidBefore }: Wiring) {
  setDescribedBy(element, describedByWithout(element, ids));
  restoreInvalid(element, invalidBefore);
}

/**
 * Writes the description and invalid state onto the control's element. Mantine inputs compute both
 * attributes themselves and drop the props passed to them, so props alone cannot carry them.
 */
function wireElement(previous: Wiring | null, element: Element | null, ids: string[], invalid: boolean): Wiring | null {
  const last = previous?.element === element ? previous : null;
  if (previous && !last) unwireElement(previous);
  if (!element) return null;

  const others = describedByWithout(element, last?.ids ?? []);
  const added = Array.from(new Set(ids)).filter((id) => !others.includes(id));
  setDescribedBy(element, [...others, ...added]);

  let invalidBefore = last?.invalidBefore;
  if (!invalid) {
    restoreInvalid(element, invalidBefore);
    invalidBefore = undefined;
  } else if (element.getAttribute('aria-invalid') !== 'true') {
    invalidBefore = element.getAttribute('aria-invalid');
    element.setAttribute('aria-invalid', 'true');
  }
  return { element, ids: added, invalidBefore };
}

/**
 * Governed label/description/error wrapper for a form control.
 *
 * A `required` control shows a marker after the label; the control itself tells assistive technology.
 *
 * With a single labelable control as `children`, the label is a `<label>` bound to it by
 * `htmlFor`/`id` (the control's own `id`, or a generated one). Description and error sit outside
 * the label. The control is described by both (`aria-describedby`, after any ids it already
 * carries) and is `aria-invalid` while `error` is set, so pass `error` only while there is one.
 * A description or error element with its own `id` keeps that id.
 *
 * With anything else (several children, a layout composite, or a control that does not put the
 * `id` on a labelable element, such as `Slider`), the field is a `role="group"` named by the label,
 * and each control inside keeps its own accessible name. The group carries the description, and
 * when it holds exactly one input, select or textarea, so does that control.
 */
export function FormField({ label, description, error, required, children }: FormFieldProps) {
  const generatedId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const control = findControl(children);
  const controlId = control?.props.id ?? `${generatedId}control`;
  const labelId = `${generatedId}label`;
  const [bound, setBound] = useState(true);
  const grouped = !control || !bound;
  const descriptionMessage = renderMessage(description, `${generatedId}description`, 'dimmed');
  const errorMessage = renderMessage(error, `${generatedId}error`, GDS_ERROR_TEXT_COLOR);
  const messageIds = [descriptionMessage.id, errorMessage.id].filter((id): id is string => Boolean(id));
  const invalid = Boolean(error);
  const marker = (required ?? Boolean(control?.props.required))
    ? <Text span inherit c={GDS_ERROR_TEXT_COLOR} aria-hidden="true" data-gds-required-marker="">{'\u00a0*'}</Text>
    : null;
  const wiring = useRef<Wiring | null>(null);

  useLayoutEffect(() => () => {
    if (wiring.current) unwireElement(wiring.current);
    wiring.current = null;
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const byId = control ? Array.from(root.querySelectorAll('[id]')).find((node) => node.id === controlId) : undefined;
    let target = byId && isLabelable(byId) ? byId : null;
    if (control) setBound(Boolean(target));
    if (!target) {
      const inputs = root.querySelectorAll('input:not([type="hidden"]), select, textarea');
      target = inputs.length === 1 ? inputs[0] : null;
    }
    const consumerIds = control?.props['aria-describedby']?.split(/\s+/).filter(Boolean) ?? [];
    const childInvalid = Boolean(control?.props.error) || String(control?.props['aria-invalid']) === 'true';
    wiring.current = wireElement(
      wiring.current,
      target,
      [...consumerIds, ...messageIds],
      invalid || childInvalid,
    );
    if (control?.props.label) {
      gdsDevWarnOnce('FormField:double-label', 'FormField: the control also sets `label`. Pass the label to FormField only.');
    }
  });

  return (
    <Stack ref={rootRef} data-gds-form-field="" gap="text-gap-tight" role={grouped ? 'group' : undefined} aria-labelledby={grouped ? labelId : undefined} aria-describedby={grouped ? joinIds(...messageIds) : undefined}>
      {typeof label === 'string' ? (
        grouped ? (
          <Text component="div" id={labelId} data-gds-form-field-label="" size="xs" fw={600} c="dimmed">
            {label}{marker}
          </Text>
        ) : (
          <Text component="label" htmlFor={controlId} data-gds-form-field-label="" size="xs" fw={600} c="dimmed">
            {label}{marker}
          </Text>
        )
      ) : grouped ? (
        <Box id={labelId} data-gds-form-field-label="">{label}{marker}</Box>
      ) : (
        <Box component="label" htmlFor={controlId} data-gds-form-field-label="">{label}{marker}</Box>
      )}
      {descriptionMessage.element}
      {control
        ? cloneElement(control, {
            id: controlId,
            'aria-describedby': joinIds(control.props['aria-describedby'], ...messageIds),
            'aria-invalid': invalid ? true : control.props['aria-invalid'],
          })
        : children}
      {errorMessage.element}
    </Stack>
  );
}
