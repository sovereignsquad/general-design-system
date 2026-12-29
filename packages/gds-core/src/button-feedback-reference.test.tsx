import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { GdsButtonFeedbackReference } from './GdsButtonFeedbackReference';
import { GDS_BUTTON_FEEDBACK_DURATION_MS } from './SemanticButton';
import { GdsVocabulary } from './vocabulary';
import type { SemanticActionDefinition } from './vocabulary';

function renderReference() {
  return render(<MantineProvider><GdsButtonFeedbackReference /></MantineProvider>);
}

describe('GdsButtonFeedbackReference', () => {
  it('swaps the label on click and reverts it after the governed duration', async () => {
    renderReference();
    const button = screen.getAllByRole('button').filter((b) => !b.closest('[data-gds-button-variant-reference]'))[0];
    const resting = button.textContent;

    fireEvent.click(button);
    expect(button.textContent).not.toBe(resting);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, GDS_BUTTON_FEEDBACK_DURATION_MS + 150));
    });
    expect(button.textContent).toBe(resting);
  });

  it('renders one live row per distinct feedback colour in the vocabulary', () => {
    renderReference();
    const distinctColors = new Set(
      Object.values(GdsVocabulary)
        .filter((config) => Boolean(config.feedback))
        .map((config) => config.feedback!.color),
    );
    // Two buttons per row (success + error), so the row count is derived rather than asserted
    // against a number that would go stale when the vocabulary gains a colour. Excludes the
    // outline-accent/gradient brand-intent demo added by issue 700, which renders its own
    // fixed set of buttons unrelated to the vocabulary's colour count.
    const liveFeedbackButtons = screen.getAllByRole('button').filter((button) => !button.closest('[data-gds-brand-intent-demo], [data-gds-button-variant-reference], [data-gds-button-motion-reference], [data-gds-button-press-reference], [data-gds-button-wrap-reference]'));
    expect(liveFeedbackButtons).toHaveLength(distinctColors.size * 2);
  });

  it('proves the outline-accent and gradient brand intents live, each with rest/loading/disabled buttons (issue 700)', () => {
    renderReference();
    for (const variant of ['outline-accent', 'gradient']) {
      const demo = document.querySelector(`[data-gds-brand-intent-demo='${variant}']`);
      expect(demo).toBeTruthy();
      const buttons = demo!.querySelectorAll(`[data-gds-brand-button='${variant}']`);
      expect(buttons.length).toBe(4);
    }
  });

  it('shows the variant hierarchy in emphasis order, with filled and light red (#977)', () => {
    renderReference();
    const probes = [...document.querySelectorAll('[data-gds-button-variant-probe]')].map((el) => el.getAttribute('data-gds-button-variant-probe'));
    const tones = ['success', 'warning', 'danger', 'neutral'].flatMap((tone) => ['filled', 'light', 'outline', 'subtle'].map((variant) => `tone-${tone}-${variant}`));
    expect(probes).toEqual(['filled', 'light', 'outline', 'subtle', 'default', 'red-filled', 'red-light', ...tones]);
  });

  it('demos every action with its own pending or success motion through onAction (#995)', () => {
    renderReference();
    const declared = Object.entries(GdsVocabulary as Record<string, SemanticActionDefinition>)
      .filter(([, config]) => config.motion && (config.motion.success || (config.motion.pending && config.motion.pending !== 'spinner') || config.motion.confirm))
      .map(([name]) => name);
    const demoed = [...document.querySelectorAll('[data-gds-button-motion-demo]')].map((el) => el.getAttribute('data-gds-button-motion-demo'));
    expect(demoed).toEqual(declared);
    for (const name of declared) {
      expect(document.querySelector(`[data-gds-button-motion-demo='${name}'] button`)).toBeTruthy();
    }
  });

  it('shows every vocabulary action in the click-motion catalog (#1000)', () => {
    renderReference();
    const demoed = [...document.querySelectorAll('[data-gds-button-press-demo]')].map((el) => el.getAttribute('data-gds-button-press-demo'));
    expect(demoed).toEqual(Object.keys(GdsVocabulary));
  });

  it('lists every vocabulary action that declares a feedback config', () => {
    renderReference();
    const withFeedback = Object.entries(GdsVocabulary).filter(([, config]) => Boolean(config.feedback));
    expect(withFeedback.length).toBeGreaterThan(0);
    for (const [action] of withFeedback) {
      expect(screen.getAllByText(action).length).toBeGreaterThan(0);
    }
  });

  it('shows wrapped labels with an icon and while loading (#864)', () => {
    renderReference();
    const wrapped = [...document.querySelectorAll('[data-gds-button-wrap-reference] [data-gds-button-wrap]')];
    expect(wrapped.length).toBeGreaterThanOrEqual(4);
    expect(wrapped.some((button) => button.querySelector('.mantine-Button-section svg'))).toBe(true);
    expect(wrapped.some((button) => button.hasAttribute('data-loading'))).toBe(true);
  });
});
