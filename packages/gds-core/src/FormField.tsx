'use client';

import { Children, Fragment, cloneElement, isValidElement, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Box, Card, Flex, Grid, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { gdsDevWarnOnce } from '@sovereignsquad/gds-theme';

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
  /** The form control this field labels. */
  children: ReactNode;
}

type ControlProps = { id?: string; label?: unknown };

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

/**
 * Governed label/description/error wrapper for a form control.
 *
 * With a single labelable control as `children`, the label is a `<label>` bound to it by
 * `htmlFor`/`id` (the control's own `id`, or a generated one). Description and error sit outside
 * the label.
 *
 * With anything else (several children, a layout composite, or a control that does not put the
 * `id` on a labelable element, such as `Slider`), the field is a `role="group"` named by the label,
 * and each control inside keeps its own accessible name.
 */
export function FormField({ label, description, error, children }: FormFieldProps) {
  const generatedId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const control = findControl(children);
  const controlId = control?.props.id ?? `${generatedId}control`;
  const labelId = `${generatedId}label`;
  const [bound, setBound] = useState(true);
  const grouped = !control || !bound;

  useLayoutEffect(() => {
    if (!control) return;
    const element = Array.from(rootRef.current?.querySelectorAll('[id]') ?? []).find((node) => node.id === controlId);
    setBound(Boolean(element && isLabelable(element)));
    if (control.props.label) {
      gdsDevWarnOnce('FormField:double-label', 'FormField: the control also sets `label`. Pass the label to FormField only.');
    }
  });

  return (
    <Stack ref={rootRef} gap="text-gap-tight" role={grouped ? 'group' : undefined} aria-labelledby={grouped ? labelId : undefined}>
      {typeof label === 'string' ? (
        grouped ? (
          <Text component="div" id={labelId} size="xs" fw={600} c="dimmed">
            {label}
          </Text>
        ) : (
          <Text component="label" htmlFor={controlId} size="xs" fw={600} c="dimmed">
            {label}
          </Text>
        )
      ) : grouped ? (
        <Box id={labelId}>{label}</Box>
      ) : (
        <Box component="label" htmlFor={controlId}>{label}</Box>
      )}
      {description
        ? typeof description === 'string'
          ? (
            <Text size="xs" c="dimmed">
              {description}
            </Text>
            )
          : description
        : null}
      {control ? cloneElement(control, { id: controlId }) : children}
      {error
        ? typeof error === 'string'
          ? (
            <Text size="xs" c="red.7">
              {error}
            </Text>
            )
          : error
        : null}
    </Stack>
  );
}
