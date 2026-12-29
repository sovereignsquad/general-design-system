import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { ApiReferencePage, CoveragePage, InstallPage, MaturityPage, OverviewPage, RequestFeaturePage, RulebookPage, TokensPage, UseCasesPage } from './info-pages';
import { siteFacts } from './generated-site-facts';
import { targetGdsVersion } from './site-copy';

describe('playground overview page', () => {
  it('frames the site as the official reference and live proof', () => {
    renderWithGds(<OverviewPage />);

    expect(screen.getAllByRole('heading', { name: 'General Design System' }).length).toBeGreaterThan(0);
    expect(screen.getByText('Official reference and live proof')).toBeTruthy();
    expect(screen.getByText(/One place to understand, install, test, and trust GDS/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Browse patterns' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Open coverage matrix' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Explore themes' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Open live proofs' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Read governance' }).length).toBeGreaterThan(0);
  });

  it('provides the feature-request intake experience', () => {
    renderWithGds(<RequestFeaturePage />);

    expect(screen.getByRole('heading', { name: 'Request a Feature' })).toBeTruthy();
    expect(screen.getByLabelText('Name')).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Organization (optional)')).toBeTruthy();
    expect(screen.getByLabelText('Request type', { selector: 'input' })).toBeTruthy();
    expect(screen.getByLabelText('What capability is missing?')).toBeTruthy();
    expect(screen.getByLabelText('How will this help your product?')).toBeTruthy();
    expect(screen.getByText('Triage and repository hygiene')).toBeTruthy();
    expect(screen.getByText('Mail-client fallback')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open prefilled feature request email/i }).getAttribute('href')).toContain(
      'mailto:gds@moldovancsaba.com',
    );
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy();
  });

  it('renders fully localized install copy for de and fr locales', () => {
    const { unmount } = renderWithGds(<InstallPage />, { locale: 'de' });

    expect(screen.getByRole('heading', { name: 'GDS installieren' })).toBeTruthy();
    expect(screen.getByText(`Öffentlicher ${targetGdsVersion}-Installationspfad`)).toBeTruthy();
    expect(screen.getAllByText(new RegExp(`@sovereignsquad/gds@${targetGdsVersion.replace(/\./g, '\\.')}`)).length).toBeGreaterThan(0);

    unmount();

    renderWithGds(<InstallPage />, { locale: 'fr' });

    expect(screen.getByRole('heading', { name: 'Installer GDS' })).toBeTruthy();
    expect(screen.getByText(`Parcours d’installation public ${targetGdsVersion}`)).toBeTruthy();
  });

  it('publishes the support, versioning, browser and adopter policy from the site facts', () => {
    renderWithGds(<InstallPage />);

    for (const name of ['Support', 'Versioning and deprecation', 'Browser support', 'Production adopters']) {
      expect(screen.getByRole('heading', { name })).toBeTruthy();
    }
    expect(screen.getByText(/no service-level agreement and no guaranteed response time/)).toBeTruthy();
    expect(screen.getByRole('link', { name: siteFacts.supportEmail }).getAttribute('href')).toBe(`mailto:${siteFacts.supportEmail}`);
    expect(screen.getByText(new RegExp(`From ${siteFacts.releasePolicy.enforcedFromMajor}\\.0\\.0 on, every major release has a migration section`))).toBeTruthy();
    for (const release of siteFacts.majorReleases) expect(screen.getByRole('cell', { name: release.version })).toBeTruthy();
    for (const item of siteFacts.deprecations) expect(screen.getAllByRole('cell', { name: item.name }).length).toBeGreaterThan(0);
    for (const browser of siteFacts.testedBrowsers) expect(screen.getByRole('cell', { name: browser.name })).toBeTruthy();
    const partial = (siteFacts.testedBrowsers as ReadonlyArray<{ engine: string; gates: 'all' | readonly string[] }>).filter((browser) => browser.gates !== 'all');
    expect(partial.map((browser) => browser.engine)).toEqual(['Gecko', 'WebKit']);
    for (const browser of partial) expect(screen.getAllByRole('cell', { name: `${browser.gates.length} runtime checks` }).length).toBe(partial.length);
    expect(screen.getByText(/run \d+ of the runtime checks in CI: link-color-runtime/)).toBeTruthy();
    expect(screen.getByText(/No adopters are listed/)).toBeTruthy();
  });

  it('renders parity matrix route with coverage summary', () => {
    renderWithGds(<CoveragePage />);
    expect(screen.getByRole('heading', { name: 'Coverage Matrix' })).toBeTruthy();
    expect(screen.getByText('Pattern parity status')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Accessibility evidence' })).toBeTruthy();
  });

  it('renders API reference, maturity, and product-owner use-case routes', () => {
    const { unmount } = renderWithGds(<ApiReferencePage />);
    expect(screen.getByRole('heading', { name: 'API Reference' })).toBeTruthy();
    expect(screen.getByText('Published package contracts')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Accessibility evidence contract' })).toBeTruthy();
    expect(screen.getAllByText('@sovereignsquad/gds-core').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Import from').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Defined in').length).toBeGreaterThan(0);
    expect(screen.getByText(/Re-exports \d+ runtime exports of gds-theme, gds-core and gds-admin/)).toBeTruthy();
    expect(screen.queryByText('PADEL_AFRICA_GOLD')).toBeNull();
    unmount();

    const maturity = renderWithGds(<MaturityPage />);
    expect(screen.getByRole('heading', { name: 'Maturity Roadmap Delivered' })).toBeTruthy();
    expect(screen.getByText('Seven recommended capability groups')).toBeTruthy();
    expect(screen.getAllByText('Admin delivery contracts').length).toBeGreaterThan(0);
    maturity.unmount();

    renderWithGds(<UseCasesPage />);
    expect(screen.getByRole('heading', { name: 'Use Cases' })).toBeTruthy();
    expect(screen.getByText('Product-owner adoption guide')).toBeTruthy();
    expect(screen.getAllByText('Admin resource manager').length).toBeGreaterThan(0);
  });

  it('keeps localized headings for themes and governance in de/fr', () => {
    const { unmount } = renderWithGds(<RulebookPage />, { locale: 'fr' });
    expect(screen.getByText('Comment appliquer correctement les règles')).toBeTruthy();
    expect(screen.getByText('Accessibility evidence rules')).toBeTruthy();
    unmount();

    renderWithGds(<TokensPage />, { locale: 'de' });
    expect(screen.getByText('Offizieller Theme-Explorer')).toBeTruthy();
  });

  it('renders additional fully-covered locales for install and overview', () => {
    const { unmount } = renderWithGds(<InstallPage />, { locale: 'it' });
    expect(screen.getByRole('heading', { name: 'Installare GDS' })).toBeTruthy();
    unmount();

    renderWithGds(<OverviewPage />, { locale: 'hu' });
    expect(screen.getByText('Hivatalos referencia és élő demó')).toBeTruthy();
  });

  it('does not show English overview card copy when Russian is selected', () => {
    renderWithGds(<OverviewPage />, { locale: 'ru' });

    expect(screen.getByText('Операционная ясность')).toBeTruthy();
    expect(screen.getByText('Публичное доверие')).toBeTruthy();
    expect(screen.getAllByText('Открыть паттерны').length).toBeGreaterThan(0);
    expect(screen.queryByText('Operational clarity')).toBeNull();
    expect(screen.queryByText('Public trust')).toBeNull();
    expect(screen.queryByText('Browse patterns')).toBeNull();
  });
});
