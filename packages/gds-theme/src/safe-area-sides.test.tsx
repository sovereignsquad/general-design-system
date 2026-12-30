import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GdsProvider } from './GdsProvider';

const root = document.documentElement;
const mark = () => root.getAttribute('data-gds-safe-area-camera');
type Turned = { orientation?: number };

function phone(orientation: number | undefined, left: string, right: string) {
  if (orientation === undefined) delete (window as Turned).orientation;
  else (window as Turned).orientation = orientation;
  root.style.setProperty('--gds-safe-area-inset-left', left);
  root.style.setProperty('--gds-safe-area-inset-right', right);
}

afterEach(() => {
  vi.useRealTimers();
  delete (window as Turned).orientation;
  Reflect.deleteProperty(window.screen, 'orientation');
  root.removeAttribute('style');
});

const app = (sides?: 'both' | 'camera') => <GdsProvider safeAreaSides={sides}>Page</GdsProvider>;

describe('safeAreaSides (#1304)', () => {
  it.each([undefined, 'both'] as const)('marks nothing with %s', (sides) => {
    phone(90, '59px', '59px');
    render(app(sides));
    expect(mark()).toBeNull();
  });

  it('marks the side of the camera, follows a turn, and cleans up', () => {
    phone(90, '59px', '59px');
    const { unmount } = render(app('camera'));
    expect(mark()).toBe('left');
    phone(-90, '59px', '59px');
    act(() => { window.dispatchEvent(new Event('orientationchange')); });
    expect(mark()).toBe('right');
    phone(0, '0px', '0px');
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(mark()).toBeNull();
    phone(90, '59px', '59px');
    act(() => { window.dispatchEvent(new Event('resize')); });
    unmount();
    expect(mark()).toBeNull();
  });

  it('picks up insets that arrive after the turn', () => {
    vi.useFakeTimers();
    phone(90, '0px', '0px');
    render(app('camera'));
    expect(mark()).toBeNull();
    phone(90, '59px', '59px');
    act(() => { vi.advanceTimersByTime(500); });
    expect(mark()).toBe('left');
  });

  it('leaves insets alone that already name one side', () => {
    phone(90, '59px', '0px');
    render(app('camera'));
    expect(mark()).toBeNull();
  });

  it('prefers window.orientation and falls back to the screen angle', () => {
    Object.defineProperty(window.screen, 'orientation', { configurable: true, value: { angle: 270 } });
    phone(90, '59px', '59px');
    const { unmount } = render(app('camera'));
    expect(mark()).toBe('left');
    unmount();
    phone(undefined, '59px', '59px');
    render(app('camera'));
    expect(mark()).toBe('right');
  });
});
