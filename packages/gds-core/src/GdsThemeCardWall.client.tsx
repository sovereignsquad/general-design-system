'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Accordion, Button, Card, Code, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import {
  GdsVibeThemeScope,
  getGdsThemeFontLanes,
  getGdsThemeLayoutStructure,
  getGdsVibeThemes,
  resolveGdsFontLane,
  useGdsTranslation,
  type GdsThemePresetId,
} from '@sovereignsquad/gds-theme';
import { GdsTitle } from './GdsExampleScope.client';

/** Name and description shown on one card; the caller supplies localized copy. */
export interface GdsThemeCardWallCopy {
  label: string;
  description: string;
}

/** Props for {@link GdsThemeCardWall}. */
export interface GdsThemeCardWallProps {
  /** Selected preset. */
  value: GdsThemePresetId;
  /** Called with the preset whose card action was pressed. */
  onChange: (preset: GdsThemePresetId) => void;
  /** Presets to show, in order. Defaults to every preset in registry order. */
  presets?: readonly GdsThemePresetId[];
  /** Localized name and description per preset. A preset without an entry shows its catalog label and no description. */
  copy?: Partial<Record<GdsThemePresetId, GdsThemeCardWallCopy>>;
  /** Scheme each card renders in. Defaults to `light`. */
  scheme?: 'light' | 'dark';
  /** Accessible name of the group of cards. */
  label: string;
  /**
   * Number of cards shown before a "Show all themes" control. The selected preset is always
   * shown. Omit to show every card.
   */
  collapsedCount?: number;
}

const LINK_ID_PREFIX = 'gds-theme-card-wall-font-';

interface GdsThemeCardProps {
  id: GdsThemePresetId;
  name: string;
  description?: string;
  selected: boolean;
  scheme: 'light' | 'dark';
  onSelect: (id: GdsThemePresetId) => void;
}

const GdsThemeCard = memo(function GdsThemeCard({ id, name, description, selected, scheme, onSelect }: GdsThemeCardProps) {
  const { t } = useGdsTranslation();
  const lanes = getGdsThemeFontLanes(id);
  const structure = getGdsThemeLayoutStructure(id);
  return (
    <GdsVibeThemeScope presetId={id} scheme={scheme}>
      <Card withBorder h="100%" padding="card-padding" data-gds-theme-card={id} data-selected={selected || undefined}>
        <Card.Section inheritPadding py="card-padding-tight" data-gds-card-header>
          <Stack gap="text-gap-tight">
            <Text size="xs" data-gds-text-role="overline">{t('gds.themeCardWall.overline', 'Theme')}</Text>
            <GdsTitle order={3}>{name}</GdsTitle>
          </Stack>
        </Card.Section>
        <Stack gap="stack-gap" mt="stack-gap" h="100%">
          {description ? <Text size="sm">{description}</Text> : null}
          <Accordion multiple chevronPosition="right">
            <Accordion.Item value="type">
              <Accordion.Control>{t('gds.themeCardWall.typography', 'Typography')}</Accordion.Control>
              <Accordion.Panel>
                <Stack gap="text-gap">
                  <Group gap="inline-gap-tight" justify="space-between" wrap="nowrap">
                    <Text size="sm">{t('gds.themeCardWall.display', 'Display')}</Text>
                    <Code>{resolveGdsFontLane(lanes.display).label}</Code>
                  </Group>
                  <Group gap="inline-gap-tight" justify="space-between" wrap="nowrap">
                    <Text size="sm">{t('gds.themeCardWall.body', 'Body')}</Text>
                    <Code>{resolveGdsFontLane(lanes.body).label}</Code>
                  </Group>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="layout">
              <Accordion.Control>{t('gds.themeCardWall.layout', 'Layout')}</Accordion.Control>
              <Accordion.Panel>
                <Stack gap="text-gap">
                  <Group gap="inline-gap-tight" justify="space-between" wrap="nowrap">
                    <Text size="sm">{t('gds.themeCardWall.navigation', 'Navigation')}</Text>
                    <Code>{structure.navigation}</Code>
                  </Group>
                  <Group gap="inline-gap-tight" justify="space-between" wrap="nowrap">
                    <Text size="sm">{t('gds.themeCardWall.headerAlign', 'Header')}</Text>
                    <Code>{structure.headerAlign}</Code>
                  </Group>
                  <Group gap="inline-gap-tight" justify="space-between" wrap="nowrap">
                    <Text size="sm">{t('gds.themeCardWall.contentWidth', 'Content width')}</Text>
                    <Code>{structure.contentWidth}</Code>
                  </Group>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
          <Button
            mt="auto"
            fullWidth
            variant={selected ? 'outline' : 'filled'}
            aria-pressed={selected}
            aria-label={`${selected ? t('gds.themeCardWall.selected', 'Selected') : t('gds.themeCardWall.use', 'Use this theme')}: ${name}`}
            onClick={() => onSelect(id)}
          >
            {selected ? t('gds.themeCardWall.selected', 'Selected') : t('gds.themeCardWall.use', 'Use this theme')}
          </Button>
        </Stack>
      </Card>
    </GdsVibeThemeScope>
  );
});

/**
 * A wall of theme cards, each rendered inside its own preset: its colours, typefaces, text
 * treatment, radius, strokes, card header, accent stripe and disclosure frame. Pressing a card's
 * action selects that preset.
 *
 * Every card loads the stylesheets of its own font lanes, so a card shows its real faces even
 * when the page runs a different preset.
 */
export function GdsThemeCardWall({ value, onChange, presets, copy, scheme = 'light', label, collapsedCount }: GdsThemeCardWallProps) {
  const { t } = useGdsTranslation();
  const [expanded, setExpanded] = useState(false);
  const catalog = useMemo(() => getGdsVibeThemes(), []);
  const ids = useMemo<GdsThemePresetId[]>(
    () => (presets ? [...presets] : catalog.map((vibe) => vibe.id as GdsThemePresetId)),
    [presets, catalog],
  );

  const laneIds = useMemo(() => {
    const set = new Set<string>();
    for (const id of ids) {
      const lanes = getGdsThemeFontLanes(id);
      set.add(lanes.display);
      set.add(lanes.body);
    }
    return [...set];
  }, [ids]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    for (const laneId of laneIds) {
      const lane = resolveGdsFontLane(laneId);
      if (!lane.cssImportUrl || lane.id === 'inter') continue;
      const linkId = `${LINK_ID_PREFIX}${lane.id}`;
      if (document.getElementById(linkId)) continue;
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = lane.cssImportUrl;
      document.head.appendChild(link);
    }
  }, [laneIds]);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const select = useCallback((id: GdsThemePresetId) => onChangeRef.current(id), []);

  const collapsible = collapsedCount !== undefined && collapsedCount < ids.length;
  const visibleIds = useMemo(() => {
    if (!collapsible || expanded) return ids;
    const head = ids.slice(0, collapsedCount);
    return head.includes(value) || !ids.includes(value) ? head : [...head, value];
  }, [collapsible, expanded, ids, collapsedCount, value]);

  const grid = (
    <SimpleGrid role="group" aria-label={label} cols={{ base: 1, sm: 2, lg: 3 }} spacing="grid-gap" data-gds-theme-card-wall>
      {visibleIds.map((id) => (
        <GdsThemeCard
          key={id}
          id={id}
          name={copy?.[id]?.label ?? catalog.find((item) => item.id === id)?.label ?? id}
          description={copy?.[id]?.description}
          selected={id === value}
          scheme={scheme}
          onSelect={select}
        />
      ))}
    </SimpleGrid>
  );
  if (!collapsible) return grid;
  return (
    <Stack gap="stack-gap">
      {grid}
      <Group justify="center">
        <Button variant="default" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
          {expanded
            ? t('gds.themeCardWall.showFewer', 'Show fewer themes')
            : t('gds.themeCardWall.showAll', 'Show all {count} themes').replace('{count}', String(ids.length))}
        </Button>
      </Group>
    </Stack>
  );
}
