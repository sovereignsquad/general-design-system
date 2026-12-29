import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { renderWithGds } from '../../../test-utils/render';
import { gdsHeightBreakpointByAlias } from './breakpoints';
import { useGdsViewportHeight } from './useGdsViewportHeight.client';

function Probe() {
  return <span data-testid="height">{useGdsViewportHeight()}</span>;
}

const original = window.matchMedia;
function viewport(heightEm: number) {
  window.matchMedia = ((query: string) => {
    const [, edge, value] = /\((min|max)-height: ([\d.]+)em\)/.exec(query) ?? [];
    const matches = edge === 'max' ? heightEm <= Number(value) : edge === 'min' ? heightEm >= Number(value) : false;
    return { matches, media: query, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} };
  }) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = original;
});

describe('useGdsViewportHeight', () => {
  it('has the two boundaries', () => {
    expect(gdsHeightBreakpointByAlias).toEqual({ short: '31.25em', tall: '50em' });
  });

  it.each([
    [24, 'short'],
    [31.25, 'short'],
    [40, 'regular'],
    [50, 'tall'],
    [70, 'tall'],
  ])('reads a %sem viewport as %s', (height, expected) => {
    viewport(height as number);
    renderWithGds(<Probe />);
    expect(screen.getByTestId('height').textContent).toBe(expected);
  });

  it('is regular on the server', () => {
    viewport(24);
    expect(renderToString(<Probe />)).toContain('regular');
  });
});
