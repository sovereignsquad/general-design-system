import { vi } from 'vitest';

/** Makes `(pointer: <kind>)` match; restore with `vi.restoreAllMocks()`. */
export function mockPointer(kind: 'coarse' | 'fine') {
  const original = window.matchMedia;
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ ...original(query), matches: query === `(pointer: ${kind})` }));
}
