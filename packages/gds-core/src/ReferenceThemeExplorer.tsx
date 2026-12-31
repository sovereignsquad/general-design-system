'use client';

import { useEffect, useMemo, useState } from 'react';
import { GdsAccentContrastMatrix } from './GdsAccentContrastMatrix';
import { GdsDesignRuleProfilePanel } from './GdsDesignRuleProfilePanel';
import {
  Badge, Box, Button, Checkbox, Code, Group, NativeSelect, Paper, SimpleGrid, Stack, Text, TextInput, useComputedColorScheme } from '@mantine/core';
import type { MantineThemeOverride } from '@mantine/core';
import { ActionBar } from './ActionBar';
import { FormField } from './FormField';
import { GdsBadgeShapeCircle } from './badge-shapes';
import { GdsGeneratedMark } from './GdsGeneratedMark';
import { ListingCard } from './ListingCard';
import { createGdsOwnedContrastTokens, getGdsOwnedContrastProps } from './OwnedContrastSurface';
import { getGdsMessages } from './locales';
import { ReferenceSection } from './ReferenceSection';
import { StateBlock } from './StateBlock';
import { ThemeToggle } from './ThemeToggle';
import { referenceThemeExplorerCopy, referenceThemeExplorerCopyOverrides } from './ReferenceThemeExplorer.copy';
import {
  GdsProvider,
  applyGdsFontLane,
  computeGdsThemeIdentity,
  getGdsFontLanes,
  getGdsThemeFontLanes,
  getGdsThemePresets,
  getGdsVibeThemes,
  resolveGdsThemePreset,
  useGdsTranslation,
  GDS_STYLE_PROFILE_IDS,
  normalizeGdsStyleProfile,
  type GdsStyleProfile,
  type GdsFontLaneId,
  type GdsThemePresetId,
} from '@sovereignsquad/gds-theme';
import { GdsTitle } from './GdsExampleScope.client';
import { GdsThemeCardWall } from './GdsThemeCardWall.client';

/** Presets with a complete identity, shown first on the card wall. */
const GDS_THEME_CARD_WALL_LEAD: ThemePresetId[] = ['meadow', 'ruby', 'mint', 'gilded', 'linen', 'harbor', 'sunset', 'cosmic', 'monochrome', 'wireframe'];

/** Id of a GDS theme preset (re-exported from the theme package). */
export type ThemePresetId = GdsThemePresetId;
/** Color scheme selection for a preview: light, dark, or OS-driven auto. */
export type ThemeSchemeId = 'light' | 'dark' | 'auto';
/** Current Theme Lab selection reported via `onSelectionChange`. */
export interface ThemeExplorerSelection {
  preset: ThemePresetId;
  colorScheme: ThemeSchemeId;
  /** Resolved Mantine theme for the selected preset and brand options. */
  theme: MantineThemeOverride;
  fontLane?: GdsFontLaneId;
  /** `theme`: the preset's own fonts. `user`: `fontLane` overrides them. */
  fontLaneSource?: 'theme' | 'user';
  /** Style profile applied to the preset's shape, density and elevation axes. */
  styleProfile?: GdsStyleProfile;
  /** Stable key identifying the current preview configuration. */
  runtimeKey?: string;
  /** Brand primary color, applied only when the `brand` preset is active. */
  brandPrimary?: string;
  brandFlatSurfaces?: boolean;
  brandEditorialSerif?: boolean;
}

function resolvePreviewColorScheme(presetId: ThemePresetId, requestedScheme: ThemeSchemeId): ThemeSchemeId {
  void presetId;
  return requestedScheme;
}

const presetCatalog = getGdsThemePresets();
const vibeCatalog = getGdsVibeThemes();
const vibeCatalogById = Object.fromEntries(vibeCatalog.map((vibe) => [vibe.id, vibe]));
const themePresetCatalog = Object.fromEntries(
  presetCatalog.map((preset) => [
    preset.id,
    {
      label: preset.label,
      bestFor: `Apps aligned with ${preset.label.toLowerCase()}.`,
      summary: preset.description,
      themeKey: preset.runtimeLane,
      supportedUse: `General product adoption with ${preset.label}.`,
      avoidFor: 'Avoid creating a local non-canonical theme authority.',
    },
  ]),
) as Record<ThemePresetId, { label: string; bestFor: string; summary: string; themeKey: string; supportedUse: string; avoidFor?: string }>;

const colorSchemeProof = [
  {
    id: 'light',
    label: 'Light',
    description: 'Validates readable default surfaces, controls, badges, and focus states against light backgrounds.',
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Validates contrast for public, operational, and feedback surfaces when dark mode is active.',
  },
  {
    id: 'auto',
    label: 'Auto',
    description: 'Documents the adopter path for OS-controlled schemes while keeping the provider contract unchanged.',
  },
] as const;


type ExplorerCopy = Omit<typeof referenceThemeExplorerCopy.en, 'presetLabels' | 'presetSummaries'> & {
  presetLabels: Partial<Record<ThemePresetId, string>>;
  presetSummaries: Partial<Record<ThemePresetId, string>>;
};
const fallbackExplorerCopy: ExplorerCopy = referenceThemeExplorerCopy.en;
function resolveExplorerCopy(locale: string): ExplorerCopy {
  const localeBaseCopy = (referenceThemeExplorerCopy[locale as keyof typeof referenceThemeExplorerCopy] ?? {}) as Partial<ExplorerCopy>;
  const localeOverrideCopy = (referenceThemeExplorerCopyOverrides as Record<string, Partial<ExplorerCopy>>)[locale] ?? {};
  // English first, so every field exists no matter what the locale supplies. Falls back
  // per-field rather than all-or-nothing.
  const mergedCopy = {
    ...fallbackExplorerCopy,
    ...localeBaseCopy,
    ...localeOverrideCopy,
    schemes: {
      ...fallbackExplorerCopy.schemes,
      ...localeBaseCopy.schemes,
      ...localeOverrideCopy.schemes,
    },
    schemeDescriptions: {
      ...fallbackExplorerCopy.schemeDescriptions,
      ...localeBaseCopy.schemeDescriptions,
      ...localeOverrideCopy.schemeDescriptions,
    },
    presetLabels: {
      ...fallbackExplorerCopy.presetLabels,
      ...localeBaseCopy.presetLabels,
      ...localeOverrideCopy.presetLabels,
    },
    presetSummaries: {
      ...fallbackExplorerCopy.presetSummaries,
      ...localeBaseCopy.presetSummaries,
      ...localeOverrideCopy.presetSummaries,
    },
  } as ExplorerCopy;

  // Completeness is guaranteed by construction, not checked afterwards.
  return mergedCopy;
}


function ThemePreviewSurface({
  preset,
  colorScheme,
  copy,
}: {
  preset: { label: string; summary: string; bestFor: string; themeKey: string };
  colorScheme: ThemeSchemeId;
  copy: ExplorerCopy;
}) {
  return (
    <Paper withBorder p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}>
      <Stack gap="stack-gap-loose">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <Stack gap="text-gap-tight">
            <Text fw={700}>{preset.label}</Text>
            <Text size="sm" c="dimmed">
              {preset.summary}
            </Text>
            <Text size="sm">
              <strong>{copy.previewColorScheme}</strong> {colorScheme} ({copy.schemes[colorScheme]})
            </Text>
            <Text size="sm">
              <strong>{copy.previewA11yProof}</strong> {copy.previewA11yDescription}
            </Text>
          </Stack>
          <ThemeToggle />
        </Group>

        <ActionBar
          primary={{ action: 'save', size: 'sm' }}
          secondary={[{ action: 'cancel', size: 'sm' }]}
          tertiary={[{ action: 'preview', size: 'sm' }]}
        />

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="grid-gap">
          <Paper withBorder radius="var(--gds-radius-surface)" p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}>
            <Stack gap="stack-gap-tight">
              <Text fw={700} size="sm">
                {copy.tokenControls}
              </Text>
              <FormField label={copy.referenceInput} description={copy.referenceInputDescription}>
                <TextInput aria-label={copy.referenceInput} placeholder={copy.referenceInputPlaceholder} />
              </FormField>
              <Group gap="inline-gap-xtight" wrap="wrap">
                <Badge color="teal" variant="light">
                  {copy.success}
                </Badge>
                <Badge color="orange" variant="light">
                  {copy.warning}
                </Badge>
                <Badge color="red" variant="light">
                  {copy.critical}
                </Badge>
              </Group>
            </Stack>
          </Paper>
          <ListingCard
            title={copy.proofSurfaceTitle}
            description={copy.proofSurfaceDescription}
            metadata={[
              { id: 'runtime', label: copy.metadataRuntimeLane, value: preset.themeKey },
              { id: 'scheme', label: copy.metadataColorScheme, value: copy.schemes[colorScheme] },
              { id: 'focus', label: copy.metadataA11yProof, value: copy.metadataA11yValue },
            ]}
            primaryAction={<Button size="sm">{copy.inspectRoute}</Button>}
          />
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}

function AthleteGoldReferenceSurface({ copy }: { copy: ExplorerCopy }) {
  const athleteGold = vibeCatalogById['gilded'];
  const navItems = [
    { id: 'home', label: 'Home', marker: '⌂', active: true },
    { id: 'check-in', label: 'Check-in', marker: '◇' },
    { id: 'live-session', label: 'Live Session', marker: '▶' },
    { id: 'daily-to-do', label: 'Daily To-Do', marker: '☑' },
    { id: 'learning-hub', label: 'Learning Hub', marker: '□' },
    { id: 'recovery', label: 'Recovery', marker: '♡', section: 'TWO PILLARS' },
    { id: 'fuel', label: 'Fuel', marker: '○' },
    { id: 'mental', label: 'Mental', marker: '◎' },
    { id: 'reflection', label: 'Reflection', marker: '✎' },
    { id: 'habits', label: 'Habits', marker: '✓' },
  ];

  // Ochre (createBrandTheme('gold-athlete')) has flatSurfaces: true and no
  // gradient/glow, so this uses the flat canvas background, not the vibe-atmosphere gradient.
  const surfaceProps = getGdsOwnedContrastProps({
    role: 'athlete-gold-reference',
    tokens: createGdsOwnedContrastTokens(athleteGold, {
      background: athleteGold.flatSurfaces ? athleteGold.canvasDark : athleteGold.gradient,
      radius: 'var(--gds-radius-panel)',
      backgroundColor: athleteGold.canvasDark,
      borderColor: athleteGold.borderDark,
      text: athleteGold.textDark,
      muted: athleteGold.mutedDark,
    }),
  });

  return (
    <Paper
      withBorder
      p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
      aria-label={copy.athleteGoldReferenceTitle ?? 'Gilded reference surface'}
      {...surfaceProps}
    >
      <Stack gap="stack-gap-xloose">
        <Group gap="inline-gap" align="center">
          <Box
            aria-hidden="true"
            style={{
              width: 64,
              height: 64,
              borderRadius: 'var(--gds-radius-pill)',
              display: 'grid',
              placeItems: 'center',
              color: athleteGold.canvasDark,
              background: athleteGold.flatSurfaces
                ? `linear-gradient(90deg, ${athleteGold.accent} 0%, ${athleteGold.accent} 50%, ${athleteGold.primary} 50%, ${athleteGold.primary} 100%)`
                : `linear-gradient(135deg, ${athleteGold.accent}, ${athleteGold.primary})`,
              boxShadow: athleteGold.flatSurfaces ? undefined : `0 18px 38px ${athleteGold.glow}`,
              fontFamily: 'var(--gds-font-family-display)',
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            IQ
          </Box>
          <Stack gap={0}>
            <GdsTitle order={3} style={{ color: athleteGold.textDark }}>
              Athlete IQ
            </GdsTitle>
            <Text size="sm" fw={700} tt="uppercase" style={{ color: athleteGold.accent, letterSpacing: 0 }}>
              Performance OS
            </Text>
          </Stack>
        </Group>

        <Stack gap="stack-gap-tight">
          <Text size="xs" tt="uppercase" style={{ color: athleteGold.mutedDark, letterSpacing: 0 }}>
            Today
          </Text>
          {navItems.map((item) => (
            <Stack key={item.id} gap="stack-gap-xtight">
              {item.section ? (
                <Text size="xs" tt="uppercase" style={{ color: athleteGold.mutedDark, letterSpacing: 0, marginTop: 'var(--gds-space-section-gap-tight)' }}>
                  {item.section}
                </Text>
              ) : null}
              <Group
                justify="space-between"
                wrap="nowrap"
                px="panel-padding"
                py="panel-padding-tight"
                style={{
                  minHeight: 54,
                  borderRadius: 'var(--gds-radius-lg)',
                  color: item.active ? athleteGold.accent : athleteGold.textDark,
                  background: item.active
                    ? `linear-gradient(90deg, color-mix(in srgb, ${athleteGold.accent} 18%, transparent), color-mix(in srgb, ${athleteGold.primary} 6%, transparent))`
                    : 'transparent',
                  border: item.active ? `1px solid ${athleteGold.borderDark}` : '1px solid transparent',
                  boxShadow: item.active ? `0 18px 38px ${athleteGold.glow}, inset 0 0 0 1px color-mix(in srgb, ${athleteGold.primary} 8%, transparent)` : undefined,
                }}
              >
                <Group gap="inline-gap" wrap="nowrap">
                  <Text aria-hidden="true" fw={700} style={{ width: 20, color: item.active ? athleteGold.accent : athleteGold.mutedDark }}>
                    {item.marker}
                  </Text>
                  <Text fw={item.active ? 700 : 500}>
                    {item.label}
                  </Text>
                </Group>
                {item.active ? (
                  <Box
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 'var(--gds-radius-pill)',
                      background: athleteGold.accent,
                      boxShadow: athleteGold.flatSurfaces ? undefined : `0 0 22px ${athleteGold.glow}`,
                    }}
                  />
                ) : null}
              </Group>
            </Stack>
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}

/**
 * Interactive Theme Lab reference: selects a theme preset, color scheme, brand
 * options, and font lane; previews governed surfaces (with optional side-by-side
 * comparison), the shipped vibe gallery, and the token contract, reporting the
 * live selection through `onSelectionChange`.
 */
export function ReferenceThemeExplorer({
  initialSelection,
  onSelectionChange,
}: {
  initialSelection?: ThemeExplorerSelection;
  onSelectionChange?: (selection: ThemeExplorerSelection) => void;
}) {
  const { locale, t } = useGdsTranslation();
  const styleProfileLabels: Record<GdsStyleProfile, string> = {
    default: t('gds.styleProfile.default', 'Preset default'),
    minimal: t('gds.styleProfile.minimal', 'Minimal'),
    soft: t('gds.styleProfile.soft', 'Soft'),
    structured: t('gds.styleProfile.structured', 'Structured'),
  };
  const copy = resolveExplorerCopy(locale);
  const previewMessages = useMemo(() => getGdsMessages(locale), [locale]);
  const [preset, setPreset] = useState<ThemePresetId>(initialSelection?.preset ?? 'default');
  // Follows the host page's scheme until the reader picks one.
  const hostColorScheme = useComputedColorScheme('light');
  const [chosenColorScheme, setColorScheme] = useState<ThemeSchemeId | null>(initialSelection?.colorScheme ?? null);
  const colorScheme: ThemeSchemeId = chosenColorScheme ?? hostColorScheme;
  const [brandPrimary, setBrandPrimary] = useState(initialSelection?.brandPrimary ?? 'blue');
  const [brandFlatSurfaces, setBrandFlatSurfaces] = useState(initialSelection?.brandFlatSurfaces ?? true);
  const [brandEditorialSerif, setBrandEditorialSerif] = useState(initialSelection?.brandEditorialSerif ?? false);
  // null: the preset's own fonts.
  const [chosenFontLane, setFontLane] = useState<GdsFontLaneId | null>(
    initialSelection?.fontLaneSource === 'user' ? initialSelection.fontLane ?? null : null,
  );
  const fontLane = (chosenFontLane ?? getGdsThemeFontLanes(preset).body) as GdsFontLaneId;
  const fontLaneSource = chosenFontLane ? 'user' : 'theme';
  const [styleProfile, setStyleProfile] = useState<GdsStyleProfile>(initialSelection?.styleProfile ?? 'default');
  const [comparisonEnabled, setComparisonEnabled] = useState(false);
  const [comparisonPreset, setComparisonPreset] = useState<ThemePresetId>('editorial');
  const availableComparisonPresets = presetCatalog.filter((item) => item.id !== preset).map((item) => item.id);

  const resolveTheme = (presetId: ThemePresetId) => {
    const presetTheme = resolveGdsThemePreset(presetId, {
      brandPrimary,
      brandFlatSurfaces,
      brandEditorialSerif,
    });
    return chosenFontLane ? applyGdsFontLane(presetTheme, chosenFontLane) : presetTheme;
  };

  const cardWallPresets = useMemo<ThemePresetId[]>(() => {
    const all = Object.keys(themePresetCatalog) as ThemePresetId[];
    const lead = GDS_THEME_CARD_WALL_LEAD.filter((id) => all.includes(id));
    return [...lead, ...all.filter((id) => !lead.includes(id))];
  }, []);
  const localizedThemeCatalog = useMemo(() => {
    const presetLabels = copy.presetLabels as Partial<Record<ThemePresetId, string>>;
    const presetSummaries = copy.presetSummaries as Partial<Record<ThemePresetId, string>>;

    return Object.fromEntries(Object.entries(themePresetCatalog).map(([id, item]) => {
      const presetId = id as ThemePresetId;
      const label = presetLabels[presetId] ?? item.label;
      const summary = presetSummaries[presetId] ?? item.summary;

      return [presetId, {
        ...item,
        label,
        summary,
        bestFor: `${copy.appsAlignedWith} ${label}.`,
        supportedUse: `${copy.generalAdoptionWith} ${label}.`,
        avoidFor: copy.avoidLocalTheme,
      }];
    })) as Record<ThemePresetId, { label: string; bestFor: string; summary: string; themeKey: string; supportedUse: string; avoidFor?: string }>;
  }, [copy]);
  const cardWallCopy = useMemo(
    () => Object.fromEntries(cardWallPresets.map((id) => [id, { label: localizedThemeCatalog[id].label, description: localizedThemeCatalog[id].summary }])),
    [cardWallPresets, localizedThemeCatalog],
  );
  const selectionSummary = localizedThemeCatalog[preset];
  const comparisonSummary = localizedThemeCatalog[comparisonPreset];
  const selectedTheme = useMemo(() => resolveTheme(preset), [preset, brandPrimary, brandFlatSurfaces, brandEditorialSerif, chosenFontLane]);
  const comparedTheme = useMemo(() => resolveTheme(comparisonPreset), [comparisonPreset, brandPrimary, brandFlatSurfaces, brandEditorialSerif, chosenFontLane]);
  const effectiveColorScheme = resolvePreviewColorScheme(preset, colorScheme);
  const effectiveComparisonScheme = resolvePreviewColorScheme(comparisonPreset, colorScheme);

  const previewKey = `${preset}-${effectiveColorScheme}-${brandPrimary}-${brandFlatSurfaces}-${brandEditorialSerif}-${fontLane}${styleProfile === 'default' ? '' : `-${styleProfile}`}`;
  const comparisonPreviewKey = `${comparisonPreset}-${effectiveComparisonScheme}-${brandPrimary}-${brandFlatSurfaces}-${brandEditorialSerif}-${fontLane}`;
  const previewRootId = `gds-theme-preview-${previewKey}`;
  const comparisonPreviewRootId = `gds-theme-preview-${comparisonPreviewKey}`;
  // Theme Lab control/result cards are not wrapped in an owned-contrast surface: when a preset
  // is active, `html[data-gds-theme-preset] .gds-paper` in styles.css re-themes them globally.
  // Owned contrast is reserved for the vibe swatch surfaces below (gallery, VibeTheme
  // contract, Gilded reference), which preview a specific vibe atmosphere.
  const selectedVibe = vibeCatalogById[preset];

  useEffect(() => {
    onSelectionChange?.({
      preset,
      colorScheme: effectiveColorScheme,
      theme: selectedTheme,
      fontLane,
      fontLaneSource,
      styleProfile,
      runtimeKey: previewKey,
      brandPrimary,
      brandFlatSurfaces,
      brandEditorialSerif,
    });
  }, [onSelectionChange, preset, effectiveColorScheme, selectedTheme, fontLane, fontLaneSource, styleProfile, previewKey, brandPrimary, brandFlatSurfaces, brandEditorialSerif]);

  useEffect(() => {
    if (comparisonPreset !== preset) {
      return;
    }

    setComparisonPreset(availableComparisonPresets[0] ?? 'editorial');
  }, [comparisonPreset, preset, availableComparisonPresets]);

  const reset = () => {
    setPreset('default');
    setColorScheme(null);
    setBrandPrimary('blue');
    setBrandFlatSurfaces(true);
    setBrandEditorialSerif(false);
    setComparisonEnabled(false);
    setComparisonPreset('editorial');
    setFontLane('inter');
    setStyleProfile('default');
  };

  return (
    <Stack gap="stack-gap-xloose">
      <ReferenceSection
        title={t('gds.themeCardWall.title', 'Choose a theme')}
        description={t('gds.themeCardWall.description', 'Each card renders in its own theme. Selecting one changes the colours, typefaces, layout, strokes and surfaces of the whole page.')}
      >
        <GdsThemeCardWall
          label={t('gds.themeCardWall.title', 'Choose a theme')}
          value={preset}
          onChange={setPreset}
          presets={cardWallPresets}
          copy={cardWallCopy}
          collapsedCount={GDS_THEME_CARD_WALL_LEAD.length}
          scheme={effectiveColorScheme === 'dark' ? 'dark' : 'light'}
        />
      </ReferenceSection>
      <ReferenceSection
        title={copy.themeLabTitle}
        description={copy.themeLabDescription}
      >
        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="grid-gap-loose">
          <Paper
            withBorder
            p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
          >
            <Stack gap="stack-gap">
              <GdsTitle order={4}>{copy.themePresetTitle}</GdsTitle>
              <Badge variant="light" w="fit-content" maw="100%" data-gds-theme-lab-active>
                {copy.selected}: {selectionSummary.label}
              </Badge>
              <FormField label={copy.presetLabel}>
                <NativeSelect
                  aria-label={copy.presetLabel}
                  value={preset}
                  onChange={(event) => setPreset((event.currentTarget.value as ThemePresetId) || 'default')}
                  data={Object.entries(localizedThemeCatalog).map(([value, item]) => ({ value, label: item.label }))}
                />
              </FormField>
              <FormField label={copy.previewColorSchemeLabel}>
                <NativeSelect
                  aria-label={copy.previewColorSchemeLabel}
                  value={colorScheme}
                  onChange={(event) => setColorScheme((event.currentTarget.value as ThemeSchemeId) || 'light')}
                  data={[
                    { value: 'light', label: copy.schemes.light },
                    { value: 'dark', label: copy.schemes.dark },
                    { value: 'auto', label: copy.schemes.auto },
                  ]}
                />
              </FormField>
              <FormField label={copy.webfontLaneLabel}>
                <NativeSelect
                  aria-label={copy.webfontLaneLabel}
                  value={chosenFontLane ?? ''}
                  onChange={(event) => setFontLane((event.currentTarget.value as GdsFontLaneId) || null)}
                  data={[
                    { value: '', label: t('gds.themeExplorer.themeFonts', "Theme's own fonts") },
                    ...getGdsFontLanes().map((lane) => ({ value: lane.id, label: lane.label })),
                  ]}
                />
              </FormField>
              <FormField label={t('gds.themeExplorer.styleProfile', 'Style profile')}>
                <NativeSelect
                  aria-label={t('gds.themeExplorer.styleProfile', 'Style profile')}
                  value={styleProfile}
                  onChange={(event) => setStyleProfile(normalizeGdsStyleProfile(event.currentTarget.value))}
                  data={GDS_STYLE_PROFILE_IDS.map((id) => ({ value: id, label: styleProfileLabels[id] }))}
                />
              </FormField>
              <Button variant="default" size="sm" onClick={reset}>
                {copy.resetThemeLab}
              </Button>
              <Text size="sm" c="dimmed">
                {copy.shellBehavior}
              </Text>
            </Stack>
          </Paper>

          <Paper
            withBorder
            p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
          >
            <Stack gap="stack-gap">
              <GdsTitle order={4}>{copy.brandOptionsTitle}</GdsTitle>
              <FormField label={copy.brandPrimaryColorLabel}>
                <NativeSelect
                  aria-label={copy.brandPrimaryColorLabel}
                  value={brandPrimary}
                  onChange={(event) => setBrandPrimary(event.currentTarget.value || 'blue')}
                  data={['blue', 'violet', 'teal', 'grape', 'indigo', 'orange']}
                  disabled={preset !== 'brand'}
                />
              </FormField>
              <Checkbox
                label={copy.useFlatSurfaces}
                checked={brandFlatSurfaces}
                onChange={(event) => setBrandFlatSurfaces(event.currentTarget.checked)}
                disabled={preset !== 'brand'}
              />
              <Checkbox
                label={copy.useEditorialSerif}
                checked={brandEditorialSerif}
                onChange={(event) => setBrandEditorialSerif(event.currentTarget.checked)}
                disabled={preset !== 'brand'}
              />
              <Text size="sm" c="dimmed">
                {copy.generatorDescription}
              </Text>
            </Stack>
          </Paper>

          <Paper
            withBorder
            p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
          >
            <Stack gap="stack-gap" role="status" aria-live="polite">
              <GdsTitle order={4}>{copy.currentSelectionTitle}</GdsTitle>
              <Badge variant="light" w="fit-content" maw="100%" data-gds-theme-lab-active>
                {copy.selected}: {selectionSummary.label}
              </Badge>
              <Stack gap="text-gap">
                <Text fw={700}>{selectionSummary.label}</Text>
                <Text size="sm" c="dimmed">
                  {selectionSummary.summary}
                </Text>
                <Text size="sm">
                  <strong>{copy.runtimeLane}</strong> <Code>{selectionSummary.themeKey}</Code>
                </Text>
                <Text size="sm">
                  <strong>{copy.colorScheme}</strong> {colorScheme} ({copy.schemes[colorScheme]})
                </Text>
              </Stack>
              <Checkbox
                aria-label={copy.compareToggle}
                label={copy.compareToggle}
                checked={comparisonEnabled}
                onChange={(event) => setComparisonEnabled(event.currentTarget.checked)}
              />
              <FormField label={copy.comparisonPresetLabel}>
                <NativeSelect
                  aria-label={copy.comparisonPresetLabel}
                  value={comparisonPreset}
                  onChange={(event) => setComparisonPreset((event.currentTarget.value as ThemePresetId) || 'editorial')}
                  disabled={!comparisonEnabled}
                  data={availableComparisonPresets.map((value) => ({ value, label: localizedThemeCatalog[value].label }))}
                />
              </FormField>
            </Stack>
          </Paper>
        </SimpleGrid>
      </ReferenceSection>

      <ReferenceSection
        title={copy.shippedLanesTitle}
        description={copy.shippedLanesDescription}
      >
        <SimpleGrid cols={{ base: 1, md: 2, xl: 4 }} spacing="grid-gap">
          {vibeCatalog.map((vibe) => {
            const lane = localizedThemeCatalog[vibe.id];
            const isSelected = vibe.id === preset;
            // Governed brand lanes (Harbor, Ochre) use createBrandTheme(...) with
            // flatSurfaces: true and no gradient/glow/colored-shadow atmosphere.
            const laneCardProps = getGdsOwnedContrastProps({
              role: 'vibe-gallery-card',
              tokens: createGdsOwnedContrastTokens(vibe, {
                background: vibe.flatSurfaces
                  ? vibe.surfaceLight
                  : `linear-gradient(135deg, ${vibe.surfaceLight}, color-mix(in srgb, ${vibe.primary} 12%, ${vibe.surfaceLight})), ${vibe.gradient}`,
                radius: 'var(--gds-radius-card)',
                backgroundColor: vibe.surfaceLight,
                borderColor: isSelected ? vibe.primary : vibe.borderLight,
                boxShadow: isSelected
                  ? (vibe.flatSurfaces ? `0 0 0 2px ${vibe.primary}` : `0 0 0 2px ${vibe.primary}, 0 18px 46px ${vibe.glow}`)
                  : undefined,
              }),
            });

            return (
            <Paper
              key={lane.themeKey}
              withBorder
              radius="var(--gds-radius-card)"
              p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}
              role="group"
              aria-label={`${lane.label} ${copy.cssVibeTheme}`}
              {...laneCardProps}
            >
              <Stack gap="text-gap">
                <Group gap="inline-gap-xtight" justify="space-between" align="flex-start" wrap="nowrap">
                  <Group gap="text-gap" wrap="nowrap">
                    <Box
                      aria-hidden="true"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 'var(--gds-radius-pill)',
                        // flatSurfaces lanes: hard-edge split of two solid colors, no blend.
                        background: vibe.flatSurfaces
                          ? `conic-gradient(${vibe.primary} 0deg 180deg, ${vibe.accent} 180deg 360deg)`
                          : `linear-gradient(135deg, ${vibe.primary}, ${vibe.accent})`,
                        boxShadow: vibe.flatSurfaces ? undefined : `0 10px 28px ${vibe.glow}`,
                        border: `1px solid ${vibe.borderLight}`,
                      }}
                    />
                    <Text fw={700} size="sm">
                      {lane.label}
                    </Text>
                  </Group>
                  {isSelected ? (
                    <Badge variant="light">{copy.selected}</Badge>
                  ) : null}
                </Group>
                <GdsGeneratedMark
                  seed={computeGdsThemeIdentity({ preset: vibe.id, colorScheme: 'light' })}
                  icon={<GdsBadgeShapeCircle />}
                  colors={{ primary: vibe.primary, accent: vibe.accent }}
                  size={32}
                />
                <Box
                  aria-hidden="true"
                  style={{
                    height: 56,
                    borderRadius: 'var(--gds-radius-lg)',
                    // Full-strength colors, not the ~12-16% opacity `vibe.hero` wash.
                    // flatSurfaces lanes (e.g. createBrandTheme('class-usa')): hard-edge
                    // two-color split, not a blend.
                    background: vibe.flatSurfaces
                      ? `linear-gradient(90deg, ${vibe.primary} 0%, ${vibe.primary} 50%, ${vibe.accent} 50%, ${vibe.accent} 100%)`
                      : `linear-gradient(135deg, ${vibe.primary}, ${vibe.accent})`,
                    border: `1px solid ${vibe.borderLight}`,
                  }}
                />
                <Text fw={700} size="sm">
                  {copy.cssVibeTheme}
                </Text>
                <Text size="sm" c="dimmed">
                  {lane.summary}
                </Text>
                <Code block fz="10px" tabIndex={0} role="group" aria-label={lane.label}>
                  {lane.themeKey}
                </Code>
                <Button
                  size="xs"
                  variant={isSelected ? 'filled' : 'default'}
                  onClick={() => setPreset(vibe.id)}
                >
                  {copy.previewVibe}
                </Button>
              </Stack>
            </Paper>
            );
          })}
        </SimpleGrid>
      </ReferenceSection>

      <ReferenceSection
        title={copy.vibeContractTitle}
        description={copy.vibeContractDescription}
      >
        <Paper
          withBorder
          p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}
          {...(selectedVibe ? getGdsOwnedContrastProps({
            role: 'vibe-contract',
            tokens: createGdsOwnedContrastTokens(selectedVibe, {
              // flatSurfaces lanes: flat background, not the atmospheric hero wash.
              background: selectedVibe.flatSurfaces ? selectedVibe.surfaceLight : selectedVibe.hero,
              radius: 'var(--gds-radius-panel)',
              backgroundColor: selectedVibe.surfaceLight,
            }),
          }) : undefined)}
        >
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing="grid-gap">
            {selectedVibe ? [
              [copy.tokenLabels[0], selectedVibe.primary],
              [copy.tokenLabels[1], selectedVibe.accent],
              [copy.tokenLabels[2], selectedVibe.canvasLight],
              [copy.tokenLabels[3], selectedVibe.canvasDark],
              [copy.tokenLabels[4], selectedVibe.surfaceLight],
              [copy.tokenLabels[5], selectedVibe.surfaceDark],
            ].map(([label, value]) => (
              <Paper key={label} withBorder radius="var(--gds-radius-card)" p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}>
                <Stack gap="text-gap-loose">
                  <Box
                    aria-hidden="true"
                    style={{
                      height: 38,
                      borderRadius: 'var(--gds-radius-lg)',
                      background: value,
                      border: `1px solid ${selectedVibe.borderLight}`,
                    }}
                  />
                  <Text fw={700} size="sm">{label}</Text>
                  <Code fz="11px">{value}</Code>
                </Stack>
              </Paper>
            )) : null}
          </SimpleGrid>
        </Paper>
      </ReferenceSection>

      <ReferenceSection
        title={copy.athleteGoldReferenceTitle ?? fallbackExplorerCopy.athleteGoldReferenceTitle}
        description={copy.athleteGoldReferenceDescription ?? fallbackExplorerCopy.athleteGoldReferenceDescription}
      >
        <AthleteGoldReferenceSurface copy={copy} />
      </ReferenceSection>

      <ReferenceSection
        title={copy.proofTitle}
        description={copy.proofDescription}
      >
        <SimpleGrid cols={{ base: 1, md: 3 }} spacing="grid-gap">
          {colorSchemeProof.map((item) => (
            <Paper key={item.id} withBorder radius="var(--gds-radius-card)" p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}>
              <Stack gap="text-gap">
                <Badge variant="light" color={item.id === 'dark' ? 'violet' : item.id === 'auto' ? 'teal' : 'blue'} w="fit-content">
                  {copy.schemes[item.id]}
                </Badge>
                <Text size="sm">{copy.schemeDescriptions[item.id]}</Text>
                <Text size="xs" c="dimmed">
                  {copy.requiredProof}
                </Text>
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>
      </ReferenceSection>

      <ReferenceSection
        title={copy.livePreviewTitle}
        description={copy.livePreviewDescription}
      >
        <SimpleGrid cols={{ base: 1, xl: comparisonEnabled ? 2 : 1 }} spacing="grid-gap-loose">
          <Box id={previewRootId} data-gds-preview-root>
            <GdsProvider
              key={previewKey}
              locale={locale}
              messages={previewMessages}
              theme={selectedTheme}
              defaultColorScheme={effectiveColorScheme}
              colorSchemeRootElement={() => document.getElementById(previewRootId) ?? undefined}
              cssVariablesSelector={`#${previewRootId}`}
              applyDocumentColorScheme={false}
            >
              <ThemePreviewSurface
                preset={selectionSummary}
                colorScheme={effectiveColorScheme}
                copy={copy}
              />
            </GdsProvider>
          </Box>
          {comparisonEnabled ? (
            <Box id={comparisonPreviewRootId} data-gds-preview-root>
              <GdsProvider
                key={comparisonPreviewKey}
                locale={locale}
                messages={previewMessages}
                theme={comparedTheme}
                defaultColorScheme={effectiveComparisonScheme}
                colorSchemeRootElement={() => document.getElementById(comparisonPreviewRootId) ?? undefined}
                cssVariablesSelector={`#${comparisonPreviewRootId}`}
                applyDocumentColorScheme={false}
              >
                <Paper withBorder p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding-loose' }}>
                  <Stack gap="stack-gap">
                    <Group justify="space-between" align="flex-start" wrap="wrap">
                      <Stack gap="text-gap-tight">
                        <Text fw={700}>{copy.comparisonPreviewTitle}</Text>
                        <Text size="sm" c="dimmed">
                          {copy.comparisonPreviewDescription}
                        </Text>
                      </Stack>
                      <Badge color="violet" variant="light">
                        {comparisonSummary.label}
                      </Badge>
                    </Group>
                    <ThemePreviewSurface
                      preset={comparisonSummary}
                      colorScheme={effectiveComparisonScheme}
                      copy={copy}
                    />
                  </Stack>
                </Paper>
              </GdsProvider>
            </Box>
          ) : null}
        </SimpleGrid>
      </ReferenceSection>

      <ReferenceSection
        title={copy.unsupportedTitle}
        description={copy.unsupportedDescription}
        tone="supporting"
      >
        <Stack gap="stack-gap">
          <StateBlock
            variant="permission"
            title={copy.doNotCreateTitle}
            description={copy.doNotCreateDescription}
            compact
          />
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="grid-gap">
            <Paper withBorder radius="var(--gds-radius-surface)" p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}>
              <Stack gap="text-gap">
                <Text fw={700} size="sm">
                  {copy.approvedRemediation}
                </Text>
                <Code block tabIndex={0} role="group" aria-label={copy.approvedRemediation}>createPublicBrandTheme({`{ flatSurfaces: true, overrides: { primaryColor: 'blue' } }`})</Code>
              </Stack>
            </Paper>
            <Paper withBorder radius="var(--gds-radius-surface)" p={{ base: 'card-padding-xtight', sm: 'card-padding-tight', md: 'card-padding' }}>
              <Stack gap="text-gap">
                <Text fw={700} size="sm">
                  {copy.prohibitedOwnership}
                </Text>
                <Code block tabIndex={0} role="group" aria-label={copy.prohibitedOwnership}>extendGdsTheme(...) / createTheme(...) / mergeMantineTheme(...)</Code>
              </Stack>
            </Paper>
          </SimpleGrid>
        </Stack>
      </ReferenceSection>

      {/* Matrix reads the same evaluator verify:accent-contrast uses, wired to preset/scheme state. */}
      <ReferenceSection title={copy.accentContrastTitle} description={copy.accentContrastDescription}>
        {/* `auto` follows the OS; both light and dark tables render, each captioned with its scheme. */}
        {(colorScheme === 'auto' ? (['light', 'dark'] as const) : ([colorScheme] as const)).map((scheme) => (
          <GdsAccentContrastMatrix key={scheme} preset={preset} colorScheme={scheme} />
        ))}
      </ReferenceSection>

      {/* Declared classification (GH-644) vs. measured rendered reality (GH-649/GH-650), plus type-scale (GH-645) and color-harmony (GH-646) -- wired to the same preset state every other section reads. */}
      <ReferenceSection title={copy.designRuleProfileTitle} description={copy.designRuleProfileDescription}>
        <GdsDesignRuleProfilePanel preset={preset} />
      </ReferenceSection>
    </Stack>
  );
}
