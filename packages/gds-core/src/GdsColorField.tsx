'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { ActionIcon, Stack, TextInput, VisuallyHidden } from '@mantine/core';
import { useGdsThemeColors, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsColorSwatchGroup } from './GdsChoiceControls';
import { normalizeGdsHexColor } from './hex-color';
import { GdsIcons } from './icons';

/** A suggested colour of a {@link GdsColorField}. */
export interface GdsColorFieldSwatch {
  /** Name of the colour, shown under the swatch. */
  label: string;
  /** Hex colour. */
  color: string;
}

/** Props for {@link GdsColorField}. */
export interface GdsColorFieldProps {
  /** Visible name of the field; it also names the colour picker. */
  label: string;
  /** Lowercase `#rrggbb`, or `null` for no colour. */
  value: string | null;
  /** Called with a lowercase `#rrggbb`, or with `null` when a clearable field is emptied. */
  onChange: (value: string | null) => void;
  /** Help text under the label. */
  description?: ReactNode;
  /** Error text from the form. It takes the place of the field's own message for an invalid colour. */
  error?: ReactNode;
  /** Suggested colours; defaults to the brand, accent and dark colour of the active theme. `[]` hides them. */
  swatches?: GdsColorFieldSwatch[];
  /** Offers a control that empties the field, and accepts an empty field. */
  clearable?: boolean;
  /** Marks the field as required. */
  required?: boolean;
  /** Disables the code, the colour picker and the swatches. */
  disabled?: boolean;
  /** Form field name; the field submits its current value under it. */
  name?: string;
  id?: string;
}

const TARGET = 'var(--gds-control-height-md)';

function useThemeSwatches(): GdsColorFieldSwatch[] {
  const { t } = useGdsTranslation();
  const { brand, accent, inverse } = useGdsThemeColors();
  return [
    { label: t('gds.colorField.brand', 'Brand colour'), color: brand },
    { label: t('gds.colorField.accent', 'Accent colour'), color: accent },
    { label: t('gds.colorField.dark', 'Dark colour'), color: inverse },
  ].filter((swatch, index, all) => all.findIndex((other) => other.color === swatch.color) === index);
}

/**
 * A colour chosen by typing its hex code, with the device's colour picker, or from suggested
 * swatches. `3f8` and `#3F8` are read as `#33ff88`. An unfinished or wrong code is reported when
 * the field is left, and the last valid colour stays.
 *
 * @example
 * <GdsColorField label="Label colour" value={color} onChange={setColor} clearable />
 */
export function GdsColorField({ label, value, onChange, description, error, swatches: given, clearable = false, required = false, disabled = false, name, id }: GdsColorFieldProps) {
  const { t } = useGdsTranslation();
  const generatedId = useId();
  const fieldId = id ?? `${generatedId}field`;
  const inputRef = useRef<HTMLInputElement>(null);
  const themeSwatches = useThemeSwatches();
  const [draft, setDraft] = useState(value ?? '');
  const [seen, setSeen] = useState(value);
  const [left, setLeft] = useState(false);
  if (seen !== value) {
    setSeen(value);
    if (normalizeGdsHexColor(draft) !== value) {
      setDraft(value ?? '');
      setLeft(false);
    }
  }

  const swatches = (given ?? themeSwatches).flatMap((swatch) => {
    const color = normalizeGdsHexColor(swatch.color);
    return color ? [{ value: color, label: swatch.label, color }] : [];
  });
  const typed = normalizeGdsHexColor(draft);
  const empty = draft.trim() === '';
  const invalid = left && (empty ? !clearable : typed === null);
  const message = error ?? (invalid ? t('gds.colorField.invalid', 'Enter # and 6 characters, 0 to 9 or a to f, such as {example}').replace('{example}', themeSwatches[0].color) : undefined);

  const commit = (next: string | null) => {
    setDraft(next ?? '');
    setLeft(false);
    if (next !== value) onChange(next);
  };
  const settle = () => {
    if (empty && clearable) return commit(null);
    if (typed) return commit(typed);
    if (!empty || value !== null) setLeft(true);
  };

  return (
    <Stack gap="text-gap" data-gds-color-field="">
      <TextInput
        ref={inputRef}
        id={fieldId}
        label={label}
        description={description}
        error={message}
        errorProps={{ role: 'alert' }}
        required={required}
        disabled={disabled}
        value={draft}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          setLeft(false);
          const complete = normalizeGdsHexColor(next);
          if (complete && next.replace('#', '').trim().length === 6 && complete !== value) onChange(complete);
        }}
        onBlur={settle}
        onKeyDown={(event) => { if (event.key === 'Enter') settle(); }}
        placeholder={themeSwatches[0].color}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="none"
        dir="ltr"
        leftSectionWidth={TARGET}
        leftSectionPointerEvents="all"
        rightSectionWidth={clearable ? TARGET : undefined}
        styles={{ input: { minHeight: TARGET } }}
        leftSection={
          <>
            <VisuallyHidden id={`${generatedId}pick`}>{`${label}: ${t('gds.colorField.pick', 'choose from the colour picker')}`}</VisuallyHidden>
            <input
              type="color"
              data-gds-color-picker=""
              data-empty={value ? undefined : ''}
              aria-labelledby={`${generatedId}pick`}
              value={value ?? themeSwatches[0].color}
              disabled={disabled}
              onChange={(event) => commit(event.currentTarget.value.toLowerCase())}
            />
          </>
        }
        rightSection={clearable && !disabled && !empty ? (
          <ActionIcon variant="subtle" color="gray" size={TARGET} aria-label={`${label}: ${t('gds.colorField.clear', 'clear the colour')}`} onClick={() => { commit(null); inputRef.current?.focus(); }}>
            <GdsIcons.Close size="1.125rem" />
          </ActionIcon>
        ) : undefined}
      />
      {name ? <input type="hidden" name={name} value={value ?? ''} disabled={disabled} /> : null}
      {swatches.length ? (
        <GdsColorSwatchGroup label={t('gds.colorField.swatches', 'Suggested colours')} options={swatches} value={value} onChange={commit} disabled={disabled} />
      ) : null}
    </Stack>
  );
}
