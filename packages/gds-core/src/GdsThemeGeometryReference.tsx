'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Accordion, ActionIcon, Badge, Box, Button, Card, Checkbox, Chip, CloseButton, Code, Container, Divider, Group, Paper, Pill, Radio, SegmentedControl,
  SimpleGrid, Stack, Switch, Table, Text, TextInput, Title,
} from '@mantine/core';
import { GDS_SPACE_ROLES, useGdsAmbientTheme, useGdsTranslation } from '@sovereignsquad/gds-theme';
import type { GdsSpaceRole } from '@sovereignsquad/gds-theme';
import { GdsBadge } from './GdsBadge';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';
import { GdsIcons } from './icons';

type Measure = 'radius' | 'gap' | 'height' | 'width' | 'paddingX' | 'paddingY' | 'marginEnd' | 'fontSize' | 'lineHeight' | 'fontWeight' | 'fontFamily'
  | 'borderWidth' | 'keyword';
type CheckGroup = 'radius' | 'space' | 'control' | 'type' | 'surface';
type KeywordProperty = 'textTransform' | 'borderTopStyle' | 'borderBottomStyle';

/** One declared-versus-rendered check in {@link GdsThemeGeometryReference}. */
export interface GdsThemeGeometryCheck {
  /** Stable check id, e.g. `control.button.md`. */
  id: string;
  /** Axis group the check belongs to. */
  group: CheckGroup;
  /** The CSS custom property that declares the value. */
  token: string;
  /** What is compared. */
  measure: Measure;
  /** Font size applied to the probe of a `lineHeight` check, so both resolve the same length. */
  probeFontSize?: string;
  /** Property compared by a `keyword` check. */
  property?: KeywordProperty;
  /** Border edge read by a `borderWidth` check; defaults to the top edge. */
  edge?: 'top' | 'bottom';
  /**
   * The declared value as a CSS expression, when it is not `var(token)`. `{base}` is replaced by
   * the value of {@link base} read off the measured element.
   */
  expected?: string;
  /** A component custom property, e.g. Mantine's `--checkbox-size-md`, substituted for `{base}`. */
  base?: string;
  /** Selector of the measured element inside the sample, when it is not the sample itself. */
  target?: string;
}

const STEPS = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
type Step = (typeof STEPS)[number];
const SPACE_STEPS = ['3xs', '2xs', ...STEPS, '2xl', '3xl'] as const;
const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4'] as const;

/** How each space role is measured: the property its sample applies and the part that is read. */
const SPACE_ROLE_MEASURES: Record<GdsSpaceRole, { measure: Measure; target?: string }> = {
  'card-padding': { measure: 'paddingX' },
  'panel-padding': { measure: 'paddingX' },
  'pill-padding': { measure: 'paddingY' },
  'section-gap': { measure: 'gap' },
  'stack-gap': { measure: 'gap' },
  'inline-gap': { measure: 'gap' },
  'grid-gap': { measure: 'gap' },
  'form-row-gap': { measure: 'gap' },
  'list-item-padding': { measure: 'paddingY', target: 'td' },
  'page-gutter': { measure: 'paddingX' },
  'text-gap': { measure: 'gap' },
};

/** Mantine controls sized by a multiple of their own per-size value: id, custom property, measured part. */
const SCALED_CONTROLS: Array<[string, string, string | undefined]> = [
  ['action-icon', 'ai-size', undefined],
  ['close-button', 'cb-size', undefined],
  ['checkbox', 'checkbox-size', 'input'],
  ['radio', 'radio-size', 'input'],
  ['switch', 'switch-height', '.mantine-Switch-track'],
  ['chip', 'chip-size', '.mantine-Chip-label'],
  ['badge', 'badge-height', undefined],
  ['pill', 'pill-height', undefined],
];

function controlChecks(step: Step): GdsThemeGeometryCheck[] {
  const control = (id: string, token: string, measure: Measure, extra: Partial<GdsThemeGeometryCheck> = {}): GdsThemeGeometryCheck =>
    ({ id: `control.${id}.${step}`, group: 'control', token: `--gds-control-${token}-${step}`, measure, ...extra });
  return [
    control('button', 'height', 'height'),
    control('button-padding', 'padding-x', 'paddingX'),
    control('button-label', 'font-size', 'fontSize'),
    control('button-icon', 'icon-size', 'width', { target: 'svg.tabler-icon' }),
    control('button-gap', 'gap', 'marginEnd', { target: '.gds-button-section' }),
    control('input', 'height', 'height'),
    control('input-label', 'font-size', 'fontSize', { expected: `max(1rem, var(--gds-control-font-size-${step}))` }),
    control('action-icon-input', 'height', 'height'),
    control('segmented-label', 'font-size', 'fontSize', { target: '.mantine-SegmentedControl-label' }),
    ...SCALED_CONTROLS.map(([id, base, target]) => control(id, 'scale', 'height', {
      base: `--${base}-${step}`,
      expected: `calc({base} * var(--gds-control-scale-${step}))`,
      target,
    })),
  ];
}

const treatment = (role: string, part: 'transform' | 'weight', fallback: string, target?: string): GdsThemeGeometryCheck => ({
  id: `type.treatment.${role}-${part}`,
  group: 'type',
  token: `--gds-type-${role}-${part}`,
  measure: part === 'weight' ? 'fontWeight' : 'keyword',
  property: part === 'transform' ? 'textTransform' : undefined,
  expected: `var(--gds-type-${role}-${part}, ${fallback})`,
  target,
});

/** Text treatment of each role: casing and weight. */
const TEXT_TREATMENT_CHECKS: GdsThemeGeometryCheck[] = [
  treatment('heading', 'transform', 'none'),
  treatment('button', 'transform', 'none', '.mantine-Button-label'),
  treatment('button', 'weight', '600'),
  treatment('label', 'transform', 'none', 'label'),
  treatment('label', 'weight', '500', 'label'),
  treatment('overline', 'transform', 'uppercase'),
];

/** Strokes, disclosure framing and the primary action's stroke. */
const SURFACE_CHECKS: GdsThemeGeometryCheck[] = [
  { id: 'surface.stroke.card', group: 'surface', token: '--gds-stroke-width', measure: 'borderWidth' },
  { id: 'surface.stroke-style.card', group: 'surface', token: '--gds-stroke-style', measure: 'keyword', property: 'borderTopStyle' },
  { id: 'surface.stroke.control', group: 'surface', token: '--gds-stroke-width-control', measure: 'borderWidth' },
  { id: 'surface.stroke-style.control', group: 'surface', token: '--gds-stroke-style-control', measure: 'keyword', property: 'borderTopStyle' },
  { id: 'surface.stroke.divider', group: 'surface', token: '--gds-stroke-width-divider', measure: 'borderWidth' },
  { id: 'surface.stroke-style.divider', group: 'surface', token: '--gds-stroke-style-divider', measure: 'keyword', property: 'borderTopStyle' },
  { id: 'surface.disclosure.rule', group: 'surface', token: '--gds-disclosure-rule-width', measure: 'borderWidth', edge: 'bottom' },
  { id: 'surface.disclosure.radius', group: 'surface', token: '--gds-disclosure-radius', measure: 'radius' },
  {
    id: 'surface.primary-action.stroke', group: 'surface', token: '--gds-primary-action-border-width', measure: 'borderWidth',
    expected: 'var(--gds-primary-action-border-width, var(--gds-stroke-width-control))',
  },
];

/** Every check the reference renders, in display order. */
export const GDS_THEME_GEOMETRY_CHECKS: GdsThemeGeometryCheck[] = [
  ...STEPS.map((step) => ({ id: `radius.step.${step}`, group: 'radius' as const, token: `--gds-radius-${step}`, measure: 'radius' as const })),
  { id: 'radius.role.button', group: 'radius', token: '--gds-radius-button', measure: 'radius' },
  { id: 'radius.role.input', group: 'radius', token: '--gds-radius-input', measure: 'radius' },
  { id: 'radius.role.card', group: 'radius', token: '--gds-radius-card', measure: 'radius' },
  ...SPACE_STEPS.map((step) => ({ id: `space.step.${step}`, group: 'space' as const, token: `--gds-space-${step}`, measure: 'gap' as const })),
  ...GDS_SPACE_ROLES.map((role) => ({ id: `space.role.${role}`, group: 'space' as const, token: `--gds-space-${role}`, ...SPACE_ROLE_MEASURES[role] })),
  ...STEPS.flatMap((step) => controlChecks(step)),
  ...STEPS.map((step) => ({ id: `type.size.${step}`, group: 'type' as const, token: `--gds-font-size-${step}`, measure: 'fontSize' as const })),
  ...HEADING_LEVELS.flatMap((level): GdsThemeGeometryCheck[] => [
    { id: `type.heading-size.${level}`, group: 'type', token: `--gds-heading-${level}-size`, measure: 'fontSize' },
    {
      id: `type.heading-line-height.${level}`, group: 'type', token: `--gds-heading-${level}-line-height`, measure: 'lineHeight',
      probeFontSize: `var(--gds-heading-${level}-size)`,
    },
    {
      id: `type.heading-weight.${level}`, group: 'type', token: `--gds-heading-${level}-weight`, measure: 'fontWeight',
      // A heading text treatment's weight replaces the level's weight.
      expected: `var(--gds-type-heading-weight, var(--gds-heading-${level}-weight))`,
    },
  ]),
  { id: 'type.family.body', group: 'type', token: '--gds-font-family-body', measure: 'fontFamily' },
  { id: 'type.family.display', group: 'type', token: '--gds-font-family-display', measure: 'fontFamily' },
  ...TEXT_TREATMENT_CHECKS,
  ...SURFACE_CHECKS,
];

/** Pixel tolerance for a length to count as rendered. */
export const GDS_THEME_GEOMETRY_TOLERANCE_PX = 0.5;

interface Result { declared: string; rendered: string; match: boolean }

const firstFamily = (stack: string) => stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '').toLowerCase();
const px = (value: string) => Number.parseFloat(value);
const format = (value: number) => `${Math.round(value * 100) / 100}px`;

function renderControl(kind: string, step: Step, label: string): ReactNode {
  switch (kind) {
    case 'button':
    case 'button-padding':
    case 'button-label':
      return <Button data-sample="" size={step}>{label}</Button>;
    case 'button-icon':
    case 'button-gap':
      return <Button data-sample="" size={step} leftSection={<GdsIcons.Search aria-hidden />}>{label}</Button>;
    case 'input':
    case 'input-label':
      return <TextInput aria-label={label} placeholder={label} size={step} />;
    case 'action-icon-input':
      return <ActionIcon data-sample="" size={`input-${step}`} aria-label={label}><GdsIcons.Search aria-hidden /></ActionIcon>;
    case 'segmented-label':
      return <SegmentedControl data-sample="" size={step} data={[label]} />;
    case 'action-icon':
      return <ActionIcon data-sample="" size={step} aria-label={label}><GdsIcons.Search aria-hidden /></ActionIcon>;
    case 'close-button':
      return <CloseButton data-sample="" size={step} aria-label={label} />;
    case 'checkbox':
      return <Checkbox data-sample="" size={step} aria-label={label} />;
    case 'radio':
      return <Radio data-sample="" size={step} aria-label={label} />;
    case 'switch':
      return <Switch data-sample="" size={step} aria-label={label} />;
    case 'chip':
      return <Chip data-sample="" size={step}>{label}</Chip>;
    case 'badge':
      return <Badge data-sample="" size={step}>{label}</Badge>;
    default:
      return <Pill data-sample="" size={step}>{label}</Pill>;
  }
}

function SpaceBar() {
  return <Box h="var(--gds-space-2xs)" w="var(--gds-space-2xl)" bg="var(--mantine-color-default-border)" />;
}

function renderSpaceRole(role: GdsSpaceRole, label: string): ReactNode {
  switch (role) {
    case 'card-padding':
      return <Card data-sample="" withBorder padding={role}><Text size="sm">{label}</Text></Card>;
    case 'panel-padding':
      return <Box data-sample="" p={role}><Text size="sm">{label}</Text></Box>;
    case 'pill-padding':
      return <Box data-sample="" py={role}><Text size="sm">{label}</Text></Box>;
    case 'page-gutter':
      return <Container data-sample="" px={role}><Text size="sm">{label}</Text></Container>;
    case 'list-item-padding':
      return (
        <Table data-sample="" verticalSpacing={role}>
          <Table.Tbody><Table.Tr><Table.Td>{label}</Table.Td></Table.Tr></Table.Tbody>
        </Table>
      );
    case 'inline-gap':
      return <Group data-sample="" gap={role}><SpaceBar /><SpaceBar /></Group>;
    case 'grid-gap':
      return <SimpleGrid data-sample="" cols={1} spacing={role}><SpaceBar /><SpaceBar /></SimpleGrid>;
    default:
      return <Stack data-sample="" gap={role}><SpaceBar /><SpaceBar /></Stack>;
  }
}

function renderSurface(kind: string, step: string, label: string): ReactNode {
  switch (`${kind}.${step}`) {
    case 'stroke.card':
    case 'stroke-style.card':
      return <Card data-sample="" withBorder w="var(--gds-space-3xl)" h="var(--gds-space-xl)" />;
    case 'stroke.control':
    case 'stroke-style.control':
      return <Button data-sample="">{label}</Button>;
    case 'stroke.divider':
    case 'stroke-style.divider':
      return <Divider data-sample="" w="var(--gds-space-3xl)" />;
    case 'primary-action.stroke':
      return <Button data-sample="" data-gds-action-role="primary">{label}</Button>;
    default:
      return (
        <Accordion>
          <Accordion.Item data-sample="" value="sample">
            <Accordion.Control>{label}</Accordion.Control>
          </Accordion.Item>
        </Accordion>
      );
  }
}

function renderTreatment(role: string, label: string): ReactNode {
  if (role.startsWith('heading')) return <Title data-sample="" order={3}>{label}</Title>;
  if (role.startsWith('button')) return <Button data-sample="">{label}</Button>;
  if (role.startsWith('label')) return <TextInput label={label} placeholder={label} />;
  return <Text data-sample="" size="xs" data-gds-text-role="overline">{label}</Text>;
}

function renderSample(check: GdsThemeGeometryCheck, label: string): ReactNode {
  const [, kind, step] = check.id.split('.');
  switch (check.id.split('.')[0]) {
    case 'radius':
      if (kind === 'step') return <Paper data-sample="" radius={step} withBorder w="var(--gds-space-3xl)" h="var(--gds-space-xl)" />;
      if (step === 'button') return <Button data-sample="">{label}</Button>;
      if (step === 'input') return <TextInput aria-label={label} placeholder={label} />;
      return <Card data-sample="" w="var(--gds-space-3xl)" h="var(--gds-space-3xl)" />;
    case 'space':
      return kind === 'role' ? renderSpaceRole(step as GdsSpaceRole, label) : (
        <Stack data-sample="" gap={step}>
          <SpaceBar />
          <SpaceBar />
        </Stack>
      );
    case 'control':
      return renderControl(kind, step as Step, label);
    case 'surface':
      return renderSurface(kind, step, label);
    default:
      if (kind === 'treatment') return renderTreatment(step, label);
      if (kind === 'size') return <Text data-sample="" size={step}>{label}</Text>;
      // A div root keeps the page's single h1 and heading outline; Title still sets the size, line height and weight of its order.
      if (kind.startsWith('heading')) return <Title data-sample="" order={Number(step.slice(1)) as 1 | 2 | 3 | 4} renderRoot={(props) => <div {...props} />}>{label}</Title>;
      return step === 'display'
        ? <Title data-sample="" order={3}>{label}</Title>
        : <Text data-sample="">{label}</Text>;
  }
}

function measureRow(row: HTMLElement, check: GdsThemeGeometryCheck): Result | null {
  const cell = row.querySelector<HTMLElement>('[data-gds-geometry-sample]');
  const probe = row.querySelector<HTMLElement>('[data-gds-geometry-probe]');
  const sample = check.target
    ? cell?.querySelector<HTMLElement>(check.target)
    : cell?.querySelector<HTMLElement>('input') ?? cell?.querySelector<HTMLElement>('[data-sample]');
  if (!sample || !probe) return null;
  const style = getComputedStyle(sample);
  if (check.measure === 'fontFamily') {
    const declared = firstFamily(getComputedStyle(probe).getPropertyValue(check.token).trim());
    const rendered = firstFamily(style.fontFamily);
    return { declared, rendered, match: declared === rendered };
  }
  if (check.expected) {
    // An unresolved base stays a var() reference; outside the component it resolves to nothing,
    // so the row reports a mismatch instead of passing.
    const base = check.base ? style.getPropertyValue(check.base).trim() || `var(${check.base})` : '';
    Object.assign(probe.style, probeStyle(check, check.expected.replace('{base}', base)));
  }
  const probeStyleValue = getComputedStyle(probe);
  if (check.measure === 'keyword') {
    const property = check.property ?? 'textTransform';
    const declared = probeStyleValue[property];
    const rendered = style[property];
    return { declared, rendered, match: declared === rendered };
  }
  if (check.measure === 'fontWeight') {
    return { declared: probeStyleValue.fontWeight, rendered: style.fontWeight, match: probeStyleValue.fontWeight === style.fontWeight };
  }
  const read = {
    radius: [px(probeStyleValue.borderTopLeftRadius), px(style.borderTopLeftRadius)],
    gap: [px(probeStyleValue.rowGap), px(style.rowGap)],
    height: [probe.getBoundingClientRect().height, sample.getBoundingClientRect().height],
    width: [probe.getBoundingClientRect().height, sample.getBoundingClientRect().width],
    paddingX: [px(probeStyleValue.paddingInlineStart), px(style.paddingInlineStart)],
    paddingY: [px(probeStyleValue.paddingBlockStart), px(style.paddingBlockStart)],
    marginEnd: [px(probeStyleValue.marginInlineEnd), px(style.marginInlineEnd)],
    fontSize: [px(probeStyleValue.fontSize), px(style.fontSize)],
    lineHeight: [px(probeStyleValue.lineHeight), px(style.lineHeight)],
    borderWidth: [
      px(probeStyleValue.borderTopWidth),
      px(check.edge === 'bottom' ? style.borderBottomWidth : style.borderTopWidth),
    ],
  }[check.measure];
  const [declared, rendered] = read;
  return { declared: format(declared), rendered: format(rendered), match: Math.abs(declared - rendered) <= GDS_THEME_GEOMETRY_TOLERANCE_PX };
}

function probeStyle(check: GdsThemeGeometryCheck, value = check.expected ?? `var(${check.token})`) {
  const base = { position: 'absolute' as const, visibility: 'hidden' as const, pointerEvents: 'none' as const, width: 1 };
  if (check.measure === 'radius') return { ...base, height: 1, borderTopLeftRadius: value };
  if (check.measure === 'gap') return { ...base, height: 1, display: 'flex', rowGap: value };
  if (check.measure === 'height' || check.measure === 'width') return { ...base, height: value };
  if (check.measure === 'paddingX') return { ...base, height: 1, paddingInlineStart: value };
  if (check.measure === 'paddingY') return { ...base, height: 1, paddingBlockStart: value };
  if (check.measure === 'marginEnd') return { ...base, height: 1, marginInlineEnd: value };
  if (check.measure === 'fontSize') return { ...base, height: 1, fontSize: value };
  if (check.measure === 'lineHeight') return { ...base, height: 1, fontSize: check.probeFontSize, lineHeight: value };
  if (check.measure === 'fontWeight') return { ...base, height: 1, fontWeight: value };
  if (check.measure === 'borderWidth') return { ...base, height: 1, borderTopStyle: 'solid' as const, borderTopWidth: value };
  if (check.measure === 'keyword') return { ...base, height: 1, [check.property ?? 'textTransform']: value };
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
  const groupLabels: Record<CheckGroup, string> = {
    radius: t('gds.themeGeometry.group.radius', 'Corner radius'),
    space: t('gds.themeGeometry.group.space', 'Spacing'),
    control: t('gds.themeGeometry.group.control', 'Control size'),
    type: t('gds.themeGeometry.group.type', 'Typography'),
    surface: t('gds.themeGeometry.group.surface', 'Surface'),
  };
  const failing = GDS_THEME_GEOMETRY_CHECKS.filter((check) => results[check.id] && !results[check.id].match).length;

  return (
    <Stack gap="stack-gap" data-gds-theme-geometry-reference="" data-measured={measured ? 'true' : 'false'}>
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
        <Table withTableBorder verticalSpacing="list-item-padding">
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
                    <span data-gds-geometry-probe="" aria-hidden="true" style={probeStyle(check, check.base ? "0px" : undefined)} />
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
