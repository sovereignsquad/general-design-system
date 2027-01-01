import type { CSSProperties } from 'react';
import { Box, Code, Group, Stack, Table, Text, TableTbody, TableTd, TableTr } from '@mantine/core';
import {
  GDS_DEFAULT_TYPOGRAPHY_AXIS, GDS_HEADING_LEVELS, GDS_TEXT_STEPS, GDS_WEIGHT_NAMES, resolveGdsTypographyTokens, formatGdsLengthPx,
} from '@sovereignsquad/gds-theme';
import { GdsMarkdown } from './GdsMarkdown';
import { GdsProse } from './GdsProse';
import { GdsTableScrollContainer } from './GdsTableScrollContainer';
import { SectionTitle } from './Typography';

const PROSE_SPECIMEN = [
  '<h4>Release checklist</h4>',
  '<p>Long-form content takes its type from the tokens. A <a href="#prose-specimen">link</a> is underlined, and <code>inline code</code> keeps its own face.</p>',
  '<ul><li>Lists keep their markers</li><li><input type="checkbox" checked disabled aria-label="Done"> Task items drop theirs</li></ul>',
  '<blockquote><p>Quotes use the secondary text colour.</p></blockquote>',
  '<pre><code>npm run build</code></pre>',
  '<table><thead><tr><th>Role</th><th>Token</th></tr></thead><tbody><tr><td>Body</td><td>--gds-text-body</td></tr></tbody></table>',
].join('');

const MARKDOWN_SPECIMEN = [
  '**Markdown** from a message or a note, with a domain such as example.com linked.',
  '',
  '- [x] Raw HTML such as <b>this</b> stays text',
  '- [ ] A [link](#prose-specimen) keeps its label',
].join('\n');

const GROWING_HEADING = { size: '3rem', minSize: '1.75rem', lineHeight: 1.05 };
const growingTokens = resolveGdsTypographyTokens({ ...GDS_DEFAULT_TYPOGRAPHY_AXIS, headings: { h2: GROWING_HEADING } });
const TITLE_LINE_HEIGHT = '--gds-heading-h2-title-line-height';
const GROWING_HEADING_STYLE = {
  '--mantine-h2-font-size': growingTokens['--gds-heading-h2-size'],
  [TITLE_LINE_HEIGHT]: growingTokens[TITLE_LINE_HEIGHT],
} as CSSProperties;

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

      <Stack gap="text-gap-tight" data-gds-heading-size-reference="">
        <Text fw={700}>Heading sizes — where enlarged text stops growing</Text>
        <Text size="sm">
          Enlarged headings stop growing at the size below. At 100% text every level has its full
          size. A word longer than the line breaks.
        </Text>
        <Text size="xs"><Code>--gds-heading-max-size</Code> <Code title={tokens['--gds-heading-max-size']}>{tokens['--gds-heading-max-size'].replace(/calc\((\S+) \* var\(--mantine-scale\)\)/g, '$1')}</Code></Text>
        <Stack gap="stack-gap-xtight">
          {GDS_HEADING_LEVELS.map((level) => (
            <Group key={level} gap="inline-gap-tight" align="baseline">
              <Text
                span
                fw={Number(tokens[`--gds-heading-${level}-weight`])}
                data-gds-heading-specimen={level}
                style={{
                  fontSize: `min(var(--gds-heading-${level}-size), var(--gds-heading-max-size))`,
                  lineHeight: `var(--gds-heading-${level}-line-height)`,
                }}
              >
                Accessibility
              </Text>
              <Text size="xs" c="dimmed">
                {level} <Code>{formatGdsLengthPx(tokens[`--gds-heading-${level}-size`])}</Code> / <Code>{tokens[`--gds-heading-${level}-line-height`]}</Code>
              </Text>
            </Group>
          ))}
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight" data-gds-growing-heading-reference="">
        <Text fw={700}>A heading that grows with the screen</Text>
        <Text size="sm">
          With a smallest size, a heading level grows from it on a phone to its full size on a
          desktop, and the section title takes the line height of the theme.
        </Text>
        <Text size="xs"><Code>{`headings: { h2: { size: '${GROWING_HEADING.size}', minSize: '${GROWING_HEADING.minSize}', lineHeight: ${GROWING_HEADING.lineHeight} } }`}</Code></Text>
        <Box style={GROWING_HEADING_STYLE}>
          <SectionTitle order={4}>Small on a phone, large on a desktop</SectionTitle>
        </Box>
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

      <Stack gap="text-gap-tight" id="prose-specimen">
        <Text fw={700}>Long-form content — GdsProse</Text>
        <Text size="sm">
          Headings, lists, links, quotes, code and tables in stored or authored HTML.
          GdsProse does not sanitise: the product sanitises HTML before passing it.
        </Text>
        <GdsProse trustedHtml={PROSE_SPECIMEN} />
        <Text size="sm">
          GdsMarkdown takes a Markdown string instead and needs no sanitiser.
        </Text>
        <GdsMarkdown value={MARKDOWN_SPECIMEN} />
      </Stack>
    </Stack>
  );
}
