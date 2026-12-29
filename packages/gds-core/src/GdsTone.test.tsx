import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import {
  getGdsExactContrastRatio,
  getGdsVibeThemeCssVariables,
  getGdsVibeThemes,
} from '@sovereignsquad/gds-theme';
import { mixCssColors } from '../../gds-theme/src/color-math';
import { renderWithGds } from '../../../test-utils/render';
import { GdsActionIcon, GdsButton } from './GdsButton';
import { GdsBadge } from './GdsBadge';
import { SemanticButton } from './SemanticButton';
import { GDS_TONE_TEXT_MIX, gdsTonePaint } from './GdsTone.shared';

describe('toned controls', () => {
  it('paints a tone and opts out of preset repaint', () => {
    renderWithGds(
      <>
        <GdsButton tone="danger">Remove</GdsButton>
        <GdsActionIcon tone="success" variant="subtle" aria-label="Approve">ok</GdsActionIcon>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Remove' });
    expect(button.getAttribute('data-gds-tone')).toBe('danger');
    expect(button.hasAttribute('data-gds-fixed-tone')).toBe(true);
    expect(button.style.getPropertyValue('--button-bg')).toBe('var(--gds-badge-solid-danger)');
    expect(button.style.getPropertyValue('--button-hover')).toBe('var(--gds-badge-solid-danger)');
    const icon = screen.getByRole('button', { name: 'Approve' });
    expect(icon.style.getPropertyValue('--ai-bg')).toBe('transparent');
    expect(icon.style.getPropertyValue('--ai-color')).toContain('--gds-state-success-text');
  });

  it('leaves the primary tone to the theme', () => {
    renderWithGds(<GdsButton>Save</GdsButton>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.hasAttribute('data-gds-tone')).toBe(false);
    expect(button.hasAttribute('data-gds-fixed-tone')).toBe(false);
  });

  it('keeps a consumer style and renders as a link', () => {
    renderWithGds(<GdsButton tone="neutral" component="a" href="/next" style={{ width: '10rem' }}>Next</GdsButton>);
    const link = screen.getByRole('link', { name: 'Next' });
    expect(link.style.width).toBe('10rem');
    expect(link.style.getPropertyValue('--button-bg')).toBe('var(--gds-badge-solid-neutral)');
  });

  it('gives SemanticButton the same tone, over destructive and under color', () => {
    renderWithGds(
      <>
        <SemanticButton action="delete" destructive tone="warning" />
        <SemanticButton action="save" tone="success" color="grape" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Delete' }).getAttribute('data-gds-tone')).toBe('warning');
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('data-gds-tone')).toBe(false);
  });

  it('withholds the tone while SemanticButton shows feedback', () => {
    renderWithGds(<SemanticButton action="save" tone="danger" feedbackState="success" />);
    expect(screen.getByRole('button').hasAttribute('data-gds-tone')).toBe(false);
  });

  it('draws a soft badge from the soft pair', () => {
    renderWithGds(<GdsBadge tone="success" emphasis="soft" label="Ready" />);
    const badge = document.querySelector<HTMLElement>('[data-gds-badge]')!;
    expect(badge.style.backgroundColor).toBe('var(--gds-badge-soft-success)');
    expect(badge.style.color).toBe('var(--gds-badge-soft-success-fg)');
  });
});

/** Resolves a paint value against one lane's variables, as the browser would. */
function resolveColor(value: string, vars: Record<string, string>, surface: string): string {
  const mix = /^color-mix\(in srgb, (var\([^)]+\)) (\d+)%, (var\([^)]+\))\)$/.exec(value);
  if (mix) {
    return mixCssColors(resolveColor(mix[1], vars, surface), resolveColor(mix[3], vars, surface), Number(mix[2]) / 100, surface);
  }
  if (value === 'transparent') return surface;
  const name = /^var\((--[a-z0-9-]+)\)$/i.exec(value)?.[1];
  const resolved = name ? vars[name] : value;
  if (!resolved) throw new Error(`unresolved ${value}`);
  return resolved;
}

const lanes = getGdsVibeThemes().flatMap((theme) =>
  (['light', 'dark'] as const).map((scheme) => ({ id: theme.id, scheme, vars: getGdsVibeThemeCssVariables(theme.id, scheme) })),
);

describe('tone contrast across every preset and scheme', () => {
  const fills = [
    ...Object.entries(gdsTonePaint).flatMap(([tone, paint]) => [
      { name: `${tone} filled`, bg: paint.solid.bg, fg: paint.solid.fg },
      { name: `${tone} light`, bg: paint.soft.bg, fg: paint.soft.fg },
    ]),
    { name: 'badge primary solid', bg: 'var(--gds-brand-primary)', fg: 'var(--gds-brand-primary-fg)' },
    { name: 'badge primary soft', bg: 'var(--gds-badge-soft-primary)', fg: 'var(--gds-badge-soft-primary-fg)' },
    { name: 'badge info soft', bg: 'var(--gds-badge-soft-info)', fg: 'var(--gds-badge-soft-info-fg)' },
  ];

  it('mixes toned text at the exported share', () => {
    expect(gdsTonePaint.danger.text).toContain(`${GDS_TONE_TEXT_MIX}%`);
  });

  it('holds 4.5:1 on every filled and tinted fill', () => {
    const failures: string[] = [];
    for (const { id, scheme, vars } of lanes) {
      const card = vars['--gds-bg-card'];
      for (const fill of fills) {
        const bg = resolveColor(fill.bg, vars, card);
        const ratio = getGdsExactContrastRatio(resolveColor(fill.fg, vars, bg), bg);
        if (ratio === null || ratio < 4.5) failures.push(`${id} ${scheme} ${fill.name} ${ratio}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('holds 4.5:1 for toned text on page, card and raised surfaces', () => {
    const failures: string[] = [];
    for (const { id, scheme, vars } of lanes) {
      for (const [tone, paint] of Object.entries(gdsTonePaint)) {
        for (const name of ['--gds-bg-page', '--gds-bg-card', '--gds-bg-raised']) {
          const surface = vars[name];
          const ratio = getGdsExactContrastRatio(resolveColor(paint.text, vars, surface), surface);
          if (ratio === null || ratio < 4.5) failures.push(`${id} ${scheme} ${tone} on ${name} ${ratio}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
