import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runComplianceCheck } from './index.js';

const fixtures = [];
afterAll(() => fixtures.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function scan(source, compliance) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-imports-'));
  fixtures.push(dir);
  writeFileSync(join(dir, 'gds-adoption.json'), JSON.stringify({ productArchetype: 'public', compliance }));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/A.tsx'), source);
  return runComplianceCheck({ manifestPath: join(dir, 'gds-adoption.json') }).findings
    .filter((finding) => !finding.rule.startsWith('manifest.'));
}

const identity = { identityProviderBranding: { approvedProviders: ['google', 'facebook'] } };
const padding = `\n${'const pad = 1;\n'.repeat(12)}`;
const mantineButton = "import { Button } from '@mantine/core';";
const multiLine = "import {\n  Badge,\n  Button,\n  Card,\n} from '@mantine/core';";
const identityFindings = (source, policy = identity) => scan(source, policy)
  .filter((finding) => finding.rule === 'identity.provider.custom-controls.warn');
const surfaceRules = (source) => scan(source, { strictMode: true })
  .map((finding) => finding.rule)
  .filter((rule) => /^strict\.(shell|action|listing|media|reporting|access)\./.test(rule));
const authPage = (imports, body = '<AuthShell title="Continue with Google" />') =>
  `${imports}${padding}export function LoginPage() { return ${body}; }`;

describe('identity warning matches the button element (#777)', () => {
  it.each([
    ['adjacent', `${mantineButton}\nexport const A = () => <Button>Link Google</Button>;`],
    ['padded', `${mantineButton}${padding}export const A = () => <Button>Link Google</Button>;`],
    ['multi-line import', `${multiLine}${padding}export const A = () => <Button>Link Google</Button>;`],
    ['expression branches', `${mantineButton}\nexport const A = ({ p }) => <Button>{p === 'facebook' ? 'Facebook' : 'Google'}</Button>;`],
    ['aria-label', `${mantineButton}\nexport const A = () => <Button aria-label="Google" />;`],
    ['label prop', `${mantineButton}\nexport const A = () => <Button label="Google" />;`],
    ['namespace import', "import * as M from '@mantine/core';\nexport const A = () => <M.Button>Link Google</M.Button>;"],
  ])('warns: %s', (_name, source) => {
    expect(identityFindings(source)).toHaveLength(1);
  });

  it('reports the line of each element', () => {
    const source = `${mantineButton}\nexport const A = () => <>\n  <Button>Link Google</Button>\n  <Button>Save</Button>\n  <Button>Link Facebook</Button>\n</>;`;
    expect(identityFindings(source).map((finding) => finding.file)).toEqual(['src/A.tsx:3', 'src/A.tsx:5']);
  });

  it('matches an approved provider outside the built-in list', () => {
    const source = `${mantineButton}\nexport const A = () => <Button>Link Okta</Button>;`;
    expect(identityFindings(source, { identityProviderBranding: { approvedProviders: ['okta'] } })).toHaveLength(1);
  });

  it.each([
    ['provider word outside the button', `${mantineButton}\nexport const A = () => <><input name="email" />8.3.x<Button>Save</Button></>;`],
    ['translated label', `${mantineButton}\nexport const A = () => <Button>{t('linkGoogle')}</Button>;`],
    ['generic label', `${mantineButton}\nexport const A = () => <Card title="Google"><Button>Unlink</Button></Card>;`],
    ['email action with email approved', `${mantineButton}\nexport const A = () => <Button>Resend email</Button>;`],
    ['type-only import', "import type { ButtonProps as Button } from '@mantine/core';\nexport const A = () => <Button>Google</Button>;"],
  ])('stays quiet: %s', (_name, source) => {
    expect(identityFindings(source, { identityProviderBranding: { approvedProviders: ['google', 'email'] } })).toEqual([]);
  });
});

describe('strict surface rules read parsed imports (#777)', () => {
  it.each([
    '@sovereignsquad/gds-core',
    '@sovereignsquad/gds',
    '@sovereignsquad/gds-core/client',
    '@sovereignsquad/gds/client',
    '@sovereignsquad/gds/server',
  ])('exempts AuthShell from %s wherever it is used', (specifier) => {
    expect(surfaceRules(authPage(`import { AuthShell } from '${specifier}';`))).toEqual([]);
  });

  it('matches the imported name through aliases and namespaces', () => {
    expect(surfaceRules(authPage("import { AuthShell as Shell } from '@sovereignsquad/gds';", '<Shell title="Continue with Google" />'))).toEqual([]);
    expect(surfaceRules(authPage("import * as Gds from '@sovereignsquad/gds/client';", '<Gds.AuthShell title="Continue with Google" />'))).toEqual([]);
  });

  it.each([
    "import type { AuthShell } from '@sovereignsquad/gds-core';",
    "import { AuthShell } from '@sovereignsquad/gds-core/map';",
    `const sample = "import { AuthShell } from '@sovereignsquad/gds';";`,
  ])('gives no exemption for %s', (imports) => {
    expect(surfaceRules(authPage(imports))).toEqual(['strict.access.local-auth-wrapper']);
  });

  it('does not report the GDS AppShell beside a Mantine import', () => {
    expect(surfaceRules(`${mantineButton}\nimport { AppShell } from '@sovereignsquad/gds';\nexport const A = () => <AppShell />;`)).toEqual([]);
  });

  it('reports an aliased Mantine AppShell', () => {
    expect(surfaceRules("import { AppShell as Frame } from '@mantine/core';\nexport const A = () => <Frame />;")).toEqual(['strict.shell.mantine-app-shell']);
  });

  it('exempts a CtaBar when ActionBar is imported or re-exported from the umbrella', () => {
    const wrapper = 'export function CtaBar() { return <Button />; }';
    expect(surfaceRules(`${mantineButton}\nimport { ActionBar } from '@sovereignsquad/gds';\n${wrapper}`)).toEqual([]);
    expect(surfaceRules(`${mantineButton}\nexport { ActionBar } from '@sovereignsquad/gds';\n${wrapper}`)).toEqual([]);
  });

  it('reports local Button and Card wrappers far below their imports', () => {
    expect(surfaceRules(`${mantineButton}${padding}export function CtaBar() { return <Button />; }`)).toEqual(['strict.action.legacy-wrapper']);
    expect(surfaceRules(`${multiLine}${padding}export function ProductCard() { return <Card />; }`)).toEqual(['strict.listing.local-card-wrapper']);
  });
});
