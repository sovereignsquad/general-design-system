'use client';

import { Text } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';

/** Translated save-state label of {@link AdminFormActions}; client-only so `AdminForms` stays server-safe. */
export function AdminFormStateLabel({ submitting, dirty }: { submitting: boolean; dirty: boolean }) {
  const { t } = useGdsTranslation();
  return (
    <Text size="sm" fw={600}>
      {submitting
        ? t('gds.adminForm.saving', 'Saving')
        : dirty
          ? t('gds.adminForm.unsavedChanges', 'Unsaved changes')
          : t('gds.adminForm.ready', 'Ready')}
    </Text>
  );
}
