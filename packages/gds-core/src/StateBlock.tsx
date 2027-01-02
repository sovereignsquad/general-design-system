'use client';

import type { ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Loader, Stack, Text, ThemeIcon } from '@mantine/core';
import { GdsIcons } from './icons';
import {
  resolveSurfacePresentationStyles,
  type SurfacePresentationProps,
} from './SurfacePresentation';
import { GdsTitle } from './GdsExampleScope.client';

/** The non-ready surface state a {@link StateBlock} represents. */
export type StateBlockVariant =
  | 'loading'
  | 'empty'
  | 'error'
  | 'permission'
  | 'disabled'
  | 'success'
  | 'info'
  | 'not-enough-data';

/** Props for {@link StateBlock}. */
export interface StateBlockProps extends SurfacePresentationProps {
  variant: StateBlockVariant;
  title: string;
  description?: ReactNode;
  /** Recovery action rendered below the message (e.g. a retry button). */
  action?: ReactNode;
  /** Override the variant's default icon. */
  icon?: ReactNode;
  /** Tighter spacing and a smaller heading for inline use. */
  compact?: boolean;
  /** Heading level of `title`, so the block fits the page outline. Defaults to 4 when `compact`, else 3. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
}

const variantConfig: Record<StateBlockVariant, { color: string; icon: ReactNode }> = {
  loading: { color: 'violet', icon: <Loader size="sm" /> },
  empty: { color: 'gray', icon: <GdsIcons.Inbox size="1.1rem" /> },
  error: { color: 'red', icon: <GdsIcons.Danger size="1.1rem" /> },
  permission: { color: 'orange', icon: <GdsIcons.Verify size="1.1rem" /> },
  disabled: { color: 'gray', icon: <GdsIcons.Toggle size="1.1rem" /> },
  success: { color: 'teal', icon: <GdsIcons.Success size="1.1rem" /> },
  info: { color: 'blue', icon: <GdsIcons.Info size="1.1rem" /> },
  'not-enough-data': { color: 'yellow', icon: <GdsIcons.Analytics size="1.1rem" /> },
};

/**
 * A single governed status panel for a non-ready surface state — `loading`,
 * `empty`, `error`, `permission`, `disabled`, `success`, `info`, or
 * `not-enough-data` — with a variant-appropriate icon, title, description, and
 * optional recovery action. It is the building block {@link AsyncSurface} composes;
 * reach for it directly when you need one explicit state message in place of a
 * blank region.
 */
export function StateBlock({
  variant,
  title,
  description,
  action,
  icon,
  compact = false,
  titleOrder,
  presentation = 'inline',
  minHeight,
  contentAlign,
  contentJustify,
}: StateBlockProps) {
  const config = variantConfig[variant];
  const layout = resolveSurfacePresentationStyles({
    presentation,
    minHeight,
    contentAlign,
    contentJustify,
  });
  const centeredText = presentation !== 'inline'
    ? (contentAlign ?? 'center') === 'center'
    : !compact;
  const centeredAlign = presentation !== 'inline' ? (contentAlign ?? 'center') : 'start';
  const headingAlign = presentation === 'inline'
    ? (compact ? 'flex-start' : 'center')
    : (centeredAlign === 'center' ? 'center' : 'flex-start');

  return (
    <Stack
      data-gds-state-block={variant}
      align={headingAlign}
      justify={presentation === 'inline' ? 'center' : undefined}
      gap="stack-gap"
      py={compact ? 'panel-padding' : 'panel-padding-xloose'}
      ta={centeredText ? 'center' : 'start'}
      style={layout}
    >
      <ThemeIcon variant="light" color={config.color} size={compact ? 'lg' : 'xl'} radius="var(--gds-radius-badge)">
        {icon ?? config.icon}
      </ThemeIcon>
      <Stack gap="text-gap" align={headingAlign}>
        <GdsTitle order={titleOrder ?? (compact ? 4 : 3)}>{title}</GdsTitle>
        {description ? (
          <Text c="dimmed" maw={compact ? undefined : 480}>
            {description}
          </Text>
        ) : null}
      </Stack>
      {action}
    </Stack>
  );
}

/** Props for {@link MissingDataPrompt}; like {@link StateBlockProps} but without `variant` and with an optional `title`. */
export interface MissingDataPromptProps extends Omit<StateBlockProps, 'variant' | 'title'> {
  title?: string;
  /** Names of the missing fields, listed under the description. */
  missingFields?: ReactNode[];
}

/** A `not-enough-data` {@link StateBlock} preset that lists the missing fields and prompts the user to supply them. */
export function MissingDataPrompt({
  title: titleProp,
  description: descriptionProp,
  missingFields = [],
  action,
  compact = true,
  ...props
}: MissingDataPromptProps) {
  const { t } = useGdsTranslation();
  const title = titleProp ?? t('gds.stateBlock.title', "Missing data");
  const description = descriptionProp ?? t('gds.stateBlock.description', "Add the required data before this view can show a reliable result.");

  const details = missingFields.length ? (
    <Stack gap="text-gap-tight">
      {description ? <Text c="dimmed">{description}</Text> : null}
      <Stack component="ul" gap="text-gap-xtight" m={0} ps="panel-padding" ta="start">
        {missingFields.map((field, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <Text component="li" key={index} c="dimmed">
            {field}
          </Text>
        ))}
      </Stack>
    </Stack>
  ) : description;

  return (
    <StateBlock
      variant="not-enough-data"
      title={title}
      description={details}
      action={action}
      compact={compact}
      {...props}
    />
  );
}
