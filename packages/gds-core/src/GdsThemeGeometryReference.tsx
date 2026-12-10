'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Button, Card, Code, Paper, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { resolveGdsFontLane, useGdsAmbientTheme, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsBadge } from './GdsBadge';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';

type Measure = 'radius' | 'gap' | 'height' | 'fontSize' | 'fontFamily';
type Group = 'radius' | 'space' | 'control' | 'type';

/** One declared-versus-rendered check in {@link GdsThemeGeometryReference}. */
export interface GdsThemeGeometryCheck {
  /** Stable check id, e.g. `control.button.md`. */
  id: string;
  /** Axis group the check belongs to. */
  group: Group;
  /** The CSS custom property that declares the value. */
  token: string;
  /** What is compared. */
  measure: Measure;
  /** Font-lane role read for `fontFamily` checks. */
  laneRole?: 'body' | 'display';
}

const STEPS = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

/** Every check the reference renders, in display order. */
export const GDS_THEME_GEOMETRY_CHECKS: GdsThemeGeometryCheck[] = [
  ...STEPS.map((step) => ({ id: `radius.step.${step}`, group: 'radius' as const, token: `--gds-radius-${step}`, measure: 'radius' as const })),
  { id: 'radius.role.button', group: 'radius', token: '--gds-radius-button', measure: 'radius' },
  { id: 'radius.role.input', group: 'radius', token: '--gds-radius-input', measure: 'radius' },
  { id: 'radius.role.card', group: 'radius', token: '--gds-radius-card', measure: 'radius' },
  ...STEPS.map((step) => ({ id: `space.step.${step}`, group: 'space' as const, token: `--gds-space-${step}`, measure: 'gap' as const })),
  ...STEPS.map((step) => ({ id: `control.button.${step}`, group: 'control' as const, token: `--gds-control-height-${step}`, measure: 'height' as const })),
  ...STEPS.map((step) => ({ id: `control.input.${step}`, group: 'control' as const, token: `--gds-control-height-${step}`, measure: 'height' as const })),
  ...STEPS.map((step) => ({ id: `type.size.${step}`, group: 'type' as const, token: `--gds-font-size-${step}`, measure: 'fontSize' as const })),
  { id: 'type.family.body', group: 'type', token: '--gds-font-lane-body', measure: 'fontFamily', laneRole: 'body' },
  { id: 'type.family.display', group: 'type', token: '--gds-font-lane-display', measure: 'fontFamily', laneRole: 'display' },
];

/** Pixel tolerance for a length to count as rendered. */
export const GDS_THEME_GEOMETRY_TOLERANCE_PX = 0.5;

interface Result { declared: string; rendered: string; match: boolean }

const firstFamily = (stack: string) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();
const px = (value: string) => Number.parseFloat(value);
const format = (value: number) => `${Math.round(value * 100) / 100}px`;

function renderSample(check: GdsThemeGeometryCheck, label: string): ReactNode {
  const [, kind, step] = check.id.split('.');
  switch (check.id.split('.')[0]) {
    case 'radius':
      if (kind === 'step') return <Paper data-sample="" radius={step} withBorder w="var(--gds-space-3xl)" h="var(--gds-space-xl)" />;
      if (step === 'button') return <Button data-sample="">{label}</Button>;
      if (step === 'input') return <TextInput aria-label={label} placeholder={label} />;
      return <Card data-sample="" w="var(--gds-space-3xl)" h="var(--gds-space-3xl)" />;
    case 'space':
      return (
        <Stack data-sample="" gap={step}>
          <Box h="var(--gds-space-2xs)" w="var(--gds-space-2xl)" bg="var(--mantine-color-default-border)" />
          <Box h="var(--gds-space-2xs)" w="var(--gds-space-2xl)" bg="var(--mantine-color-default-border)" />
        </Stack>
      );
    case 'control':
      return kind === 'button'
        ? <Button data-sample="" size={step}>{label}</Button>
        : <TextInput aria-label={label} placeholder={label} size={step} />;
    default:
      if (kind === 'size') return <Text data-sample="" size={step}>{label}</Text>;
      return step === 'display'
        ? <Title data-sample="" order={3}>{label}</Title>
        : <Text data-sample="">{label}</Text>;
  }
}

function measureRow(row: HTMLElement, check: GdsThemeGeometryCheck): Result | null {
  const cell = row.querySelector<HTMLElement>('[data-gds-geometry-sample]');
  const probe = row.querySelector<HTMLElement>('[data-gds-geometry-probe]');
  const sample = cell?.querySelector<HTMLElement>('input') ?? cell?.querySelector<HTMLElement>('[data-sample]');
  if (!sample || !probe) return null;
  const style = getComputedStyle(sample);
  if (check.measure === 'fontFamily') {
    const lane = resolveGdsFontLane(getComputedStyle(probe).getPropertyValue(check.token).trim());
    const declared = firstFamily(check.laneRole === 'display' ? lane.heading : lane.body);
    const rendered = firstFamily(style.fontFamily);
    return { declared, rendered, match: declared === rendered };
  }
  const probeStyle = getComputedStyle(probe);
  const read = {
    radius: [px(probeStyle.borderTopLeftRadius), px(style.borderTopLeftRadius)],
    gap: [px(probeStyle.rowGap), px(style.rowGap)],
    height: [probe.getBoundingClientRect().height, sample.getBoundingClientRect().height],
    fontSize: [px(probeStyle.fontSize), px(style.fontSize)],
  }[check.measure];
  const [declared, rendered] = read;
  return { declared: format(declared), rendered: format(rendered), match: Math.abs(declared - rendered) <= GDS_THEME_GEOMETRY_TOLERANCE_PX };
}

function probeStyle(check: GdsThemeGeometryCheck) {
  const value = `var(${check.token})`;
  const base = { position: 'absolute' as const, visibility: 'hidden' as const, pointerEvents: 'none' as const, width: 1 };
  if (check.measure === 'radius') return { ...base, height: 1, borderTopLeftRadius: value };
  if (check.measure === 'gap') return { ...base, height: 1, display: 'flex', rowGap: value };
  if (check.measure === 'height') return { ...base, height: value };
  if (check.measure === 'fontSize') return { ...base, height: 1, fontSize: value };
  return { ...base, height: 1 };
}

/**
 * Declared versus rendered geometry of the active theme.
 *
 * Each row renders a real component beside a hidden probe that resolves the declared token in the
 * same scope, measures both in the browser, and reports whether the component follows the theme.
 * Rows carry `data-gds-geometry-row`, `data-declared`, `data-rendered` and `data-match` for the
 * runtime gate.
 */
export function GdsThemeGeometryReference() {
  const { t } = useGdsTranslation();
  const ambient = useGdsAmbientTheme();
  const tableRef = useRef<HTMLTableSectionElement>(null);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [measured, setMeasured] = useState(false);

  useLayoutEffect(() => {
    let cancelled = false;
    const run = () => {
      const body = tableRef.current;
      if (!body || cancelled) return;
      const next: Record<string, Result> = {};
      for (const check of GDS_THEME_GEOMETRY_CHECKS) {
        const row = body.querySelector<HTMLElement>(`[data-gds-geometry-row="${check.id}"]`);
        const result = row && measureRow(row, check);
        if (result) next[check.id] = result;
      }
      setResults(next);
      setMeasured(true);
    };
    setMeasured(false);
    const frame = requestAnimationFrame(() => requestAnimationFrame(run));
    const fonts = typeof document !== 'undefined' ? document.fonts?.ready : undefined;
    fonts?.then(() => requestAnimationFrame(run));
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [ambient.preset, ambient.colorScheme]);

  const sampleLabel = t('gds.themeGeometry.sample', 'Example');
  const groupLabels: Record<Group, string> = {
    radius: t('gds.themeGeometry.group.radius', 'Corner radius'),
    space: t('gds.themeGeometry.group.space', 'Spacing'),
    control: t('gds.themeGeometry.group.control', 'Button and field height'),
    type: t('gds.themeGeometry.group.type', 'Typography'),
  };
  const failing = GDS_THEME_GEOMETRY_CHECKS.filter((check) => results[check.id] && !results[check.id].match).length;

  return (
    <Stack gap="md" data-gds-theme-geometry-reference="" data-measured={measured ? 'true' : 'false'}>
      <Text size="sm">
        {t('gds.themeGeometry.intro', 'Each row draws a component in the selected theme and measures it against the size that the theme specifies. A row marked as not matching shows a size that the theme specifies but the component ignores.')}
      </Text>
      {measured ? (
        <Text size="sm" fw={600} data-gds-geometry-summary="">
          {t('gds.themeGeometry.summary', '{n} of {m} measured sizes do not match the theme settings.')
            .replace('{n}', String(failing))
            .replace('{m}', String(GDS_THEME_GEOMETRY_CHECKS.length))}
        </Text>
      ) : null}
      <GdsTableScrollContainer>
        <Table withTableBorder verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('gds.themeGeometry.column.check', 'Measurement')}</Table.Th>
              <Table.Th>{t('gds.themeGeometry.column.token', 'CSS variable')}</Table.Th>
              <Table.Th>{t('gds.themeGeometry.column.sample', 'Component')}</Table.Th>
              <Table.Th>{t('gds.themeGeometry.column.declared', 'Theme setting')}</Table.Th>
              <Table.Th>{t('gds.themeGeometry.column.rendered', 'Measured size')}</Table.Th>
              <Table.Th>{t('gds.themeGeometry.column.result', 'Result')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody ref={tableRef}>
            {GDS_THEME_GEOMETRY_CHECKS.map((check) => {
              const result = results[check.id];
              return (
                <Table.Tr
                  key={check.id}
                  data-gds-geometry-row={check.id}
                  data-declared={result?.declared}
                  data-rendered={result?.rendered}
                  data-match={result ? String(result.match) : undefined}
                >
                  <Table.Td>
                    <Text size="sm">{groupLabels[check.group]}</Text>
                    <Code>{check.id.split('.').slice(1).join(' ')}</Code>
                  </Table.Td>
                  <Table.Td><Code>{check.token}</Code></Table.Td>
                  <Table.Td style={{ position: 'relative' }}>
                    <span data-gds-geometry-probe="" aria-hidden="true" style={probeStyle(check)} />
                    <div data-gds-geometry-sample="">{renderSample(check, sampleLabel)}</div>
                  </Table.Td>
                  <Table.Td><Code>{result?.declared ?? '—'}</Code></Table.Td>
                  <Table.Td><Code>{result?.rendered ?? '—'}</Code></Table.Td>
                  <Table.Td>
                    {result ? (
                      <GdsBadge
                        tone={result.match ? 'success' : 'danger'}
                        label={result.match ? t('gds.themeGeometry.match', 'Matches the theme setting') : t('gds.themeGeometry.differs', 'Does not match')}
                      />
                    ) : null}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </GdsTableScrollContainer>
    </Stack>
  );
}
