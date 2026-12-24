import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GDS_ACCENT_NAMES, GDS_ACCENT_SHADES } from '@sovereignsquad/gds-theme';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { PatternFamilyPage, PatternsIndexPage } from './pattern-pages';
import { patternRegistry } from './pattern-registry';
import { getLegacyRedirects, resolveSitePath } from './site-routes';
import { TokensPage } from './info-pages';
import { ComponentsIndexPage } from './components-index-page';
import { SystemsPage } from './systems-page';

describe('playground pattern registry', () => {
  it('keeps ids and anchors unique', () => {
    const ids = patternRegistry.map((entry) => entry.id);
    const anchors = patternRegistry.map((entry) => entry.anchor);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  it('assigns each entry to the expected family route', () => {
    for (const entry of patternRegistry) {
      expect(entry.route).toBe(resolveSitePath(`/patterns/${entry.family}`));
      expect(getLegacyRedirects().some((redirect) => redirect.legacyPath === entry.route)).toBe(false);
      expect(entry.anchor).toBe(entry.id);
    }
  });

  // A 'live-proof' status must correspond to an actual case in pattern-pages.tsx or a
  // sourceComponent; otherwise the status can be wrong while every entry still says
  // 'live-proof'. `verify:pattern-live-proof` enforces the same rule at build time.
  it('only claims live-proof for patterns the catalog actually renders', () => {
    const demoCases = new Set(
      [...readFileSync(resolve(process.cwd(), 'apps/playground/src/pattern-pages.tsx'), 'utf8')
        .matchAll(/case '([^']+)':/g)].map((match) => match[1]),
    );

    const unproven = patternRegistry
      .filter((entry) => entry.coverageStatus === 'live-proof')
      .filter((entry) => !demoCases.has(entry.id) && !entry.sourceComponent)
      .map((entry) => entry.id);

    expect(unproven).toEqual([]);
    expect(patternRegistry.some((entry) => entry.coverageStatus === 'live-proof')).toBe(true);
    for (const entry of patternRegistry) {
      expect(['live-proof', 'static-reference', 'pending-primitive', 'blocked']).toContain(entry.coverageStatus);
    }
  });

  it('keeps canonical docs and reference-site primitives represented', () => {
    const ids = new Set(patternRegistry.map((entry) => entry.id));
    const requiredReferenceIds = [
      'docs-shell',
      'reference-section',
      'reference-link-grid',
      'reference-locale-notice',
      'reference-theme-explorer',
      'reference-site-shell',
    ];

    for (const id of requiredReferenceIds) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it('renders the pattern index page', () => {
    renderWithGds(<PatternsIndexPage />);

    expect(screen.getByText('Pattern Catalog')).toBeTruthy();
    expect(screen.getByText('Access & Recovery')).toBeTruthy();
    // Top-level sections are introduced, not listed as pattern families.
    expect(screen.getByText('Three ways into GDS')).toBeTruthy();
    expect(screen.queryByText('Foundations')).toBeNull();
    expect(screen.getByText(/Every exported building block, A to Z: \d+ components\./)).toBeTruthy();
  });

  it('renders a public family page with the documented entries', () => {
    renderWithGds(<PatternFamilyPage family="public" />);

    expect(screen.getAllByText('Public, Editorial, & Docs').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Public Shells' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Editorial Hero' })).toBeTruthy();
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(4);
  });

  it('mounts the live GdsSchemaForm demo (checkbox-group + repeatable) in the Forms entry', () => {
    renderWithGds(<PatternFamilyPage family="operations" />);

    // Schema-generated form title + field labels (checkbox-group and repeatable)
    expect(screen.getByText('Project intake')).toBeTruthy();
    expect(screen.getByText('Notification channels')).toBeTruthy();
    // checkbox-group options render as themed checkboxes
    expect(screen.getByRole('checkbox', { name: 'Email' })).toBeTruthy();
    // repeatable row group exposes an add-row control
    expect(screen.getByRole('button', { name: 'Add member' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Submit intake' })).toBeTruthy();
  });

  // Rendering all six families in jsdom under full-suite contention exceeds the 15s default.
  it('renders every family route with headings and navigable demo links', () => {
    const families = ['foundations', 'public', 'operations', 'data', 'access', 'feedback'] as const;

    for (const family of families) {
      const { unmount } = renderWithGds(<PatternFamilyPage family={family} />);

      expect(screen.getAllByRole('heading', { level: 1 }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('heading').length).toBeGreaterThan(3);
      expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
      expect(screen.getByRole('heading', { name: 'How to use this family' })).toBeTruthy();
      expect(screen.getByText('Live runtime proof')).toBeTruthy();
      unmount();
    }
  }, 30000);

  // /components and /systems don't route through PatternFamilyPage — they compose
  // FamilyEntryBrowser directly with their own header content — so they need their own
  // render check rather than joining the PatternFamilyPage loop above.
  it('renders the components and systems hosting sections with headings and navigable demo links', () => {
    renderWithGds(<ComponentsIndexPage />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(3);
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Jump to section' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Buttons' })).toBeTruthy();

    const { unmount } = renderWithGds(<SystemsPage />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(3);
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Badges').length).toBeGreaterThan(0);
    unmount();
  }, 30000);

  it('links every Components page destination to a current route, with unique section titles', () => {
    const { container, unmount } = renderWithGds(<ComponentsIndexPage />);
    const legacy = new Set(getLegacyRedirects().map((redirect) => `/general-design-system${redirect.legacyPath}`));
    const hrefs = [...container.querySelectorAll('a[href]')].map((link) => link.getAttribute('href') ?? '');
    expect(hrefs.filter((href) => legacy.has(href.split('#')[0]))).toEqual([]);

    // Component names link to the entry that renders them.
    const badgeLink = screen.getAllByRole('link').find((link) => link.textContent === 'SemanticButton');
    expect(badgeLink?.getAttribute('href')).toMatch(/^\/general-design-system\/[a-z/-]+#entry-/);

    // "Where components are documented" cards link to a section on a page; each reads differently.
    const homeCards = [...container.querySelectorAll('h4 > a[data-gds-target-exception="reference-link-grid-card"][href^="/general-design-system/"][href*="#section-"]')];
    const cardTexts = homeCards.map((card) => card.textContent);
    expect(homeCards.length).toBeGreaterThan(1);
    expect(cardTexts.filter((text, index) => cardTexts.indexOf(text) !== index)).toEqual([]);

    for (const kind of ['Foundations', 'Components', 'Patterns', 'Systems']) {
      expect(screen.getAllByText(kind).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/sections? on this page, largest first/)).toBeTruthy();
    // The Buttons entry shows every emphasis, the destructive one included.
    const buttonLabels = [...container.querySelectorAll('#entry-buttons button')].map((button) => button.textContent);
    expect(buttonLabels.slice(0, 4)).toEqual(['Save', 'Cancel', 'Preview', 'Delete']);
    unmount();
  }, 30000);

  it('renders the interactive tokens theme lab', () => {
    renderWithGds(<TokensPage />);

    expect(screen.getByText('Theme Lab')).toBeTruthy();
    expect(screen.getByText('Live Theme Preview')).toBeTruthy();
    expect(screen.getByText('Unsupported lane boundary')).toBeTruthy();
    expect(screen.getAllByLabelText('Preset').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Preview color scheme').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Open theme governance' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open exception-surface rules' })).toBeTruthy();
  });

  it('keeps the auth shell example one level below its entry heading', () => {
    const { container, unmount } = renderWithGds(<PatternFamilyPage family="access" />);

    const entry = container.querySelector('#entry-auth-shells');
    expect(entry).not.toBeNull();
    const entryHeading = entry!.querySelector('h3');
    expect(entryHeading?.textContent).toBe('Auth Shells');
    const exampleTitle = [...entry!.querySelectorAll('h2, h3, h4')].find((heading) => heading.textContent === 'Sign in to GDS');
    expect(exampleTitle?.tagName).toBe('H4');
    unmount();
  });
});

describe('numbers quoted in coverage metadata match the system', () => {
  it('the accent census in the export-coverage rationale matches the constants', () => {
    const source = readFileSync(resolve(process.cwd(), 'apps/playground/src/pattern-export-coverage.ts'), 'utf8');
    const match = /(\d+)\s+accents\s+x\s+(\d+)\s+darker-only levels/.exec(source);
    expect(match, 'the accent census sentence must still be present to be checked').toBeTruthy();
    expect(Number(match![1])).toBe(GDS_ACCENT_NAMES.length);
    expect(Number(match![2])).toBe(GDS_ACCENT_SHADES.length);
  });
});
