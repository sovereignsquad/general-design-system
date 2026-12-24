'use client';

import { Badge, Code, Group, Stack, Table, Text, TableTbody, TableTd, TableTh, TableThead, TableTr } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GdsPictogram, type GdsPictogramState } from './pictograms';
import { gdsActivityPictograms, gdsNeutralPictograms, resolveGdsActivityPictogramLabel, resolveGdsNeutralPictogramLabel, gdsPictogramUsageRules, GDS_PICTOGRAM_GRID, GDS_PICTOGRAM_BASE_STROKE, GDS_PICTOGRAM_SCALE_PX, GDS_PICTOGRAM_STROKE_BY_SCALE, GDS_PICTOGRAM_TREATMENT_SCALE, GDS_PICTOGRAM_HERO_LAYERS, GDS_PICTOGRAM_DISABLED_OPACITY, type GdsPictogramFamily, type GdsPictogramTreatment, type GdsPictogramScale } from './pictograms.shared';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';

const STATES: GdsPictogramState[] = ['default', 'hover', 'selected', 'disabled'];

/** Props for {@link GdsPictogramSystemReference}. */
export interface GdsPictogramSystemReferenceProps {
  /** Family the panel documents. Defaults to `gdsActivityPictograms`. */
  family?: GdsPictogramFamily;
}

/**
 * Reference for the pictogram system: one family, every contextual treatment and scale and
 * interaction state crossed with every pictogram, the numeric contract, and the source
 * guidelines' usage rules. Every count and value is read from the package exports at render time.
 */
export function GdsPictogramSystemReference({ family = gdsActivityPictograms }: GdsPictogramSystemReferenceProps) {
  const { t } = useGdsTranslation();
  const keys = Object.keys(family.pictograms);
  const definitions = Object.values(family.pictograms);
  const fillCount = definitions.filter((definition) => definition.fillMode === 'fill').length;
  const familyName = family === gdsActivityPictograms ? 'activity' : family === gdsNeutralPictograms ? 'neutral' : family.id;
  const resolveLabel = family === gdsActivityPictograms
    ? resolveGdsActivityPictogramLabel
    : family === gdsNeutralPictograms ? resolveGdsNeutralPictogramLabel : undefined;
  const labelFor = (key: string) => {
    const { label } = family.pictograms[key];
    return resolveLabel ? resolveLabel(key, t, label) : label;
  };
  const sample = (index: number) => keys[index % keys.length];
  const treatments = Object.keys(GDS_PICTOGRAM_TREATMENT_SCALE) as GdsPictogramTreatment[];
  const scales = Object.keys(GDS_PICTOGRAM_SCALE_PX) as GdsPictogramScale[];

  return (
    <Stack gap="stack-gap" data-gds-pictogram-system-reference="">
      <Stack gap="text-gap-tight">
        <Text fw={700}>The {familyName} family — {keys.length} pictograms</Text>
        <Text size="sm">
          One governed family (<Code>{family.id}</Code>) on a{' '}
          {GDS_PICTOGRAM_GRID}×{GDS_PICTOGRAM_GRID} optical grid — each mark signals its subject,
          never a scene. Every path of a shipped family is the data of a published icon-library
          glyph, never hand-drawn or redrawn. {keys.length - fillCount} render as a line drawing
          at a base stroke of <Code>{GDS_PICTOGRAM_BASE_STROKE}</Code>
          {fillCount > 0 ? (
            <>
              ; {fillCount} ship as a solid <Code>currentColor</Code> shape, the only form their
              source glyph exists in
            </>
          ) : null}
          .
        </Text>
        <Text size="sm">
          GDS ships two families, <Code>gdsActivityPictograms</Code> and{' '}
          <Code>gdsNeutralPictograms</Code>. The <Code>family</Code> prop of{' '}
          <Code>GdsPictogram</Code> selects one; the default is <Code>gdsActivityPictograms</Code>.
        </Text>
        <Group gap="inline-gap-loose">
          {keys.map((key) => (
            <Stack key={key} gap="text-gap-tight" align="center" miw={72}>
              <GdsPictogram family={family} pictogram={key} treatment="detail" label={labelFor(key)} />
              <Text size="xs" c="dimmed" ta="center">{labelFor(key)}</Text>
            </Stack>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Contextual treatments — {treatments.length} contexts, one drawing each</Text>
        <Text size="sm">
          <Code>list</Code>, <Code>detail</Code>, <Code>hero</Code>, and <Code>pin</Code> each
          resolve to their own default scale (<Code>GDS_PICTOGRAM_TREATMENT_SCALE</Code>) and
          stroke weight — the path data itself never changes across a row.
        </Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableThead>
            <TableTr>
              <TableTh>Pictogram</TableTh>
              {treatments.map((treatment) => (
                <TableTh key={treatment}>{treatment} · {GDS_PICTOGRAM_TREATMENT_SCALE[treatment]} · {GDS_PICTOGRAM_SCALE_PX[GDS_PICTOGRAM_TREATMENT_SCALE[treatment]]}px</TableTh>
              ))}
            </TableTr>
          </TableThead>
          <TableTbody>
            {keys.map((key) => (
              <TableTr key={key}>
                <TableTd>{labelFor(key)}</TableTd>
                {treatments.map((treatment) => (
                  <TableTd key={treatment}>
                    <GdsPictogram family={family} pictogram={key} treatment={treatment} label={labelFor(key)} />
                  </TableTd>
                ))}
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Scales — {scales.length} sizes, stroke tuned per size</Text>
        <Text size="sm">
          The same <Code>{sample(0)}</Code> drawing at each scale, with the grid-space stroke width
          (<Code>GDS_PICTOGRAM_STROKE_BY_SCALE</Code>) that keeps it legible at that rendered
          size — <Code>scale</Code> overrides a treatment&rsquo;s default here to isolate the axis.
        </Text>
        <Group gap="inline-gap-xloose" align="flex-end">
          {scales.map((scale) => (
            <Stack key={scale} gap="text-gap-tight" align="center">
              <GdsPictogram family={family} pictogram={sample(0)} scale={scale} label={`${labelFor(sample(0))} at ${scale}`} />
              <Text size="xs" c="dimmed">{scale} · {GDS_PICTOGRAM_SCALE_PX[scale]}px · stroke {GDS_PICTOGRAM_STROKE_BY_SCALE[scale]}</Text>
            </Stack>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Interaction states — {STATES.length} states, token colour only</Text>
        <Text size="sm">
          Rendered at the <Code>detail</Code> treatment so <Code>selected</Code>&rsquo;s accent
          fill and <Code>disabled</Code>&rsquo;s reduced opacity read clearly. No state
          introduces a new hue: <Code>hover</Code> is a surface-level cue owned by the host, so
          the drawing itself is identical to <Code>default</Code>.
        </Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableThead>
            <TableTr>
              <TableTh>Pictogram</TableTh>
              {STATES.map((state) => (<TableTh key={state}>{state}</TableTh>))}
            </TableTr>
          </TableThead>
          <TableTbody>
            {keys.map((key) => (
              <TableTr key={key}>
                <TableTd>{labelFor(key)}</TableTd>
                {STATES.map((state) => (
                  <TableTd key={state}>
                    <GdsPictogram family={family} pictogram={key} treatment="detail" state={state} label={`${labelFor(key)} — ${state}`} />
                  </TableTd>
                ))}
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Hero layering — {GDS_PICTOGRAM_HERO_LAYERS.length} layers, scale/opacity only</Text>
        <Text size="sm">
          The bounded recipe behind the <Code>hero</Code> treatment: the real mark plus{' '}
          {GDS_PICTOGRAM_HERO_LAYERS.length - 1} larger, fainter, offset echoes of the identical
          path — depth from transform and opacity alone, never a second colour.
        </Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableThead>
            <TableTr>
              <TableTh>Layer</TableTh>
              <TableTh>scale</TableTh>
              <TableTh>opacity</TableTh>
              <TableTh>offsetX</TableTh>
              <TableTh>offsetY</TableTh>
            </TableTr>
          </TableThead>
          <TableTbody>
            {GDS_PICTOGRAM_HERO_LAYERS.map((layer, index) => (
              <TableTr key={`${layer.scale}-${layer.offsetX}-${layer.offsetY}`}>
                <TableTd>{index}</TableTd>
                <TableTd><Code>{layer.scale}</Code></TableTd>
                <TableTd><Code>{layer.opacity}</Code></TableTd>
                <TableTd><Code>{layer.offsetX}</Code></TableTd>
                <TableTd><Code>{layer.offsetY}</Code></TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
        <Group gap="inline-gap-xloose" align="center">
          {[sample(1), sample(2)].map((key, index) => (
            <GdsPictogram key={`${index}-${key}`} family={family} pictogram={key} treatment="hero" label={`${labelFor(key)}, hero treatment`} />
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Numeric contract — read from the exports, never retyped</Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableTbody>
            <TableTr>
              <TableTd>Optical grid</TableTd>
              <TableTd><Code>{GDS_PICTOGRAM_GRID}×{GDS_PICTOGRAM_GRID}</Code></TableTd>
            </TableTr>
            <TableTr>
              <TableTd>Base stroke</TableTd>
              <TableTd><Code>{GDS_PICTOGRAM_BASE_STROKE}</Code></TableTd>
            </TableTr>
            <TableTr>
              <TableTd>Disabled opacity</TableTd>
              <TableTd><Code>{GDS_PICTOGRAM_DISABLED_OPACITY}</Code></TableTd>
            </TableTr>
            {scales.map((scale) => (
              <TableTr key={scale}>
                <TableTd>Scale <Code>{scale}</Code></TableTd>
                <TableTd>{GDS_PICTOGRAM_SCALE_PX[scale]}px, stroke <Code>{GDS_PICTOGRAM_STROKE_BY_SCALE[scale]}</Code></TableTd>
              </TableTr>
            ))}
            {treatments.map((treatment) => (
              <TableTr key={treatment}>
                <TableTd>Treatment <Code>{treatment}</Code></TableTd>
                <TableTd>defaults to scale <Code>{GDS_PICTOGRAM_TREATMENT_SCALE[treatment]}</Code></TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Usage rules — {gdsPictogramUsageRules.length} rules from the source guidelines</Text>
        <Text size="sm">
          Shipped as data (<Code>gdsPictogramUsageRules</Code>) rather than retyped prose, so
          this list can never drift from what the mechanism actually enforces or documents.
        </Text>
        <Stack gap="text-gap-tight">
          {gdsPictogramUsageRules.map((rule) => (
            <Group key={rule.id} gap="inline-gap-xtight" align="flex-start" wrap="nowrap">
              <Badge size="xs" variant="light" style={{ flexShrink: 0 }}>{rule.treatment}</Badge>
              <Text size="sm">{rule.rule}</Text>
            </Group>
          ))}
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Decorative vs informative — the accessibility contract</Text>
        <Text size="sm">
          Exact parity with <Code>GdsIcon</Code>: no <Code>label</Code> renders{' '}
          <Code>aria-hidden</Code>; supplying <Code>label</Code> renders <Code>role=&quot;img&quot;</Code>{' '}
          with an <Code>aria-label</Code>. Pictograms are never mirrored for RTL locales — they
          are direction-neutral drawings, not directional glyphs.
        </Text>
        <Group gap="inline-gap-xloose">
          <Group gap="inline-gap-xtight">
            <GdsPictogram family={family} pictogram={sample(3)} />
            <Text size="sm">Decorative — no label, aria-hidden, the card&rsquo;s own title carries the name</Text>
          </Group>
          <Group gap="inline-gap-xtight">
            <GdsPictogram family={family} pictogram={sample(3)} label={labelFor(sample(3))} />
            <Text size="sm">Informative — labelled, the pictogram alone carries the name</Text>
          </Group>
        </Group>
      </Stack>
    </Stack>
  );
}
