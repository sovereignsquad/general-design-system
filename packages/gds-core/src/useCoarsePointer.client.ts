'use client';

import { useMediaQuery } from '@mantine/hooks';

/** True where the primary pointer is a finger: Return there types a new line, since it has no Shift. */
export function useCoarsePointer() {
  return useMediaQuery('(pointer: coarse)') === true;
}
