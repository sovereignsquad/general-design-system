import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { GDS_ACCENT_NAMES, getGdsThemePresets, getGdsExactContrastRatio, getGdsVibeThemeCssVariables } from '@sovereignsquad/gds-theme';
import { GDS_METER_TRACK_PERCENT, GdsMeter } from './GdsMeter';

describe('GdsMeter (#638)', () => {
  it('renders a real role="meter", not role="progressbar"', () => {
    renderWithGds(<GdsMeter value={72} label="Fit score" />);
    const meter = document.querySelector('[role="meter"]');
    expect(meter).not.toBeNull();
    expect(document.querySelector('[role="progressbar"]')).toBeNull();
  });

  it('announces the real value range via aria-value*, defaulting valuetext to "value of max"', () => {
    renderWithGds(<GdsMeter value={72} min={0} max={100} label="Fit score" />);
    const meter = document.querySelector('[role="meter"]') as HTMLElement;
    expect(meter).toHaveAttribute('aria-label', 'Fit score');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
    expect(meter).toHaveAttribute('aria-valuenow', '72');
    expect(meter).toHaveAttribute('aria-valuetext', '72 of 100');
  });

  it('supports a non-percent range and a custom valueText', () => {
    renderWithGds(<GdsMeter value={3} min={1} max={5} label="Rating" valueText="3 out of 5 stars" />);
    const meter = document.querySelector('[role="meter"]') as HTMLElement;
    expect(meter).toHaveAttribute('aria-valuemin', '1');
    expect(meter).toHaveAttribute('aria-valuemax', '5');
    expect(meter).toHaveAttribute('aria-valuetext', '3 out of 5 stars');
  });

  it('takes a tone from tokens for the fill and the track', () => {
    renderWithGds(<GdsMeter value={40} label="Fit score" tone="ocean" color="red" />);
    const meter = document.querySelector<HTMLElement>('[role="meter"]')!;
    expect(meter.style.getPropertyValue('--progress-section-color')).toBe('var(--gds-accent-ocean-base)');
    expect(meter.parentElement!.style.background).toContain('var(--gds-accent-ocean-base)');
  });

  it('keeps every tone at 3:1 on its track, in both schemes of every preset', () => {
    const channels = (colour: string) => (/^#/.test(colour) ? colour.slice(1).match(/../g)!.map((part) => parseInt(part, 16)) : colour.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    const tokens = ['--gds-brand-primary', '--gds-brand-accent-action', '--gds-state-success', '--gds-state-warning', '--gds-state-danger', '--gds-state-info', ...GDS_ACCENT_NAMES.map((name) => `--gds-accent-${name}-base`)];
    const low: string[] = [];
    for (const { id } of getGdsThemePresets()) {
      for (const scheme of ['light', 'dark'] as const) {
        const variables = getGdsVibeThemeCssVariables(id, scheme);
        for (const token of tokens) {
          const fill = variables[token];
          const [a, b] = [channels(fill), channels(variables['--gds-bg-page'])];
          const share = GDS_METER_TRACK_PERCENT / 100;
          const track = `rgb(${a.map((part, index) => Math.round(part * share + b[index] * (1 - share))).join(', ')})`;
          const ratio = getGdsExactContrastRatio(fill, track);
          if (ratio < 3) low.push(`${id} ${scheme} ${token} ${ratio.toFixed(2)}`);
        }
      }
    }
    expect(low).toEqual([]);
  });
});
