'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Modal, Group, Text, TextInput } from '@mantine/core';
import { gdsZIndexToken, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { SemanticButton } from './SemanticButton';
import type { SemanticAction } from './vocabulary';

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
   * Text the user must type, exactly, before the confirm button is enabled.
   * Use the target's name for irreversible deletes.
   */
  requireText?: string;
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
}: ConfirmDialogProps) {
  const { t } = useGdsTranslation();
  // A destructive dialog with no named action keeps the "Confirm" label under the delete icon.
  const destructiveDefault = isDanger && !confirmActionProp;
  const confirmAction = confirmActionProp ?? (isDanger ? 'delete' : 'confirm');
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [opened, requireText]);
  const matches = !requireText || typed === requireText;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (matches && !loading) onConfirm();
  };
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
      <Text component="div" size="sm" mb="section-gap-xloose">
        {children}
      </Text>
      {requireText ? (
        <form onSubmit={submit}>
          <TextInput
            label={t('gds.confirm.typeToConfirm', 'Type {name} to confirm').replace('{name}', () => requireText)}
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
      <Group justify="flex-end">
        <SemanticButton action={cancelAction} label={cancelLabel} variant="default" onClick={onClose} disabled={loading} />
        <SemanticButton action={confirmAction} label={confirmLabel ?? (destructiveDefault ? t('gds.action.confirm', 'Confirm') : undefined)} destructive={isDanger} onClick={onConfirm} loading={loading} disabled={!matches} />
      </Group>
    </Modal>
  );
}
