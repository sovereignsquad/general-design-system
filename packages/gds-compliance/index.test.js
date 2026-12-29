import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { createAdoptionReport, formatAdoptionReport, formatReport, runComplianceCheck } from './index.js';

const tempDirs = [];

function createFixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'gds-compliance-'));
  tempDirs.push(dir);

  for (const [relativePath, content] of Object.entries(files)) {
    const parts = relativePath.split('/');
    const fileName = parts.pop();
    const folder = join(dir, ...parts);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, fileName), content);
  }

  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('@sovereignsquad/gds-compliance rules', () => {
  it('flags local shell adapters and Mantine AppShell wrappers', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'admin',
        requiredContracts: ['DiscoveryShell'],
        localAdapters: [{ contract: 'LocalShell', path: 'src/ui/LocalShell.tsx', status: 'active' }],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-27',
        compliance: {
          approvedShellPrimitives: ['DiscoveryShell'],
        },
      }, null, 2),
      'src/ui/LocalShell.tsx': `
        import { AppShell as MantineAppShell } from '@mantine/core';
        export function LocalShell() {
          return <MantineAppShell />;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);

    expect(rules).toContain('strict.shell.local-adapter');
    expect(rules).toContain('strict.shell.mantine-app-shell');
    expect(rules).toContain('strict.import.mantine-core');
  });

  it('flags consumer imports, raw controls, browser dialogs, raw tables and hand-written styles', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '3.2.0',
        productArchetype: 'admin',
        requiredContracts: ['AdminTextInput', 'AdminDataTable', 'GdsIcon'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'partial',
        owner: 'platform-ui',
        lastReviewedAt: '2026-06-06',
        compliance: {},
      }, null, 2),
      'src/AdminPage.tsx': `
        import { Button } from '@mantine/core';
        import { IconTrash } from '@tabler/icons-react';
        export function AdminPage() {
          window.confirm('Delete?');
          return <div style={{ color: 'red', backgroundColor: '#123456', borderRadius: 12 }}><button>Delete</button><table><tbody><tr><td>1</td></tr></tbody></table></div>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);

    expect(rules).toContain('strict.import.mantine-core');
    expect(rules).toContain('strict.import.tabler-icons');
    expect(rules).toContain('strict.raw-control');
    expect(rules).toContain('strict.browser-dialog');
    expect(rules).toContain('strict.raw-table');
    expect(rules).toContain('strict.inline-style');
    expect(rules).toContain('strict.raw-color');
    expect(rules).toContain('strict.raw-value');
    expect(report.findings.find((finding) => finding.rule === 'strict.inline-style')?.message).toContain('GdsSafeBox');
  });

  it('flags local card, upload, reporting, and auth wrappers', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'hybrid',
        requiredContracts: ['ListingCard', 'MediaField', 'ReportingSection', 'AuthShell'],
        localAdapters: [
          { contract: 'EventCard', path: 'src/EventCard.tsx', status: 'active' },
          { contract: 'AssetUpload', path: 'src/AssetUpload.tsx', status: 'active' },
          { contract: 'RevenueChart', path: 'src/RevenueChart.tsx', status: 'active' },
          { contract: 'SocialLogin', path: 'src/SocialLogin.tsx', status: 'active' },
        ],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-31',
        compliance: {
          approvedListingPrimitives: ['ListingCard'],
          approvedMediaPrimitives: ['MediaField', 'UploadDropzone'],
          approvedReportingPrimitives: ['ReportingSection', 'ChartTokenPanel'],
          approvedAccessPrimitives: ['AuthShell', 'AccessRecoveryPanel'],
        },
      }, null, 2),
      'src/EventCard.tsx': `
        import { Card } from '@mantine/core';
        export function EventCard() { return <Card>Event</Card>; }
      `,
      'src/AssetUpload.tsx': `
        export function AssetUpload() { return <input type="file" />; }
      `,
      'src/RevenueChart.tsx': `
        export function RevenueChart() { return <canvas />; }
      `,
      'src/SocialLogin.tsx': `
        import { Button } from '@mantine/core';
        export function SocialLogin() { return <Button>Continue with Google</Button>; }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);

    expect(rules).toContain('strict.listing.local-adapter');
    expect(rules).toContain('strict.media.local-adapter');
    expect(rules).toContain('strict.reporting.local-adapter');
    expect(rules).toContain('strict.access.local-adapter');
    expect(rules).toContain('strict.listing.local-card-wrapper');
    expect(rules).toContain('strict.media.local-upload-wrapper');
    expect(rules).toContain('strict.reporting.local-chart-wrapper');
    expect(rules).toContain('strict.access.local-auth-wrapper');
  });

  it('flags local admin layout and form wrapper shims', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '3.5.1',
        productArchetype: 'admin',
        requiredContracts: ['AdminCrudForm', 'AdminFormSection', 'AdminFormActions', 'AdminTextInput'],
        localAdapters: [{ contract: 'AdminFormShim', path: 'app/admin/events/new/page.tsx', status: 'active' }],
        approvedExceptions: [],
        migrationStatus: 'partial',
        owner: 'platform-ui',
        lastReviewedAt: '2026-06-07',
        compliance: {
          approvedAdminPrimitives: ['AdminCrudForm', 'AdminFormSection', 'AdminFormActions', 'AdminTextInput'],
        },
      }, null, 2),
      'app/admin/events/new/page.tsx': `
        const Stack = ({ children }) => <div>{children}</div>;
        const TextInput = ({ label }) => <label>{label}<input /></label>;
        export default function NewEventPage() {
          return <Stack><TextInput label="Name" /></Stack>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);

    expect(rules).toContain('strict.admin.local-adapter');
    expect(rules).toContain('strict.admin.local-wrapper');
  });

  it('allows admin pages that consume canonical GDS admin primitives', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '3.5.1',
        productArchetype: 'admin',
        requiredContracts: ['AdminCrudForm', 'AdminFormSection', 'AdminFormActions', 'AdminTextInput'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-06-07',
        compliance: {
          approvedAdminPrimitives: ['AdminCrudForm', 'AdminFormSection', 'AdminFormActions', 'AdminTextInput'],
        },
      }, null, 2),
      'app/admin/events/new/page.tsx': `
        import { AdminCrudForm, AdminFormSection, AdminTextInput } from '@sovereignsquad/gds-admin';
        export default function NewEventPage() {
          return (
            <AdminCrudForm title="Create record">
              <AdminFormSection title="Details">
                <AdminTextInput name="name" label="Name" value="" />
              </AdminFormSection>
            </AdminCrudForm>
          );
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).not.toContain('strict.admin.local-wrapper');
  });

  it('keeps failing admin pages when canonical imports coexist with leftover local shims', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '3.5.1',
        productArchetype: 'admin',
        requiredContracts: ['AdminCrudForm', 'AdminTextInput'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'partial',
        owner: 'platform-ui',
        lastReviewedAt: '2026-06-07',
        compliance: {
          approvedAdminPrimitives: ['AdminCrudForm', 'AdminTextInput'],
        },
      }, null, 2),
      'app/admin/events/new/page.tsx': `
        import { AdminCrudForm, AdminTextInput } from '@sovereignsquad/gds-admin';
        const Stack = ({ children }) => <div>{children}</div>;
        export default function NewEventPage() {
          return <AdminCrudForm><Stack><AdminTextInput name="name" label="Name" value="" /></Stack></AdminCrudForm>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('strict.admin.local-wrapper');
  });

  it('flags direct consumer extendGdsTheme usage in declared theme ownership files', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['GdsProvider'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          approvedThemeLanes: [
            'gdsTheme',
            'gdsDarkPublicTheme',
            'gdsFlatSurfaceTheme',
            'gdsEditorialPublicTheme',
            'createPublicBrandTheme',
          ],
          themeOwnershipPaths: ['src/providers.tsx'],
        },
      }, null, 2),
      'src/providers.tsx': `
        import { GdsProvider, extendGdsTheme } from '@sovereignsquad/gds-theme/client';

        const customTheme = extendGdsTheme({ primaryColor: 'blue' });

        export function Providers({ children }) {
          return <GdsProvider theme={customTheme}>{children}</GdsProvider>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('theme.noncanonical-extend-helper');
    const finding = report.findings.find((item) => item.rule === 'theme.noncanonical-extend-helper');
    expect(finding.message).toContain('src/providers.tsx');
    expect(finding.message).toContain('gdsTheme');
    expect(finding.message).toContain('createPublicBrandTheme');
  });

  it('passes canonical theme ownership when the repo uses approved shipped lanes', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['GdsProvider'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          approvedThemeLanes: [
            'gdsTheme',
            'gdsDarkPublicTheme',
            'gdsFlatSurfaceTheme',
            'gdsEditorialPublicTheme',
            'createPublicBrandTheme',
          ],
          themeOwnershipPaths: ['src/providers.tsx'],
        },
      }, null, 2),
      'src/providers.tsx': `
        import { GdsProvider, createPublicBrandTheme } from '@sovereignsquad/gds-theme/client';

        const theme = createPublicBrandTheme({
          flatSurfaces: true,
          overrides: { primaryColor: 'blue' },
        });

        export function Providers({ children }) {
          return <GdsProvider theme={theme}>{children}</GdsProvider>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((finding) => finding.rule.startsWith('theme.'))).toHaveLength(0);
  });

  it('flags local Mantine theme construction in declared theme ownership files', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['GdsProvider'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          approvedThemeLanes: [
            'gdsTheme',
            'gdsDarkPublicTheme',
            'gdsFlatSurfaceTheme',
            'gdsEditorialPublicTheme',
            'createPublicBrandTheme',
          ],
          themeOwnershipPaths: ['src/theme.ts'],
        },
      }, null, 2),
      'src/theme.ts': `
        import { createTheme } from '@mantine/core';

        export const appTheme = createTheme({
          primaryColor: 'blue',
        });
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('theme.parallel-branding-layer');
    const finding = report.findings.find((item) => item.rule === 'theme.parallel-branding-layer');
    expect(finding.message).toContain('src/theme.ts');
    expect(finding.message).toContain('createPublicBrandTheme(...)');
  });

  it('flags SocialAuthButtons providers that are not in identity branding policy', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['SocialAuthButtons'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google', 'apple', 'github'],
            forbiddenCustomizations: ['variant'],
            minTouchTargetPx: 44,
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `
        import { SocialAuthButtons } from '@sovereignsquad/gds-core';

        export function Auth() {
          return (
            <SocialAuthButtons
              providers={[
                { id: 'google', href: '/auth/google' },
                { id: 'microsoft', href: '/auth/microsoft' },
              ]}
            />
          );
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);
    expect(rules).toContain('identity.provider.unapproved-id');
  });

  it('enforces identity policy for ProviderIdentityButtonGroup provider ids', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['ProviderIdentityButton'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google', 'apple'],
            forbiddenCustomizations: ['size'],
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `
        import { ProviderIdentityButtonGroup } from '@sovereignsquad/gds-core';

        export function Auth() {
          return (
            <ProviderIdentityButtonGroup
              providers={[
                { provider: 'google', href: '/auth/google' },
                { provider: 'microsoft', href: '/auth/microsoft' },
              ]}
            />
          );
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);
    expect(rules).toContain('identity.provider.unapproved-id');
  });

  it('enforces allowed provider identity variants from policy', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['ProviderIdentityButton'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-31',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google'],
            allowedVariants: ['neutral'],
            minTouchTargetPx: 44,
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `
        import { ProviderIdentityButton } from '@sovereignsquad/gds-core';

        export function Auth() {
          return <ProviderIdentityButton provider="google" variant="solid" />;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('identity.provider.disallowed-variant');
  });

  it('flags forbidden SocialAuthButtons customizations from policy', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['SocialAuthButtons'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google'],
            forbiddenCustomizations: ['leftSection', 'size'],
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `
        import { SocialAuthButtons } from '@sovereignsquad/gds-core';

        export function Auth() {
          return (
            <SocialAuthButtons
              providers={[{ id: 'google', leftSection: <span/> }]}
              size="md"
            />
          );
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const rules = report.findings.map((finding) => finding.rule);
    expect(rules).toContain('identity.provider.forbidden-customization');
  });

  it('warns when social auth appears custom-implemented with Mantine buttons', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['SocialAuthButtons'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google'],
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `
        import { Button } from '@mantine/core';

        export function Auth() {
          return <Button>Sign in with Google</Button>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('identity.provider.custom-controls.warn');
  });

  describe('custom provider controls match the control, not the file (#1100)', () => {
    const scan = (source) => {
      const fixture = createFixture({
        'gds-adoption.json': JSON.stringify({
          schemaVersion: 1,
          gdsVersion: '2.6.7',
          productArchetype: 'public',
          requiredContracts: ['SocialAuthButtons'],
          localAdapters: [],
          approvedExceptions: [],
          migrationStatus: 'governed',
          owner: 'platform-ui',
          lastReviewedAt: '2026-05-29',
          compliance: { identityProviderBranding: { approvedProviders: ['google', 'github'] } },
        }, null, 2),
        'src/pages/Page.tsx': source,
      });
      return runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') })
        .findings.map((finding) => finding.rule);
    };

    it('passes an account page with an email field and Unlink buttons', () => {
      expect(scan(`
        import { Button, Badge, TextInput } from '@mantine/core';
        const methods = ['google', 'github', 'email'];
        export function Account({ unlink }) {
          return (
            <>
              <TextInput label="Email" type="email" />
              <Button type="submit">Save profile</Button>
              {methods.map((method) => (
                <div key={method}>
                  <Badge>{method === 'google' ? 'Google' : 'Linked'}</Badge>
                  <Button color="red" onClick={() => unlink(method)} variant="light">Unlink</Button>
                </div>
              ))}
            </>
          );
        }
      `)).not.toContain('identity.provider.custom-controls.warn');
    });

    it.each([
      ['a provider name in the label', `<Button onClick={() => go()}>Continue with Google</Button>`],
      ['an email sign-in label', `<Button>Sign in with email</Button>`],
      ['a provider sign-in href', `<Button component="a" href="/api/auth/github">Continue</Button>`],
      ['a provider signIn() call', `<Button onClick={() => signIn('google')}>Continue</Button>`],
      ['an aria-label on an icon button', `<ActionIcon aria-label="Sign in with GitHub"><svg /></ActionIcon>`],
      ['a brand icon child', `<ActionIcon onClick={go}><IconBrandGoogle /></ActionIcon>`],
    ])('warns on a hand-built Mantine control with %s', (_name, jsx) => {
      expect(scan(`
        import { ActionIcon, Button } from '@mantine/core';
        export function SignIn({ go, signIn }) { return <div>${jsx}</div>; }
      `)).toContain('identity.provider.custom-controls.warn');
    });

    it('does not warn when the provider control is not a Mantine import', () => {
      expect(scan(`
        import { Button } from './local-button';
        export function SignIn() { return <Button>Continue with Google</Button>; }
      `)).not.toContain('identity.provider.custom-controls.warn');
    });
  });

  it('fails invalid identity provider branding variant values', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'public',
        requiredContracts: ['SocialAuthButtons'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-29',
        compliance: {
          identityProviderBranding: {
            approvedProviders: ['google'],
            allowedVariants: ['invalid-variant'],
          },
        },
      }, null, 2),
      'src/components/Auth.tsx': `export const x = true;`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.map((finding) => finding.rule)).toContain('manifest.invalidComplianceConfig');
  });

  it('creates adoption reports with score, debt, and markdown output', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '3.4.14',
        productArchetype: 'admin',
        requiredContracts: ['AdminTextInput'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'partial',
        owner: 'platform-ui',
        lastReviewedAt: '2026-06-14',
        compliance: {},
      }, null, 2),
      'src/AdminPage.tsx': `
        import { Button } from '@mantine/core';
        export function AdminPage() {
          return <div style={{ color: 'red' }}><button>Delete</button><Button>Unsafe</Button></div>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json'), currentDate: '2026-06-14' });
    const adoptionReport = createAdoptionReport(report, { currentDate: '2026-06-14' });
    const markdown = formatAdoptionReport(adoptionReport, 'md');

    expect(adoptionReport.score).toBeLessThan(100);
    expect(['excellent', 'at-risk', 'blocked']).toContain(adoptionReport.status);
    expect(markdown).toContain('# GDS Adoption Report');
    expect(markdown).toContain('Top remediation steps');
  });

  // Issue 615 — two releases went red on rule matches INSIDE COMMENTS: `#600` (an issue
  // reference) read as a three-digit hex by the raw-colour rule, and "`<select>`'s options" in a
  // comment read as a native control. Comments are not code; only code is scanned.
  it('ignores rule-shaped text inside comments while still failing on the same shape in code', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '2.6.7',
        productArchetype: 'admin',
        requiredContracts: [],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-05-27',
        compliance: {},
      }, null, 2),
      'src/commented.tsx': `
        // Was static-reference under #600: the frame was built (#609) rather than staged.
        /* A <select>'s options include the locale names; <button> markup is shown for contrast. */
        // background: rgba(0, 0, 0, 0.4) was the old treatment before tokens.
        export function Commented() {
          const docsUrl = 'https://example.com/#section'; // a URL fragment, not a colour
          return <div>{docsUrl}</div>;
        }
      `,
      'src/violating.tsx': `
        export function Violating() {
          return <div style={{ background: '#600' }}><select><option>en</option></select></div>;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const byFile = (name) => report.findings.filter((f) => f.file.includes(name)).map((f) => f.rule);

    expect(byFile('commented.tsx')).toEqual([]);
    expect(byFile('violating.tsx')).toContain('strict.raw-color');
    expect(byFile('violating.tsx')).toContain('strict.raw-control');
  });

  it('flags lowercase native controls and tables but not capitalised components such as GDS Button and Table', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '7.14.0',
        productArchetype: 'admin',
        requiredContracts: [],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-11-16',
        compliance: {},
      }, null, 2),
      'src/components.tsx': `
        import { Button, Select, Table, Textarea } from '@sovereignsquad/gds-core';
        export function Components() {
          return <div><Button variant="default">Show more</Button><Select data={[]} /><Textarea /><Table><Table.Tbody /></Table></div>;
        }
      `,
      'src/native.tsx': `
        export function Native() { return <div><textarea /><table><tbody /></table></div>; }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const byFile = (name) => report.findings.filter((f) => f.file.includes(name)).map((f) => f.rule);

    expect(byFile('components.tsx')).not.toContain('strict.raw-control');
    expect(byFile('components.tsx')).not.toContain('strict.raw-table');
    expect(byFile('native.tsx')).toContain('strict.raw-control');
    expect(byFile('native.tsx')).toContain('strict.raw-table');
  });
});

const REQUIRED_MANIFEST_FIELDS = {
  schemaVersion: 1,
  gdsVersion: '2.6.7',
  productArchetype: 'admin',
  requiredContracts: [],
  localAdapters: [],
  approvedExceptions: [],
  migrationStatus: 'governed',
  owner: 'platform-ui',
  lastReviewedAt: '2026-05-27',
};

describe('@sovereignsquad/gds-compliance raw colours', () => {
  it('flags a bare hex/rgb literal that a chart renders', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/lib/chartTheme.ts': `export const palette = ['#3b82f6', '#10b981'];`,
      'src/Chart.tsx': `import { Bar } from 'recharts'; import { palette } from './lib/chartTheme'; export const A = () => <Bar fill={palette[0]} />;`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const findings = report.findings.filter((finding) => finding.rule === 'strict.raw-color');

    expect(findings).toHaveLength(1);
    expect(findings[0].file).toBe('src/Chart.tsx:1');
  });

  it('does not flag a URL fragment that starts with hex letters', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/app/links.ts': `export const links = ['/install#add-provider', '#cafe-menu', '#deadline_2'];`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((finding) => finding.rule === 'strict.raw-color')).toHaveLength(0);
  });

  it('still flags a hex colour followed by punctuation', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/app/colors.ts': `export const c = { border: '1px solid #add' };`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((finding) => finding.rule === 'strict.raw-color')).toHaveLength(1);
  });

  it('does not flag a hex/rgb literal used only as a var() fallback', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/app/layout.tsx': `export const style = { color: "var(--mantine-color-dimmed, #868e96)" };`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const findings = report.findings.filter((finding) => finding.rule === 'strict.raw-color');

    expect(findings).toHaveLength(0);
  });

  it('still flags a bare literal on a line that also has an unrelated var() fallback', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/app/mixed.ts': `const cardStyle = { color: "var(--x, #fff)", background: "#123456" };`,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const findings = report.findings.filter((finding) => finding.rule === 'strict.raw-color');

    expect(findings).toHaveLength(1);
    expect(findings[0].file).toContain('mixed.ts');
  });

});

describe('@sovereignsquad/gds-compliance design-rule scan (issue #652)', () => {
  it('flags an accent-classed token used as a background, with severity warn by default', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/Hero.tsx': `
        export function Hero() {
          return <div style={{ background: 'var(--gds-brand-accent)' }} />;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const finding = report.findings.find((f) => f.rule === 'design-rule.accent-as-background');

    expect(finding).toBeDefined();
    expect(finding.severity).toBe('warn');
    expect(finding.file).toMatch(/Hero\.tsx:\d+/);
    expect(finding.message).toContain('--gds-brand-accent');
  });

  it('does not flag the same token in a non-background (text color) property', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/Hero.tsx': `
        export function Hero() {
          return <div style={{ color: 'var(--gds-brand-accent)' }} />;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((f) => f.rule === 'design-rule.accent-as-background')).toEqual([]);
  });

  it('raises severity to error when compliance.designRuleProfile.enforced is true', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        ...REQUIRED_MANIFEST_FIELDS,
        compliance: { designRuleProfile: { enforced: true } },
      }, null, 2),
      'src/Hero.tsx': `
        export function Hero() {
          return <div style={{ background: 'var(--gds-brand-accent)' }} />;
        }
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const finding = report.findings.find((f) => f.rule === 'design-rule.accent-as-background');
    expect(finding.severity).toBe('error');
  });

  it('flags a createBrandTheme(...) call with no designRuleProfile as an informational (warn) finding', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/theme.ts': `
        import { createBrandTheme } from '@sovereignsquad/gds-theme';
        export const theme = createBrandTheme('class-usa', { fonts });
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const finding = report.findings.find((f) => f.rule === 'design-rule.missing-profile');
    expect(finding).toBeDefined();
    expect(finding.severity).toBe('warn');
  });

  it('does not flag a createBrandTheme(...) call that already passes designRuleProfile, even across lines', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/theme.ts': `
        import { createBrandTheme } from '@sovereignsquad/gds-theme';
        export const theme = createBrandTheme('class-usa', {
          fonts,
          designRuleProfile: myProfile,
        });
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((f) => f.rule === 'design-rule.missing-profile')).toEqual([]);
  });

  it('does not flag createBrandTheme(...) quoted in a string or template literal', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/docs.tsx': [
        "export const cards = [{ title: 'createBrandTheme({ brandColors, fonts })' }];",
        'export const prose = "Call createBrandTheme(name) for a preset.";',
        'export const code = `const theme = createBrandTheme(\'harbor\');`;',
      ].join('\n'),
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((f) => f.rule === 'design-rule.missing-profile')).toEqual([]);
  });

  it('still flags the call on its own line when a string earlier in the file quotes the name', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/theme.ts': [
        "const label = 'createBrandTheme(...)';",
        "export const theme = createBrandTheme('class-usa', { fonts });",
      ].join('\n'),
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const finding = report.findings.find((f) => f.rule === 'design-rule.missing-profile');
    expect(finding?.file).toBe('src/theme.ts:2');
  });

  it('produces no design-rule findings for a repo with no createBrandTheme calls at all', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/App.tsx': `
        import { gdsTheme } from '@sovereignsquad/gds-theme';
        export const theme = gdsTheme;
      `,
    });

    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    expect(report.findings.filter((f) => f.rule.startsWith('design-rule.'))).toEqual([]);
  });

  it('formatReport renders a design-rule finding (text and json) the same way as any other finding', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/Hero.tsx': `export function Hero() { return <div style={{ background: 'var(--gds-brand-accent)' }} />; }`,
    });
    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });
    const designRuleReport = { manifest: report.manifest, findings: report.findings.filter((f) => f.rule.startsWith('design-rule.')) };

    expect(formatReport(designRuleReport, 'text')).toContain('accent-as-background');
    expect(JSON.parse(formatReport(designRuleReport, 'json')).findings[0].rule).toBe('design-rule.accent-as-background');
  });
});

describe('gds-compliance check-design-rules CLI (issue #652)', () => {
  const BIN = resolve(import.meta.dirname, 'bin/gds-compliance.js');

  function runCli(args, cwd) {
    try {
      const output = execFileSync('node', [BIN, ...args], { cwd, encoding: 'utf8' });
      return { exitCode: 0, output };
    } catch (error) {
      return { exitCode: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}` };
    }
  }

  it('exits 0 and reports only design-rule findings when not enforced', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({ ...REQUIRED_MANIFEST_FIELDS, compliance: {} }, null, 2),
      'src/Hero.tsx': `export function Hero() { return <div style={{ background: 'var(--gds-brand-accent)' }} />; }`,
    });

    const { exitCode, output } = runCli(['check-design-rules', '--manifest', './gds-adoption.json'], fixture);
    expect(exitCode).toBe(0);
    expect(output).toContain('design-rule.accent-as-background');
    // Filtered view: other rule families (e.g. manifest checks) must not appear.
    expect(output).not.toContain('manifest.missingField');
  });

  it('exits 1 when enforced and an accent-as-background finding exists', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        ...REQUIRED_MANIFEST_FIELDS,
        compliance: { designRuleProfile: { enforced: true } },
      }, null, 2),
      'src/Hero.tsx': `export function Hero() { return <div style={{ background: 'var(--gds-brand-accent)' }} />; }`,
    });

    const { exitCode } = runCli(['check-design-rules', '--manifest', './gds-adoption.json'], fixture);
    expect(exitCode).toBe(1);
  });
});

describe('scan scope in the JSON report', () => {
  it('is present on a passing run', () => {
    const fixture = createFixture({
      'gds-adoption.json': JSON.stringify({
        schemaVersion: 1,
        gdsVersion: '7.14.0',
        productArchetype: 'public',
        requiredContracts: ['PageHeader'],
        localAdapters: [],
        approvedExceptions: [],
        migrationStatus: 'governed',
        owner: 'platform-ui',
        lastReviewedAt: '2026-10-01',
      }),
      'src/a.ts': 'export {};\n',
    });
    const report = runComplianceCheck({ manifestPath: join(fixture, 'gds-adoption.json') });

    expect(JSON.parse(formatReport(report, 'json')).scanScope.scannedFileCount).toBe(1);
  });
});
