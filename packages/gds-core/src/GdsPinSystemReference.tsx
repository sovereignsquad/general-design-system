'use client';

import { useMemo } from 'react';
import { Code, Group, Stack, Table, Text } from '@mantine/core';
import {
  GDS_ACCENT_SHADES, getGdsExactContrastRatio, getGdsVibeThemeCssVariables,
  resolveGdsAccentTokens, type GdsAccentName, type GdsThemePresetId,
  useGdsAmbientTheme, useGdsTranslation,
} from '@sovereignsquad/gds-theme';
import { GdsBadge } from './GdsBadge';
import { GdsMapPinBadge } from './GdsMapPinBadge';
import { GDS_PIN_HEAD_CENTER_OFFSET, GDS_PIN_ICON_SCALE, GDS_PIN_SELECTED_SCALE } from './GdsMapPinBadge.shared';

/** Two decimals; a ratio under 4.5:1 is rounded down so it never prints as 4.50. */
function formatFilledRatio(ratio: number): string {
  return (ratio < 4.5 ? Math.floor(ratio * 100) / 100 : ratio).toFixed(2);
}

/** Props for {@link GdsPinSystemReference}. */
export interface GdsPinSystemReferenceProps {
  /** Preset the contrast figures are measured against. */
  preset?: GdsThemePresetId | string;
  /** Scheme the contrast figures are measured in. */
  colorScheme?: 'light' | 'dark';
  /** Accents shown in the matrix. Defaults to a representative four. */
  accents?: GdsAccentName[];
}

const DEFAULT_ACCENTS: GdsAccentName[] = ['ocean', 'teal', 'grape', 'forest'];

const BRAND_PIN_COLORS = { accent: 'var(--gds-brand-primary)', onAccent: 'var(--gds-brand-primary-fg)' };

/**
 * The pin system: anatomy, composition modes, and a measured accent × shade matrix.
 *
 * All numbers are surfaced from source or computed live, never retyped.
 */
export function GdsPinSystemReference({
  preset, colorScheme, accents = DEFAULT_ACCENTS,
}: GdsPinSystemReferenceProps) {
  // Defaults to the active theme; explicit props override for per-preset composition.
  const { t } = useGdsTranslation();
  const ambient = useGdsAmbientTheme();
  const activePreset = preset ?? ambient.preset;
  const activeScheme = colorScheme ?? ambient.colorScheme;
  const rows = useMemo(() => {
    const tokens = resolveGdsAccentTokens(undefined, activeScheme, activePreset);
    const surface = getGdsVibeThemeCssVariables(activePreset as GdsThemePresetId, activeScheme)['--gds-bg-card'];
    return accents.flatMap((accent) => GDS_ACCENT_SHADES.map((shade) => {
      const value = tokens[`--gds-accent-${accent}-${shade}`];
      // Filled mode: the icon colour the theme pairs with the accent, measured with the release-gate resolver.
      const filled = getGdsExactContrastRatio(tokens[`--gds-accent-${accent}-${shade}-on`], value);
      const outline = getGdsExactContrastRatio(value, surface);
      return { accent, shade, value, filled, outline };
    }));
  }, [accents, activeScheme, activePreset]);

  return (
    <Stack gap="stack-gap">
      <Stack gap="text-gap-tight">
        <Text fw={700}>Anatomy — exactly two layers</Text>
        <Text size="sm">
          A pin is the shape and the icon. Nothing else. An earlier revision added a ring capsule and it
          was removed; the component keeps two layers so a consumer cannot end up compositing a third.
        </Text>
        <Group gap="inline-gap-loose" align="center">
          <GdsMapPinBadge accent="ocean" icon="Location" label="Outline mode" size={56} />
          <GdsMapPinBadge accent="ocean" icon="Location" label="Filled mode" size={56} filled />
          <GdsMapPinBadge accent="ocean" icon="Location" label="Emoji mode" size={56} emoji="🏊" />
        </Group>
        <Text size="sm" c="dimmed">
          Outline: pin and icon share the accent. Filled: solid accent with an inverse icon that never
          reuses the accent. Emoji: a fixed dark-neutral disc with an accent ring — OS-rendered glyphs
          have colours GDS cannot control, so their legibility must not depend on the active accent.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Brand colours</Text>
        <Text size="sm">
          A brand colour outside the curated accents goes in <Code>colors</Code>, on the badge and on a
          map marker. These pins use the primary colour of the active theme.
        </Text>
        <Group gap="inline-gap-loose" align="center">
          <GdsMapPinBadge colors={BRAND_PIN_COLORS} icon="Location" label="Brand outline" size={56} />
          <GdsMapPinBadge colors={BRAND_PIN_COLORS} icon="Location" label="Brand filled" size={56} filled />
          <GdsMapPinBadge colors={BRAND_PIN_COLORS} icon="Location" label="Brand hovered" size={56} filled state="hovered" />
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Marks by key</Text>
        <Text size="sm">
          <Code>icon</Code> takes a <Code>GdsIcons</Code> key or a pictogram key, so a category kept as data
          names its mark with a string. Badges, generated pictures and map markers take the same keys.
        </Text>
        <Group gap="inline-gap-loose" align="center">
          {(['padel', 'squash', 'tennis-racket', 'Trophy'] as const).map((icon) => (
            <GdsMapPinBadge key={icon} accent="teal" icon={icon} label={`Pin with ${icon}`} size={56} filled />
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>States — silhouette and scale, never the hue</Text>
        <Text size="sm">
          The governing rule: the fill belongs to the activity, so state is carried by
          silhouette and scale. Hover darkens the <em>stroke</em> one step down the same accent&rsquo;s
          own ladder at weight 2.25; selection scales the whole marker by {GDS_PIN_SELECTED_SCALE}{' '}
          around the tail tip, so the anchored map point does not move; approximate location swaps the
          solid accent stroke for a dashed neutral one while the icon keeps the accent. No state ever
          repaints the category&rsquo;s own colour — a test enforces it.
        </Text>
        <Group gap="inline-gap-loose" align="flex-end">
          <GdsMapPinBadge accent="forest" icon="Location" label="Idle" size={56} filled />
          <GdsMapPinBadge accent="forest" icon="Location" label="Hovered" size={56} filled state="hovered" />
          <GdsMapPinBadge accent="forest" icon="Location" label="Selected" size={56} filled state="selected" />
          <GdsMapPinBadge accent="forest" icon="Location" label="Approximate location" size={56} state="approximate" />
        </Group>
        <Text size="sm" c="dimmed">
          Saved is not a state: it is a user action with its own governed control, composed as{' '}
          <Code>{'<GdsSavedIndicator mode="corner" anchor={<GdsMapPinBadge …/>} />'}</Code> — a pin can
          be saved while hovered or selected.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>The centre is solved, not eyeballed</Text>
        <Text size="sm">
          The icon is centred on the pin&rsquo;s own circle, whose centre sits one unit above the box
          centre in the 24-unit path space — so the offset is exactly <Code>-1/24</Code>:
        </Text>
        {/* Value read from source, not retyped. */}
        <Code block tabIndex={0} role="group" aria-label={t('gds.docsCodeBlock.region', 'Code')}>{`transform: ${GDS_PIN_HEAD_CENTER_OFFSET} scale(${GDS_PIN_ICON_SCALE})`}</Code>
        <Text size="sm" c="dimmed">
          The rule is &ldquo;centre on the pin&rsquo;s circle&rdquo;, not a number tuned until it looked
          right. The visible dome&rsquo;s midpoint is a <em>different</em> point — centring on the dome
          would be a distinct deliberate choice, not a correction to this one. The icon scale is bounded
          at {GDS_PIN_ICON_SCALE}: the widest shipped glyphs render past the circle above roughly 0.48.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Accent × shade, measured live</Text>
        <Text size="sm">
          Shades darken only. Lightening breaks the filled-mode white-on-accent guarantee — <Code>teal</Code>{' '}
          fails at only +4 lightness — so a theme wanting lighter categories declares a lighter{' '}
          <em>base</em>, which the contrast gate then verifies.
        </Text>
        <Table.ScrollContainer minWidth={520}>
          <Table striped withTableBorder>
            <Table.Caption>
              Contrast for {activePreset} in {activeScheme} mode, computed from resolved tokens — not written down.
            </Table.Caption>
            <Table.Thead>
              <Table.Tr>
                <Table.Th scope="col">Accent</Table.Th>
                <Table.Th scope="col">Shade</Table.Th>
                <Table.Th scope="col">Pin</Table.Th>
                <Table.Th scope="col">Filled (icon on accent)</Table.Th>
                <Table.Th scope="col">Outline (accent on card)</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <Table.Tr key={`${row.accent}-${row.shade}`}>
                  <Table.Th scope="row">{row.accent}</Table.Th>
                  <Table.Td>{row.shade}</Table.Td>
                  <Table.Td><GdsMapPinBadge accent={row.accent} shade={row.shade} icon="Location" label={`${row.accent} ${row.shade}`} filled /></Table.Td>
                  {/* Ratio and threshold shown as text, not color alone. */}
                  <Table.Td>
                    <GdsBadge
                      tone={(row.filled ?? 0) >= 4.5 ? 'success' : 'danger'}
                      icon={(row.filled ?? 0) >= 4.5 ? 'Success' : 'Danger'}
                      label={`${formatFilledRatio(row.filled)}:1 / 4.5`}
                    />
                  </Table.Td>
                  <Table.Td><Text size="sm">{row.outline?.toFixed(2) ?? '—'}:1</Text></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        <Text size="xs" c="dimmed">
          Outline figures are reported, not enforced: no component renders an accent as text on a page,
          so gating that mode would fail the build for a combination nothing draws.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Do not hand-compose a pin</Text>
        <Text size="sm">
          The centring offset, icon scale and contrast guarantee are all solved together. A hand-built
          pin gets one of them wrong silently — the icon drifts off the circle, or the glyph clips, or
          the accent stops carrying its white icon. <Code>label</Code> is always consumer-supplied and
          never derived from an icon library&rsquo;s display name: Tabler&rsquo;s{' '}
          <Code>IconBallFootball</Code> reads as &ldquo;BallFootball&rdquo;, which is not a category.
        </Text>
      </Stack>
    </Stack>
  );
}
