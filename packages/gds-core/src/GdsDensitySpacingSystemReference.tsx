import { Box, Code, Group, Stack, Table, Text, TableTbody, TableTd, TableTh, TableThead, TableTr } from '@mantine/core';
import {
  GDS_SPACE_STEPS, GDS_SPACE_ROLES, GDS_SPACE_TIERS, GDS_CONTROL_SIZES, GDS_MIN_TARGET_PX, GDS_CONTROL_HEIGHT_EXCEPTIONS,
  resolveGdsDensityTokens, resolveGdsAxisTokens, formatGdsLengthPx, gdsSpaceRoleKey,
} from '@sovereignsquad/gds-theme';
import { GdsLayoutSizesReference } from './GdsLayoutSizesReference.client';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';

const SURFACE_HEIGHTS = [
  { name: '--gds-layout-sheet-height', value: 'var(--gds-layout-sheet-height)' },
  { name: '--gds-layout-notice-max-height', value: 'var(--gds-layout-notice-max-height)' },
  { name: '--gds-layout-menu-max-height', value: 'var(--gds-layout-menu-max-height)' },
] as const;

/** Reference for the density/spacing axis: spacing steps, space roles and control heights read from resolveGdsDensityTokens(). */
export function GdsDensitySpacingSystemReference() {
  const tokens = resolveGdsDensityTokens();
  // A role tier reads a step token; show the step's length.
  const resolve = (value: string) => tokens[/^var\((--gds-space-[a-z0-9]+)\)$/.exec(value)?.[1] ?? ''] ?? value;

  return (
    <Stack gap="stack-gap" data-gds-density-spacing-system-reference="">
      <Stack gap="text-gap-tight">
        <Text fw={700}>Spacing steps — the whole scale</Text>
        <Text size="sm">
          {GDS_SPACE_STEPS.length} steps, {GDS_SPACE_STEPS[0]} to {GDS_SPACE_STEPS[GDS_SPACE_STEPS.length - 1]}. Components do not name a step: they name a space role, below,
          which the theme maps to a step or a length. Shown at the default comfortable density
          (factor 1), in px at a 16px root font size.
        </Text>
        <Group gap="inline-gap-tight" align="flex-end">
          {GDS_SPACE_STEPS.map((step) => (
            <Stack key={step} gap="text-gap-tight" align="center">
              <Box
                style={{
                  width: tokens[`--gds-space-${step}`],
                  height: tokens[`--gds-space-${step}`],
                  minWidth: 2,
                  minHeight: 2,
                  background: 'var(--gds-brand-primary, var(--gds-vibe-primary, var(--mantine-primary-color-filled)))',
                  borderRadius: 'var(--gds-radius-xs)',
                }}
              />
              <Text size="xs" fw={600}>{step}</Text>
              <Text size="xs" c="dimmed" title={tokens[`--gds-space-${step}`]}>
                <Code>{formatGdsLengthPx(tokens[`--gds-space-${step}`])}</Code>
              </Text>
            </Stack>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Space roles — where a component spends space</Text>
        <Text size="sm">
          Every gap, padding and margin in a component names one of these roles and a tier, such
          as <Code>stack-gap-tight</Code>. A theme can move any tier, and the density mode scales
          all of them. Default values, in px.
        </Text>
        <GdsTableScrollContainer>
          <Table withTableBorder data-gds-space-roles="">
            <TableThead>
              <TableTr>
                <TableTh>Role</TableTh>
                {GDS_SPACE_TIERS.map((tier) => <TableTh key={tier}>{tier}</TableTh>)}
              </TableTr>
            </TableThead>
            <TableTbody>
              {GDS_SPACE_ROLES.map((role) => (
                <TableTr key={role}>
                  <TableTd><Code>{role}</Code></TableTd>
                  {GDS_SPACE_TIERS.map((tier) => {
                    const value = tokens[`--gds-space-${gdsSpaceRoleKey(role, tier)}`];
                    return <TableTd key={tier} title={value}>{formatGdsLengthPx(resolve(value))}</TableTd>;
                  })}
                </TableTr>
              ))}
            </TableTbody>
          </Table>
        </GdsTableScrollContainer>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Control heights — the accessibility floor holds</Text>
        <Text size="sm">
          Five control sizes. GDS holds a {GDS_MIN_TARGET_PX}px floor: the WCAG 2.5.5 Target
          Size (Enhanced) figure at level AAA, and Apple&rsquo;s minimum. WCAG 2.5.8 Target Size
          (Minimum), at level AA, asks for 24px. A compact or
          spacious density mode scales spacing freely, but a control height only shrinks below
          the floor when the size carries a recorded exception below. The <Code>-scaled</Code> names
          grow with the accessibility text size.
        </Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableTbody>
            {GDS_CONTROL_SIZES.map((size) => (
              <TableTr key={size}>
                <TableTd>{size}</TableTd>
                <TableTd><Code>{tokens[`--gds-control-height-${size}`]}</Code></TableTd>
                <TableTd>
                  {tokens[`--gds-control-height-${size}-scaled`] ? <Code>{`--gds-control-height-${size}-scaled`}</Code> : null}
                </TableTd>
                <TableTd>
                  <Text size="xs" c="dimmed">
                    {GDS_CONTROL_HEIGHT_EXCEPTIONS[size] ?? 'holds the floor'}
                  </Text>
                </TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
      </Stack>

      <Stack gap="text-gap-tight" data-gds-surface-height-reference="">
        <Text fw={700}>Surface heights — bounded by the visible viewport</Text>
        <Text size="sm">
          A product passes one of these as the <Code>size</Code> of a bottom sheet, or as the <Code>mah</Code> of
          a notice or a short menu. Each box below is held to its token and scrolls.
        </Text>
        <Group gap="inline-gap" align="flex-start" grow preventGrowOverflow={false}>
          {SURFACE_HEIGHTS.map(({ name, value }) => (
            <Stack key={name} gap="text-gap-tight">
              <Code>{name}</Code>
              <Code>{resolveGdsAxisTokens(undefined)[name]}</Code>
              <Box mah={value} style={{ overflowY: 'auto' }} tabIndex={0} role="region" aria-label={name}>
                {GDS_SPACE_STEPS.flatMap((step) => GDS_CONTROL_SIZES.map((size) => (
                  <Text key={`${step}-${size}`} size="sm">{step} / {size}</Text>
                )))}
              </Box>
            </Stack>
          ))}
        </Group>
      </Stack>

      <GdsLayoutSizesReference />
    </Stack>
  );
}
