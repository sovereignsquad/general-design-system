'use client';

import { Box, Button, Code, Group, Stack, Text, TextInput } from '@mantine/core';
import { GDS_CONTAINER_SIZES, GDS_CONTROL_SIZES, GDS_SPACE_STEPS, resolveGdsAxisTokens } from '@sovereignsquad/gds-theme';
import { useGdsLayoutClass } from './useGdsLayoutClass.client';
import { useGdsOrientation } from './useGdsOrientation.client';
import { useGdsPointer } from './useGdsPointer.client';
import { useGdsViewportHeight } from './useGdsViewportHeight.client';

const TOKENS = resolveGdsAxisTokens(undefined);
const FRAME = {
  border: 'var(--gds-stroke-width, 1px) solid var(--gds-border-card, var(--mantine-color-default-border))',
  borderRadius: 'var(--gds-radius-panel)',
} as const;

function TokenName({ name }: { name: string }) {
  return <Text size="xs" component="div"><Code>{name}</Code> <Code>{TOKENS[name]}</Code></Text>;
}

/** Named least sizes for rows, fields and panes, and the device classes of the reader's own screen. */
export function GdsLayoutSizesReference() {
  const pointer = useGdsPointer();
  const orientation = useGdsOrientation();
  const height = useGdsViewportHeight();
  const layoutClass = useGdsLayoutClass();
  return (
    <>
      <Stack gap="text-gap-tight" data-gds-layout-sizes-reference="">
        <Text fw={700}>Least sizes — rows, fields and panes</Text>
        <Text size="sm">
          Each length is in rem, so it grows with the text, and none is wider or taller than the room
          it is in. Make the window narrower or the text larger to see the rows break.
        </Text>
        <Stack gap="stack-gap-tight">
          <Stack gap="text-gap-tight">
            <TokenName name="--gds-layout-wrap-basis" />
            <Group p="panel-padding-tight" gap="inline-gap-tight" justify="flex-end" style={FRAME} data-gds-layout-size="wrap-basis">
              <Text size="sm" flex={1} miw="var(--gds-layout-wrap-basis)">Text narrower than this takes its own row, and the buttons move below it.</Text>
              <Group gap="inline-gap-tight">
                <Button variant="default">Edit</Button>
                <Button variant="default">Duplicate</Button>
              </Group>
            </Group>
          </Stack>
          <Stack gap="text-gap-tight">
            <TokenName name="--gds-layout-side-rail-width-compact" />
            <Group gap="inline-gap-tight" align="stretch" wrap="nowrap" data-gds-layout-size="side-rail-width-compact">
              <Box w="var(--gds-layout-side-rail-width-compact)" p="panel-padding-tight" style={{ ...FRAME, flexShrink: 0 }}>
                <Text size="sm">Side rail on an upright tablet</Text>
              </Box>
              <Box flex={1} miw={0} p="panel-padding-tight" style={FRAME}>
                <Text size="sm">The content column keeps at least 70% of the window.</Text>
              </Box>
            </Group>
          </Stack>
          <Stack gap="text-gap-tight">
            <TokenName name="--gds-layout-field-min-width" />
            <Group p="panel-padding-tight" gap="inline-gap-tight" align="flex-end" style={FRAME} data-gds-layout-size="field-min-width">
              {['Owner', 'Status', 'Due'].map((label) => (
                <TextInput key={label} label={label} size="md" flex={1} miw="var(--gds-layout-field-min-width)" />
              ))}
            </Group>
          </Stack>
          <Stack gap="text-gap-tight">
            <TokenName name="--gds-layout-pane-min-height" />
            <Box
              h="var(--gds-control-height-md)"
              mih="var(--gds-layout-pane-min-height)"
              p="panel-padding-tight"
              style={{ ...FRAME, overflowY: 'auto' }}
              tabIndex={0}
              role="region"
              aria-label="--gds-layout-pane-min-height"
              data-gds-layout-size="pane-min-height"
            >
              {GDS_SPACE_STEPS.flatMap((step) => GDS_CONTROL_SIZES.map((size) => (
                <Text key={`${step}-${size}`} size="sm">{step} / {size}</Text>
              )))}
            </Box>
          </Stack>
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight" data-gds-container-width-reference="">
        <Text fw={700}>Widths — containers and a logo</Text>
        <Text size="sm">Container sizes read these names. The logo width is for a wide logo in a header or footer.</Text>
        <Stack gap="stack-gap-xtight">
          {GDS_CONTAINER_SIZES.map((size) => `--gds-layout-container-width-${size}`).map((name) => (
            <Stack key={name} gap="text-gap-xtight">
              <TokenName name={name} />
              <Box h="var(--gds-space-2xs)" maw="100%" w={`var(${name})`} style={{ background: 'var(--gds-border-card, var(--mantine-color-default-border))' }} />
            </Stack>
          ))}
          <TokenName name="--gds-layout-logo-width" />
          <Box h="var(--gds-space-2xs)" w="var(--gds-layout-logo-width)" style={{ background: 'var(--gds-border-card, var(--mantine-color-default-border))' }} />
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight" data-gds-device-class-reference="">
        <Text fw={700}>Device classes — this screen, now</Text>
        <Text size="sm">
          <Code>useGdsPointer()</Code> <Text span fw={600} data-gds-device-class="pointer">{pointer}</Text>,{' '}
          <Code>useGdsOrientation()</Code> <Text span fw={600} data-gds-device-class="orientation">{orientation}</Text>,{' '}
          <Code>useGdsViewportHeight()</Code> <Text span fw={600} data-gds-device-class="height">{height}</Text>,{' '}
          <Code>useGdsLayoutClass()</Code> <Text span fw={600} data-gds-device-class="layout">{layoutClass}</Text>.
        </Text>
      </Stack>
    </>
  );
}
