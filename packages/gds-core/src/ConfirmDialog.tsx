'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Modal, Group, Stack, Text, TextInput } from '@mantine/core';
import { gdsZIndexToken, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { SemanticButton } from './SemanticButton';
import type { SemanticAction } from './vocabulary';
import { holdComposingEnter } from './composingEnter';

/** Props for `ConfirmDialog`. */
export interface ConfirmDialogProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  /** Semantic action id for the confirm button; a destructive dialog without one shows the delete icon. */
  confirmAction?: SemanticAction;
  /** Semantic action id for the cancel button; defaults to `cancel`. */
  cancelAction?: SemanticAction;
  /** Styles the confirm button as destructive (red); defaults to true. */
  isDanger?: boolean;
  /** Shows the confirm button in a loading state and disables cancel; defaults to false. */
  loading?: boolean;
  /** Visible label of the confirm button, e.g. "Delete project"; defaults to the `confirmAction` vocabulary label. */
  confirmLabel?: ReactNode;
  /** Visible label of the cancel button; defaults to the `cancelAction` vocabulary label. */
  cancelLabel?: ReactNode;
  /**
   * Text the user must type before the confirm button is enabled.
   * Use the target's name for irreversible deletes.
   */
  requireText?: string;
  /**
   * How the typed text is compared with `requireText`; defaults to `exact`. Both sides are
   * trimmed and Unicode-normalized first.
   */
  requireTextMatch?: GdsTypedTextMatch;
  /** Disables the confirm button; defaults to false. */
  confirmDisabled?: boolean;
  /**
   * A form control shown under the body. The control and the actions are then one form, so
   * Enter confirms while the confirm button is enabled.
   */
  field?: ReactNode;
}

/** How typed confirmation text is compared. */
export type GdsTypedTextMatch = 'exact' | 'case-insensitive';

function comparable(text: string, match: GdsTypedTextMatch) {
  const normalized = text.normalize('NFC').trim();
  return match === 'case-insensitive' ? normalized.toLowerCase() : normalized;
}


/**
 * Standardized destructive/confirmation dialog.
 */
export function ConfirmDialog({
  opened,
  onClose,
  onConfirm,
  title,
  children,
  confirmAction: confirmActionProp,
  cancelAction = 'cancel',
  isDanger = true,
  loading = false,
  confirmLabel,
  cancelLabel,
  requireText,
  requireTextMatch = 'exact',
  confirmDisabled = false,
  field,
}: ConfirmDialogProps) {
  const { t } = useGdsTranslation();
  // A destructive dialog with no named action keeps the "Confirm" label under the delete icon.
  const destructiveDefault = isDanger && !confirmActionProp;
  const confirmAction = confirmActionProp ?? (isDanger ? 'delete' : 'confirm');
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [opened, requireText]);
  const matches = !requireText || comparable(typed, requireTextMatch) === comparable(requireText, requireTextMatch);
  const blocked = !matches || confirmDisabled;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!blocked && !loading) onConfirm();
  };
  const [labelStart, labelEnd = ''] = t('gds.confirm.typeToConfirm', 'Type {name} to confirm').split('{name}');
  const actions = (
    <Group justify="flex-end">
      <SemanticButton action={cancelAction} label={cancelLabel} variant="default" onClick={onClose} disabled={loading} type="button" />
      <SemanticButton
        action={confirmAction}
        label={confirmLabel ?? (destructiveDefault ? t('gds.action.confirm', 'Confirm') : undefined)}
        destructive={isDanger}
        type={field ? 'submit' : 'button'}
        onClick={field ? undefined : onConfirm}
        loading={loading}
        disabled={blocked}
      />
    </Group>
  );
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      centered
      trapFocus
      zIndex={gdsZIndexToken.nestedModal}
      closeButtonProps={{ 'aria-label': t('gds.overlay.close', 'Close') }}
    >
      {children ? (
        <Text component="div" size="sm" mb="section-gap-xloose">
          {children}
        </Text>
      ) : null}
      {requireText ? (
        <form onSubmit={submit}>
          <TextInput
            label={<>{labelStart}<bdi translate="no">{requireText}</bdi>{labelEnd}</>}
            description={t('gds.confirm.typedHint', 'The button is enabled when the text matches.')}
            onKeyDown={holdComposingEnter}
            value={typed}
            onChange={(event) => setTyped(event.currentTarget.value)}
            disabled={loading}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            data-autofocus
            mb="stack-gap-xtight"
          />
          <Text role="status" size="xs" mb="section-gap-tight">
            {typed && !matches ? t('gds.confirm.typedMismatch', 'The text does not match yet.') : ''}
          </Text>
        </form>
      ) : null}
      {field ? (
        <form onSubmit={submit}>
          <Stack gap="section-gap-loose">
            {field}
            {actions}
          </Stack>
        </form>
      ) : actions}
    </Modal>
  );
}
