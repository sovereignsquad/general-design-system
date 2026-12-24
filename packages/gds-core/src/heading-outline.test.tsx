import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useEffect, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import * as admin from '../../gds-admin/src';
import * as core from '.';
import * as explorer from './reference-theme-explorer';

const { ReferenceThemeExplorer } = explorer;
const root = resolve(__dirname, '../../..');
const noop = () => {};
const body = <span>Body</span>;

function StartedTour() {
  const tour = core.useGdsTour();
  useEffect(() => {
    Element.prototype.scrollIntoView = noop;
    tour.start('t', [{ id: 's', target: 'x', title: 'Step', body: 'Body' }]);
  }, []);
  return <span data-gds-tour-target="x">Target</span>;
}

const gate = { id: 'g', state: 'locked' as const, title: 'Members', description: 'Sign in', protectedContentPolicy: 'never-render-while-locked' as const };
const overlay = { opened: true, onClose: noop, title: 'Title', children: body };
const card = { title: 'Title' };
const partnerLabels = { back: 'Back', photos: 'Photos', website: 'Website', menu: 'Menu', share: 'Share', copied: 'Copied', shareFailed: 'Failed', tip: 'Tip' };

function OpenPalette() {
  const { open } = core.useCommandLauncher();
  useEffect(() => {
    open();
  }, []);
  return null;
}

/** Each component in the heading table, rendered with default props and the content that shows its headings. */
const fixtures: Record<string, ReactElement> = {
  AccentPanel: <core.AccentPanel title="Title">{body}</core.AccentPanel>,
  AccessSummary: <core.AccessSummary title="Title" roles={['admin']} />,
  AdminDetailDrawer: <admin.AdminDetailDrawer {...overlay} />,
  AdminModal: <admin.AdminModal {...overlay} />,
  AdminResourceEmptyState: <admin.AdminResourceEmptyState />,
  AdminResourceToolbar: <admin.AdminResourceToolbar title="Title" />,
  AppShell: <admin.AppShell logoText="Brand">{body}</admin.AppShell>,
  ArticleShell: <core.ArticleShell title="Title">{body}</core.ArticleShell>,
  AuthShell: <core.AuthShell title="Title">{body}</core.AuthShell>,
  BrowseSurface: <core.BrowseSurface title="Title" content={body} />,
  CardTitle: <core.CardTitle>Title</core.CardTitle>,
  ChartTokenPanel: <core.ChartTokenPanel title="Title" summary="Summary" />,
  CommandPalette: <core.CommandRegistryProvider><core.CommandPalette opened onClose={noop} actions={[]} /></core.CommandRegistryProvider>,
  CommandRegistryProvider: <core.CommandRegistryProvider><OpenPalette /></core.CommandRegistryProvider>,
  AdminResourceManager: <admin.AdminResourceManager records={[]} title="Title" />,
  KanbanColumn: <core.KanbanColumn column={{ id: 'c', title: 'Column', items: [] }} columns={[]} />,
  MissingDataPrompt: <core.MissingDataPrompt />,
  ConfirmDialog: <core.ConfirmDialog opened onClose={noop} onConfirm={noop} title="Title">{body}</core.ConfirmDialog>,
  DocsPageShell: <core.DocsPageShell title="Title">{body}</core.DocsPageShell>,
  EditorialCard: <core.EditorialCard {...card} />,
  EditorialHero: <core.EditorialHero title="Title" />,
  EmptyState: <core.EmptyState title="Title" description="Text" />,
  EvidencePanel: <core.EvidencePanel title="Title" />,
  FeatureBand: <core.FeatureBand items={[{ id: 'a', title: 'Item' }]} />,
  FilterDrawer: <core.FilterDrawer opened onClose={noop} title="Title">{body}</core.FilterDrawer>,
  FoodMenuSection: <core.FoodMenuSection title="Menu" categories={[{ id: 'c', title: 'Mains', items: [] }]} showEmptyCategories />,
  FormSection: <admin.FormSection title="Title">{body}</admin.FormSection>,
  GdsAccessGate: <core.GdsAccessGate {...gate} preview={body} protectedContent={body} />,
  GdsContentPatternCatalog: <core.GdsContentPatternCatalog />,
  GdsDialog: <core.GdsDialog id="dg" {...overlay} />,
  GdsSheet: <core.GdsSheet id="sh" {...overlay} />,
  GdsSidePanel: <core.GdsSidePanel id="sp" {...overlay} />,
  GdsTitle: <core.GdsTitle>Title</core.GdsTitle>,
  WorkspaceHeader: <admin.WorkspaceHeader title="Title" />,
  GdsDesignHandoffCatalog: <core.GdsDesignHandoffCatalog />,
  GdsDrawer: <core.GdsDrawer id="d" {...overlay} />,
  GdsEmptyStateTemplate: <core.GdsEmptyStateTemplate title="Title" />,
  GdsMapPinPreviewCard: <core.GdsMapPinPreviewCard title="Title" />,
  GdsModal: <core.GdsModal id="m" {...overlay} />,
  GdsPageTemplateCatalog: <core.GdsPageTemplateCatalog />,
  GdsPageTitle: <core.GdsPageTitle>Title</core.GdsPageTitle>,
  GdsReleaseNotes: <core.GdsReleaseNotes releases={[{ version: '1.0.0', date: '2026-01-01', major: 1, sections: [{ heading: [{ kind: 'text', text: 'Added' }], blocks: [] }] }]} />,
  GdsSchemaForm: <core.GdsSchemaForm schema={{ id: 's', title: 'Title', fields: [] }} onSubmit={noop} />,
  GdsSiteSearch: <core.GdsSiteSearch opened onClose={noop} items={[]} onNavigate={noop} />,
  GdsStatFigure: <core.GdsStatFigure label="Orders" value="3" />,
  GdsThemeCardWall: <core.GdsThemeCardWall label="Themes" value="default" onChange={noop} presets={['default']} />,
  GdsThemeGeometryReference: <core.GdsThemeGeometryReference />,
  GdsTourProvider: <core.GdsTourProvider><StartedTour /></core.GdsTourProvider>,
  GdsUsageGuidance: <core.GdsUsageGuidance whenToUse="Now" />,
  GdsWizardStepper: <core.GdsWizardStepper steps={[{ id: 'a', title: 'Step', children: body } as never]} activeStep={0} />,
  GdsWorkspaceInboxTemplate: <core.GdsWorkspaceInboxTemplate title="Inbox" threadList={body} detail={body} detailTitle="Thread" hasSelection />,
  KanbanBoard: <core.KanbanBoard title="Board" columns={[{ id: 'c', title: 'Column', items: [] }]} />,
  ListingCard: <core.ListingCard {...card} />,
  MapPanel: <core.MapPanel title="Title" />,
  MediaCard: <core.MediaCard title="Title" image={body} />,
  MediaPreviewCard: <core.MediaPreviewCard title="Title" alt="Alt" />,
  MetricCard: <core.MetricCard label="Orders" value="1,240" />,
  NotificationCenterView: <core.NotificationCenterView notifications={[]} />,
  BannerNotice: <core.BannerNotice title="Title" message="Message" />,
  PageHeader: <core.PageHeader title="Title" />,
  'PageHeader (gds-admin)': <admin.PageHeader title="Title" />,
  PageTitle: <core.PageTitle>Title</core.PageTitle>,
  PartnerAboutPageSections: <core.PartnerAboutPageSections title="About" sections={[{ id: 'a', title: 'Section', body: 'Text' }]} />,
  PartnerContactBlock: <core.PartnerContactBlock title="Contact" />,
  PartnerFaqList: <core.PartnerFaqList items={[{ id: 'a', question: 'Question?', answer: 'Answer' }]} />,
  PartnerDiscoveryFilters: <core.PartnerDiscoveryFilters opened onClose={noop} labels={{ filters: 'Filters' } as never} amenities={[]} value={{ amenities: [], prices: [] } as never} />,
  PartnerListIndex: <core.PartnerListIndex title="Lists" items={[]} />,
  PartnerNewsletterCapture: <core.PartnerNewsletterCapture opened onDismiss={noop} labels={{ title: 'Newsletter' } as never} />,
  PartnerPlaceDetailTemplate: <core.PartnerPlaceDetailTemplate backHref="#" labels={partnerLabels} place={{ id: 'p', title: 'Place', amenities: [] }} />,
  PartnerSubmissionEntry: <core.PartnerSubmissionEntry title="Submit" form={body} />,
  PlaceholderPanel: <core.PlaceholderPanel title="Title" description="Text" mode="placeholder" />,
  PlaybackSurface: <core.PlaybackSurface title="Title" state="ready" />,
  ProductCard: <core.ProductCard {...card} />,
  ProgressCard: <core.ProgressCard label="Label" value="3 of 5" progress={60} />,
  PublicBrandFooter: <core.PublicBrandFooter brandTitle="Brand" />,
  PublicFlowShell: <core.PublicFlowShell stage={{ id: 's', title: 'Stage', status: 'ready' }} />,
  PublicFoodCard: <core.PublicFoodCard title="Title" state="available" />,
  PublicProductCard: <core.PublicProductCard {...card} />,
  ReferenceLinkGrid: <core.ReferenceLinkGrid items={[{ id: 'a', title: 'Item', description: 'Text', href: '#a' } as never]} />,
  ReferenceThemeExplorer: <ReferenceThemeExplorer />,
  ReportingSection: <core.ReportingSection title="Title" />,
  SectionPanel: <core.SectionPanel title="Title">{body}</core.SectionPanel>,
  SectionTitle: <core.SectionTitle>Title</core.SectionTitle>,
  StateBlock: <core.StateBlock variant="empty" title="Title" />,
  StatsSection: <core.StatsSection title="Title">{body}</core.StatsSection>,
};

const table = readFileSync(resolve(root, 'docs/ACCESSIBILITY_PER_COMPONENT.md'), 'utf8')
  .split('## Heading levels')[1]
  ?.split('\n## ')[0]
  .split('\n')
  .filter((line) => line.startsWith('| `'))
  .map((line) => {
    const [name, source, element, prop] = line.split('|').slice(1).map((cell) => cell.trim());
    return { name: name.replace(/`/g, ''), source: source.replace(/`/g, ''), element: element.replace(/`/g, ''), prop: prop.replace(/`/g, '') };
  }) ?? [];

const headingMarkup = /<(GdsTitle|GdsPageTitle|PageTitle|SectionTitle|CardTitle|Title|Modal|Drawer)\b|<h[1-6][\s>]|component=("h[1-6]"|\{[^}]*`h\$)/;

function sourcesWithHeadings() {
  return ['gds-core', 'gds-admin'].flatMap((pkg) => readdirSync(resolve(root, `packages/${pkg}/src`))
    .filter((file) => file.endsWith('.tsx') && !file.includes('.test'))
    .filter((file) => readFileSync(resolve(root, `packages/${pkg}/src/${file}`), 'utf8')
      .split('\n')
      .some((line) => !/^\s*(\*|\/\/|\/\*)/.test(line) && headingMarkup.test(line)))
    .map((file) => `${pkg}/src/${file}`));
}

/** Public components whose own file writes their heading, directly or through a declaration in it. */
function exportsWithHeadings() {
  const publicNames = new Set([core, admin, explorer].flatMap((entry) => Object.keys(entry)).filter((name) => /^[A-Z]/.test(name)));
  return sourcesWithHeadings().flatMap((source) => {
    const declarations = readFileSync(resolve(root, `packages/${source}`), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(/^(?=(?:export )?(?:default )?(?:const|function|interface|type|class) )/m)
      .flatMap((text) => {
        const name = /^(?:export )?(?:default )?(?:const|function|class) (\w+)/.exec(text)?.[1];
        return name ? [{ name, text }] : [];
      });
    const writers = new Set<string>();
    let size = -1;
    while (size !== writers.size) {
      size = writers.size;
      for (const { name, text } of declarations) {
        if (headingMarkup.test(text) || [...writers].some((writer) => new RegExp(`<${writer}\\b|\\b${writer}\\(`).test(text.replace(name, '')))) writers.add(name);
      }
    }
    return [...writers].filter((name) => publicNames.has(name));
  });
}

/** `h1, h3` for the distinct heading elements in the document, or `none`. */
function renderedHeadings() {
  const levels = [...document.body.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((node) => node.tagName.toLowerCase());
  return [...new Set(levels)].sort().join(', ') || 'none';
}

describe('heading table in docs/ACCESSIBILITY_PER_COMPONENT.md', () => {
  it('lists every source file that writes a heading', () => {
    expect([...new Set(table.map((row) => row.source))].sort()).toEqual(sourcesWithHeadings().sort());
  });

  it('lists every public component that writes a heading', () => {
    const listed = new Set(table.map((row) => row.name));
    expect(exportsWithHeadings()).toContain('SectionPanel');
    expect(exportsWithHeadings().filter((name) => !listed.has(name))).toEqual([]);
  });

  it('lists the components this test renders', () => {
    expect(table.map((row) => row.name).sort()).toEqual(Object.keys(fixtures).sort());
  });

  it('names props that exist in the source or the props interface', () => {
    const coreSources = readdirSync(resolve(root, 'packages/gds-core/src'))
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test'))
      .map((file) => readFileSync(resolve(root, `packages/gds-core/src/${file}`), 'utf8'));
    for (const row of table.filter((entry) => entry.prop !== '-')) {
      const declared = [readFileSync(resolve(root, `packages/${row.source}`), 'utf8'), ...coreSources.filter((source) => source.includes(`interface ${row.name}Props`))];
      expect(declared.join('\n'), row.name).toMatch(new RegExp(`\\b${row.prop}\\??:`));
    }
  });

  it.each(table.map((row) => [row.name, row.element]))('%s renders %s by default', async (name, element) => {
    renderWithGds(fixtures[name]);
    await waitFor(() => expect(renderedHeadings()).toBe(element));
    expect(document.body.querySelector('h1 p, h2 p, h3 p, h4 p, h5 p, h6 p')).toBeNull();
  });
});

describe('title size by level', () => {
  const size = (ui: ReactElement) => {
    const { container, unmount } = renderWithGds(ui);
    const heading = container.querySelector('h1, h2, h3, h4, h5, h6') as HTMLElement;
    const value = /--mantine-(h\d)-font-size/.exec(heading.getAttribute('style') ?? '')?.[1];
    unmount();
    return value;
  };

  it('draws AuthShell at h2 size for levels 1 and 2, and at its own level below that', () => {
    const shell = (order?: 1 | 2 | 4) => size(<core.AuthShell title="Title" titleOrder={order}>{body}</core.AuthShell>);
    expect([shell(), shell(2), shell(4)]).toEqual(['h2', 'h2', 'h4']);
  });

  it('draws EmptyState at the size of its level', () => {
    const state = (order?: 2 | 4) => size(<core.EmptyState title="Title" titleOrder={order} />);
    expect([state(), state(2), state(4)]).toEqual(['h3', 'h2', 'h4']);
  });
});
