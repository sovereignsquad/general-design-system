'use client';

import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { ActionIcon, Button } from '@mantine/core';
import type { ActionIconProps, ButtonProps } from '@mantine/core';
import { gdsToneProps } from './GdsTone.shared';
import type { GdsTone, GdsToneVariant } from './GdsTone.shared';

export type { GdsTone } from './GdsTone.shared';

/** Variants of `GdsButton` and `GdsActionIcon`. */
export type GdsButtonVariant = GdsToneVariant;

interface GdsToneControlProps {
  /**
   * Meaning of the action. `primary` (default) keeps the theme's own button paint; the other tones
   * keep their colour under every preset. Colour is never the only signal: the label, or the
   * accessible name, says what the control does.
   */
  tone?: GdsTone;
  /** Emphasis; defaults to `filled`. */
  variant?: GdsButtonVariant;
  /** Renders as another element or a router link component. */
  component?: ElementType;
  href?: string;
  target?: string;
  rel?: string;
}

/** Props for {@link GdsButton}. */
export interface GdsButtonProps
  extends Omit<ButtonProps, 'color' | 'variant' | 'gradient' | 'autoContrast'>,
    Omit<ComponentPropsWithoutRef<'button'>, keyof ButtonProps | 'color'>,
    GdsToneControlProps {}

/** Props for {@link GdsActionIcon}. */
export interface GdsActionIconProps
  extends Omit<ActionIconProps, 'color' | 'variant' | 'gradient' | 'autoContrast'>,
    Omit<ComponentPropsWithoutRef<'button'>, keyof ActionIconProps | 'color' | 'aria-label'>,
    GdsToneControlProps {
  /** What the control does; an icon has no text of its own. */
  'aria-label': string;
}

/**
 * Button coloured by meaning. Use it where `Button` would take a `color` name; for a vocabulary
 * action use `SemanticButton`, which takes the same `tone`.
 *
 * @example
 * ```tsx
 * <GdsButton tone="danger" variant="outline">Remove member</GdsButton>
 * ```
 */
export const GdsButton = forwardRef<HTMLButtonElement, GdsButtonProps>(function GdsButton(
  { tone = 'primary', variant = 'filled', style, ...props },
  ref,
) {
  const toned = gdsToneProps('button', tone, variant);
  return <Button ref={ref} variant={variant} {...(props as ButtonProps)} {...toned?.attributes} style={toned ? [toned.style, style] : style} />;
});

/**
 * Icon button coloured by meaning.
 *
 * @example
 * ```tsx
 * <GdsActionIcon tone="danger" variant="subtle" aria-label="Delete row"><GdsIcon icon="Delete" /></GdsActionIcon>
 * ```
 */
export const GdsActionIcon = forwardRef<HTMLButtonElement, GdsActionIconProps>(function GdsActionIcon(
  { tone = 'primary', variant = 'filled', style, ...props },
  ref,
) {
  const toned = gdsToneProps('ai', tone, variant);
  return <ActionIcon ref={ref} variant={variant} {...(props as ActionIconProps)} {...toned?.attributes} style={toned ? [toned.style, style] : style} />;
});
