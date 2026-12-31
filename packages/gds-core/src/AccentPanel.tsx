import type { CSSProperties, ReactNode } from 'react';
import { Badge, Box, Group, Paper, Stack, Text } from '@mantine/core';
import { GdsTitle } from './GdsExampleScope.client';

/**
 * Color family for an `AccentPanel`. Decorative only: a tone carries no severity, and the panel
 * exposes no role or severity text, so a `red` or `amber` panel signals severity by colour alone
 * and none reaches assistive technology. Severity goes to `InlineAlert` or `BannerNotice`
 * `severity`, with the severity also stated in the text.
 */
export type AccentTone = 'gray' | 'violet' | 'green' | 'red' | 'amber' | 'blue';
/** Fill style for an `AccentPanel`: tinted `subtle` background, or `soft-outline` (body background with a toned border). */
export type AccentPanelVariant = 'subtle' | 'soft-outline';

/** Props for `AccentPanel`. */
export interface AccentPanelProps {
  /** Decorative color family with no severity meaning; defaults to `violet`. */
  tone?: AccentTone;
  /** Fill style; defaults to `subtle`. */
  variant?: AccentPanelVariant;
  /** Panel heading, rendered as an `h4`. */
  title?: ReactNode;
  /** Optional badge; a string renders as a filled badge in the panel tone, any other node is passed through. */
  badge?: ReactNode;
  /** Panel body; a string is wrapped in `Text`. */
  children: ReactNode;
}

const toneStyles: Record<AccentTone, { bg: string; border: string; ink: { light: string; dark: string } }> = {
  gray: {
    bg: 'light-dark(var(--mantine-color-gray-0), color-mix(in srgb, var(--mantine-color-gray-7) 88%, black))',
    border: 'light-dark(var(--mantine-color-gray-2), color-mix(in srgb, var(--mantine-color-gray-4) 70%, transparent))',
    ink: { light: 'var(--mantine-color-gray-9)', dark: 'var(--mantine-color-gray-0)' },
  },
  violet: {
    bg: 'light-dark(var(--mantine-color-violet-0), color-mix(in srgb, var(--mantine-color-violet-9) 70%, black))',
    border: 'light-dark(var(--mantine-color-violet-2), color-mix(in srgb, var(--mantine-color-violet-4) 75%, transparent))',
    ink: { light: 'var(--mantine-color-violet-9)', dark: 'var(--mantine-color-violet-0)' },
  },
  green: {
    bg: 'light-dark(var(--mantine-color-green-0), color-mix(in srgb, var(--mantine-color-green-9) 72%, black))',
    border: 'light-dark(var(--mantine-color-green-2), color-mix(in srgb, var(--mantine-color-green-4) 78%, transparent))',
    ink: { light: 'color-mix(in srgb, var(--mantine-color-green-9) 75%, black)', dark: 'var(--mantine-color-green-0)' },
  },
  red: {
    bg: 'light-dark(var(--mantine-color-red-0), color-mix(in srgb, var(--mantine-color-red-9) 72%, black))',
    border: 'light-dark(var(--mantine-color-red-2), color-mix(in srgb, var(--mantine-color-red-4) 78%, transparent))',
    ink: { light: 'var(--mantine-color-red-9)', dark: 'var(--mantine-color-red-0)' },
  },
  amber: {
    bg: 'light-dark(var(--mantine-color-yellow-0), color-mix(in srgb, var(--mantine-color-yellow-9) 55%, black))',
    border: 'light-dark(var(--mantine-color-yellow-3), color-mix(in srgb, var(--mantine-color-yellow-5) 70%, transparent))',
    ink: { light: 'color-mix(in srgb, var(--mantine-color-yellow-9) 65%, black)', dark: 'var(--mantine-color-yellow-0)' },
  },
  blue: {
    bg: 'light-dark(var(--mantine-color-blue-0), color-mix(in srgb, var(--mantine-color-blue-9) 74%, black))',
    border: 'light-dark(var(--mantine-color-blue-2), color-mix(in srgb, var(--mantine-color-blue-4) 75%, transparent))',
    ink: { light: 'var(--mantine-color-blue-9)', dark: 'var(--mantine-color-blue-0)' },
  },
};

/** Resolves the background, border, and text CSS for the given tone and variant. */
export function resolveAccentPanelStyles(tone: AccentTone = 'violet', variant: AccentPanelVariant = 'subtle') {
  const token = toneStyles[tone];
  const { light, dark } = token.ink;

  if (variant === 'soft-outline') {
    return {
      backgroundColor: 'light-dark(var(--mantine-color-body), color-mix(in srgb, var(--mantine-color-dark-7) 92%, black))',
      border: `1px solid ${token.border}`,
      // On a page that is dark in the light scheme the theme sets the share to 0%.
      color: `light-dark(color-mix(in srgb, ${light} var(--gds-accent-ink-share, 100%), ${dark}), ${dark})`,
    };
  }

  return {
    backgroundColor: token.bg,
    border: `1px solid ${token.border}`,
    color: `light-dark(${light}, ${dark})`,
  };
}

/**
 * Rounded panel with a tone-driven accent surface, an optional title/badge header, and body content.
 * Use it for emphasis that stays readable in both colour schemes. `tone` is decorative and conveys
 * no severity: use `InlineAlert` or `BannerNotice` with `severity` for a warning, error or notice,
 * and `tone="gray"` or `SectionPanel` for related-links and next-steps panels. Selection rules:
 * COMPONENTS_AND_PATTERNS.md, "Component Selection Rules".
 */
export function AccentPanel({
  tone = 'violet',
  variant = 'subtle',
  title,
  badge,
  children,
}: AccentPanelProps) {
  const styles = resolveAccentPanelStyles(tone, variant);
  // The theme's secondary text is made for its own surfaces, not for a tint.
  const secondary = variant === 'subtle' ? `color-mix(in srgb, ${styles.color} 94%, ${styles.backgroundColor})` : undefined;

  return (
    <Paper withBorder p="card-padding-loose" data-gds-surface-tint="" data-gds-panel-secondary={secondary ? '' : undefined} style={{ ...styles, '--gds-surface-tint': styles.backgroundColor, ...(secondary ? { '--gds-text-secondary': secondary, '--gds-text-meta': secondary, '--gds-vibe-muted': secondary } : {}) } as CSSProperties}>
      <Stack gap="stack-gap-tight">
        {(title || badge) ? (
          <Group justify="space-between" align="flex-start" gap="inline-gap-tight" wrap="wrap">
            {title ? (
              <GdsTitle order={4} c="inherit">
                {title}
              </GdsTitle>
            ) : (
              <Box />
            )}
            {badge ? (
              typeof badge === 'string' ? (
                <Badge color={tone === 'amber' ? 'yellow' : tone} variant="filled">
                  {badge}
                </Badge>
              ) : (
                badge
              )
            ) : null}
          </Group>
        ) : null}
        {typeof children === 'string' ? <Text c="inherit">{children}</Text> : <Box c="inherit">{children}</Box>}
      </Stack>
    </Paper>
  );
}
