import type { CSSProperties, ReactNode } from 'react';
import { Box, Divider, Group, Paper, Stack, Text } from '@mantine/core';
import type { SurfacePresentationProps } from './SurfacePresentation';
import { resolveSurfacePresentationStyles } from './SurfacePresentation';
import { GdsTitle } from './GdsExampleScope.client';

/** Visual tone of a section panel, setting its background emphasis. */
export type SectionPanelTone = 'default' | 'supporting' | 'warning' | 'critical';

/** Props for the `SectionPanel` component. */
export interface SectionPanelProps extends SurfacePresentationProps {
  /** Small kicker label rendered above `title`, as its own element — never nested inside the heading. */
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  /** Header action, aligned opposite the title. */
  action?: ReactNode;
  children: ReactNode;
  /** Background tone. Defaults to `default`. */
  tone?: SectionPanelTone;
  id?: string;
  /** Show a divider between the header and body. Defaults to `true`. */
  divided?: boolean;
  /** Heading level of `title`, so the panel fits the page outline. Defaults to `3`. */
  titleOrder?: 2 | 3 | 4 | 5 | 6;
}

/**
 * `default` sets no background, so the preset `.gds-paper` rule paints the panel with the
 * preset card surface. Tinted tones mix from that same card surface.
 */
const toneBackgrounds: Record<SectionPanelTone, string | undefined> = {
  default: undefined,
  supporting: 'light-dark(var(--mantine-color-gray-0), color-mix(in srgb, var(--mantine-color-dark-7) 92%, black))',
  warning: 'light-dark(var(--mantine-color-yellow-0), color-mix(in srgb, var(--mantine-color-yellow-9) 18%, var(--gds-bg-card, var(--mantine-color-body))))',
  critical: 'light-dark(var(--mantine-color-red-0), color-mix(in srgb, var(--mantine-color-red-9) 18%, var(--gds-bg-card, var(--mantine-color-body))))',
};

/**
 * Titled content section with an optional description, header `action`, and tone.
 * Use it to group related content under a governed section heading — the standard
 * building block for the panels inside dashboards, detail pages, and settings
 * surfaces — instead of ad-hoc card-plus-title markup.
 */
export function SectionPanel({
  eyebrow,
  title,
  titleOrder = 3,
  description,
  action,
  children,
  tone = 'default',
  id,
  divided = true,
  presentation = 'inline',
  minHeight,
  contentAlign,
  contentJustify,
}: SectionPanelProps) {
  const bodyLayout = resolveSurfacePresentationStyles({
    presentation,
    minHeight,
    contentAlign,
    contentJustify,
  });

  return (
    // Responsive padding, not a flat `p="lg"`: this Paper is the outer shell
    // every SectionPanel consumer nests further Paper-based cards inside (see
    // ReferenceThemeExplorer's grid cards). Two flat-`lg` Paper shells
    // stacking their own full padding ate up to ~35% of a narrow mobile
    // viewport in unusable side margin before either card's own content
    // started — confirmed live on a 390px viewport. `radius` drops one token
    // (`xl` → `lg`) rather than going responsive: Mantine's `radius` prop is
    // typed as a single `MantineRadius`, not the breakpoint-object `StyleProp`
    // that spacing props like `p` accept, and a flat `lg` still keeps the
    // corner proportional enough not to visually clip content at the new
    // smaller mobile padding (the original `xl` would, at `xs` padding).
    <Paper
      id={id}
      data-gds-section-panel=""
      withBorder
      radius="lg"
      p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
      data-gds-surface-tint={toneBackgrounds[tone] ? '' : undefined}
      style={{ background: toneBackgrounds[tone], '--gds-surface-tint': toneBackgrounds[tone] } as CSSProperties}
    >
      <Stack gap="stack-gap">
        {(eyebrow || title || description || action) ? (
          <>
            <Group justify="space-between" align="flex-start" gap="inline-gap" wrap="wrap">
              {(eyebrow || title || description) ? (
                <Stack gap="text-gap-tight">
                  {eyebrow ? (
                    <Text size="xs" fw={700} c="dimmed">
                      {eyebrow}
                    </Text>
                  ) : null}
                  {title ? <GdsTitle order={titleOrder}>{title}</GdsTitle> : null}
                  {description ? (
                    <Text size="sm" c="dimmed">
                      {description}
                    </Text>
                  ) : null}
                </Stack>
              ) : null}
              {action}
            </Group>
            {divided ? <Divider /> : null}
          </>
        ) : null}
        <Box style={bodyLayout}>
          {children}
        </Box>
      </Stack>
    </Paper>
  );
}
