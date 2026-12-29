import { readFileSync } from 'node:fs';
import { GDS_CONTAINER_SIZES } from '@sovereignsquad/gds-theme';
import { describe, expect, it } from 'vitest';

describe('Container widths', () => {
  it('sets every Mantine container size from its token', () => {
    const rule = /^\.mantine-Container-root \{\n([^}]*)\}/m.exec(readFileSync('packages/gds-theme/styles.css', 'utf8'))?.[1] ?? '';
    for (const size of GDS_CONTAINER_SIZES) expect(rule).toContain(`--container-size-${size}: var(--gds-layout-container-width-${size});`);
  });
});
