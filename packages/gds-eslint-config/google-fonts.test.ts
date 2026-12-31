import { describe, expect, it } from 'vitest';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { createGdsConfig } from './index.js';

function lint(code: string, options: Record<string, unknown> = { googleFonts: true }) {
  return new Linter().verify(
    code,
    [
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser as never, parserOptions: { ecmaFeatures: { jsx: true } } } },
      ...(createGdsConfig(options) as never[]),
    ],
    { filename: 'src/View.tsx' },
  ).filter((message) => message.ruleId === 'gds/google-fonts').map((message) => /"([^"]+)"/.exec(message.message)?.[1]);
}

describe('gds/google-fonts', () => {
  it.each([
    ["const theme = { fontFamily: 'system-ui, sans-serif' };", ['system-ui']],
    ['const a = <Text ff="Georgia" />;', ['Georgia']],
    ["const a = <Box style={{ fontFamily: open ? 'Inter' : 'Arial' }} />;", ['Arial']],
    ["createBrandTheme({ roles, fonts: { display: 'Bogart', body: 'Lora' } });", ['Bogart']],
    ["createGdsFontStack('Garet');", ['Garet']],
    ["node.style.fontFamily = 'Verdana';", ['Verdana']],
    ['const css = `h1 { font-family: Georgia, serif }`;', ['Georgia']],
    ["const href = 'https://fonts.googleapis.com/css2?family=Inter';", ['fonts.googleapis.com']],
    ['link.href = lane.cssImportUrl;', ['cssImportUrl']],
  ])('reports %s', (code, names) => {
    expect(lint(code)).toEqual(names);
  });

  it.each([
    "const theme = { fontFamily: 'Lora, Georgia, serif' };",
    "const theme = { fontFamilyMonospace: 'var(--gds-font-family-mono)' };",
    'const a = <Text ff="monospace" style={{ display: "flex", fontFamily: "inherit" }} />;',
    'const theme = { fontFamily: `${brand}, Arial` };',
    "createGdsFontStack('Playfair Display', 'serif');",
  ])('accepts %s', (code) => {
    expect(lint(code)).toEqual([]);
  });

  it('is off until it is asked for', () => {
    expect(lint("const theme = { fontFamily: 'Arial' };", {})).toEqual([]);
  });
});
