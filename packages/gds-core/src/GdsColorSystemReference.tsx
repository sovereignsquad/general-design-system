'use client';

import { Box, Group, Stack, Text, useComputedColorScheme } from '@mantine/core';
import {
  ACCENT_ROLES, DOMINANT_ROLES, SECONDARY_ROLES,
  GDS_ACCENT_MODES, GDS_ACCENT_MODE_ENFORCEMENT, GDS_ACCENT_NAMES,
  getGdsVibeThemeCssVariables,
  resolveGdsVibeTheme,
  type BrandSemanticRole,
} from '@sovereignsquad/gds-theme';
import { GdsAccentContrastMatrix } from './GdsAccentContrastMatrix';

// The lookup key for a role's resolved value under one scheme, e.g. 'bg.canvas' -> '--gds-bg-canvas'.
// getGdsVibeThemeCssVariables() resolves the scheme INTO the value at this base key -- confirmed
// against vibe-themes.test.ts, which asserts both classUsaLight['--gds-bg-canvas'] and
// classUsaDark['--gds-bg-canvas'] against the same base key, never a '-dark'-suffixed one.
const roleVarName = (role: BrandSemanticRole) => `--gds-${role.replace('.', '-')}`;

function Swatch({ value, label }: { value: string | undefined; label: string }) {
  return (
    <Stack gap="text-gap-xtight" align="center">
      <Box
        style={{
          width: 40,
          height: 40,
          background: value,
          border: '1px solid var(--gds-border-card, var(--mantine-color-gray-3))',
          borderRadius: 'var(--gds-radius-sm)',
        }}
      />
      <Text size="xs" c="dimmed">{label}</Text>
      <Text size="xs" c="dimmed" ff="monospace">{value ?? 'unset'}</Text>
    </Stack>
  );
}

function RoleGroup({ title, description, roles, light, dark }: {
  title: string;
  description: string;
  roles: BrandSemanticRole[];
  light: Record<string, string>;
  dark: Record<string, string>;
}) {
  return (
    <Stack gap="text-gap-tight">
      <Text fw={700}>{title}</Text>
      <Text size="sm">{description}</Text>
      <Group gap="inline-gap-tight" wrap="wrap">
        {roles.map((role) => (
          <Stack key={role} gap="text-gap-tight" align="center" miw={96} data-gds-color-role={role}>
            <Text size="xs" fw={600}>{role}</Text>
            <Group gap="inline-gap-xtight" wrap="nowrap" align="flex-start">
              <Swatch value={light[roleVarName(role)]} label="Light" />
              <Swatch value={dark[roleVarName(role)]} label="Dark" />
            </Group>
          </Stack>
        ))}
      </Group>
    </Stack>
  );
}

/**
 * Reference for the colour and theming axis: every BrandSemanticRole grouped by its 60-30-10
 * proportion classification, the governed accent axis (names, shades, modes, and which modes
 * verify:accent-contrast enforces), and the live contrast matrix for the default preset --
 * embedding GdsAccentContrastMatrix rather than re-deriving contrast, so this page can never
 * disagree with the gate that checks it.
 */
export function GdsColorSystemReference() {
  const light = getGdsVibeThemeCssVariables('default', 'light');
  const dark = getGdsVibeThemeCssVariables('default', 'dark');
  const colorScheme = useComputedColorScheme('light');
  const presetPrimary = resolveGdsVibeTheme('default').primary;

  return (
    <Stack gap="stack-gap" data-gds-color-system-reference="">
      <Stack gap="text-gap-tight">
        <Text fw={700}>Semantic roles — the 60-30-10 classification</Text>
        <Text size="sm">
          Every BrandSemanticRole belongs to exactly one class, enforced at module load so a
          role added without a classification fails loudly rather than under-counting
          silently. Swatches shown for the default preset, in the light and dark schemes.
        </Text>
      </Stack>

      <RoleGroup
        title="Dominant (~60%)"
        description="Large-surface roles: backgrounds, body text, disabled states. Low-saturation by design so a 60% share reads calm, not loud."
        roles={DOMINANT_ROLES}
        light={light}
        dark={dark}
      />
      <RoleGroup
        title="Secondary (~30%)"
        description="Brand-chrome roles: moderate-frequency, identity-carrying. Appears often but never as the majority page fill."
        roles={SECONDARY_ROLES}
        light={light}
        dark={dark}
      />
      <RoleGroup
        title="Accent (~10%)"
        description="Scarce-signal roles: CTAs, status, badges, focus rings. Rare and attention-carrying, never a background fill for a large surface."
        roles={ACCENT_ROLES}
        light={light}
        dark={dark}
      />

      <Stack gap="text-gap-tight" data-gds-color-primary-explainer="">
        <Text fw={700}>Two different "primary" colours</Text>
        <Text size="sm">
          The preset primary ({presetPrimary} in the default preset, shown as Primary in the Theme
          Lab) is the preset&apos;s identity colour: it fills filled buttons and tints links and the
          background glow. The brand.primary role ({light['--gds-brand-primary'] ?? 'unset'} above)
          is a different colour on purpose: the preset&apos;s readable grey, for control and status
          fills, so chrome never reads as body text or as a call to action.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>The accent axis — governed names, shades, and modes</Text>
        <Text size="sm">
          A theme supplies one ramp per accent name; every shade and mode below is derived from
          it, never hand-picked per combination.
        </Text>
        {/*
          A 2-row key/value table forced "Accent names"/"Modes" into a narrow label column and
          squeezed the real content into the rest -- measured live at a 561px cell height for
          three wrapped mode-reason sentences. This isn't tabular data (two heterogeneous rows),
          so a plain Stack of labeled rows sidesteps the column-width problem entirely.
        */}
        <Stack gap="stack-gap-xtight">
          <Text size="sm"><Text component="span" fw={600}>Accent names</Text>: {GDS_ACCENT_NAMES.join(', ')}</Text>
          <Stack gap="text-gap-tight">
            {GDS_ACCENT_MODES.map((mode) => (
              <Text key={mode} size="sm">
                <Text component="span" fw={600}>{mode}</Text> — {GDS_ACCENT_MODE_ENFORCEMENT[mode].enforced ? 'enforced' : 'measured only'}: {GDS_ACCENT_MODE_ENFORCEMENT[mode].reason}
              </Text>
            ))}
          </Stack>
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>{`Live contrast matrix — default preset, ${colorScheme} scheme`}</Text>
        <Text size="sm">
          Every accent x shade x mode combination, with its measured ratio and required
          threshold. Computed by evaluateGdsAccentContrast() — the same function
          verify:accent-contrast runs. It follows the colour scheme the page is in.
        </Text>
        <GdsAccentContrastMatrix preset="default" colorScheme={colorScheme} />
      </Stack>
    </Stack>
  );
}
