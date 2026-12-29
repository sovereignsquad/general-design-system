'use client';

import { useGdsPointer } from './useGdsPointer.client';

/** True where the primary pointer is a finger: Return there types a new line, since it has no Shift. */
export function useCoarsePointer() {
  return useGdsPointer() === 'coarse';
}
