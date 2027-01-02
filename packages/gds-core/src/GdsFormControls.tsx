'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Box, Button, Group, Progress, SegmentedControl, Slider, Stack, Text } from '@mantine/core';
import { FormField } from './FormField';
import { GdsTitle } from './GdsExampleScope.client';
import { GdsMeter } from './GdsMeter';
import { LabelText } from './Typography';

/** A single option in a {@link GdsSegmentedControl}. */
export interface GdsSegmentedControlOption<T extends string = string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/** Props for {@link GdsSegmentedControl}. */
export interface GdsSegmentedControlProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: GdsSegmentedControlOption<T>[];
  /** Accessible name for the control group. */
  ariaLabel: string;
  /** How options that exceed the width behave: horizontal `'scroll'` (default) or `'wrap'` onto multiple rows. */
  overflow?: 'scroll' | 'wrap';
  fullWidth?: boolean;
  disabled?: boolean;
}

/** Governed segmented control: a token-themed, overflow-aware `role="group"` of mutually-exclusive options. */
export function GdsSegmentedControl<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  overflow = 'scroll',
  fullWidth = false,
  disabled = false,
}: GdsSegmentedControlProps<T>) {
  return (
    <Box
      role="group"
      aria-label={ariaLabel}
      style={{
        overflowX: overflow === 'scroll' ? 'auto' : undefined,
        maxWidth: '100%',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <SegmentedControl
        value={value}
        onChange={(next) => onChange(next as T)}
        data={options.map((option) => ({
          value: option.value,
          label: option.label,
          disabled: option.disabled || disabled,
        }))}
        fullWidth={fullWidth}
        withItemsBorders={false}
        styles={{
          root: {
            minWidth: overflow === 'scroll' ? 'min-content' : undefined,
            flexWrap: overflow === 'wrap' ? 'wrap' : undefined,
            background: 'var(--gds-vibe-control, var(--mantine-color-gray-1))',
            '--sc-label-color': 'var(--gds-action-fill-fg, var(--mantine-color-white))',
          },
          // Every segment starts from its own width, so a long label does not lose its sides to a short one.
          control: { flexBasis: fullWidth ? undefined : 'auto' },
          label: {
            minHeight: 'var(--gds-control-height-md)',
            display: 'grid',
            // The sides of a label give up half their width before the row scrolls.
            gridTemplateColumns: 'minmax(calc(var(--gds-space-xs) / 2), var(--gds-space-xs)) auto minmax(calc(var(--gds-space-xs) / 2), var(--gds-space-xs))',
            paddingInline: 0,
            alignItems: 'center',
            justifyContent: 'center',
            whiteSpace: 'nowrap',
          },
          innerLabel: { gridColumn: 2 },
          indicator: {
            // `--gds-vibe-primary` (the preset's own accent hue) comes first: this
            // fill is purely decorative, and `--gds-brand-primary` is legitimately a
            // neutral ink token for presets with no configured brand accent (it's
            // meant for text, not fills) — reaching for it first painted the active
            // segment's indicator near-white-on-white in the default preset's dark
            // mode, making the selected value the least legible text on the page.
            background: 'var(--gds-vibe-primary, var(--gds-brand-primary, var(--mantine-primary-color-filled)))',
          },
        }}
      />
    </Box>
  );
}

/** Props for {@link GdsSlider}. */
export interface GdsSliderProps {
  label: ReactNode;
  description?: ReactNode;
  value: number;
  onChange: (value: number) => void;
  /** Minimum value. Defaults to 1. */
  min?: number;
  /** Maximum value. Defaults to 10. */
  max?: number;
  /** Step increment. Defaults to 1. */
  step?: number;
  disabled?: boolean;
  /** Accessible name; falls back to `label` when it is a string. */
  ariaLabel?: string;
  marks?: { value: number; label?: ReactNode }[];
}

/** Governed slider wrapped in a {@link FormField}, with brand-tokened color and an accessible label. */
export function GdsSlider({
  label,
  description,
  value,
  onChange,
  min = 1,
  max = 10,
  step = 1,
  disabled = false,
  ariaLabel,
  marks,
}: GdsSliderProps) {
  return (
    <FormField label={label} description={description}>
      <Slider
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        marks={marks}
        // Mark labels hang below the slider and take no room of their own.
        mb={marks?.some((mark) => mark.label != null) ? 'stack-gap-xloose' : undefined}
        disabled={disabled}
        thumbLabel={ariaLabel ?? (typeof label === 'string' ? label : 'Slider')}
        color="var(--gds-brand-primary, var(--gds-vibe-primary, var(--mantine-primary-color-filled)))"
      />
    </FormField>
  );
}

/** Props for {@link GdsRatingScale} — a {@link GdsSlider} fixed to a 1..`scale` integer range. */
export interface GdsRatingScaleProps extends Omit<GdsSliderProps, 'min' | 'max' | 'step'> {
  /** Top of the rating range. Defaults to 5. */
  scale?: 5 | 10;
}

/** A {@link GdsSlider} preset for 1..`scale` integer ratings, with default end-point marks. */
export function GdsRatingScale({ scale = 5, marks, ...props }: GdsRatingScaleProps) {
  return (
    <GdsSlider
      min={1}
      max={scale}
      step={1}
      marks={marks ?? [
        { value: 1, label: '1' },
        { value: scale, label: String(scale) },
      ]}
      {...props}
    />
  );
}

/** A single step in a {@link GdsWizardStepper}. */
export interface GdsWizardStep {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  optional?: boolean;
  completed?: boolean;
  /** Name of the section the step belongs to, above its title. */
  section?: ReactNode;
}

/** Progress of a {@link GdsWizardStepper} that is not the position of the active step. */
export interface GdsWizardProgress {
  /** Share that is done, from 0 to 100. */
  value: number;
  /** Accessible name of the bar. */
  label: string;
  /** Line shown under the bar, such as the position and the number of answered questions. */
  text?: ReactNode;
}

/** Props for {@link GdsWizardStepper}. */
export interface GdsWizardStepperProps {
  steps: GdsWizardStep[];
  /** Index of the currently active step (clamped to a valid range). */
  activeStep: number;
  /** Called with the step to show: by the step buttons, and by Back, Skip and Save & Next when they have no handler of their own. */
  onStepChange?: (stepIndex: number) => void;
  /** Called when Back is pressed. Without it, Back moves to the previous step through `onStepChange`. */
  onBack?: () => void;
  /** Saves the step and moves on, or finishes. Without it, the button moves to the next step through `onStepChange`, and the last step needs this handler. */
  onSaveNext?: () => void | Promise<void>;
  backLabel?: string;
  saveNextLabel?: string;
  /** Label for the primary button on the final step. */
  finishLabel?: string;
  loading?: boolean;
  ariaLabel?: string;
  /** Called when Skip is pressed on an optional step. Without it, Skip moves on through `onStepChange`. */
  onSkip?: (stepIndex: number) => void;
  /** Label of the Skip button. Defaults to the translated "Skip". */
  skipLabel?: string;
  /** Content of the active step, between its title and the buttons. */
  children?: ReactNode;
  /** `'none'` leaves out the row of step buttons, for a flow with many steps. Defaults to `'list'`. */
  stepNavigation?: 'list' | 'none';
  /** Progress by another measure than the position, such as the answered questions. */
  progress?: GdsWizardProgress;
  /** Heading level of the step title. Defaults to 4. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
  /** Moves the focus to the step title when the wizard appears and at each change of step. */
  focusTitle?: boolean;
  /** Whether Back works. Defaults to every step but the first; pass `true` when Back leaves the wizard. */
  canGoBack?: boolean;
  /** Shows "Optional step" under the title of an optional step. Defaults to `true`. */
  showOptionalNote?: boolean;
}

/**
 * Governed multi-step wizard: a progress bar, a scrollable ordered list of step
 * buttons (with `aria-current="step"` on the active one), the current step's
 * title/description, its content (`children`), and Back / Save&Next (or Finish) controls. An
 * optional step also offers Skip.
 */
export function GdsWizardStepper({
  steps,
  activeStep,
  onStepChange,
  onBack,
  onSaveNext,
  backLabel: backLabelProp,
  saveNextLabel: saveNextLabelProp,
  finishLabel: finishLabelProp,
  loading = false,
  ariaLabel: ariaLabelProp,
  onSkip,
  skipLabel: skipLabelProp,
  children,
  stepNavigation = 'list',
  progress: ownProgress,
  titleOrder = 4,
  focusTitle = false,
  canGoBack,
  showOptionalNote = true,
}: GdsWizardStepperProps) {
  const { t } = useGdsTranslation();
  const backLabel = backLabelProp ?? t('gds.gdsFormControls.backLabel', "Back");
  const saveNextLabel = saveNextLabelProp ?? t('gds.gdsFormControls.saveNextLabel', "Save & Next");
  const finishLabel = finishLabelProp ?? t('gds.gdsFormControls.finishLabel', "Finish");
  const ariaLabel = ariaLabelProp ?? t('gds.gdsFormControls.ariaLabel', "Progress");

  const safeIndex = Math.min(Math.max(activeStep, 0), Math.max(steps.length - 1, 0));
  const current = steps[safeIndex];
  const progress = steps.length <= 1 ? 100 : ((safeIndex + 1) / steps.length) * 100;
  const atFirst = safeIndex === 0;
  const atLast = safeIndex >= steps.length - 1;
  const title = useRef<HTMLDivElement>(null);
  const currentId = current?.id;

  useEffect(() => {
    if (focusTitle && currentId !== undefined) title.current?.focus();
  }, [focusTitle, currentId]);

  if (!steps.length) {
    return null;
  }

  const forward = onStepChange && !atLast ? () => onStepChange(safeIndex + 1) : undefined;
  const skip = !current.optional ? undefined : onSkip ? () => onSkip(safeIndex) : forward;
  const back = onBack ?? (onStepChange && !atFirst ? () => onStepChange(safeIndex - 1) : undefined);
  const saveNext = onSaveNext ?? forward;

  return (
    <Stack gap="form-row-gap" aria-label={ariaLabel}>
      {ownProgress ? (
        <Stack gap="text-gap-tight">
          <GdsMeter value={ownProgress.value} label={ownProgress.label} valueText={`${Math.round(ownProgress.value)}%`} size="sm" />
          {ownProgress.text ? <Text size="sm" c="dimmed">{ownProgress.text}</Text> : null}
        </Stack>
      ) : (
        <Progress value={progress} radius="var(--gds-radius-pill)" size="sm" aria-label={`${safeIndex + 1} of ${steps.length} steps complete`} />
      )}
      {stepNavigation === 'list' ? (
        <Group component="ol" gap="inline-gap-xtight" wrap="nowrap" style={{ overflowX: 'auto', padding: 0, margin: 0 }}>
          {steps.map((step, index) => {
            const active = index === safeIndex;
            return (
              <Box component="li" key={step.id} style={{ listStyle: 'none', minWidth: 120 }}>
                <Button
                  variant={active ? 'filled' : step.completed ? 'light' : 'default'}
                  size="xs"
                  fullWidth
                  onClick={() => onStepChange?.(index)}
                  aria-current={active ? 'step' : undefined}
                >
                  {step.title}
                </Button>
              </Box>
            );
          })}
        </Group>
      ) : null}
      <Stack gap="text-gap-tight">
        {current.section ? <LabelText>{current.section}</LabelText> : null}
        <Box ref={title} tabIndex={focusTitle ? -1 : undefined} data-gds-step-title>
          <GdsTitle order={titleOrder}>{current.title}</GdsTitle>
        </Box>
        {current.description ? <Text size="sm" c="dimmed">{current.description}</Text> : null}
        {current.optional && showOptionalNote ? <Text size="xs" c="dimmed">{t('gds.wizard.optionalStep', 'Optional step')}</Text> : null}
      </Stack>
      {children}
      <Group justify="space-between" gap="inline-gap-tight">
        <Button variant="default" onClick={back} disabled={loading || !(canGoBack ?? !atFirst)}>
          {backLabel}
        </Button>
        <Group gap="inline-gap-tight">
          {skip ? (
            <Button variant="subtle" onClick={skip} disabled={loading}>
              {skipLabelProp ?? t('gds.wizard.skip', 'Skip')}
            </Button>
          ) : null}
          <Button onClick={() => { void saveNext?.(); }} loading={loading}>
            {atLast ? finishLabel : saveNextLabel}
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}
