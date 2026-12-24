import { describe, expect, it } from 'vitest';

import { findStylesheetPairingFailures, findUnreleasedImportFailures } from './lib/stylesheet-imports.mjs';

const umbrella = "import '@sovereignsquad/gds/styles.css';\nimport { GdsProvider } from '@sovereignsquad/gds/client';\n";
const split = "import '@sovereignsquad/gds-theme/styles.css';\nimport { GdsProvider } from '@sovereignsquad/gds-theme/client';\n";
const mixed = "import '@sovereignsquad/gds-theme/styles.css';\nimport { GdsProvider } from '@sovereignsquad/gds/client';\n";
const fence = (code) => `\`\`\`tsx\n${code}\`\`\`\n`;

describe('stylesheet import pairing', () => {
  it('accepts the umbrella and split-package paths side by side', () => {
    expect(findStylesheetPairingFailures('a.md', fence(umbrella) + fence(split))).toEqual([]);
    expect(findStylesheetPairingFailures('a.tsx', `const a = \`${umbrella}\`;\nconst b = \`${split}\`;`)).toEqual([]);
  });

  it('fails an umbrella snippet that imports the gds-theme sheet', () => {
    expect(findStylesheetPairingFailures('a.md', fence(mixed))).toHaveLength(1);
    expect(findStylesheetPairingFailures('a.tsx', `const a = \`${mixed}\`;`)).toHaveLength(1);
    expect(findStylesheetPairingFailures('main.tsx.template', mixed)).toHaveLength(1);
  });

  it('fails a bare or inline gds-theme import', () => {
    expect(findStylesheetPairingFailures('a.md', "Run `import '@sovereignsquad/gds-theme/dates.css'` once.")).toHaveLength(1);
    expect(findStylesheetPairingFailures('a.md', fence("import '@sovereignsquad/gds-theme/styles.css';\n"))).toHaveLength(1);
  });
});

describe('umbrella imports the documented release lacks', () => {
  it('fails an unflagged import until a later release', () => {
    expect(findUnreleasedImportFailures('a.md', fence(umbrella), '7.4.1')).toHaveLength(1);
    expect(findUnreleasedImportFailures('a.md', fence(`// 7.4.1 lacks this export.\n${umbrella}`), '7.4.1')).toEqual([]);
    expect(findUnreleasedImportFailures('a.md', fence(umbrella), '7.5.0')).toEqual([]);
  });
});
