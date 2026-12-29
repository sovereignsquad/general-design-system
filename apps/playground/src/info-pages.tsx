import { useMemo, useRef, useState } from 'react';
import {
  BodyText,
  GdsInline,
  GdsStack,
  MetadataText,
  ActionBar,
  DocsCodeBlock,
  DocsPageShell,
  FeatureBand,
  FormField,
  Select,
  Textarea,
  TextInput,
  GdsInlineLink,
  getGdsMaturitySummary,
  getGdsRecommendedMaturityCapabilities,
  ReferenceLinkGrid,
  ReferenceSection,
  SimpleDataTable,
  StateBlock,
  type GdsTourStep,
  GdsBox,
  InlineText,
  type GdsAccessibilityEvidenceSummary,
  type GdsAtBrowserStatus,
} from '@sovereignsquad/gds-core';
// Statically imported (renders on first paint of / and /themes) from its own
// subpath, not the main barrel, so consumers who don't use it don't bundle it.
import { ReferenceThemeExplorer, type ThemeExplorerSelection } from '@sovereignsquad/gds-core/reference-theme-explorer';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { SiteTourLauncher } from './SiteTourLauncher';
import { apiReferencePackages, getApiReferenceEntries, getApiReferenceSummary, getUmbrellaExportCount, internalApiReferenceEntries } from './api-reference-registry';
import { accessibilityEvidenceEntries, accessibilityEvidenceSummary } from './accessibility-evidence-registry';
import { GDS_PUBLIC_COMPONENT_COUNT } from './generated-component-census';

/**
 * Substitutes the generated component count into a translatable sentence.
 *
 * Uses `%count%`, not `{count}` — the phrase extractor rejects strings containing braces.
 */
function withComponentCount(phrase: string): string {
  // Regex, not the literal string, so the extractor doesn't collect '%count%' as its own phrase.
  return phrase.replace(/%count%/, String(GDS_PUBLIC_COMPONENT_COUNT));
}
import { patternRegistry } from './pattern-registry';
import { siteFacts } from './generated-site-facts';
import { ThemeBuilder } from './ThemeBuilder';
import {
  getSiteCopy,
  getSiteRouteLabel,
  targetGdsVersion,
} from './site-copy';
import {
  apiReferenceCopy,
  getRulebookCopy,
  getThemePageLists,
  installCopy,
  maturityCopy,
  overviewCopy,
  tokensCopy,
  useCasesCopy,
} from './page-copy';
import { productUseCases } from './product-use-cases';

const npmrcCode = `# .npmrc — not needed: GDS installs anonymously from npmjs.com.
# Only for the authenticated GitHub Packages mirror:
# @sovereignsquad:registry=https://npm.pkg.github.com
# //npm.pkg.github.com/:_authToken=\${GITHUB_TOKEN}`;

const installCode = `npm install @sovereignsquad/gds@${targetGdsVersion}
npm install -D @sovereignsquad/gds-eslint-config@${targetGdsVersion} @sovereignsquad/gds-compliance@${targetGdsVersion} @sovereignsquad/gds-a11y@${targetGdsVersion}`;

const granularInstallCode = `npm install @sovereignsquad/gds-theme@${targetGdsVersion} @sovereignsquad/gds-core@${targetGdsVersion} @sovereignsquad/gds-admin@${targetGdsVersion}
npm install -D @sovereignsquad/gds-eslint-config@${targetGdsVersion} @sovereignsquad/gds-compliance@${targetGdsVersion} @sovereignsquad/gds-a11y@${targetGdsVersion}`;

// Peer ranges come from the published umbrella manifest; npm resolves each to its newest match.
const peerCode = `npm install ${siteFacts.peers
  .filter((peer) => !peer.optional)
  .map((peer) => `"${peer.name}@${peer.range}"`)
  .join(' \\\n  ')}`;
const mantineCorePackage = '@mantine/' + 'core';

const nextLayoutCode = `// app/layout.tsx
// Mandatory: load the GDS stylesheet once, before your app styles.
// Releases up to 7.4.1 lack this export: use @sovereignsquad/gds-theme/styles.css there.
import '@sovereignsquad/gds/styles.css';
import { ColorSchemeScript } from '${mantineCorePackage}';
import Providers from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <ColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}`;

const providerCode = `// app/providers.tsx
'use client';

import { GdsProvider } from '@sovereignsquad/gds/client';

export default function Providers({ children }: { children: React.ReactNode }) {
  return <GdsProvider>{children}</GdsProvider>;
}`;

const nextPageCode = `// app/page.tsx: a Server Component (no 'use client')
import { PageHeader, SimpleDataTable } from '@sovereignsquad/gds/server';

const orders = [
  { id: 'A-1001', customer: 'Northwind', total: '€420.00' },
  { id: 'A-1002', customer: 'Contoso', total: '€1,250.00' },
];

export default function Page() {
  return (
    <>
      <PageHeader title="Orders" />
      <SimpleDataTable
        columns={[
          { key: 'id', header: 'Order' },
          { key: 'customer', header: 'Customer' },
          { key: 'total', header: 'Total' },
        ]}
        rows={orders}
      />
    </>
  );
}`;

const datesCssCode = `// Only if you render GdsDateInput, GdsDateTimeInput, GdsDateRangeInput
// or a GdsSchemaForm date field: once, next to styles.css.
// Releases up to 7.4.1 lack this export: use @sovereignsquad/gds-theme/dates.css there.
import '@sovereignsquad/gds/dates.css';`;

const clientIslandCode = `// app/orders/order-actions.tsx: a function prop needs a client component
'use client';

import { SemanticButton } from '@sovereignsquad/gds/client';

export function OrderActions({ orderId }: { orderId: string }) {
  return <SemanticButton action="preview" onClick={() => console.log('preview', orderId)} />;
}`;

const viteBootstrapCode = `// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
// Mandatory: load the GDS stylesheet once, before your app styles.
// Releases up to 7.4.1 lack this export: use @sovereignsquad/gds-theme/styles.css there.
import '@sovereignsquad/gds/styles.css';
import { GdsProvider } from '@sovereignsquad/gds/client';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <GdsProvider>
    <App />
  </GdsProvider>,
);`;

const themeAccessibilityCode = `import {
  createGdsThemeAccessibilityReport,
  validateGdsThemeAccessibility,
} from '@sovereignsquad/gds-theme/server';

const validation = validateGdsThemeAccessibility();
if (!validation.ok) {
  throw new Error('GDS theme accessibility verification failed');
}

const report = createGdsThemeAccessibilityReport();
console.log(report.blockingCount, report.forcedColorRoles);`;

const themeAccessibilityCliCode = `npm run verify:theme-accessibility
npm run verify:forced-colors-runtime
npm run verify:accessibility-runtime
npm run verify:theme-trust-runtime`;

const scopedPreviewProviderCode = `// Scoped preview island
const previewRootId = 'product-theme-preview';

<GdsBox id={previewRootId}>
  <GdsProvider
    theme={previewTheme}
    defaultColorScheme="dark"
    colorSchemeRootElement={() => document.getElementById(previewRootId) ?? undefined}
    cssVariablesSelector={\`#\${previewRootId}\`}
    applyDocumentColorScheme={false}
  >
    <PreviewSurface />
  </GdsProvider>
</GdsBox>;`;

const updateCode = `npm install @sovereignsquad/gds@${targetGdsVersion}

# or granular runtime packages
npm install @sovereignsquad/gds-theme@${targetGdsVersion} @sovereignsquad/gds-core@${targetGdsVersion} @sovereignsquad/gds-admin@${targetGdsVersion}

# governance tooling
npm install -D @sovereignsquad/gds-eslint-config@${targetGdsVersion} @sovereignsquad/gds-compliance@${targetGdsVersion} @sovereignsquad/gds-a11y@${targetGdsVersion}`;

const complianceCode = `{
  "schemaVersion": 1,
  "gdsVersion": "${targetGdsVersion}",
  "productArchetype": "hybrid",
  "requiredContracts": [
    "DiscoveryShell",
    "ActionBar",
    "ListingCard",
    "DetailProfileShell"
  ],
  "localAdapters": [],
  "compliance": {
    "approvedShellPrimitives": ["DiscoveryShell"],
    "approvedDetailPrimitives": ["DetailProfileShell"],
    "approvedListingPrimitives": ["ListingCard"],
    "approvedActionPrimitives": ["ActionBar"]
  }
}`;

const themeGovernanceCode = `{
  "compliance": {
    "approvedThemeLanes": [
      "gdsTheme",
      "gdsDarkPublicTheme",
      "gdsFlatSurfaceTheme",
      "gdsEditorialPublicTheme",
      "createPublicBrandTheme"
    ],
    "themeOwnershipPaths": [
      "src/providers.tsx",
      "src/theme.ts"
    ]
  }
}`;

const verificationCode = `npm run build
npm run test:run
npm run verify:mantine
npm run verify:accessibility-evidence
npm run verify:a11y-package
gds-compliance check --manifest ./gds-adoption.json`;

const failureRecoveryCode = `# Peer conflict: see which versions resolved, then install the peers again
npm ls @mantine/core @mantine/hooks @mantine/dates @mantine/modals @mantine/notifications react react-dom

# Compliance failure: read the findings as text
npx gds-compliance check --manifest ./gds-adoption.json --format text`;

// Run in the browser console of the running app. --gds-overlay-surface is declared by styles.css
// and written by no GDS runtime code, so only the stylesheet can make it non-empty.
const stylesheetCheckCode = `getComputedStyle(document.documentElement).getPropertyValue('--gds-overlay-surface')
// Non-empty: styles.css is applied. Empty: it is not loaded.`;

const troubleshootingRows = [
  {
    id: 'unstyled',
    symptom: 'The page renders without GDS colours, fonts or focus rings; the stylesheet check returns an empty string.',
    fix: 'Import @sovereignsquad/gds/styles.css once in the entry file: app/layout.tsx in the Next.js App Router, pages/_app.tsx in the Pages Router, main.tsx in Vite. Import it before your own styles.',
  },
  {
    id: 'styles-not-found',
    symptom: "Module not found: Can't resolve '@sovereignsquad/gds-theme/styles.css', with only the umbrella installed (pnpm and other isolated linkers).",
    fix: 'Import @sovereignsquad/gds/styles.css instead. Releases up to 7.4.1 export no umbrella stylesheet: there, add @sovereignsquad/gds-theme as a direct dependency at the same version.',
  },
  {
    id: 'server-call',
    symptom: 'next build fails with "Attempted to call … from the server".',
    fix: 'A Server Component imported a client export. Import from the /server entries in Server Components, and from /client (or your own \'use client\' file) everywhere else. The API reference labels each export.',
  },
  {
    id: 'second-provider',
    symptom: 'Part of the page has a different theme, or notifications appear twice.',
    fix: 'GdsProvider already renders MantineProvider, ModalsProvider and Notifications. Mount exactly one GdsProvider per React root and none of those three yourself.',
  },
  {
    id: 'mantine-css',
    symptom: 'Mantine components look right but GDS surfaces, overlays or tokens are missing.',
    fix: 'Remove direct imports of @mantine/core/styles.css and @mantine/notifications/styles.css; styles.css already includes them.',
  },
];

const consumerCiCode = `# In your CI, after install and build
npx gds-compliance check --manifest ./gds-adoption.json`;

const maintainerPropagationCode = `# After a publish, wait for the registry and install the packed consumer
GDS_REGISTRY_RETRIES=8 GDS_REGISTRY_DELAY_MS=7000 npm run verify:published:availability
npm run verify:published:consumer`;

const fallbackConsumerInstallCode = `# NOT a documented install path — release-visibility artifact only.
# GDS installs from npmjs.com with the commands above.
# These tarballs exist for audit/offline purposes; the @sovereignsquad/gds
# umbrella package cannot be installed this way (registry-only dependency ranges).
npm install https://github.com/sovereignsquad/general-design-system/releases/download/gds-v${targetGdsVersion}/sovereignsquad-gds-theme-${targetGdsVersion}.tgz \\
  https://github.com/sovereignsquad/general-design-system/releases/download/gds-v${targetGdsVersion}/sovereignsquad-gds-core-${targetGdsVersion}.tgz \\
  https://github.com/sovereignsquad/general-design-system/releases/download/gds-v${targetGdsVersion}/sovereignsquad-gds-admin-${targetGdsVersion}.tgz

npm install @mantine/core @mantine/hooks @mantine/modals @mantine/notifications @tabler/icons-react`;

const fallbackInstallCode = `# Maintainers: this runs automatically in CI (release-bundles.yml) on every gds-v<VERSION> tag.
npm run pack:release
gh release create gds-v${targetGdsVersion} dist/release-bundles/${targetGdsVersion}/* --title "GDS ${targetGdsVersion} release bundles"`;

const clientUpdateTemplate = `# Copy this to every client migration thread

Team, we completed the GDS update to the ${targetGdsVersion} adoption platform release.

What to do now:
- Update all production dependencies to:
  - @sovereignsquad/gds@${targetGdsVersion}
  - @sovereignsquad/gds-eslint-config@${targetGdsVersion} (dev)
  - @sovereignsquad/gds-compliance@${targetGdsVersion} (dev)
  - @sovereignsquad/gds-a11y@${targetGdsVersion} (dev, for reusable Playwright/axe CI gates)
- Remove local branding-layer theme extension code based on extendGdsTheme(...).
- Route theme ownership through one approved lane:
  - gdsTheme
  - gdsDarkPublicTheme
  - gdsFlatSurfaceTheme
  - gdsEditorialPublicTheme
  - createPublicBrandTheme(...)
- If using adapters, declare:
  - compliance.approvedThemeLanes
  - compliance.themeOwnershipPaths
- Replace local shell/navigation/action/card wrappers with:
  - DiscoveryShell, SidebarNav, ActionBar, ListingCard, DetailProfileShell
- Run in CI:
  - npm run build
  - npm run test:run
  - npm run verify:mantine
  - npm run verify:a11y-package
  - gds-compliance check --manifest ./gds-adoption.json

Reference checks:
- https://sovereignsquad.github.io/general-design-system/patterns
- https://sovereignsquad.github.io/general-design-system/install
- https://sovereignsquad.github.io/general-design-system/governance

If any contract is missing locally, use:
- gds-compliance findings
- a GDS issue: https://github.com/sovereignsquad/general-design-system/issues`;


export function AiPage() {
  const agentsTemplate = `# AGENTS.md — UI is built with the General Design System (GDS)

This project uses @sovereignsquad/gds for all UI.
When building UI, compose shipped GDS components — do not author parallel primitives.
Full rules: https://sovereignsquad.github.io/general-design-system/ai`;

  // /ai has no runtime gate, so auto-start is safe.
  const entryRef = useRef<HTMLDivElement>(null);
  const bootstrapRef = useRef<HTMLDivElement>(null);
  const rulesRef = useRef<HTMLDivElement>(null);
  const tourSteps: GdsTourStep[] = [
    {
      id: 'entry',
      target: entryRef,
      title: 'Start with llms.txt',
      body: 'Any agentic coding tool discovers GDS by fetching this machine-readable entry point — install steps, rules, packages, and component families.',
      placement: 'bottom',
    },
    {
      id: 'bootstrap',
      target: bootstrapRef,
      title: 'Install and wrap once',
      body: 'One install command and a single GdsProvider at the app root. Agents follow these same two steps before composing any component.',
      placement: 'top',
    },
    {
      id: 'rules',
      target: rulesRef,
      title: 'Follow the non-negotiable rules',
      body: 'These rules keep agent output on-brand and shippable: compose shipped components, style with tokens only, and honor the semantic contracts.',
      placement: 'top',
    },
  ];

  return (
    <DocsPageShell
      title="Use GDS with AI"
      eyebrow="AI agent integration"
      lead="GDS is designed to be used by AI coding agents and any LLM-powered coding tool. Every component ships TypeScript contracts, a machine-readable entry point (llms.txt), and drop-in repo rules so agents build with the real system automatically."
    >
      <SiteTourLauncher tourId="gds-ai-page" steps={tourSteps} />
      <GdsBox ref={entryRef} data-gds-tour-target="ai-entry">
      <ReferenceSection
        title="Machine-readable entry point (llms.txt)"
        description="Any LLM tool can discover GDS rules by fetching llms.txt at the repo root. It lists install steps, non-negotiable rules, packages, and component families."
      >
        <StateBlock
          variant="info"
          title="How agents find GDS"
          description="Any agentic coding tool that honors the llms.txt standard reads this file automatically when present in a repo. Drop it into your consuming repo or point your agent at the GDS llms.txt directly."
        />
        <ReferenceLinkGrid
          items={[
            { id: 'llmstxt', title: 'llms.txt', description: 'Universal machine-readable entry point — install steps, rules, packages, component families.', href: 'https://raw.githubusercontent.com/sovereignsquad/general-design-system/main/llms.txt' },
            { id: 'agent-guide', title: 'AI Agent Guide', description: 'Long-form guide for any coding agent — install, provider, contracts, component families.', href: 'https://github.com/sovereignsquad/general-design-system/blob/main/docs/AI_AGENT_GUIDE.md' },
          ]}
          columns={2}
        />
      </ReferenceSection>
      </GdsBox>

      <GdsBox ref={bootstrapRef} data-gds-tour-target="ai-bootstrap">
      <ReferenceSection
        title="Install and bootstrap"
        description="One install command, one required provider. Agents follow these same steps."
      >
        {/* The same snippets as /install, so the two pages cannot disagree. */}
        <DocsCodeBlock code={installCode} language="bash" />
        <DocsCodeBlock code={nextLayoutCode} language="tsx" />
        <DocsCodeBlock code={providerCode} language="tsx" />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection
        title="Drop-in repo rules"
        description="Paste these into your repo root so every agent session follows GDS automatically — no per-session prompting required."
      >
        <SimpleDataTable
          columns={[
            { key: 'file', header: 'File' },
            { key: 'reads', header: 'Read by' },
            { key: 'purpose', header: 'Purpose' },
          ]}
          rows={[
            { file: 'AGENTS.md', reads: 'Any agentic coding tool', purpose: 'Cross-tool standard. Tells any agent this project uses GDS and must not invent parallel primitives.' },
            { file: 'llms.txt', reads: 'Any LLM tool', purpose: 'Machine-readable summary of GDS rules, packages, and component families.' },
          ]}
        />
        <DocsCodeBlock code={agentsTemplate} language="markdown" />
      </ReferenceSection>

      <GdsBox ref={rulesRef} data-gds-tour-target="ai-rules">
      <ReferenceSection
        title="Non-negotiable rules for agents"
        description="These rules are encoded in llms.txt and the drop-in templates. Agents that follow them produce on-brand, shippable code."
      >
        <SimpleDataTable
          columns={[
            { key: 'rule', header: 'Rule' },
            { key: 'why', header: 'Why' },
          ]}
          rows={[
            { rule: 'Compose shipped GDS components — import from @sovereignsquad/gds', why: 'Prevents parallel primitives that diverge from the governed contract.' },
            { rule: 'Style with props and tokens only — no custom CSS or raw hex', why: 'Ensures designs stay in the theme and remain maintainable.' },
            { rule: 'SemanticButton takes action="save"|"add"|"edit"|... not free text', why: 'The action enum drives icon, label, and aria-label automatically.' },
            { rule: 'Select/MultiSelect take data={[{value,label}]} not <option> children', why: 'Mantine-backed API; children are ignored.' },
            { rule: 'One GdsProvider at the app root — never nest a second one', why: 'Nesting creates duplicate theme contexts and breaks token resolution.' },
            { rule: 'Gate private content with GdsAccessGate protectedContentPolicy="never-render-while-locked"', why: 'Prevents private/paid content from being mounted while locked.' },
          ]}
        />
      </ReferenceSection>
      </GdsBox>
    </DocsPageShell>
  );
}

export function RequestFeaturePage() {
  const [name, setName] = useState('Your name');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [requestType, setRequestType] = useState('missing-component');
  const [useCase, setUseCase] = useState('');
  const [benefit, setBenefit] = useState('');
  const [urgency, setUrgency] = useState('');

  const mailSubject = useMemo(
    () => `GDS Feature Request: ${useCase || 'New capability request'}`,
    [useCase],
  );

  const mailBody = useMemo(() => {
    const parts = [
      `Requestor: ${name}`,
      `Email: ${email}`,
      `Organization: ${organization}`,
      `Request type: ${requestType}`,
      `Use case: ${useCase}`,
      `Desired benefit: ${benefit}`,
      `Priority/urgency: ${urgency}`,
      '',
      'Triage contract:',
      '- missing-component and missing-pattern requests can become scoped GDS issues',
      '- docs-question and compliance-question requests may become docs/tooling tasks',
      '- unsupported-product-specific requests should stay in the product repository',
      '',
      'Please keep this request focused to one capability.',
    ];

    return parts.join('\n');
  }, [name, email, organization, requestType, useCase, benefit, urgency]);

  const mailtoUrl = useMemo(
    () => `mailto:${siteFacts.supportEmail}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`,
    [mailSubject, mailBody],
  );

  return (
    <DocsPageShell
      title="Request a Feature"
      eyebrow="Official intake path"
      lead="Open a GitHub issue with one of the forms below: a feature request, a bug report or a documentation question. Maintainers triage each one into the GDS backlog only when the need is reusable, accessible and not product-specific."
    >
      <SiteTourLauncher
        tourId="gds-request-feature"
        steps={[
          { id: 'request-form', target: 'request-form', title: 'Submit one focused request', body: 'Pick the issue form that fits: feature, bug or documentation question. Email is there for requests that cannot be public.', placement: 'bottom' },
          { id: 'request-triage', target: 'request-triage', title: 'How requests are triaged', body: 'Only reusable, accessible, non-product-specific needs become GDS issues. This is the contract for what gets promoted, routed, or rejected.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="request-form">
      <ReferenceSection title="Open an issue" description="Each form asks for what maintainers need to act on it. You need a GitHub account.">
        <ReferenceLinkGrid
          columns={3}
          items={[
            { id: 'feature', title: 'Feature request', description: 'A reusable component, pattern or token GDS does not have yet.', href: `${siteFacts.issuesUrl}/new?template=feature.yml` },
            { id: 'bug', title: 'Bug report', description: 'Something in a package or on this site does not work as documented.', href: `${siteFacts.issuesUrl}/new?template=bug.yml` },
            { id: 'docs', title: 'Documentation question', description: 'Something in the docs is unclear, missing or wrong.', href: `${siteFacts.issuesUrl}/new?template=docs-question.yml` },
          ]}
        />
      </ReferenceSection>
      <ReferenceSection title="Or send it by email" description={`For a request that cannot be public. Submitting opens a prefilled email to ${siteFacts.supportEmail}.`}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            window.location.href = mailtoUrl;
          }}
        >
          <StateBlock
            variant="info"
            title="Why this form is simple"
            description="It keeps onboarding friction low and records consistent evidence fields before we move to a structured portal."
          />
          <GdsStack gap="sm">
            <FormField label="Name">
              <TextInput
                id="gds-feature-name"
                aria-label="Name"
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                placeholder="Your name"
              />
            </FormField>
            <FormField label="Email">
              <TextInput
                id="gds-feature-email"
                aria-label="Email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                placeholder="you@company.com"
              />
            </FormField>
            <FormField label="Organization (optional)">
              <TextInput
                id="gds-feature-org"
                aria-label="Organization"
                value={organization}
                onChange={(event) => setOrganization(event.currentTarget.value)}
                placeholder="Company or project name"
              />
            </FormField>
            <FormField label="Request type">
              <Select
                id="gds-feature-type"
                aria-label="Request type"
                value={requestType}
                onChange={(next) => setRequestType(next ?? 'missing-component')}
                allowDeselect={false}
                data={[
                  { value: 'missing-component', label: 'Missing component' },
                  { value: 'missing-pattern', label: 'Missing pattern' },
                  { value: 'docs-question', label: 'Documentation question' },
                  { value: 'compliance-question', label: 'Compliance question' },
                  { value: 'unsupported-product-specific', label: 'Unsupported product-specific request' },
                ]}
              />
            </FormField>
            <FormField label="What capability is missing?">
              <Textarea
                id="gds-feature-what"
                aria-label="What capability is missing?"
                value={useCase}
                onChange={(event) => setUseCase(event.currentTarget.value)}
                placeholder="Describe the missing primitive or behavior."
                rows={3}
              />
            </FormField>
            <FormField label="How will this help your product?">
              <Textarea
                id="gds-feature-benefit"
                aria-label="How will this help your product?"
                value={benefit}
                onChange={(event) => setBenefit(event.currentTarget.value)}
                placeholder="Add expected outcomes, impact, and urgency."
                rows={3}
              />
            </FormField>
            <FormField label="Urgency">
              <TextInput
                id="gds-feature-urgency"
                aria-label="Urgency"
                value={urgency}
                onChange={(event) => setUrgency(event.currentTarget.value)}
                placeholder="High, Medium, Low"
              />
            </FormField>
          </GdsStack>
          <ActionBar
            primary={{ action: 'submit', onClick: () => { window.location.href = mailtoUrl; } }}
            secondary={[{ action: 'reset', onClick: () => {
              setName('Your name');
              setEmail('');
              setOrganization('');
              setRequestType('missing-component');
              setUseCase('');
              setBenefit('');
              setUrgency('');
            } }]}
          />
        </form>
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection title="What we prioritize" description="If your request is aligned with the next-wave adoption surface, it gets a clear path to production sooner.">
        <FeatureBand
          columns={3}
          items={[
            {
              id: 'auth',
              title: 'Auth and social login',
              description: 'Provider policy, login semantics, and social-brand contracts for reusable identity surfaces.',
            },
            {
              id: 'playback',
              title: 'Playback and capture',
              description: 'Kiosk, staging, upload, and review flows should be represented by one governed contract.',
            },
            {
              id: 'governance',
              title: 'Governance automation',
              description: 'If a component becomes reusable, we prioritize a strict contract and migration path.',
            },
          ]}
        />
      </ReferenceSection>

      <GdsBox data-gds-tour-target="request-triage">
      <ReferenceSection title="Triage and repository hygiene" description="Only reusable GDS capability requests belong in this repository and project board. Product-specific work must stay with the owning product.">
        <FeatureBand
          columns={3}
          variant="compact"
          items={[
            {
              id: 'promote',
              title: 'Promote to GDS issue',
              description: 'Repeated reusable need, clear accessibility contract, package API, docs, tests, and migration value.',
            },
            {
              id: 'docs',
              title: 'Route to docs or compliance',
              description: 'Questions about installation, rule enforcement, manifests, or canonical usage become docs/tooling work.',
            },
            {
              id: 'reject',
              title: 'Reject or transfer',
              description: 'One-off product screens, business logic, private integrations, or sensitive requests are not tracked on the GDS board.',
            },
          ]}
        />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection title="Mail-client fallback" description="If your mail client does not open, copy the address and send the same fields manually.">
        <StateBlock
          variant="info"
          title={siteFacts.supportEmail}
          description="Include request type, reusable use case, accessibility needs, affected product, urgency, and whether an existing GDS primitive nearly covers it."
          compact
        />
      </ReferenceSection>

      <ReferenceSection title="Need to send directly" description={`Send urgent requests to ${siteFacts.supportEmail}.`}>
        <GdsInlineLink href={mailtoUrl} ariaLabel={`Open prefilled feature request email to ${siteFacts.supportEmail}`}>Open prefilled email</GdsInlineLink>
      </ReferenceSection>
    </DocsPageShell>
  );
}

export function OverviewPage({
  initialThemeSelection,
  onSiteThemeSelectionChange,
}: {
  initialThemeSelection?: ThemeExplorerSelection;
  onSiteThemeSelectionChange?: (selection: ThemeExplorerSelection) => void;
} = {}) {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(overviewCopy, locale);

  // Home is a theme-trust route, only ever visited as "/?locale=xx", so the
  // no-query auto-start guard keeps the tour from firing during that check.
  // The stack, from the umbrella's peer ranges: "React 18 / 19 · Mantine 7 / 8 / 9".
  const majors = (name: string) => [...new Set([...(siteFacts.peers.find((peer) => peer.name === name)?.range ?? '').matchAll(/\^(\d+)/g)].map((m) => m[1]))].join(' / ');
  const stackLine = `React ${majors('react')} · Mantine ${majors('@mantine/core')}`;
  const themesRef = useRef<HTMLDivElement>(null);
  const whatRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const homeSteps: GdsTourStep[] = [
    {
      id: 'home-what',
      target: whatRef,
      title: 'What GDS gives you',
      // Must stay a string literal — the phrase extractor doesn't see template literals.
      // %count% is substituted at render from GDS_PUBLIC_COMPONENT_COUNT.
      body: withComponentCount('%count% governed, accessible React components, design tokens, and runtime systems — composed in every product, never reinvented.'),
      placement: 'top',
    },
    {
      id: 'home-start',
      target: startRef,
      title: 'Start building',
      body: 'Install once, wrap your app in GdsProvider, and compose shipped components. These links take you to install, patterns, and the API.',
      placement: 'top',
    },
    {
      id: 'home-themes',
      target: themesRef,
      title: 'Try any theme live',
      body: 'This is the Theme Lab — switch presets, light/dark, and brand lanes and watch the whole site re-theme instantly.',
      placement: 'bottom',
    },
  ];
  return (
    <DocsPageShell
      title={i18n.title}
      eyebrow={i18n.eyebrow}
      lead={i18n.lead}
      meta={(
        <>
          {i18n.meta.map((item) => (
            <InlineText key={item}>{item}</InlineText>
          ))}
          <InlineText>{stackLine}</InlineText>
        </>
      )}
      actions={[
        { label: getSiteRouteLabel('install', 'Install', locale), href: '/general-design-system/install' },
        { label: getSiteRouteLabel('components', 'Components', locale), href: '/general-design-system/components' },
      ]}
    >
      <SiteTourLauncher tourId="gds-home" steps={homeSteps} />

      <GdsBox ref={whatRef} data-gds-tour-target="home-what">
      <ReferenceSection
        title={i18n.whatTitle}
        description={i18n.whatDescription}
      >
        <FeatureBand
          columns={3}
          items={[...i18n.whatItems]}
        />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection
        title={i18n.whyTitle}
        description={i18n.whyDescription}
      >
        <FeatureBand
          columns={4}
          variant="compact"
          items={[...i18n.whyItems]}
        />
      </ReferenceSection>

      <GdsBox ref={startRef} data-gds-tour-target="home-start">
      <ReferenceSection title={i18n.startTitle} description={i18n.startDescription}>
        <ReferenceLinkGrid
          items={[
            { id: 'components', title: 'Browse components', description: 'Every component the packages export, A to Z, each linked to where it renders live.', href: '/general-design-system/components' },
            { id: 'foundations', title: 'Explore foundations', description: 'Colour, spacing, type, motion, icons and the accessibility floor, read live from the tokens.', href: '/general-design-system/foundations' },
            ...i18n.links,
          ]}
        />
      </ReferenceSection>
      </GdsBox>

      <GdsBox ref={themesRef} data-gds-tour-target="home-themes">
      <ReferenceSection
        title={i18n.themesTitle}
        description={i18n.themesDescription}
      >
        <ReferenceThemeExplorer
          initialSelection={initialThemeSelection}
          onSelectionChange={onSiteThemeSelectionChange}
        />
      </ReferenceSection>
      </GdsBox>

    </DocsPageShell>
  );
}

function describeScreenReaderTesting(rows: GdsAtBrowserStatus[]) {
  const tested = rows.filter((row) => row.status !== 'not-tested');
  if (tested.length === 0) return 'Not yet tested';
  return tested.map((row) => `${row.assistiveTechnology} ${row.os}: ${row.status}, ${row.verifiedAt}`).join('; ');
}

function describeScreenReaderSummary(atStatuses: GdsAccessibilityEvidenceSummary['atStatuses']) {
  const total = Object.values(atStatuses).reduce((sum, count) => sum + count, 0);
  const tested = total - atStatuses['not-tested'];
  return tested === 0
    ? 'No entry has been tested with a screen reader yet.'
    : `${tested} of ${total} screen-reader checks are recorded; ${atStatuses.verified} passed.`;
}

export function CoveragePage() {
  const statusCounts = patternRegistry.reduce<Record<string, number>>((acc, entry) => {
    acc[entry.coverageStatus] = (acc[entry.coverageStatus] ?? 0) + 1;
    return acc;
  }, {});

  const rows = patternRegistry.map((entry) => ({
    id: entry.id,
    pattern: entry.title,
    family: entry.family,
    // entry.route names the family page; PatternEntryCard's own anchor is `#entry-<id>`.
    route: `/general-design-system${entry.route}#entry-${entry.anchor}`,
    status: entry.coverageStatus,
  }));
  const evidenceRows = accessibilityEvidenceEntries.map((entry) => ({
    id: entry.id,
    pattern: entry.title,
    status: entry.status,
    owner: entry.owner,
    screenReaders: describeScreenReaderTesting(entry.atBrowserStatus),
    checked: entry.updatedAt,
  }));

  return (
    <DocsPageShell pageNavigation
      title="Coverage Matrix"
      eyebrow="Pattern parity status"
      lead="Which documented components and patterns this site renders live, and which are still pending. Every status here is derived from what the catalog actually renders, not recorded by hand."
    >
      <SiteTourLauncher
        tourId="gds-coverage"
        steps={[
          { id: 'coverage-summary', target: 'coverage-summary', title: 'See what is shipped', body: 'This status band summarizes how many patterns are live proofs, static references, or still pending — generated from the shared pattern registry.', placement: 'bottom' },
          { id: 'coverage-evidence', target: 'coverage-evidence', title: 'Accessibility evidence', body: 'Every stable pattern publishes keyboard, focus, WCAG, screen-reader, and AT/browser evidence — visible here, not buried in release notes.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="coverage-summary">
      <ReferenceSection title="Coverage summary" description="Status counts are generated from the shared pattern registry used by the docs routes.">
        <FeatureBand
          columns={2}
          variant="compact"
          items={[
            { id: 'live-proof', title: 'Live proof', description: `${statusCounts['live-proof'] ?? 0} of the ${patternRegistry.length} catalog entries (components, foundations, systems and patterns) render a live example.` },
            { id: 'static-reference', title: 'Static reference', description: `${statusCounts['static-reference'] ?? 0} of the ${patternRegistry.length} catalog entries are documented without a live example.` },
          ]}
        />
      </ReferenceSection>
      </GdsBox>
      <ReferenceSection title="Pattern matrix" description="Every row points to the canonical family route where the pattern is represented.">
        <SimpleDataTable
          columns={[
            { key: 'pattern', header: 'Pattern', render: (row) => <GdsInlineLink href={row.route}>{row.pattern}</GdsInlineLink> },
            { key: 'family', header: 'Family' },
            { key: 'status', header: 'Status' },
            { key: 'route', header: 'Route' },
          ]}
          rows={rows}
          getRowKey={(row) => row.id}
        />
      </ReferenceSection>
      <GdsBox data-gds-tour-target="coverage-evidence">
      <ReferenceSection title="Accessibility evidence" description="Each entry's evidence comes from the automated checks the release chain runs on every route: contrast, forced colours, keyboard-reachable regions, headings and links. Checked is the release those checks last passed on. Screen-reader testing is recorded separately, per screen reader.">
        <FeatureBand
          columns={4}
          variant="compact"
          items={[
            { id: 'evidence-total', title: 'Documented entries', description: `${accessibilityEvidenceSummary.total} catalog entries publish structured accessibility evidence.` },
            { id: 'evidence-verified', title: 'Automated checks', description: `${accessibilityEvidenceSummary.verified} pass the automated release checks with no documented limitation.` },
            { id: 'evidence-known', title: 'Known limitations', description: `${accessibilityEvidenceSummary.withKnownLimitations} document a limitation and a recovery path.` },
            { id: 'evidence-at', title: 'Screen readers', description: describeScreenReaderSummary(accessibilityEvidenceSummary.atStatuses) },
          ]}
        />
        <SimpleDataTable
          columns={[
            { key: 'pattern', header: 'Entry' },
            { key: 'status', header: 'Evidence' },
            { key: 'checked', header: 'Checked' },
            { key: 'screenReaders', header: 'Screen readers' },
            { key: 'owner', header: 'Owner' },
          ]}
          rows={evidenceRows}
          getRowKey={(row) => row.id}
        />
      </ReferenceSection>
      </GdsBox>
    </DocsPageShell>
  );
}

export function ApiReferencePage() {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(apiReferenceCopy, locale);
  const summary = getApiReferenceSummary();
  const rows = getApiReferenceEntries().map((entry) => ({
    id: `${entry.packageName}:${entry.exportName}`,
    exportName: entry.exportName,
    packageName: entry.packageName,
    kind: entry.exportKind,
    runtime: entry.runtimeLane,
    status: entry.status,
    stability: entry.stability,
    boundary: entry.dependencyBoundary,
    importPath: entry.importPath,
  }));
  const publicCount = rows.length;

  return (
    <DocsPageShell pageNavigation title={i18n.title} eyebrow={i18n.eyebrow} lead={i18n.lead}>
      <SiteTourLauncher
        tourId="gds-api"
        steps={[
          { id: 'api-summary', target: 'api-summary', title: 'The public API at a glance', body: 'Every documented export is counted here by lane — live-proof evidence, support contracts, canonical stability, and dependency-governed boundaries.', placement: 'bottom' },
          { id: 'api-table', target: 'api-table', title: 'Search the full export table', body: 'Each row is one public entry with the package that defines it, its kind, where it runs (universal or client), docs status, stability, dependency boundary, and exact import path.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="api-summary">
      <ReferenceSection title={i18n.summaryTitle} description={i18n.summaryDescription}>
        <FeatureBand
          columns={4}
          variant="compact"
          items={[
            { id: 'exports', title: 'Exports', description: `${publicCount} public API entries are documented.` },
            { id: 'live', title: 'Live proof', description: `${summary.status['live-proof'] ?? 0} of the ${publicCount} render in a live example on this site.` },
            { id: 'support', title: 'Support API', description: `${summary.status['support-api'] ?? 0} of the ${publicCount} are helpers, types and registries documented here without a live example.` },
            { id: 'canonical', title: 'Canonical', description: `${summary.stability.canonical ?? 0} of the ${publicCount} are stable GDS contracts.` },
            { id: 'boundary', title: 'Dependency-governed', description: `${(summary.dependencyBoundary['mantine-backed'] ?? 0) + (summary.dependencyBoundary['tabler-backed'] ?? 0)} of the ${publicCount} expose a Mantine or Tabler implementation boundary.` },
          ]}
        />
      </ReferenceSection>
      <ReferenceSection title={i18n.packageTitle} description={i18n.packageDescription}>
        <ReferenceLinkGrid
          columns={2}
          items={apiReferencePackages.map((packageName) => ({
            id: packageName,
            title: packageName,
            description: packageName === '@sovereignsquad/gds'
              ? `Re-exports ${getUmbrellaExportCount()} runtime exports of gds-theme, gds-core and gds-admin; each row below names the umbrella entry to import from.`
              : `${summary.packageName[packageName] ?? 0} documented exports. Install this lane only when the package matches the product surface.`,
            href: '/general-design-system/api',
            badge: packageName.includes('admin') ? 'operator' : packageName.includes('theme') ? 'theme' : 'runtime',
          }))}
        />
      </ReferenceSection>
      </GdsBox>
      <ReferenceSection title="Accessibility evidence contract" description="The API surface is paired with a package-owned evidence registry so consumers can audit keyboard behavior, visible focus, WCAG mapping, screen-reader testing, known limitations, and recovery notes before adoption. The full table is on the Coverage Matrix.">
        <FeatureBand
          columns={4}
          variant="compact"
          items={[
            { id: 'evidence-registry', title: 'Evidence records', description: `${accessibilityEvidenceSummary.total} catalog entries publish an evidence record.` },
            { id: 'evidence-helper', title: 'Lookup helpers', description: 'The public @sovereignsquad/gds-core helper exports resolve evidence by id, build deterministic indexes, summarize coverage, and validate freshness.' },
            { id: 'evidence-status', title: 'Known limitations', description: `${accessibilityEvidenceSummary.withKnownLimitations} document a limitation and a recovery path.` },
            { id: 'evidence-at-status', title: 'Screen readers', description: describeScreenReaderSummary(accessibilityEvidenceSummary.atStatuses) },
          ]}
        />
        <GdsInlineLink href="/general-design-system/coverage">Every entry's evidence, on the Coverage Matrix</GdsInlineLink>
      </ReferenceSection>
      <GdsBox data-gds-tour-target="api-table">
      <ReferenceSection title={i18n.tableTitle} description={i18n.tableDescription}>
        <BodyText>
          Runtime: universal exports are in the package's /server entry and work in Server and Client Components; client exports need a client component; types are TypeScript-only. Defined in is the package that owns the export; Import from is the @sovereignsquad/gds entry that re-exports it, or the package subpath when the umbrella does not.
          {internalApiReferenceEntries.length > 0 ? ` ${internalApiReferenceEntries.length} documented names are not exported from any public entry and are left out.` : ''}
        </BodyText>
        <SimpleDataTable
          columns={[
            { key: 'exportName', header: 'Export' },
            { key: 'packageName', header: 'Defined in' },
            { key: 'kind', header: 'Kind' },
            { key: 'runtime', header: 'Runtime' },
            { key: 'status', header: 'Docs' },
            { key: 'stability', header: 'Stability' },
            { key: 'boundary', header: 'Boundary' },
            { key: 'importPath', header: 'Import from' },
          ]}
          rows={rows}
          getRowKey={(row) => row.id}
        />
      </ReferenceSection>
      </GdsBox>
    </DocsPageShell>
  );
}

export function MaturityPage() {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(maturityCopy, locale);
  const capabilities = getGdsRecommendedMaturityCapabilities();
  const summary = getGdsMaturitySummary();

  return (
    <DocsPageShell title={i18n.title} eyebrow={i18n.eyebrow} lead={i18n.lead}>
      <SiteTourLauncher
        tourId="gds-maturity"
        steps={[
          { id: 'maturity-summary', target: 'maturity-summary', title: 'Delivery maturity at a glance', body: 'The recommended capability groups are counted by lane — production-ready contracts, adoption tooling, and operational release contracts.', placement: 'bottom' },
          { id: 'maturity-benefits', target: 'maturity-benefits', title: 'Issue-backed capabilities', body: 'Each capability is traceable to a GitHub issue with its benefit, owning packages, and primary contracts — no unbacked roadmap claims.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="maturity-summary">
      <ReferenceSection title={i18n.summaryTitle} description={i18n.summaryDescription}>
        <FeatureBand
          columns={4}
          variant="compact"
          items={[
            { id: 'total', title: 'Capabilities', description: `${summary.total} recommended delivery groups are issue-backed and exported.` },
            { id: 'production', title: 'Production ready', description: `${summary['production-ready']} groups ship package-native production contracts.` },
            { id: 'tooling', title: 'Tooling', description: `${summary['adoption-tooling']} group owns adoption governance and migration evidence.` },
            { id: 'ops', title: 'Operations', description: `${summary['operational-contract']} groups define operational release contracts.` },
          ]}
        />
      </ReferenceSection>
      </GdsBox>
      <GdsBox data-gds-tour-target="maturity-benefits">
      <ReferenceSection title={i18n.benefitsTitle} description={i18n.benefitsDescription}>
        <SimpleDataTable
          columns={[
            { key: 'order', header: 'Order' },
            { key: 'title', header: 'Capability' },
            { key: 'benefit', header: 'Benefit' },
            { key: 'packages', header: 'Packages' },
            { key: 'contracts', header: 'Primary contracts' },
          ]}
          rows={capabilities.map((capability) => ({
            id: capability.id,
            order: String(capability.priorityOrder),
            title: capability.title,
            benefit: capability.benefit,
            packages: capability.packageLanes.join(', '),
            contracts: capability.primaryContracts.join(', '),
          }))}
          getRowKey={(row) => row.id}
        />
      </ReferenceSection>
      </GdsBox>
      <ReferenceSection title={i18n.operationsTitle} description={i18n.operationsDescription}>
        {capabilities.map((capability) => (
          <StateBlock
            key={capability.id}
            variant={capability.status === 'adoption-tooling' ? 'info' : 'success'}
            title={`${capability.priorityOrder}. ${capability.title}`}
            description={`States: ${capability.uxStates.join(', ')}. Observability: ${capability.observability.join(', ')}. Rollback: ${capability.rollback}`}
            compact
          />
        ))}
      </ReferenceSection>
    </DocsPageShell>
  );
}

export function UseCasesPage() {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(useCasesCopy, locale);

  return (
    <DocsPageShell title={i18n.title} eyebrow={i18n.eyebrow} lead={i18n.lead}>
      <SiteTourLauncher
        tourId="gds-use-cases"
        steps={[
          { id: 'use-cases-guide', target: 'use-cases-guide', title: 'Pick the lane by product shape', body: 'Each card states the decision rule and the primary GDS contracts for that product shape, so you adopt the right lane before writing local UI.', placement: 'bottom' },
          { id: 'use-cases-contract', target: 'use-cases-contract', title: 'Confirm the operational contract', body: 'The table pairs each use case with its audience, risk, recommended packages, and the checks a product owner should confirm before approving work.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="use-cases-guide">
      <ReferenceSection title={i18n.guideTitle} description={i18n.guideDescription}>
        <FeatureBand
          columns={2}
          items={productUseCases.map((useCase) => ({
            id: useCase.id,
            title: useCase.title,
            description: `${useCase.decisionRule} Primary contracts: ${useCase.primaryContracts.join(', ')}.`,
          }))}
        />
      </ReferenceSection>
      </GdsBox>
      <GdsBox data-gds-tour-target="use-cases-contract">
      <ReferenceSection title="Operational contract" description="Product owners should confirm the delivery lane, risk, checks, and accessibility obligation before approving local UI work.">
        <SimpleDataTable
          columns={[
            { key: 'title', header: 'Use case' },
            { key: 'audience', header: 'Audience' },
            { key: 'risk', header: 'Risk' },
            { key: 'packages', header: 'Packages' },
            { key: 'checks', header: 'Checks' },
          ]}
          rows={productUseCases.map((useCase) => ({
            id: useCase.id,
            title: useCase.title,
            audience: useCase.audience,
            risk: useCase.risk,
            packages: useCase.recommendedPackages.join(', '),
            checks: useCase.operationalChecks.join(' | '),
          }))}
          getRowKey={(row) => row.id}
        />
      </ReferenceSection>
      </GdsBox>
      <ReferenceSection title="Accessibility and recovery" description="Every recommended lane carries explicit accessibility and operational behavior.">
        {productUseCases.map((useCase) => (
          <StateBlock
            key={useCase.id}
            variant={useCase.risk === 'high' ? 'error' : 'info'}
            title={useCase.title}
            description={`${useCase.accessibility} Recovery notes: ${useCase.deliveryNotes.join(' ')}`}
            compact
          />
        ))}
      </ReferenceSection>
    </DocsPageShell>
  );
}

export function InstallPage() {
  const { locale } = useGdsTranslation();

  const copy = getSiteCopy(installCopy, locale);

  return (
    <DocsPageShell pageNavigation
      title={copy.title}
      eyebrow={copy.eyebrow}
      lead={copy.lead}
    >
      <SiteTourLauncher
        tourId="gds-install"
        steps={[
          { id: 'install-registry', target: 'install-registry', title: 'Install from npmjs.com', body: 'Install @sovereignsquad/gds and its peer dependencies from npmjs.com. No .npmrc entry or token is needed.', placement: 'bottom' },
          { id: 'install-provider', target: 'install-provider', title: 'Wrap your app once', body: 'Load the GDS stylesheet, then wrap the app in a single GdsProvider — the one required root that injects theme, tokens, and locale.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="install-registry">
      <ReferenceSection id="install-packages" title={copy.installSectionTitle} description="GDS publishes to npmjs.com: installs need no .npmrc entry and no token. With npm's peer auto-install on (the default since npm 7) the first command is enough; otherwise install the peers too.">
        <DocsCodeBlock code={installCode} language="bash" title={copy.installCodeTitle} />
        <DocsCodeBlock code={peerCode} language="bash" title={copy.peerCodeTitle} />
        <DocsCodeBlock code={granularInstallCode} language="bash" title={copy.granularCodeTitle} />
      </ReferenceSection>
      </GdsBox>

      <SupportedVersionsSection />

      <GdsBox data-gds-tour-target="install-provider">
      <ReferenceSection id="add-provider" title={copy.providerSectionTitle} description="Every React root needs two steps. Import @sovereignsquad/gds/styles.css once (split packages: the same file from gds-theme), before your own styles: it already includes Mantine's core and notifications stylesheets, so do not import those yourself. Then mount one GdsProvider at the root.">
        <DocsCodeBlock code={nextLayoutCode} language="tsx" title={copy.nextLayoutTitle} />
        <DocsCodeBlock code={providerCode} language="tsx" title={copy.providerCodeTitle} />
        <DocsCodeBlock code={nextPageCode} language="tsx" title="Next.js page" />
        <DocsCodeBlock code={datesCssCode} language="tsx" title="Date components" />
        <DocsCodeBlock code={viteBootstrapCode} language="tsx" title={copy.viteBootstrapTitle} />
        <DocsCodeBlock code={scopedPreviewProviderCode} language="tsx" title={copy.scopedPreviewProviderTitle} />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection id="server-components" title="Server Components" description="A Server Component imports GDS from the /server entries and renders it, as the page above does. Components with state, effects or context are client components inside the packages and keep their 'use client' directive, so Next.js renders them across the boundary. The one rule: a Server Component passes only serializable props to a client component, so a function prop such as onClick or a column render comes from your own 'use client' file.">
        <DocsCodeBlock code={clientIslandCode} language="tsx" title="A client component for a function prop" />
        <BodyText>
          The API reference marks each export universal (works in Server and Client Components, from the /server entries) or client (import it from a client component or the /client entries).
        </BodyText>
        <DocsCodeBlock code={siteFacts.nextFixtureConfig} language="js" title="next.config.mjs" />
        <BodyText>
          Every release builds a Next.js App Router app with Server Components against the packed packages, with exactly this config: it needs no transpilePackages, and optimizePackageImports is on because barrel-import rewriting is the setup consumers reported failing.{' '}
          <GdsInlineLink href={siteFacts.nextFixtureUrl}>The whole app is on GitHub</GdsInlineLink>: layout, providers, a Server Component page, a table page and a client-only map page.
        </BodyText>
      </ReferenceSection>

      <ReferenceSection title={copy.adoptSectionTitle} description={copy.adoptSectionDescription}>
        <ReferenceLinkGrid
          items={[
            {
              id: 'shell',
              title: 'DiscoveryShell and navigation',
              description: 'Use shipped shell contracts instead of local AppShell wrappers.',
              href: '/general-design-system/live-proofs/layouts',
            },
            {
              id: 'cards',
              title: 'Listing, food, map, and share surfaces',
              description: 'Use the public discovery and listing contracts before creating custom cards.',
              href: '/general-design-system/live-proofs/surfaces',
            },
            {
              id: 'actions',
              title: 'Semantic actions and auth',
              description: 'Use ActionBar, SemanticButton, provider identity actions, and ShareButtonGroup as the governed interaction path.',
              href: '/general-design-system/live-proofs/semantics',
            },
          ]}
        />
      </ReferenceSection>

      <ReferenceSection id="adoption-ci" title="Optional: check adoption in CI" description="gds-adoption.json is optional. Add it at your repository root only if you run gds-compliance (a dev dependency from the first install command) to check that your app uses the shipped contracts. The app runs the same without it.">
        <DocsCodeBlock code={complianceCode} language="json" title={copy.strictManifestTitle} />
        <DocsCodeBlock code={themeGovernanceCode} language="json" title={copy.themeManifestTitle} />
        <DocsCodeBlock code={consumerCiCode} language="bash" title="Run it in CI" />
      </ReferenceSection>

      <ReferenceSection id="when-something-fails" title="When something fails" description="Handle peer conflicts and compliance failures explicitly. Do not hide retries or continue with a partial install.">
        <DocsCodeBlock code={stylesheetCheckCode} language="js" title="Is the stylesheet loaded?" />
        <SimpleDataTable
          columns={[
            { key: 'symptom', header: 'What you see' },
            { key: 'fix', header: 'Cause and fix' },
          ]}
          rows={troubleshootingRows}
          getRowKey={(row) => row.id}
        />
        <DocsCodeBlock code={failureRecoveryCode} language="bash" title={copy.recoveryCodeTitle} />
        <BodyText>
          Something else? <GdsInlineLink href={`${siteFacts.issuesUrl}?q=is%3Aissue+is%3Aopen`}>Search the open issues</GdsInlineLink>, which are the known problems, or <GdsInlineLink href={siteFacts.discussionsUrl}>ask in Discussions</GdsInlineLink>.
        </BodyText>
      </ReferenceSection>

      <ReferenceSection id="upgrade" title={copy.upgradeSectionTitle} description={copy.upgradeSectionDescription}>
        <DocsCodeBlock code={updateCode} language="bash" title={copy.upgradeCodeTitle} />
      </ReferenceSection>

      <SupportPolicySection />
      <VersioningPolicySection />
      <BrowserSupportSection />
      <ReferenceSection id="adopters" title="Production adopters" description="Products that use GDS in production.">
        <BodyText>No adopters are listed. A product appears here only with its owner&apos;s written permission.</BodyText>
      </ReferenceSection>

      <ReferenceSection id="github-packages-mirror" title="Optional: GitHub Packages mirror" description="Not needed for installs. GitHub Packages mirrors the same packages behind authentication.">
        <DocsCodeBlock code={npmrcCode} language="ini" title={copy.npmrcCodeTitle} />
      </ReferenceSection>
    </DocsPageShell>
  );
}

// Supported versions, generated from the published umbrella manifest and the consumer gates'
// tested versions (scripts/generate-site-facts.mjs).
function SupportedVersionsSection() {
  const peerRows = siteFacts.peers.map((peer) => ({ id: peer.name, name: peer.name, range: peer.range }));
  const testedRows = siteFacts.testedConsumers.map((line) => ({
    id: line.label,
    line: line.label,
    react: line.react,
    mantine: line.mantine,
    next: line.next ?? '—',
    gate: line.gate,
  }));
  return (
    <ReferenceSection
      id="supported-versions"
      title="Supported versions"
      description={`Licence: ${siteFacts.license}. Peer ranges of @sovereignsquad/gds ${siteFacts.version}, and the exact versions the release gates install and build against on every release. CI runs the full release chain on Node ${siteFacts.ciNode} with Mantine ${siteFacts.ciMantineMajors.join(' and ')}; the packages declare no Node engine.`}
    >
      <SimpleDataTable
        columns={[
          { key: 'name', header: 'Peer dependency' },
          { key: 'range', header: 'Supported range' },
        ]}
        rows={peerRows}
        getRowKey={(row) => row.id}
      />
      <SimpleDataTable
        columns={[
          { key: 'line', header: 'Tested consumer' },
          { key: 'react', header: 'React' },
          { key: 'mantine', header: 'Mantine' },
          { key: 'next', header: 'Next.js' },
          { key: 'gate', header: 'Release gate' },
        ]}
        rows={testedRows}
        getRowKey={(row) => row.id}
      />
    </ReferenceSection>
  );
}

const countWord = (count: number) => (count === 1 ? 'one' : String(count));

function SupportPolicySection() {
  return (
    <ReferenceSection id="support" title="Support" description="Support is best effort, through GitHub issues or email. There is no service-level agreement and no guaranteed response time.">
      <BodyText>
        <GdsInlineLink href={siteFacts.issuesUrl}>Open an issue</GdsInlineLink> for a bug or a request, <GdsInlineLink href={siteFacts.discussionsUrl}>ask in Discussions</GdsInlineLink> for a question, or email{' '}
        <GdsInlineLink href={`mailto:${siteFacts.supportEmail}`}>{siteFacts.supportEmail}</GdsInlineLink> for anything that cannot be public.
      </BodyText>
    </ReferenceSection>
  );
}

// Policy numbers, release history and deprecations come from scripts/lib/release-policy.mjs via the site facts.
function VersioningPolicySection() {
  const policy = siteFacts.releasePolicy;
  const earlier = siteFacts.majorReleases.filter((release) => Number(release.version.split('.')[0]) < policy.enforcedFromMajor);
  const earlierWithoutMigration = earlier.filter((release) => !release.hasMigrationSection).length;
  const majorRows = siteFacts.majorReleases.map((release) => ({
    id: release.version,
    version: release.version,
    date: release.date,
    migration: release.hasMigrationSection ? 'Yes' : 'No',
  }));
  const deprecationRows = siteFacts.deprecations.map((item) => ({
    id: `${item.package} ${item.name}`,
    name: item.name,
    package: item.package,
    deprecatedIn: item.deprecatedIn,
    removedIn: item.removedIn ?? 'Not scheduled',
  }));
  return (
    <ReferenceSection
      id="versioning"
      title="Versioning and deprecation"
      description={`GDS follows semantic versioning. A deprecated name stays exported through at least ${countWord(policy.minFullMajorsKept)} full major release after the one that deprecated it. From ${policy.enforcedFromMajor}.0.0 on, every major release has a migration section in its release notes, and there is at most ${countWord(policy.maxMajorsPerQuarter)} major release per calendar quarter. A release gate checks all three.`}
    >
      {earlier.length > 0 ? (
        <BodyText>
          {`${earlier.length} major releases came out between ${earlier[0].date} and ${earlier[earlier.length - 1].date}, before this policy. ${earlierWithoutMigration} of them have no migration section.`}
        </BodyText>
      ) : null}
      <SimpleDataTable
        columns={[
          { key: 'version', header: 'Major release' },
          { key: 'date', header: 'Date' },
          { key: 'migration', header: 'Migration notes' },
        ]}
        rows={majorRows}
        getRowKey={(row) => row.id}
      />
      <SimpleDataTable
        columns={[
          { key: 'name', header: 'Deprecated name' },
          { key: 'package', header: 'Package' },
          { key: 'deprecatedIn', header: 'Deprecated in' },
          { key: 'removedIn', header: 'Removed in' },
        ]}
        rows={deprecationRows}
        getRowKey={(row) => row.id}
      />
    </ReferenceSection>
  );
}

function BrowserSupportSection() {
  const browsers: ReadonlyArray<{ name: string; engine: string; gates: 'all' | readonly string[] }> = siteFacts.testedBrowsers;
  const full = browsers.filter((browser) => browser.gates === 'all');
  const partial = browsers.filter((browser) => browser.gates !== 'all');
  const partialGates = [...new Set(partial.flatMap((browser) => (browser.gates === 'all' ? [] : browser.gates)))];
  const join = (names: readonly string[], word: 'and' | 'or') => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`);
  const fullEngines = [...new Set(full.map((browser) => browser.engine))];
  return (
    <ReferenceSection
      id="browser-support"
      title="Browser support"
      description="Only the browsers the release gates run are listed."
    >
      <SimpleDataTable
        columns={[
          { key: 'name', header: 'Tested browser' },
          { key: 'engine', header: 'Browser engine' },
          { key: 'gates', header: 'Release checks' },
        ]}
        rows={browsers.map((browser) => ({
          id: browser.name,
          name: browser.name,
          engine: browser.engine,
          gates: browser.gates === 'all' ? 'Every browser-driven release check' : `${browser.gates.length} runtime checks`,
        }))}
        getRowKey={(row) => row.id}
      />
      <BodyText>
        {`Every browser-driven release check runs in headless ${join(full.map((browser) => browser.name), 'or')}, on the ${join(fullEngines, 'and')} engine.`}
        {partial.length > 0
          ? ` ${join(partial.map((browser) => browser.name), 'and')} run ${partialGates.length} of the runtime checks in CI: ${partialGates.map((gate) => gate.replace(/^verify:/, '')).join(', ')}. Branded desktop and mobile browsers built on these engines, such as Safari, are not run themselves.`
          : ' No other browser is tested.'}
      </BodyText>
    </ReferenceSection>
  );
}

export function RulebookPage() {
  const { locale } = useGdsTranslation();
  const copy = getRulebookCopy(locale);
  const i18n = copy;

  return (
    <DocsPageShell
      title={i18n.title}
      eyebrow={i18n.eyebrow}
      lead={i18n.lead}
    >
      <SiteTourLauncher
        tourId="gds-governance"
        steps={[
          { id: 'gov-require', target: 'gov-require', title: 'The non-negotiable rules', body: 'These are the standing rules every change on GDS must satisfy — the zero-tolerance quality gate, issue-driven work, and mandatory docs.', placement: 'bottom' },
          { id: 'gov-evidence', target: 'gov-evidence', title: 'Accessibility is enforced', body: 'Stable patterns must publish structured accessibility evidence; missing or stale records fail release verification.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="gov-require">
      <ReferenceSection title={i18n.requireTitle} description={i18n.requireDescription}>
        <FeatureBand
          columns={3}
          items={[
            {
              id: 'reuse',
              title: 'Use shipped contracts first',
              description: 'Shells, listings, actions, detail surfaces, auth, embeds, and feedback should adopt the canonical primitives before any local composition.',
            },
            {
              id: 'missing-parts',
              title: 'Bring missing parts to GDS',
              description: 'A need GDS cannot meet becomes a GDS issue. The product keeps no value, override or copied part of its own.',
            },
            {
              id: 'delete',
              title: 'Delete local pseudo-primitives',
              description: 'If a site-only wrapper has no reusable contract, it should be removed instead of normalized into the system.',
            },
          ]}
        />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection title={i18n.implementedTitle} description={i18n.implementedDescription}>
        <FeatureBand
          columns={4}
          variant="compact"
          items={[
            { id: 'shells', title: 'Shells', description: 'DiscoveryShell, PublicShell, docs/reference shells, and their navigation rhythm.' },
            { id: 'actions', title: 'Actions', description: 'Semantic actions, action bars, and governed CTA hierarchy.' },
            { id: 'content', title: 'Cards & detail', description: 'Listing, food, map, playback, profile, and editorial/display surfaces.' },
            { id: 'reference', title: 'Reference-site helpers', description: 'Theme explorer, docs sections, locale notices, and proof grids used by the official site.' },
          ]}
        />
      </ReferenceSection>

      <ReferenceSection title={i18n.changedTitle} description={i18n.changedDescription}>
        <FeatureBand
          columns={3}
          items={[
            {
              id: 'dependency-policy',
              title: 'Dependency policy',
              description: 'React, Mantine, and Tabler are accepted implementation dependencies only behind GDS-owned contracts and release gates.',
            },
            {
              id: 'api-boundaries',
              title: 'API boundary labels',
              description: 'The API reference now marks export stability and whether a public entry is a GDS contract, Mantine-backed, Tabler-backed, or tooling-only.',
            },
            {
              id: 'one-rule',
              title: 'One rule for every product',
              description: 'The compliance check fails on every hand-written value, direct Mantine or icon import and local control. No setting turns a rule off.',
            },
          ]}
        />
      </ReferenceSection>

      <ReferenceSection title={i18n.fixedTitle} description={i18n.fixedDescription}>
        <ReferenceLinkGrid
          items={[
            {
              id: 'homepage',
              title: 'Homepage and install routes',
              description: 'These routes should compose package-owned docs/reference surfaces instead of hand-built layout wrappers.',
              href: '/general-design-system/',
            },
            {
              id: 'patterns',
              title: 'Pattern catalog',
              description: 'The catalog should show shipped components and contracts through package-owned framing, not local scaffolding.',
              href: '/general-design-system/patterns',
            },
            {
              id: 'demos',
              title: 'Live proofs',
              description: 'The runtime showcase should present real shipped surfaces, not fake nested apps or decorative wrappers.',
              href: '/general-design-system/live-proofs',
            },
          ]}
        />
      </ReferenceSection>

      <ReferenceSection title={i18n.deletedTitle} description={i18n.deletedDescription}>
        <FeatureBand
          columns={3}
          variant="compact"
          items={[
            {
              id: 'fake-apps',
              title: 'Fake nested websites',
              description: 'Contained previews are valid only when preview isolation and owned contrast are both package-owned. Full docs-in-docs shells pretending to be a second site are not.',
            },
            {
              id: 'local-wrappers',
              title: 'Route-local presentation wrappers',
              description: 'Ad hoc Paper/Stack/Group compositions that only make docs look different should be removed.',
            },
            {
              id: 'site-authority',
              title: 'Site-only styling systems',
              description: 'Brand or theme exploration must use the shipped theme helpers, not a parallel token authority.',
            },
          ]}
        />
      </ReferenceSection>
      <GdsBox data-gds-tour-target="gov-evidence">
      <ReferenceSection title="Accessibility evidence rules" description="Stable patterns must publish structured evidence with owner, freshness, WCAG mapping, AT/browser status, known limitations, and recovery text. Missing or stale records fail release verification.">
        <FeatureBand
          columns={3}
          items={[
            {
              id: 'evidence-baseline',
              title: 'No anonymous claims',
              description: 'Accessibility statements must resolve to a concrete registry record with keyboard, focus, and screen-reader behavior instead of narrative marketing copy.',
            },
            {
              id: 'evidence-freshness',
              title: 'Freshness is enforced',
              description: 'Evidence older than the allowed window must be marked expired or the release gate fails.',
            },
            {
              id: 'evidence-recovery',
              title: 'Limitations stay visible',
              description: 'Known limitations require an owner, replacement path, follow-up issue, and recovery guidance before the pattern can remain in the shipped registry.',
            },
          ]}
        />
      </ReferenceSection>
      </GdsBox>

      <ReferenceSection title="For maintainers: releases" description="Repository scripts and release artifacts. Consumers do not need any of this; the Install page covers installing and checking GDS in an app.">
        <DocsCodeBlock code={verificationCode} language="bash" title="Repository verification" />
        <DocsCodeBlock code={maintainerPropagationCode} language="bash" title="After a publish" />
        <DocsCodeBlock code={fallbackInstallCode} language="bash" title="Publish a release bundle" />
        <DocsCodeBlock code={fallbackConsumerInstallCode} language="bash" title="Install from a release bundle (not a documented install path)" />
        <DocsCodeBlock code={clientUpdateTemplate} language="markdown" title="Message to adopters about an upgrade" />
      </ReferenceSection>
    </DocsPageShell>
  );
}

export function TokensPage({
  initialThemeSelection,
  onSiteThemeSelectionChange,
}: {
  initialThemeSelection?: ThemeExplorerSelection;
  onSiteThemeSelectionChange?: (selection: ThemeExplorerSelection) => void;
}) {
  const { locale } = useGdsTranslation();
  const i18n = getSiteCopy(tokensCopy, locale);
  const localizedLists = getThemePageLists(locale);

  return (
    <DocsPageShell
      title={i18n.title}
      eyebrow={i18n.eyebrow}
      lead={i18n.lead}
    >
      {/* Manual launcher only: /themes is visited by the theme-trust, accessibility,
          and forced-colors runtime gates, so it must never auto-open an overlay. */}
      <SiteTourLauncher
        tourId="gds-themes"
        steps={[
          { id: 'themes-explorer', target: 'themes-explorer', title: 'Preview every governed theme', body: 'Switch presets, color scheme, and brand color live. What you pick here is the same token contract your app ships.', placement: 'bottom' },
          { id: 'themes-builder', target: 'themes-builder', title: 'Build your own brand theme', body: 'Generate a governed brand theme from a seed color — the builder emits the token overrides you drop into createBrandTheme.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="themes-explorer">
        <ReferenceThemeExplorer initialSelection={initialThemeSelection} onSelectionChange={onSiteThemeSelectionChange} />
      </GdsBox>
      <GdsBox data-gds-tour-target="themes-builder">
        <ThemeBuilder />
      </GdsBox>
      {/*
        Two atmosphere scales: --gds-vibe-hero (full-width band, 135deg ramp) and
        --gds-vibe-swatch (small surfaces). Using hero's ramp on a swatch renders a hard
        diagonal instead of a wash. Values below read live from the theme.
      */}
      <ReferenceSection
        title="Atmosphere tokens"
        description="A preset publishes its atmosphere at two scales. Use the hero for full-width washes and the swatch for any small surface previewing a theme — a swatch, a legend dot, a chip, a preview tile. The swatch is a radial from the centre, so it reads the same at 40px as at 400px."
      >
        <GdsInline gap="lg" align="center">
          <GdsStack gap="xs" align="center">
            <GdsBox data-gds-theme-swatch aria-hidden="true" />
            <MetadataText>--gds-vibe-swatch</MetadataText>
          </GdsStack>
        </GdsInline>
      </ReferenceSection>
      <ReferenceSection
        title={i18n.lanesTitle}
        description={i18n.lanesDescription}
      >
        <FeatureBand
          columns={4}
          variant="compact"
          items={localizedLists.lanes}
        />
      </ReferenceSection>
      <ReferenceSection
        title={i18n.careTitle}
        description={i18n.careDescription}
      >
        <FeatureBand
          columns={3}
          items={localizedLists.care}
        />
      </ReferenceSection>
      <ReferenceSection
        title={i18n.accessibilityTitle}
        description={i18n.accessibilityDescription}
      >
        <DocsCodeBlock
          code={themeAccessibilityCode}
          title={i18n.accessibilityApiLabel}
        />
        <DocsCodeBlock
          code={themeAccessibilityCliCode}
          title={i18n.accessibilityReleaseLabel}
        />
      </ReferenceSection>
      <ReferenceSection
        title={i18n.linksTitle}
        description={i18n.linksDescription}
      >
        <ReferenceLinkGrid
          items={localizedLists.links}
          columns={2}
        />
      </ReferenceSection>
      <ReferenceSection title="Which brand factory?" description="Both factories return a theme that descends from gdsTheme; pick by what your brand needs to change.">
        <FeatureBand
          columns={3}
          items={[
            {
              id: 'public-brand',
              title: 'createPublicBrandTheme',
              description: 'You change only Mantine-level choices: the primary colour (a Mantine colour name), fonts, flat or editorial surfaces. GDS role colours (page, text, accent, states) stay the default ones, and no contrast check runs.',
            },
            {
              id: 'custom-brand',
              title: 'createBrandTheme({ brandColors, fonts })',
              description: 'Your brand owns its colours as hex values. The five inputs set the --gds-* role map in both schemes, and the factory throws when a checked text pair falls below WCAG AA. It composes createPublicBrandTheme for the Mantine theme.',
            },
            {
              id: 'named-brand',
              title: "createBrandTheme('harbor' | 'ochre')",
              description: 'You use one of the built-in brand lanes, optionally with your own ramp or fonts.',
            },
          ]}
        />
        <GdsInlineLink href="https://github.com/sovereignsquad/general-design-system/blob/main/THEME_GOVERNANCE.md#choosing-a-brand-factory">
          Inputs, roles and contrast scope of each factory
        </GdsInlineLink>
      </ReferenceSection>
    </DocsPageShell>
  );
}
