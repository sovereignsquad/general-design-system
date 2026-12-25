'use client';

import { Switch } from '@mantine/core';
import { useGdsAccessibilityMode, useGdsTranslation } from '@sovereignsquad/gds-theme';

/** Props for {@link GdsAccessibilityModeSwitch}. */
export interface GdsAccessibilityModeSwitchProps {
  /** Visible label; defaults to the `gds.accessibilityMode.label` message. */
  label?: string;
  /** Line under the label; defaults to the `gds.accessibilityMode.description` message. */
  description?: string;
}

/**
 * The reader's switch for the accessibility mode of `GdsProvider`: enlarged text and pinch zoom,
 * remembered on the device.
 */
export function GdsAccessibilityModeSwitch({ label, description }: GdsAccessibilityModeSwitchProps) {
  const { t } = useGdsTranslation();
  const { enabled, setEnabled } = useGdsAccessibilityMode();

  return (
    <Switch
      classNames={{ body: 'gds-accessibility-switch__body' }}
      checked={enabled}
      onChange={(event) => setEnabled(event.currentTarget.checked)}
      label={label ?? t('gds.accessibilityMode.label', 'Accessibility mode')}
      description={description ?? t('gds.accessibilityMode.description', 'Larger text, and pinch zoom is allowed')}
    />
  );
}
