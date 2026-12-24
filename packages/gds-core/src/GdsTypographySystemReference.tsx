import { Code, Group, Stack, Table, Text, TableTbody, TableTd, TableTr } from '@mantine/core';
import {
  GDS_TEXT_STEPS, GDS_WEIGHT_NAMES, resolveGdsTypographyTokens, formatGdsLengthPx,
} from '@sovereignsquad/gds-theme';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';

/** Reference for the typography axis: sizes, weights, and font lanes read from resolveGdsTypographyTokens(). */
export function GdsTypographySystemReference() {
  const tokens = resolveGdsTypographyTokens();

  return (
    <Stack gap="stack-gap" data-gds-typography-system-reference="">
      <Stack gap="text-gap-tight">
        <Text fw={700}>Text-size steps — the whole scale</Text>
        <Text size="sm">
          Nine steps on a modular scale (base × ratio); <Code>xs</Code>–<Code>xl</Code> are
          overridden to match Mantine&rsquo;s own non-uniform ramp exactly, the rest are
          computed from the ratio. Each line below renders at its own resolved size; sizes are in
          px at a 16px root font size.
        </Text>
        <Stack gap="stack-gap-xtight">
          {GDS_TEXT_STEPS.map((step) => (
            <Group key={step} gap="inline-gap-tight" align="baseline">
              <Text
                span
                style={{
                  fontSize: tokens[`--gds-font-size-${step}`],
                  lineHeight: tokens[`--gds-line-height-${step}`] ?? undefined,
                }}
              >
                {step}
              </Text>
              <Text size="xs" c="dimmed" title={tokens[`--gds-font-size-${step}`]}>
                <Code>{formatGdsLengthPx(tokens[`--gds-font-size-${step}`])}</Code>
              </Text>
            </Group>
          ))}
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Weights — four steps, always ascending</Text>
        <Text size="sm">
          The axis rejects a weight scale that does not ascend at construction time, before it
          can render as broken text.
        </Text>
        <Group gap="inline-gap-loose">
          {GDS_WEIGHT_NAMES.map((name) => (
            <Text key={name} fw={Number(tokens[`--gds-weight-${name}`])} size="lg">
              {name} · {tokens[`--gds-weight-${name}`]}
            </Text>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Font lanes — display, body, mono</Text>
        <Text size="sm">
          Three roles a theme assigns a registered lane id to; component source asks for a
          role, never a font family directly.
        </Text>
        <GdsTableScrollContainer>
<Table withTableBorder>
          <TableTbody>
            {(['display', 'body', 'mono'] as const).map((role) => (
              <TableTr key={role}>
                <TableTd>{role}</TableTd>
                <TableTd><Code>{tokens[`--gds-font-lane-${role}`]}</Code></TableTd>
              </TableTr>
            ))}
          </TableTbody>
        </Table>
</GdsTableScrollContainer>
      </Stack>
    </Stack>
  );
}
