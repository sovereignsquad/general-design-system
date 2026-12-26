'use client';

import { Box, Chip, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { GdsIcons } from './icons';

const TARGET = 'var(--gds-control-height-md)';

/** One choice in a {@link GdsChipMultiSelect}. */
export interface GdsChipMultiSelectOption<T extends string = string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/** Props for {@link GdsChipMultiSelect}. */
export interface GdsChipMultiSelectProps<T extends string = string> {
  options: GdsChipMultiSelectOption<T>[];
  /** Selected values. */
  value: T[];
  /** Called with the selected values, in option order. */
  onChange: (value: T[]) => void;
  /** Visible name of the group. */
  label: ReactNode;
  disabled?: boolean;
}

/**
 * Chips where any number can be selected. Each chip is a checkbox, so Tab moves between them and
 * Space toggles one; a selected chip carries a check mark as well as its fill.
 * For exactly one choice, use `PillBar`, `SoftChipGroup` or `FilterChipGroup`.
 */
export function GdsChipMultiSelect<T extends string = string>({ options, value, onChange, label, disabled = false }: GdsChipMultiSelectProps<T>) {
  const labelId = useId();
  const toggle = (option: T, selected: boolean) =>
    onChange(options.map((entry) => entry.value).filter((entry) => (entry === option ? selected : value.includes(entry))));

  return (
    <Stack gap="text-gap" role="group" aria-labelledby={labelId}>
      <Text id={labelId} size="sm" fw={600}>{label}</Text>
      <Group gap="inline-gap-xtight">
        {options.map((option) => (
          <Chip
            key={option.value}
            checked={value.includes(option.value)}
            onChange={(selected) => toggle(option.value, selected)}
            disabled={disabled || option.disabled}
            styles={{ label: { minHeight: TARGET } }}
          >
            {option.label}
          </Chip>
        ))}
      </Group>
    </Stack>
  );
}

/** One colour in a {@link GdsColorSwatchGroup}. */
export interface GdsColorSwatchOption<T extends string = string> {
  value: T;
  /** Name of the colour, shown under the swatch. */
  label: string;
  /** CSS colour of the swatch: the data being chosen, or a theme variable. */
  color: string;
  disabled?: boolean;
}

/** Props for {@link GdsColorSwatchGroup}. */
export interface GdsColorSwatchGroupProps<T extends string = string> {
  options: GdsColorSwatchOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Visible name of the group. */
  label: ReactNode;
  disabled?: boolean;
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * A radio group of named colour swatches. Arrow keys, Home and End move and select, mirrored under
 * right-to-left. Each swatch shows its name, and the selected one carries a check mark.
 */
export function GdsColorSwatchGroup<T extends string = string>({ options, value, onChange, label, disabled = false }: GdsColorSwatchGroupProps<T>) {
  const labelId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const enabled = options.filter((option) => !disabled && !option.disabled);
  const tabStop = (enabled.find((option) => option.value === value) ?? enabled[0])?.value;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const focused = (event.target as Element).closest('[data-gds-swatch]')?.getAttribute('data-gds-swatch');
    const at = enabled.findIndex((option) => option.value === focused);
    if (at === -1) return;
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    const rtl = horizontal && getComputedStyle(event.currentTarget).direction === 'rtl';
    const step = STEPS[event.key];
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? enabled.length - 1
        : step === undefined ? -1 : (at + (rtl ? -step : step) + enabled.length) % enabled.length;
    if (next === -1) return;
    event.preventDefault();
    const option = enabled[next];
    onChange(option.value);
    Array.from(groupRef.current?.querySelectorAll<HTMLElement>('[data-gds-swatch]') ?? [])
      .find((node) => node.getAttribute('data-gds-swatch') === option.value)
      ?.focus();
  };

  return (
    <Stack gap="text-gap">
      <Text id={labelId} size="sm" fw={600}>{label}</Text>
      <Group ref={groupRef} gap="inline-gap-xtight" align="flex-start" role="radiogroup" aria-labelledby={labelId} onKeyDown={onKeyDown}>
        {options.map((option) => {
          const selected = option.value === value;
          const off = disabled || option.disabled;
          return (
            <UnstyledButton
              key={option.value}
              role="radio"
              aria-checked={selected}
              disabled={off}
              tabIndex={option.value === tabStop ? 0 : -1}
              data-gds-swatch={option.value}
              onClick={() => onChange(option.value)}
              miw={TARGET}
              mih={TARGET}
              p="text-gap-xtight"
              opacity={off ? 0.55 : 1}
              style={{ borderRadius: 'var(--gds-radius-button)' }}
            >
              <Stack gap="text-gap-xtight" align="center">
                <Box
                  w={TARGET}
                  h={TARGET}
                  bg={option.color}
                  aria-hidden
                  data-gds-swatch-color=""
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 'var(--gds-radius-pill)',
                    border: '1px solid var(--gds-border-card, var(--mantine-color-default-border))',
                    outline: selected ? '2px solid var(--mantine-color-text)' : undefined,
                    outlineOffset: 2,
                  }}
                >
                  {selected ? (
                    <Box
                      data-gds-swatch-check=""
                      c="var(--mantine-color-text)"
                      bg="var(--mantine-color-body)"
                      style={{ display: 'grid', borderRadius: 'var(--gds-radius-pill)' }}
                    >
                      <GdsIcons.Success size="1.25rem" />
                    </Box>
                  ) : null}
                </Box>
                <Text size="xs" fw={selected ? 700 : 400}>{option.label}</Text>
              </Stack>
            </UnstyledButton>
          );
        })}
      </Group>
    </Stack>
  );
}
