'use client';

import { useId, type ReactNode } from 'react';
import { Stack, Text } from '@mantine/core';
import { GDS_ERROR_TEXT_COLOR } from './error-text';
import { GdsIcons } from './icons';
import { GdsGrid, type GdsLayoutSize } from './LayoutPrimitives';

/** One tile in a {@link GdsPictureChoiceGroup}. */
export interface GdsPictureChoiceOption<T extends string = string> {
  value: T;
  /** Name of the choice, shown under the picture. It also names the tile, so the picture needs no alternative text. */
  label: string;
  description?: ReactNode;
  /** Picture, such as an `img` or `GdsProductArt`. It is hidden from assistive technology. */
  media: ReactNode;
  disabled?: boolean;
}

interface GdsPictureChoiceBaseProps<T extends string> {
  options: GdsPictureChoiceOption<T>[];
  /** Visible name of the group. */
  label: ReactNode;
  description?: ReactNode;
  /** Error text under the tiles; the group is marked invalid while it is set. */
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  /** Form field name; each selected tile submits its value under it. */
  name?: string;
  /** `cover` (default) fills the square and crops; `contain` shows the whole picture. */
  mediaFit?: 'cover' | 'contain';
  /** Least width of a tile, as a layout size. Defaults to `tile`. */
  tileWidth?: GdsLayoutSize;
}

/** Props for {@link GdsPictureChoiceGroup}. */
export type GdsPictureChoiceGroupProps<T extends string = string> = GdsPictureChoiceBaseProps<T> & (
  | { multiple?: false; value: T | null; onChange: (value: T) => void }
  | { multiple: true; /** Selected values. */ value: T[]; /** Called with the selected values, in option order. */ onChange: (value: T[]) => void }
);

/**
 * Tiles with a picture and a name, to choose one or, with `multiple`, any number of them. One is a
 * native radio group, moved through with the arrow keys; several are checkboxes, each its own tab
 * stop. A selected tile carries a check mark as well as its border.
 *
 * @example
 * <GdsPictureChoiceGroup label="Pack" options={packs} value={pack} onChange={setPack} />
 */
export function GdsPictureChoiceGroup<T extends string = string>(props: GdsPictureChoiceGroupProps<T>) {
  const { options, label, description, error, required = false, disabled = false, name, mediaFit = 'cover', tileWidth = 'tile' } = props;
  const id = useId();
  const describedBy = [description ? `${id}description` : '', error ? `${id}error` : ''].filter(Boolean).join(' ') || undefined;
  const selected = (value: T) => (props.multiple ? props.value.includes(value) : props.value === value);
  const change = (value: T, checked: boolean) => {
    if (props.multiple) props.onChange(options.map((option) => option.value).filter((entry) => (entry === value ? checked : props.value.includes(entry))));
    else props.onChange(value);
  };

  return (
    <Stack gap="text-gap" role={props.multiple ? 'group' : 'radiogroup'} aria-labelledby={`${id}label`} aria-describedby={describedBy} aria-invalid={!props.multiple && error ? true : undefined} aria-required={!props.multiple && required ? true : undefined}>
      <Text id={`${id}label`} size="sm" fw={600}>
        {label}
        {required ? <Text span inherit c={GDS_ERROR_TEXT_COLOR} aria-hidden="true">{'\u00a0*'}</Text> : null}
      </Text>
      {description ? <Text id={`${id}description`} size="sm" c="dimmed">{description}</Text> : null}
      <GdsGrid columns="auto-fill" minColumnWidth={tileWidth} gap="grid-gap-tight" data-gds-picture-choices={mediaFit}>
        {options.map((option) => {
          const off = disabled || option.disabled;
          return (
            <label key={option.value} data-gds-picture-choice="" data-invalid={error ? '' : undefined}>
              <input
                type={props.multiple ? 'checkbox' : 'radio'}
                name={name ?? `${id}choice`}
                value={option.value}
                checked={selected(option.value)}
                disabled={off}
                required={required && !props.multiple}
                aria-invalid={props.multiple && error ? true : undefined}
                aria-describedby={option.description ? `${id}${option.value}` : undefined}
                aria-labelledby={`${id}${option.value}name`}
                onChange={(event) => change(option.value, event.currentTarget.checked)}
              />
              <span data-gds-picture-choice-media="" aria-hidden="true">{option.media}</span>
              <span data-gds-picture-choice-check="" aria-hidden="true"><GdsIcons.Success size="1.25rem" /></span>
              <span data-gds-picture-choice-text="">
                <Text span size="sm" fw={600} id={`${id}${option.value}name`}>{option.label}</Text>
                {option.description ? <Text span size="xs" c="dimmed" id={`${id}${option.value}`}>{option.description}</Text> : null}
              </span>
            </label>
          );
        })}
      </GdsGrid>
      {error ? <Text id={`${id}error`} role="alert" size="sm" c={GDS_ERROR_TEXT_COLOR}>{error}</Text> : null}
    </Stack>
  );
}
