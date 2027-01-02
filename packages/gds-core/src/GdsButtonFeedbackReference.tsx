'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Box, Button, Group, SegmentedControl, SimpleGrid, Stack, Switch, Text } from '@mantine/core';
import { GdsBadge } from './GdsBadge';
import { GdsIcon } from './icons';
import { GdsActionIcon, GdsButton } from './GdsButton';
import { GdsVocabulary } from './vocabulary';
import type { SemanticActionDefinition } from './vocabulary';
import {
  GDS_BUTTON_CONFIRM_WINDOW_MS,
  GDS_BUTTON_FEEDBACK_DURATION_MS,
  GDS_BUTTON_PENDING_DELAY_MS,
  GDS_BUTTON_PENDING_MIN_MS,
  GDS_BUTTON_GRADIENT_TEXT_FLOOR,
  GDS_BUTTON_OUTLINE_ACCENT_STROKE_PX,
  SemanticButton,
} from './SemanticButton';
import { SimpleDataTable } from './SimpleDataTable';

type FeedbackRow = {
  action: string;
  color: string;
  messageId: string;
  Icon: React.ComponentType<{ size?: string | number }>;
} & Record<string, unknown>;

// Every vocabulary action that declares a success-feedback config, read from GdsVocabulary at
// render time. An action added or re-coloured in the vocabulary changes this table with no edit
// here.
const feedbackRows: FeedbackRow[] = Object.entries(GdsVocabulary)
  .filter(([, config]) => Boolean(config.feedback))
  .map(([action, config]) => ({
    action,
    color: config.feedback!.color,
    messageId: config.feedback!.messageId,
    Icon: config.feedback!.icon,
  }));

const totalActions = Object.keys(GdsVocabulary).length;

type MotionRow = { action: string; press: string; pending: string; success: string; confirm: string } & Record<string, unknown>;

// Every vocabulary action's motion, read from GdsVocabulary at render time.
const motionRows: MotionRow[] = Object.entries(GdsVocabulary as Record<string, SemanticActionDefinition>)
  .filter(([, config]) => Boolean(config.motion))
  .map(([action, config]) => ({
    action,
    press: config.motion!.press ?? '—',
    pending: config.motion!.pending ?? 'spinner',
    success: config.motion!.success ?? 'pop',
    confirm: config.motion!.confirm ? 'yes' : 'no',
  }));

// Actions whose pending or success motion is their own, demonstrated through onAction.
const cycleRows = motionRows.filter((row) => {
  const motion = (GdsVocabulary as Record<string, SemanticActionDefinition>)[row.action]!.motion!;
  return Boolean(motion.success || (motion.pending && motion.pending !== 'spinner') || motion.confirm);
});

// One step under and one step over the pending delay, so the demo shows both paths.
const DEMO_LATENCIES = {
  fast: Math.round(GDS_BUTTON_PENDING_DELAY_MS / 2),
  slow: GDS_BUTTON_PENDING_DELAY_MS * 3,
};

function simulatedAction(latencyMs: number, succeed: boolean) {
  return () => new Promise<void>((resolve, reject) => {
    setTimeout(() => (succeed ? resolve() : reject(new Error('Simulated failure'))), latencyMs);
  });
}

function PressMotionCatalog() {
  return (
    <SimpleGrid cols={{ base: 1, xs: 2, sm: 3, md: 4 }} spacing="grid-gap-xtight" data-gds-button-press-reference="">
      {motionRows.map((row) => (
        <Group key={row.action} gap="inline-gap-xtight" wrap="nowrap" data-gds-button-press-demo={row.action}>
          <SemanticButton action={row.action as never} variant="light" />
        </Group>
      ))}
    </SimpleGrid>
  );
}

function ActionMotionDemo() {
  const [outcome, setOutcome] = useState<'success' | 'error'>('success');
  const [speed, setSpeed] = useState<'fast' | 'slow'>('slow');
  const run = simulatedAction(DEMO_LATENCIES[speed], outcome === 'success');
  return (
    <Stack gap="stack-gap-xtight" data-gds-button-motion-reference="">
      <Group gap="inline-gap-tight" wrap="wrap">
        <SegmentedControl
          aria-label="Simulated outcome"
          value={outcome}
          onChange={(value) => setOutcome(value as 'success' | 'error')}
          data={[{ value: 'success', label: 'Succeeds' }, { value: 'error', label: 'Fails' }]}
        />
        <SegmentedControl
          aria-label="Simulated duration"
          value={speed}
          onChange={(value) => setSpeed(value as 'fast' | 'slow')}
          data={[
            { value: 'fast', label: `${DEMO_LATENCIES.fast}ms` },
            { value: 'slow', label: `${DEMO_LATENCIES.slow}ms` },
          ]}
        />
      </Group>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="grid-gap-xtight">
        {cycleRows.map((row) => (
          <Group key={row.action} gap="inline-gap-xtight" wrap="nowrap" data-gds-button-motion-demo={row.action}>
            <SemanticButton action={row.action as never} onAction={run} />
          </Group>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
// One representative action per distinct feedback colour, so the live proof below covers every
// colour the system actually uses rather than a hand-picked three.
const representativeByColor = Array.from(
  feedbackRows.reduce((acc, row) => (acc.has(row.color) ? acc : acc.set(row.color, row)), new Map<string, FeedbackRow>()).values(),
);

function LiveFeedbackButton({ action }: { action: string }) {
  const [state, setState] = useState<'success' | 'error' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The prop must return to null or a second click cannot re-trigger the effect that drives the
  // treatment -- the same thing a real consumer does after an async action settles.
  const fire = useCallback((next: 'success' | 'error') => {
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(null), GDS_BUTTON_FEEDBACK_DURATION_MS);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <Group gap="inline-gap-xtight" wrap="nowrap">
      <SemanticButton action={action as never} feedbackState={state} onClick={() => fire('success')} />
      <SemanticButton action={action as never} variant="light" feedbackState={state} onClick={() => fire('error')} />
    </Group>
  );
}

// Button variants in emphasis order; every preset must keep them visually distinct.
const GDS_BUTTON_VARIANT_HIERARCHY = ['filled', 'light', 'outline', 'subtle', 'default'] as const;

const brandIntentDemos = [
  { variant: 'outline-accent' as const, label: 'outline-accent' },
  { variant: 'gradient' as const, label: 'gradient' },
];

const TONES = ['primary', 'success', 'warning', 'danger', 'neutral'] as const;
const TONE_VARIANTS = ['filled', 'light', 'outline', 'subtle'] as const;

/**
 * Live proof for the two brand intents -- rest, hover/pressed (stylesheet-
 * driven; hover/press the rest button to see them), disabled, loading, and the same transient
 * feedback treatment as every other brand intent, reusing `LiveFeedbackButton`'s fire/timer
 * pattern so both intents prove they hand off to the governed success/danger paint during
 * feedback rather than keeping their own stroke/gradient.
 */
function BrandIntentDemo({ variant }: { variant: 'outline-accent' | 'gradient' }) {
  const [state, setState] = useState<'success' | 'error' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fire = useCallback((next: 'success' | 'error') => {
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(null), GDS_BUTTON_FEEDBACK_DURATION_MS);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <Group gap="inline-gap-xtight" wrap="wrap" data-gds-brand-intent-demo={variant} align="center">
      <SemanticButton action="save" brandVariant={variant} feedbackState={state} onClick={() => fire('success')} />
      <SemanticButton action="delete" brandVariant={variant} feedbackState={state} onClick={() => fire('error')} />
      <SemanticButton action="preview" brandVariant={variant} loading />
      <SemanticButton action="preview" brandVariant={variant} disabled />
    </Group>
  );
}

/**
 * Reference for the button micro-feedback axis: the transient success/error treatment
 * `SemanticButton` applies after an action settles. The treatment is per action -- each governed
 * action declares its own feedback icon and message key, so a `delete` confirms with "Deleted"
 * and its own glyph rather than a generic tick. Every value below is read from `GdsVocabulary`
 * and `GDS_BUTTON_FEEDBACK_DURATION_MS` at render time, so the page cannot drift from the
 * component.
 *
 * The colour column reports what the vocabulary declares. What paints also depends on the active
 * preset's governed Button rules, so the page shows the declaration and lets the live proof above
 * show the rendering rather than asserting a colour it cannot verify per preset.
 */
export function GdsButtonFeedbackReference() {
  return (
    <Stack gap="stack-gap" data-gds-button-feedback-reference="">
      <Stack gap="text-gap-tight" data-gds-button-variant-reference="">
        <Text fw={700}>Variants</Text>
        <Text size="sm">
          Emphasis from strongest to weakest. Under every preset the filled button takes the
          preset&apos;s primary colour and the others keep their own treatment, so a page has one
          primary action and the rest read as secondary. Red marks a destructive action at the same
          two emphasis levels.
        </Text>
        <Group gap="inline-gap-xtight" wrap="wrap">
          {GDS_BUTTON_VARIANT_HIERARCHY.map((variant) => (
            <Button key={variant} variant={variant} data-gds-button-variant-probe={variant}>{variant}</Button>
          ))}
        </Group>
        <Group gap="inline-gap-xtight" wrap="wrap">
          {(['filled', 'light'] as const).map((variant) => (
            <Button key={variant} color="red" variant={variant} data-gds-button-variant-probe={`red-${variant}`}>{`red ${variant}`}</Button>
          ))}
        </Group>
        <Text size="sm">
          A tone says what an action means. Every tone keeps its colour under every preset.
        </Text>
        {TONES.map((tone) => (
          <Group key={tone} gap="inline-gap-xtight" wrap="wrap" data-gds-button-tone-row={tone}>
            {TONE_VARIANTS.map((variant) => (
              <GdsButton key={variant} tone={tone} variant={variant} data-gds-button-variant-probe={tone === 'primary' ? undefined : `tone-${tone}-${variant}`}>{`${tone} ${variant}`}</GdsButton>
            ))}
            <GdsActionIcon tone={tone} variant="light" aria-label={tone}>
              <GdsIcon icon="Success" size="xs" decorative />
            </GdsActionIcon>
          </Group>
        ))}
      </Stack>
      <Stack gap="text-gap-tight">
        <Group gap="inline-gap-xtight" align="center">
          <Text fw={700}>Live — click either button</Text>
          <Badge variant="light">{GDS_BUTTON_FEEDBACK_DURATION_MS}ms</Badge>
        </Group>
        <Text size="sm">
          The left button fires the success treatment, the right one fires the error treatment.
          Watch the label and the icon change, then revert on their own after{' '}
          {GDS_BUTTON_FEEDBACK_DURATION_MS}ms — the duration is owned by the component
          (`GDS_BUTTON_FEEDBACK_DURATION_MS`), not by the caller. One row per distinct feedback
          colour declared in the vocabulary.
        </Text>
        <Stack gap="stack-gap-xtight">
          {representativeByColor.map((row) => (
            <Group key={row.action} gap="inline-gap-tight" align="center" wrap="wrap">
              <Box miw={110}>
                <Text size="xs" c="dimmed" ff="monospace">{row.color}</Text>
              </Box>
              <LiveFeedbackButton action={row.action} />
            </Group>
          ))}
        </Stack>
      </Stack>

      <Stack gap="text-gap-tight">
        <Group gap="inline-gap-xtight" align="center">
          <Text fw={700}>Action micro-interactions — onAction</Text>
          <Badge variant="light">pending after {GDS_BUTTON_PENDING_DELAY_MS}ms</Badge>
          <Badge variant="light">pending at least {GDS_BUTTON_PENDING_MIN_MS}ms</Badge>
        </Group>
        <Text size="sm">
          Pass the action as <code>onAction</code> and the button runs the whole cycle from its
          promise. An action that settles within {GDS_BUTTON_PENDING_DELAY_MS}ms goes straight to
          its result; a slower one shows its pending motion and label, held at least{' '}
          {GDS_BUTTON_PENDING_MIN_MS}ms so it never flickers. Clicks are ignored while it runs and
          the button stays focusable (<code>aria-disabled</code>). The result shows for{' '}
          {GDS_BUTTON_FEEDBACK_DURATION_MS}ms. Delete asks for a second click within{' '}
          {GDS_BUTTON_CONFIRM_WINDOW_MS}ms. Each button reserves the width of its widest state, so
          the layout does not move, and a live region announces pending, success and error.
        </Text>
        <Text size="sm">
          Every action also has a click motion, played once on each click whether or not the
          button runs an <code>onAction</code>: chosen from what its icon depicts, so the bell
          rings, the gear turns, the eye blinks and the trash lid lifts. Click any of the{' '}
          {motionRows.length} buttons below.
        </Text>
        <PressMotionCatalog />
        <Text size="sm" c="dimmed">
          The actions below run a simulated <code>onAction</code>: each waits the selected time, then succeeds or fails.
          With reduced motion turned on in the operating system, nothing moves: icons and labels
          swap without animation.
        </Text>
        <ActionMotionDemo />
        <SimpleDataTable<MotionRow>
          columns={[
            { key: 'action', header: 'Action' },
            { key: 'press', header: 'Click motion' },
            { key: 'pending', header: 'Pending motion' },
            { key: 'success', header: 'Success motion' },
            { key: 'confirm', header: 'Confirm first' },
          ]}
          rows={motionRows}
          getRowKey={(row) => row.action}
        />
      </Stack>

      <Stack gap="text-gap-tight" data-gds-button-wrap-reference="">
        <Text fw={700}>Long labels — wrap</Text>
        <Box maw={200}>
          <Button
            data-gds-button-wrap=""
            variant="default"
            fullWidth
            leftSection={<GdsVocabulary.download.icon size="1rem" />}
          >
            Download the full timetable for everyone in your household
          </Button>
        </Box>
        <Box maw={200}>
          <SemanticButton action="save" wrap fullWidth loading label="Saving your search and setting up the alert for new sessions" />
        </Box>
        <Box maw={200}>
          <SemanticButton action="save" wrap fullWidth label="Save this search and send me an alert when a new session opens" />
        </Box>
        <Box maw={200}>
          <Button data-gds-button-wrap="" variant="light" fullWidth justify="flex-start">Continue without creating an account on this device</Button>
          <Button variant="default" fullWidth>Continue without creating an account on this device</Button>
          <Button variant="default" fullWidth>Continue without creating an account on this device <GdsIcon icon="ChevronRight" size="sm" /></Button>
        </Box>
        <Box maw={200}>
          <GdsBadge tone="info" icon="Info" wrap label="Save this search and send me an alert when a new session opens" />
        </Box>
        <Box maw={200}>
          <Badge variant="light">Download the full timetable for everyone in your household</Badge>
        </Box>
        <Box maw={200}>
          <Switch label="Save this search and send me an alert when a new session opens" />
        </Box>
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Success feedback is per action</Text>
        <Text size="sm">
          {feedbackRows.length} of {totalActions} governed actions declare their own success
          feedback — icon, colour, and message key. The icon and message are the action&apos;s
          own, not a generic tick: a `delete` confirms with &ldquo;Deleted&rdquo; and its own
          glyph.
        </Text>
        <Text size="sm" c="dimmed">
          The colour column is what each action declares in the vocabulary. What reaches the
          screen also depends on the active preset&apos;s governed Button rules, which repaint
          some button surfaces by design — click the buttons above in the preset you care about
          rather than reading a colour off this table.
        </Text>
        <SimpleDataTable<FeedbackRow>
          columns={[
            { key: 'action', header: 'Action' },
            {
              key: 'Icon',
              header: 'Icon',
              render: (row) => <row.Icon size="1rem" />,
            },
            { key: 'color', header: 'Colour (declared)' },
            {
              key: 'messageId',
              header: 'Message key',
              // A bare key in a table cell gets squeezed by the other columns; a minimum width
              // keeps the dotted id on one line instead of wrapping per segment.
              render: (row) => <Box miw={200}><Text size="xs" c="dimmed" ff="monospace">{row.messageId}</Text></Box>,
            },
          ]}
          rows={feedbackRows}
          getRowKey={(row) => row.action}
        />
      </Stack>

      <Stack gap="text-gap-tight">
        <Text fw={700}>Error feedback is uniform</Text>
        <Text size="sm">
          Where success is per action, the error treatment is fixed for every action: the same
          cross icon, a short shake, the short `gds.feedback.failed` label on the button (so it
          keeps its width), and the full `gds.feedback.error` message in the live region, so a
          failure reads the same way wherever it appears. Pass `feedbackText` to replace the label
          in either state — the icon stays governed.
        </Text>
      </Stack>

      <Stack gap="text-gap-tight" data-gds-brand-intent-reference="">
        <Group gap="inline-gap-xtight" align="center">
          <Text fw={700}>Brand intents — outline-accent &amp; gradient</Text>
          <Badge variant="light">{GDS_BUTTON_OUTLINE_ACCENT_STROKE_PX}px stroke</Badge>
          <Badge variant="light">{GDS_BUTTON_GRADIENT_TEXT_FLOOR.fontSizePx}px / {GDS_BUTTON_GRADIENT_TEXT_FLOOR.fontWeight} label floor</Badge>
        </Group>
        <Text size="sm">
          Two brand treatments the inline brand-variant map cannot express — an accent-as-outline
          action (transparent fill, accent stroke and label) and the reserved Scout AI gradient
          action (a solid fill where the active preset declares no <code>ai</code> lane). Hover
          and press either &quot;Save&quot; button to see the stylesheet-driven wash/deepen and
          brightness states; the &quot;Delete&quot; button fires the same transient error
          treatment as above, which fully replaces the intent&apos;s own paint for its duration.
          The third and fourth buttons in each row are the loading and disabled states.
        </Text>
        <Stack gap="stack-gap-xtight">
          {brandIntentDemos.map((demo) => (
            <Group key={demo.variant} gap="inline-gap-tight" align="center" wrap="wrap">
              <Box miw={110}>
                <Text size="xs" c="dimmed" ff="monospace">{demo.label}</Text>
              </Box>
              <BrandIntentDemo variant={demo.variant} />
            </Group>
          ))}
        </Stack>
      </Stack>
    </Stack>
  );
}
