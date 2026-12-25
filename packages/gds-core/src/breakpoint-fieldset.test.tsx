import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, screen } from '@testing-library/react';
import { MantineProvider, createTheme } from '@mantine/core';
import type { ReactNode } from 'react';
import { renderWithGds } from '../../../test-utils/render';
import { Fieldset } from './GdsPrimitives';
import { useGdsBreakpoint } from './useGdsBreakpoint.client';

const original = window.matchMedia;
afterEach(() => { window.matchMedia = original; });

/** A viewport `width` em wide, answering `min-width` queries. */
function viewport(width: number) {
  window.matchMedia = ((query: string) => ({
    ...original(query),
    matches: width >= Number(/min-width:\s*([\d.]+)em/.exec(query)?.[1] ?? Infinity),
  })) as typeof window.matchMedia;
}

const themed = (breakpoints: Record<string, string>) => function Themed({ children }: { children: ReactNode }) {
  return <MantineProvider theme={createTheme({ breakpoints })}>{children}</MantineProvider>;
};

describe('useGdsBreakpoint', () => {
  it('reports whether the viewport reaches the theme breakpoint', () => {
    viewport(62);
    const wrapper = themed({});
    expect(renderHook(() => useGdsBreakpoint('md'), { wrapper }).result.current).toBe(true);
    expect(renderHook(() => useGdsBreakpoint('lg'), { wrapper }).result.current).toBe(false);
  });

  it('follows a theme that moves the breakpoint', () => {
    viewport(62);
    const { result } = renderHook(() => useGdsBreakpoint('md'), { wrapper: themed({ md: '70em' }) });
    expect(result.current).toBe(false);
  });
});

describe('Fieldset', () => {
  it('groups its controls under the legend and disables them together', () => {
    renderWithGds(<Fieldset legend="Delivery" disabled><input aria-label="Street" /></Fieldset>);
    expect(screen.getByRole('group', { name: 'Delivery' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Street' })).toBeDisabled();
  });
});
