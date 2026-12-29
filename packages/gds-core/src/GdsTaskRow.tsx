'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Box, Checkbox, Paper, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { gdsAccentColor, type GdsAccentColorName } from './GdsAccentColor.shared';

/** Props for {@link GdsTaskRow}. */
export interface GdsTaskRowProps {
  /** Text of the row, and the name of its checkbox. */
  title: string;
  /** Second line: assignee, due date, badges. */
  meta?: ReactNode;
  /** Strikes the title through and checks the box. */
  done?: boolean;
  /** Shows a checkbox before the title and receives its new state. */
  onDoneChange?: (done: boolean) => void;
  /** Keeps the checkbox from changing, for example while a change is being saved. */
  doneDisabled?: boolean;
  /** Accessible name of the checkbox; defaults to `title`. */
  checkLabel?: string;
  /** Colour of the edge at the start of the row. State its meaning in `meta` too. */
  accent?: GdsAccentColorName;
  /** Makes the title a button. */
  onOpen?: () => void;
  /** Whether the details in `children` are open; reported on the title button. */
  expanded?: boolean;
  /** Buttons or a menu at the end of the row. */
  actions?: ReactNode;
  /** Outlines the row and marks it as the current one, such as the target of a link. */
  current?: boolean;
  /** `plain` leaves out the card, for a row inside another surface; defaults to `card`. */
  surface?: 'card' | 'plain';
  /** Details under the row. */
  children?: ReactNode;
}

/**
 * A row for a task, a ticket or an order: an accent edge, a checkbox, a title with a second line,
 * and actions. In a narrow container the text takes its own line under the checkbox and actions.
 *
 * @example
 * <GdsTaskRow title="Book the room" meta="Due Friday" done={done} onDoneChange={setDone} accent="ocean" />
 */
export function GdsTaskRow({
  title, meta, done = false, onDoneChange, doneDisabled, checkLabel, accent, onOpen, expanded, actions, current, surface = 'card', children,
}: GdsTaskRowProps) {
  const { t } = useGdsTranslation();
  const text = (
    <Text component="span" display="block" fw={600} td={done ? 'line-through' : undefined} c={done ? 'var(--gds-text-meta)' : undefined} data-gds-task-row-title="">
      {title}
    </Text>
  );
  const style: CSSProperties | undefined = accent && {
    borderInlineStart: `var(--gds-stroke-width-accent, 3px) solid ${gdsAccentColor(accent)}`,
  };
  const content = (
    <>
      <div data-gds-task-row-line="">
        {onDoneChange ? (
          <label data-gds-task-row-check="">
            <Checkbox
              checked={done}
              disabled={doneDisabled}
              aria-label={checkLabel ?? title}
              onChange={(event) => onDoneChange(event.currentTarget.checked)}
            />
          </label>
        ) : null}
        <div data-gds-task-row-body="">
          {onOpen ? (
            <UnstyledButton data-gds-task-row-open="" aria-expanded={expanded} onClick={onOpen}>
              {text}
            </UnstyledButton>
          ) : text}
          {done && !onDoneChange ? <VisuallyHidden>{t('gds.feedback.done', 'Done')}</VisuallyHidden> : null}
          {meta ? <Text component="div" size="sm" c="var(--gds-text-meta)" data-gds-task-row-meta="">{meta}</Text> : null}
        </div>
        {actions ? <div data-gds-task-row-actions="">{actions}</div> : null}
      </div>
      {children ? <div data-gds-task-row-details="">{children}</div> : null}
    </>
  );
  const root = {
    'data-gds-task-row': surface,
    'data-gds-task-done': done || undefined,
    'aria-current': current ? ('true' as const) : undefined,
    style,
  };
  return surface === 'card' ? <Paper withBorder {...root}>{content}</Paper> : <Box {...root}>{content}</Box>;
}
