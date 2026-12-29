import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { useGdsOrientation } from './useGdsOrientation.client';
import { useGdsPointer } from './useGdsPointer.client';

const original = window.matchMedia;
let listeners: ((event: { matches: boolean }) => void)[] = [];
function matching(query: string | null) {
  listeners = [];
  window.matchMedia = ((asked: string) => ({
    matches: asked === query,
    media: asked,
    addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.push(listener),
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
afterEach(() => {
  window.matchMedia = original;
});

describe('useGdsPointer', () => {
  it('reads the primary pointer', () => {
    matching('(pointer: coarse)');
    expect(renderHook(() => useGdsPointer()).result.current).toBe('coarse');
    matching(null);
    expect(renderHook(() => useGdsPointer()).result.current).toBe('fine');
  });

  it('is fine on the server', () => {
    matching('(pointer: coarse)');
    function Probe() { return <>{useGdsPointer()}</>; }
    expect(renderToString(<Probe />)).toBe('fine');
  });
});

describe('useGdsOrientation', () => {
  it('follows the device when it turns', () => {
    matching(null);
    const { result } = renderHook(() => useGdsOrientation());
    expect(result.current).toBe('portrait');
    act(() => listeners.forEach((listener) => listener({ matches: true })));
    expect(result.current).toBe('landscape');
  });

  it('is portrait on the server', () => {
    matching('(orientation: landscape)');
    function Probe() { return <>{useGdsOrientation()}</>; }
    expect(renderToString(<Probe />)).toBe('portrait');
  });
});
