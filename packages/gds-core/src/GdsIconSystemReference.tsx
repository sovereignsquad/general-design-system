import { Badge, Code, Group, Stack, Text } from '@mantine/core';
import { resolveGdsAxisTokens } from '@sovereignsquad/gds-theme';
import { GdsGeneratedAvatar, type GdsAvatarSize } from './GdsGeneratedAvatar';
import { GdsIcon, getGdsIconKeys, getGdsIconMetadata, gdsIconToneColor, type GdsIconCategory, type GdsIconSize, type GdsIconTone } from './icons';

const CATEGORIES: GdsIconCategory[] = [
  'action', 'status', 'resource', 'navigation', 'media', 'feedback', 'system', 'content', 'commerce', 'security',
];
const TONES: GdsIconTone[] = ['default', 'primary', 'success', 'warning', 'danger', 'info', 'muted'];
const ICON_SIZES: GdsIconSize[] = ['xs', 'sm', 'md', 'lg', 'action', 'xl', '2xl', '3xl'];
const AVATAR_SIZES: GdsAvatarSize[] = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'];
const SIZE_TOKENS = resolveGdsAxisTokens(undefined);

/** The avatar token of the default theme, following its one reference to a control height. */
function avatarSizeValue(size: GdsAvatarSize) {
  const value = SIZE_TOKENS[`--gds-avatar-size-${size}`];
  return SIZE_TOKENS[/^var\((--[\w-]+)\)$/.exec(value)?.[1] ?? ''] ?? value;
}

/** Reference for the icon system: dictionary, categories, tones, and the decorative/informative contract. */
export function GdsIconSystemReference() {
  const keys = getGdsIconKeys();
  const byCategory = CATEGORIES.map((category) => ({
    category,
    icons: keys.filter((key) => getGdsIconMetadata(key).category === category),
  }));

  return (
    <Stack gap="stack-gap" data-gds-icon-system-reference="">
      <Stack gap="text-gap-tight">
        <Text fw={700}>The icon dictionary — {keys.length} icons across {CATEGORIES.length} categories</Text>
        <Text size="sm">
          Every icon a consumer may use, governed through <Code>GdsIcon</Code> rather than a
          direct Tabler import — grouped by the same semantic category
          <Code>getGdsIconMetadata()</Code> assigns each key.
        </Text>
        {byCategory.map(({ category, icons }) => (
          <Stack key={category} gap="text-gap-tight">
            <Group gap="inline-gap-xtight" align="center">
              <Text size="sm" fw={600}>{category}</Text>
              <Badge size="xs" variant="light">{icons.length}</Badge>
            </Group>
            <Group gap="inline-gap">
              {icons.map((key) => {
                const meta = getGdsIconMetadata(key);
                return (
                  <Stack key={key} gap="text-gap-xtight" align="center" w={64}>
                    <GdsIcon icon={key} size="lg" label={meta.defaultLabel} />
                    <Text size="xs" c="dimmed" ta="center">{meta.defaultLabel}</Text>
                  </Stack>
                );
              })}
            </Group>
          </Stack>
        ))}
      </Stack>

      <Stack gap="text-gap-tight" data-gds-named-size-reference="">
        <Text fw={700}>Named icon and avatar sizes</Text>
        <Group gap="inline-gap-loose" align="flex-end">
          {ICON_SIZES.map((size) => (
            <Stack key={size} gap="text-gap-xtight" align="center">
              <GdsIcon icon="Star" size={size} />
              <Text size="xs">{size}</Text>
              <Code>{SIZE_TOKENS[`--gds-icon-size-${size}`]}</Code>
            </Stack>
          ))}
        </Group>
        <Group gap="inline-gap-loose" align="flex-end">
          {AVATAR_SIZES.map((size) => (
            <Stack key={size} gap="text-gap-xtight" align="center">
              <GdsGeneratedAvatar name="Ada Lovelace" size={size} />
              <Text size="xs">{size}</Text>
              <Code>{avatarSizeValue(size)}</Code>
            </Stack>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Tones — semantic colour, never a raw hex</Text>
        <Text size="sm">
          Seven tones; <Code>default</Code> inherits the surrounding text colour, the rest read
          from <Code>gdsIconToneColor</Code>.
        </Text>
        <Group gap="inline-gap-loose">
          {TONES.map((tone) => (
            <Stack key={tone} gap="text-gap-xtight" align="center">
              <GdsIcon icon="Star" size="lg" tone={tone} label={`${tone} tone`} />
              <Text size="xs" c="dimmed">{tone}</Text>
              <Text size="xs" c="dimmed">{gdsIconToneColor[tone] ?? 'inherited'}</Text>
            </Stack>
          ))}
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Decorative vs informative — the accessibility contract</Text>
        <Text size="sm">
          An icon with no <Code>label</Code> renders <Code>aria-hidden</Code> — decorative,
          because the text beside it already carries the meaning. Supplying <Code>label</Code>
          makes it informative: the icon itself gets the accessible name, for the rare case
          where nothing else on the page does.
        </Text>
        <Group gap="inline-gap-xloose">
          <Group gap="inline-gap-xtight">
            <GdsIcon icon="Info" size="md" />
            <Text size="sm">Decorative — no label, aria-hidden, text does the work</Text>
          </Group>
          <Group gap="inline-gap-xtight">
            <GdsIcon icon="Info" size="md" label="More information" />
            <Text size="sm">Informative — labelled, the icon alone carries the name</Text>
          </Group>
        </Group>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Badge glyph mode is a separate axis</Text>
        <Text size="sm">
          Badges can additionally switch every glyph to emoji instead of a Tabler stroke icon
          (<Code>useGdsBadgeIconStyle</Code>/<Code>GdsIconStyleContext</Code>) — a
          badge-specific mode, not part of this dictionary. See Badges under Systems for the
          live toggle.
        </Text>
      </Stack>
    </Stack>
  );
}
