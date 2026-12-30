'use client';

import { useContext, useId, useMemo, type ReactNode } from 'react';
import { MantineContext } from '@mantine/core';

/**
 * Keeps the size variables of a page shell on this element. Mantine writes them on `:root`, where a
 * shell inside a preview and the shell of the page around it overwrite each other.
 */
export function ShellVariableScope({ children }: { children: ReactNode }) {
  const id = `gds-shell-scope-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const context = useContext(MantineContext);
  const scoped = useMemo(() => context && { ...context, cssVariablesSelector: `#${id}` }, [context, id]);
  return (
    <MantineContext.Provider value={scoped}>
      <div id={id} data-gds-shell-scope="">{children}</div>
    </MantineContext.Provider>
  );
}
