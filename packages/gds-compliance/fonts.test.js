import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findFontsInMarkup, findFontsInScript } from './fonts.js';
import { GOOGLE_FONT_FAMILIES, isGoogleFont, leadingOtherFont } from './generated-google-fonts.js';
import { runComplianceCheck } from './index.js';

const script = (source) => findFontsInScript(source).map(({ kind, name }) => `${kind}:${name}`);
const markup = (source) => findFontsInMarkup(source).map(({ kind, name }) => `${kind}:${name}`);

describe('Google font names', () => {
  it('knows the families, whatever the case or the package suffix', () => {
    expect(GOOGLE_FONT_FAMILIES.length).toBeGreaterThan(1500);
    for (const name of ['Inter', 'open sans', 'Lora Variable', 'Inter Fallback', 'Noto Sans SC']) expect(isGoogleFont(name), name).toBe(true);
    for (const name of ['Arial', 'Georgia', 'system-ui', 'Helvetica Neue', 'Garet']) expect(isGoogleFont(name), name).toBe(false);
  });

  it('judges only the family that leads', () => {
    expect(leadingOtherFont('"Open Sans", Arial, sans-serif')).toBeNull();
    expect(leadingOtherFont('Arial, "Open Sans"')).toBe('Arial');
    expect(leadingOtherFont("'Helvetica Neue' !important")).toBe('Helvetica Neue');
    for (const value of ['var(--font-brand, Arial)', '${font}, serif', 'inherit', '']) expect(leadingOtherFont(value), value).toBeNull();
  });
});

describe('fonts in scripts', () => {
  it('reports a theme, style or prop led by another font', () => {
    expect(script("const theme = { fontFamily: 'system-ui, sans-serif', headings: { fontFamily: '\"Garet\", Inter' } };")).toEqual(['other-font:system-ui', 'other-font:Garet']);
    expect(script('<Text ff="Georgia" style={{ fontFamily: dark ? "Inter" : "Arial" }} />')).toEqual(['other-font:Georgia', 'other-font:Arial']);
    expect(script("createBrandTheme({ roles, fonts: { display: 'Bogart', body: 'Lora' } }); createGdsFontStack('Garet');")).toEqual(['other-font:Bogart', 'other-font:Garet']);
    expect(script("const css = `h1 { font-family: Georgia, serif } p { font: 600 14px/1.4 Verdana }`;")).toEqual(['other-font:Georgia', 'other-font:Verdana']);
  });

  it('accepts Google fonts, variables, theme values and unrelated keys', () => {
    expect(script(`const theme = { fontFamily: 'Lora, Georgia, serif', fontFamilyMonospace: 'var(--gds-font-family-mono)' };
      const x = <Text ff="monospace" style={{ display: 'flex', fontFamily: 'inherit', fontFamily: 'Inter, ' + 'Arial' }} />;
      const css = \`p { font-family: \${brand}, Arial; font: inherit }\`; // fontFamily: 'Arial'`)).toEqual([]);
  });

  it('reports a request to a Google server and a read of a lane URL', () => {
    expect(script("const href = 'https://fonts.googleapis.com/css2?family=Inter';\nlink.href = lane.cssImportUrl;")).toEqual(['google-request:fonts.googleapis.com', 'google-request:cssImportUrl']);
  });
});

describe('fonts in stylesheets and pages', () => {
  it('reports stacks and requests, not the name of an @font-face', () => {
    expect(markup(`@import url('https://fonts.googleapis.com/css2?family=Inter');
      @font-face { font-family: "House Sans"; src: url(house.woff2) }
      body { font-family: "House Sans", sans-serif } /* font-family: Arial */
      code { font-family: "Fira Code", monospace }`)).toEqual(['google-request:fonts.googleapis.com', 'other-font:House Sans']);
    expect(markup('<!-- fonts.gstatic.com --><link rel="preconnect" href="https://fonts.gstatic.com"><p style="font-family:Arial">x</p>')).toEqual(['google-request:fonts.gstatic.com', 'other-font:Arial']);
  });
});

describe('font findings of a repository', () => {
  let root;
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('are warnings with a location', () => {
    root = mkdtempSync(join(tmpdir(), 'gds-fonts-'));
    const files = {
      'gds-adoption.json': JSON.stringify({ projectName: 'Example', productArchetype: 'admin', gdsVersion: '7.0.0', packages: [], migrationStatus: 'in-progress', supportedEntryPoints: [], approvedExceptions: [], localAdapters: [], lastReviewedAt: '2026-01-01' }),
      'src/theme.ts': "export const theme = {\n  fontFamily: 'system-ui, sans-serif',\n};\n",
      'index.html': '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">',
    };
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    const findings = runComplianceCheck({ manifestPath: join(root, 'gds-adoption.json') }).findings.filter(({ rule }) => rule.startsWith('font.'));
    expect(findings).toEqual([
      expect.objectContaining({ rule: 'font.not-google', severity: 'warn', file: 'src/theme.ts:2:15' }),
      expect.objectContaining({ rule: 'font.google-request', severity: 'warn', file: 'index.html:1:21' }),
    ]);
  });
});
