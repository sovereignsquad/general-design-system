import { describe, expect, it } from 'vitest';
import { GDS_ENTRY_SPECIFIER, parseImports } from './import-parser.js';

const read = (source) => parseImports(source);

describe('parseImports (#777)', () => {
  it('reads single-line and multi-line named imports with aliases', () => {
    expect(read("import { Button } from '@mantine/core';")[0].named).toEqual([{ imported: 'Button', local: 'Button' }]);
    expect(read("import {\n  Badge,\n  AuthShell as Shell,\n} from '@sovereignsquad/gds';")[0]).toMatchObject({
      specifier: '@sovereignsquad/gds',
      named: [{ imported: 'Badge', local: 'Badge' }, { imported: 'AuthShell', local: 'Shell' }],
    });
  });

  it('reads default, mixed, namespace and side-effect imports', () => {
    expect(read("import React, { useState } from 'react';")[0]).toMatchObject({ defaultBinding: 'React', named: [{ imported: 'useState', local: 'useState' }] });
    expect(read("import * as Gds from '@sovereignsquad/gds/client';")[0]).toMatchObject({ namespaceBinding: 'Gds' });
    expect(read("import '@sovereignsquad/gds-theme/styles.css';")[0]).toMatchObject({ specifier: '@sovereignsquad/gds-theme/styles.css', named: [] });
  });

  it('marks type-only declarations and drops type-only specifiers', () => {
    expect(read("import type { AuthShellProps } from '@sovereignsquad/gds-core';")[0].typeOnly).toBe(true);
    expect(read("import { type AuthShellProps, AuthShell } from 'a';")[0].named).toEqual([{ imported: 'AuthShell', local: 'AuthShell' }]);
    expect(read("import type from 'a';")[0]).toMatchObject({ defaultBinding: 'type', typeOnly: false });
  });

  it('reads re-exports', () => {
    expect(read("export { ActionBar } from '@sovereignsquad/gds';")[0]).toMatchObject({ reExport: true, named: [{ imported: 'ActionBar', local: 'ActionBar' }] });
    expect(read("export * from 'a';")[0]).toMatchObject({ specifier: 'a', reExport: true });
    expect(read('export const a = { from: 1 };')).toEqual([]);
  });

  it('ignores import text in strings, template literals and comments', () => {
    const source = `const a = "import { AuthShell } from '@sovereignsquad/gds';";
const b = \`import { Card } from '@mantine/core';\`;
// import { Button } from '@mantine/core';
/* import { Box } from '@mantine/core'; */`;
    expect(read(source)).toEqual([]);
  });

  it('parses CRLF source with a byte order mark', () => {
    expect(read("\uFEFFimport {\r\n  Button,\r\n} from '@mantine/core';\r\n")[0].named).toEqual([{ imported: 'Button', local: 'Button' }]);
  });

  it('accepts exactly the root, client and server entries of both GDS packages', () => {
    for (const specifier of ['gds', 'gds-core', 'gds/client', 'gds/server', 'gds-core/client', 'gds-core/server']) {
      expect(GDS_ENTRY_SPECIFIER.test(`@sovereignsquad/${specifier}`)).toBe(true);
    }
    for (const specifier of ['gds-core/map', 'gds-core/rich-text-editor', 'gds-theme', 'gds-admin']) {
      expect(GDS_ENTRY_SPECIFIER.test(`@sovereignsquad/${specifier}`)).toBe(false);
    }
  });
});
