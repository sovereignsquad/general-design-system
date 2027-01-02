import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { renderWithGds } from '../../../test-utils/render';
import { gdsBreakpointByAlias, gdsHeightBreakpointByAlias, gdsLayoutClassQuery } from './breakpoints';
import { useGdsLayoutClass } from './useGdsLayoutClass.client';

function Probe() {
  return <span data-testid="class">{useGdsLayoutClass()}</span>;
}

const original = window.matchMedia;
const listeners = new Set<(event: { matches: boolean }) => void>();

/** Answers width, height and orientation queries for a viewport in px at a 16px default font. */
function viewport(width: number, height: number) {
  const test = (feature: string) => {
    const [, name, value] = /\((min-width|min-height|orientation): ([^)]+)\)/.exec(feature) ?? [];
    if (name === 'orientation') return value === (width >= height ? 'landscape' : 'portrait');
    return (name === 'min-width' ? width : height) / 16 >= parseFloat(value);
  };
  window.matchMedia = ((query: string) => ({
    get matches() { return query.split(', ').some((branch) => branch.split(' and ').every(test)); },
    media: query,
    addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = original;
  listeners.clear();
});

describe('useGdsLayoutClass', () => {
  it.each([
    [320, 568, 'stack', 'small phone upright'],
    [390, 844, 'stack', 'phone upright'],
    [440, 956, 'stack', 'large phone upright'],
    [412, 380, 'stack', 'phone upright with its keyboard open'],
    [568, 320, 'split', 'small phone sideways'],
    [667, 375, 'split', 'phone sideways'],
    [844, 390, 'split', 'phone sideways'],
    [1040, 480, 'split', 'large phone sideways at its smallest text'],
    [744, 1133, 'split', 'small tablet upright'],
    [820, 1180, 'split', 'tablet upright'],
    [1024, 1366, 'split', 'large tablet upright'],
    [1024, 768, 'full', 'tablet sideways'],
    [1180, 820, 'full', 'tablet sideways'],
    [1200, 1920, 'full', 'upright monitor'],
    [1440, 480, 'full', 'low desktop window'],
    [1440, 900, 'full', 'desktop'],
  ])('reads %sx%s as %s (%s)', (width, height, expected) => {
    viewport(width as number, height as number);
    renderWithGds(<Probe />);
    expect(screen.getByTestId('class').textContent).toBe(expected);
  });

  it('follows the device when it turns', () => {
    viewport(390, 844);
    renderWithGds(<Probe />);
    act(() => {
      viewport(844, 390);
      listeners.forEach((listener) => listener({ matches: false }));
    });
    expect(screen.getByTestId('class').textContent).toBe('split');
  });

  it('is stack on the server', () => {
    viewport(1440, 900);
    expect(renderToString(<Probe />)).toContain('stack');
  });

  it('uses the named breakpoints', () => {
    expect(gdsLayoutClassQuery.split).toContain(`(min-width: ${gdsBreakpointByAlias.xs})`);
    expect(gdsLayoutClassQuery.full).toContain(`(min-width: ${gdsBreakpointByAlias.lg})`);
    expect(gdsLayoutClassQuery.full).toContain(`(min-width: ${gdsBreakpointByAlias.md}) and (orientation: landscape)`);
    expect(parseFloat(gdsHeightBreakpointByAlias.short)).toBeLessThan(31.26);
  });

  it('switches styles.css at the same boundaries', () => {
    const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');
    const block = css.slice(css.indexOf('/* gds:layout-class:start */'), css.indexOf('/* gds:layout-class:end */'));
    const queries = [...block.matchAll(/@media ([^{]+) \{/g)].map(([, query]) => query);
    const { split, full } = gdsLayoutClassQuery;
    const not = [split, full].flatMap((query) => query.split(', ')).map((branch) => `not all and ${branch}`);
    // GdsEntryLayout takes wider padding from the height at which `full` starts, and on a touch screen tighter gaps below it.
    const [tall, height] = full.match(/\(min-height: ([\d.]+)em\)/)!;
    const short = `(pointer: coarse) and (max-height: ${(Number(height) - 0.01).toFixed(2)}em)`;
    expect(queries.length).toBeGreaterThan(4);
    expect(new Set(queries)).toEqual(new Set([split, full, ...not, '(forced-colors: none)', '(forced-colors: active)', tall, short]));
  });
});
