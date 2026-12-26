'use client';

import { Group, Radio, Stack, Switch } from '@mantine/core';
import { GDS_ACCESSIBILITY_TEXT_SIZES, useGdsAccessibilityMode, useGdsTranslation, type GdsAccessibilityTextSize } from '@sovereignsquad/gds-theme';

/** Props for {@link GdsAccessibilityModeSwitch}. */
export interface GdsAccessibilityModeSwitchProps {
  /** Visible label; defaults to the `gds.accessibilityMode.label` message. */
  label?: string;
  /** Line under the label; defaults to the `gds.accessibilityMode.description` message. */
  description?: string;
  /** Label of the text size choice; defaults to the `gds.accessibilityMode.textSize` message. */
  textSizeLabel?: string;
}

/**
 * The reader's switch for the accessibility mode of `GdsProvider` (enlarged text and pinch zoom)
 * with the choice of text size, both remembered on the device. The sizes are inactive while off.
 */
export function GdsAccessibilityModeSwitch({ label, description, textSizeLabel }: GdsAccessibilityModeSwitchProps) {
  const { t, locale } = useGdsTranslation();
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const { enabled, setEnabled, textSize, setTextSize } = useGdsAccessibilityMode();

  return (
    <Stack gap="stack-gap-tight">
      <Switch
        classNames={{ body: 'gds-accessibility-switch__body' }}
        checked={enabled}
        onChange={(event) => setEnabled(event.currentTarget.checked)}
        label={label ?? t('gds.accessibilityMode.label', 'Accessibility mode')}
        description={description ?? t('gds.accessibilityMode.description', 'Larger text, and pinch zoom is allowed')}
      />
      <Radio.Group
        label={textSizeLabel ?? t('gds.accessibilityMode.textSize', 'Text size')}
        value={String(textSize)}
        onChange={(value) => setTextSize(Number(value) as GdsAccessibilityTextSize)}
      >
        <Group gap="inline-gap">
          {GDS_ACCESSIBILITY_TEXT_SIZES.map((size) => (
            <Radio
              key={size}
              value={String(size)}
              label={percent.format(size / 100)}
              disabled={!enabled}
              classNames={{ body: 'gds-accessibility-size__body' }}
            />
          ))}
        </Group>
      </Radio.Group>
    </Stack>
  );
}
