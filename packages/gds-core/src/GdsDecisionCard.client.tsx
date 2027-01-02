'use client';

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Box, Button, Group, Paper, Radio, Stack, Text, Textarea, VisuallyHidden } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { formatGdsDate, isGdsDateOnly } from './GdsI18nRuntime.shared';
import { GdsTitle, useGdsHeadingOrder, type GdsHeadingOrder } from './GdsExampleScope.client';
import { GdsIcons } from './icons';
import { StatusBadge } from './StatusBadge';

/** One choice of a {@link GdsDecisionCard}. */
export interface GdsDecisionOption {
  /** Unique, stable id. */
  id: string;
  label: string;
  /** What choosing it means. */
  description?: string;
  /** Marks the option the card recommends. */
  recommended?: boolean;
  /** Choosing it needs a written note. */
  requiresText?: boolean;
}

/** What was decided, or what `onSubmit` receives. */
export interface GdsDecision {
  optionId: string;
  /** The note, when the option requires one. */
  text?: string;
}

/** The choice and note of a pending {@link GdsDecisionCard} that are not submitted yet. */
export interface GdsDecisionDraft {
  /** The chosen option, or `null` for none. */
  optionId: string | null;
  /** The note as typed. */
  text: string;
}

/** Props for {@link GdsDecisionCard}. */
export interface GdsDecisionCardProps {
  /** The question to decide. */
  question: string;
  /** Why it is asked and what speaks for each side. */
  reasoning?: ReactNode;
  /** Choices, in the order shown. */
  options: GdsDecisionOption[];
  /** `pending` takes a choice, `decided` shows `decision`, `expired` takes none. Defaults to `pending`. */
  state?: 'pending' | 'decided' | 'expired';
  /** Shows a pending decision to someone who cannot take it. */
  readOnly?: boolean;
  /** The outcome of a decided card. */
  decision?: GdsDecision & {
    /** Who decided. */
    decidedBy?: string;
    /** When it was decided. */
    decidedAt?: Date | number | string;
  };
  /** Called with the chosen option, from the button, Ctrl/Cmd+Enter, or the option itself with `submitOnSelect`. */
  onSubmit?: (decision: GdsDecision) => void;
  /** The choice is being saved: sending again is off. */
  submitting?: boolean;
  /** `compact` has less padding and a smaller title, for narrow screens and chat. Defaults to `md`. */
  size?: 'md' | 'compact';
  /** Heading level of the question, to fit the page outline. Defaults to 3. */
  titleOrder?: GdsHeadingOrder;
  /**
   * The options are buttons and choosing one submits it, without a separate submit button.
   * An option with `requiresText` opens the note first.
   */
  submitOnSelect?: boolean;
  /**
   * The choice and note of a pending card, held by the application. Use it when the card can move to
   * another place on the page, such as a side panel that becomes a column: a card mounted anew
   * starts empty. Without it the card holds them.
   */
  draft?: GdsDecisionDraft;
  /** Called with the new choice and note when either changes, with or without `draft`. */
  onDraftChange?: (draft: GdsDecisionDraft) => void;
}

/**
 * A question with its reasoning, options and outcome. A pending card is a radio group with a
 * submit button, or with `submitOnSelect` a group of buttons; decided, expired and read-only
 * cards list the options without controls.
 */
export function GdsDecisionCard({
  question, reasoning, options, state = 'pending', readOnly = false, decision, onSubmit, submitting = false,
  size = 'md', titleOrder = 3, submitOnSelect = false, draft, onDraftChange,
}: GdsDecisionCardProps) {
  const { t, locale } = useGdsTranslation();
  const order = useGdsHeadingOrder(titleOrder);
  const compact = size === 'compact';
  const titleId = useId();
  const [ownDraft, setOwnDraft] = useState<GdsDecisionDraft>({ optionId: null, text: '' });
  const { optionId, text } = draft ?? ownDraft;
  const change = (patch: Partial<GdsDecisionDraft>) => {
    const next = { optionId, text, ...patch };
    setOwnDraft(next);
    onDraftChange?.(next);
  };
  const selected = options.find((option) => option.id === optionId);
  const open = state === 'pending' && !readOnly;
  const canSubmit = open && !submitting && Boolean(selected) && (!selected?.requiresText || text.trim() !== '');

  const submit = () => {
    if (!canSubmit || !selected) return;
    onSubmit?.({ optionId: selected.id, ...(selected.requiresText ? { text: text.trim() } : {}) });
  };
  const choose = (option: GdsDecisionOption) => {
    change({ optionId: option.id });
    if (!option.requiresText && !submitting) onSubmit?.({ optionId: option.id });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const status = {
    pending: { tone: 'warning' as const, label: t('gds.decisionCard.pending', 'Pending') },
    decided: { tone: 'success' as const, label: t('gds.decisionCard.decided', 'Decided') },
    expired: { tone: 'neutral' as const, label: t('gds.decisionCard.expired', 'Expired') },
  }[state];
  const recommended = (
    <StatusBadge status="info">{t('gds.decisionCard.recommended', 'Recommended')}</StatusBadge>
  );
  const optionText = (option: GdsDecisionOption) => (
    <Stack gap="text-gap-tight">
      <Group gap="inline-gap-xtight">
        <Text component="span" size="sm" fw={600}>{option.label}</Text>
        {option.recommended ? recommended : null}
      </Group>
      {option.description ? <Text component="span" size="sm">{option.description}</Text> : null}
    </Stack>
  );
  const decidedAt = decision?.decidedAt === undefined
    ? null
    : formatGdsDate(decision.decidedAt, { locale, dateStyle: 'medium', ...(isGdsDateOnly(decision.decidedAt) ? undefined : { timeStyle: 'short' as const }) });

  return (
    <Paper
      component="section"
      withBorder
      p={compact ? 'card-padding-tight' : 'card-padding'}
      radius="var(--gds-radius-card)"
      aria-labelledby={titleId}
      data-gds-decision-card={state}
      data-size={size}
      onKeyDown={onKeyDown}
    >
      <Stack gap="stack-gap-tight">
        <Group justify="space-between" align="flex-start" gap="inline-gap-tight" wrap="nowrap">
          <GdsTitle order={order} size={compact ? 'h5' : undefined} id={titleId}>{question}</GdsTitle>
          <StatusBadge status={status.tone} style={{ flexShrink: 0 }}>{status.label}</StatusBadge>
        </Group>
        {reasoning ? <Box>{reasoning}</Box> : null}
        {open ? (
          <>
            {submitOnSelect ? (
              <Stack gap="stack-gap-xtight" role="group" aria-label={question}>
                {options.map((option) => (
                  <Button
                    key={option.id}
                    variant="default"
                    fullWidth
                    justify="flex-start"
                    aria-pressed={option.requiresText ? option.id === optionId : undefined}
                    disabled={submitting}
                    loading={submitting && option.id === optionId}
                    onClick={() => choose(option)}
                    styles={{
                      root: {
                        blockSize: 'auto',
                        minBlockSize: 'var(--gds-control-height-md)',
                        paddingBlock: 'var(--gds-space-card-padding-2xtight)',
                        paddingInline: 'var(--gds-space-card-padding-tight)',
                      },
                      label: { whiteSpace: 'normal', textAlign: 'start', overflow: 'visible' },
                    }}
                  >
                    {optionText(option)}
                  </Button>
                ))}
              </Stack>
            ) : (
              <Radio.Group value={optionId ?? ''} onChange={(id) => change({ optionId: id })} label={<VisuallyHidden>{question}</VisuallyHidden>}>
                <Stack gap="stack-gap-tight">
                  {options.map((option) => (
                    <Radio
                      key={option.id}
                      value={option.id}
                      label={optionText(option)}
                      styles={{
                        body: { alignItems: 'flex-start' },
                        label: { display: 'block', minBlockSize: 'var(--gds-control-height-md)', cursor: 'pointer' },
                      }}
                    />
                  ))}
                </Stack>
              </Radio.Group>
            )}
            {selected?.requiresText ? (
              <Textarea
                label={t('gds.decisionCard.note', 'Note')}
                description={t('gds.decisionCard.noteRequired', 'This option needs a note')}
                required
                autosize
                minRows={2}
                value={text}
                onChange={(event) => change({ text: event.currentTarget.value })}
              />
            ) : null}
            {submitOnSelect && !selected?.requiresText ? null : (
              <Group justify="flex-end">
                <Button mih="var(--gds-control-height-md)" disabled={!canSubmit} loading={submitting} onClick={submit}>
                  {t('gds.decisionCard.submit', 'Submit decision')}
                </Button>
              </Group>
            )}
          </>
        ) : (
          <Stack component="ul" gap="stack-gap-tight" m={0} p={0} style={{ listStyle: 'none' }} aria-label={t('gds.decisionCard.options', 'Options')}>
            {options.map((option) => {
              const chosen = state === 'decided' && decision?.optionId === option.id;
              return (
                <Group component="li" key={option.id} gap="inline-gap-tight" wrap="nowrap" align="flex-start" data-chosen={chosen || undefined}>
                  <Box w="1.25rem" aria-hidden="true">{chosen ? <GdsIcons.Success size="1.25rem" /> : null}</Box>
                  <Stack gap="text-gap-tight">
                    {chosen ? <Text size="xs" fw={700}>{t('gds.decisionCard.chosen', 'Chosen')}</Text> : null}
                    {optionText(option)}
                    {chosen && decision?.text ? <Text size="sm" fs="italic">{decision.text}</Text> : null}
                  </Stack>
                </Group>
              );
            })}
          </Stack>
        )}
        {state === 'decided' && (decision?.decidedBy || decidedAt) ? (
          <Text size="xs">
            {[
              decision?.decidedBy ? t('gds.decisionCard.decidedBy', 'Decided by {name}').replace('{name}', decision.decidedBy) : null,
              decidedAt,
            ].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
        {state === 'pending' && readOnly ? <Text size="xs">{t('gds.decisionCard.readOnly', 'You can read this decision but not take it')}</Text> : null}
      </Stack>
    </Paper>
  );
}
