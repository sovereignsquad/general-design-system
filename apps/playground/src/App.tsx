import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { loadSitePhraseIndex } from './site-phrase-translation';
import { isMachineTranslatedLocale } from './locale-review';
import { MachineTranslationNotice } from './machine-translation-notice';
import { BrowserRouter as Router, Link, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router';
import {
  GdsProvider,
  useGdsLocalePreference,
  useGdsTranslation,
  useGdsThemePresetState,
} from '@sovereignsquad/gds-theme';
import type { GdsSearchItem } from '@sovereignsquad/gds-core';
import { useGdsDomPhraseTranslation,
  DocsHeaderActionSelect,
  DocsShell,
  GdsContainer,
  GdsPageFrame,
  GdsRouteScroll,
  GdsSearchButton,
  GdsSiteSearch,
  GdsTourProvider,
  ReferenceLocaleNotice,
  SidebarNavItem,
  StateBlock,
  ThemeToggle,
  InlineEmphasis,
} from '@sovereignsquad/gds-core';
// ThemeExplorerSelection ships from the reference-theme-explorer subpath, not the main barrel.
import type { ThemeExplorerSelection } from '@sovereignsquad/gds-core/reference-theme-explorer';
import {
  getLegacyRedirects,
  getPrimaryRoutes,
  getRouteLabel,
  getSecondaryRoutes,
  isRouteActive,
} from './site-routes';
import { loadLanguageFont } from './language-fonts';
import { getFullCopyLocalesForRoute, hasFullRouteLocalization } from './locale-coverage';
import { SiteFooter } from './site-footer';
import {
  getAppShellCopy,
  getSiteHeaderContext,
  getSiteLocale,
  getSiteLocaleOptions,
  getSiteRouteLabel,
  siteLocaleRegistry,
} from './site-copy';

const PatternsIndexPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: module.PatternsIndexPage };
});

const FoundationsPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="foundations" /> };
});

const PublicPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="public" /> };
});

const OperationsPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="operations" /> };
});

const DataPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="data" /> };
});

const AccessPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="access" /> };
});

const FeedbackPatternPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: () => <module.PatternFamilyPage family="feedback" /> };
});

const CardsPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.CardsPage };
});

const FoodMenuPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.FoodMenuPage };
});

const PlaybackPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.PlaybackPage };
});

const LiveProofsPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.LiveProofsPage };
});

const LayoutsPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.LayoutsPage };
});

const VocabularyPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.VocabularyPage };
});

const AnalyticsPage = lazy(async () => {
  const module = await import('./showcase-pages');
  return { default: module.AnalyticsPage };
});

const OverviewPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.OverviewPage };
});

const InstallPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.InstallPage };
});

const SystemsPage = lazy(async () => {
  const module = await import('./systems-page');
  return { default: module.SystemsPage };
});
const ComponentsIndexPage = lazy(async () => {
  const module = await import('./components-index-page');
  return { default: module.ComponentsIndexPage };
});
const CoveragePage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.CoveragePage };
});

const ApiReferencePage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.ApiReferencePage };
});

const MaturityPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.MaturityPage };
});

const UseCasesPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.UseCasesPage };
});

const RulebookPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.RulebookPage };
});

const TokensPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.TokensPage };
});

const RequestFeaturePage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.RequestFeaturePage };
});

const AiPage = lazy(async () => {
  const module = await import('./info-pages');
  return { default: module.AiPage };
});

const ReleaseNotesPage = lazy(async () => {
  const module = await import('./release-notes-page');
  return { default: module.ReleaseNotesPage };
});
const FullScreenWorkspacePage = lazy(async () => {
  const module = await import('./full-screen-workspace-page');
  return { default: module.FullScreenWorkspacePage };
});
const FullScreenSignInPage = lazy(async () => {
  const module = await import('./full-screen-sign-in-page');
  return { default: module.FullScreenSignInPage };
});
const ShopPage = lazy(async () => {
  const module = await import('./shop-page');
  return { default: module.ShopPage };
});
const FullScreenChatPage = lazy(async () => {
  const module = await import('./full-screen-chat-page');
  return { default: module.FullScreenChatPage };
});
const StyleProfilesPage = lazy(async () => {
  const module = await import('./pattern-pages');
  return { default: module.StyleProfilesPage };
});

function RouteFallback() {
  const { locale } = useGdsTranslation();
  const copy = getAppShellCopy(locale);

  return (
    <StateBlock
      variant="loading"
      title={copy.routeFallbackTitle}
      description={copy.routeFallbackDescription}
    />
  );
}

function PlaygroundContent() {
  const { locale, setLocale } = useGdsLocalePreference({
    supported: Object.keys(siteLocaleRegistry),
    storageKey: 'gds-reference-locale',
  });
  const {
    selection: siteThemeSelection,
    setSelection: setSiteThemeSelection,
    setScheme: setSiteThemeScheme,
  } = useGdsThemePresetState({ storageKey: 'gds-reference-theme-selection' });
  const location = useLocation();
  const navigationType = useNavigationType();
  const routeLocaleIds = getFullCopyLocalesForRoute(location.pathname);
  const routeLocaleOptions = getSiteLocaleOptions(routeLocaleIds);
  const effectiveLocale = hasFullRouteLocalization(location.pathname, locale) ? locale : 'en';
  const effectiveSiteLocale = getSiteLocale(effectiveLocale);
  const appShell = getAppShellCopy(effectiveLocale);
  useEffect(() => void loadLanguageFont(effectiveLocale), [effectiveLocale]);
  const handleSiteThemeSelectionChange = useCallback((selection: ThemeExplorerSelection) => {
    setSiteThemeSelection(selection);
  }, [setSiteThemeSelection]);

  const primaryRoutes = getPrimaryRoutes();
  const demoRoutes = getSecondaryRoutes('live-proofs');
  // Every resources page is reachable from every page, release notes first; the live-proof demos
  // join them while a live proof is open.
  const resourceRoutes = [...getSecondaryRoutes('resources')].sort((a, b) => Number(b.id === 'releases') - Number(a.id === 'releases'));
  const secondaryRoutes = location.pathname.startsWith('/live-proofs') ? [...resourceRoutes, ...demoRoutes] : resourceRoutes;

  const primaryNavigation = primaryRoutes.map((route) => (
    <SidebarNavItem
      key={route.id}
      action={route.action}
      label={getSiteRouteLabel(route.id, getRouteLabel(route), effectiveLocale)}
      component={Link}
      to={route.path}
      active={isRouteActive(location.pathname, route)}
    />
  ));

  const secondaryNavigation = secondaryRoutes.map((route) => (
    <SidebarNavItem
      key={route.id}
      action={route.action}
      label={getSiteRouteLabel(route.id, getRouteLabel(route), effectiveLocale)}
      component={Link}
      to={route.path}
      active={isRouteActive(location.pathname, route)}
    />
  ));

  const headerContext = getSiteHeaderContext(location.pathname, effectiveLocale);

  // Engine and observer lifecycle live in gds-core; this site supplies only the phrase-pack loader.
  useGdsDomPhraseTranslation({
    root: typeof document === 'undefined' ? null : document.getElementById('root'),
    locale: effectiveLocale,
    loadIndex: loadSitePhraseIndex,
    routeKey: location.pathname,
    overlays: true,
  });

  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchIndex, setSearchIndex] = useState<GdsSearchItem[] | undefined>(undefined);
  const openSearch = useCallback(() => {
    setSearchOpen(true);
    if (!searchIndex) {
      void import('./generated-site-search-index').then((module) => setSearchIndex(module.siteSearchIndex));
    }
  }, [searchIndex]);

  const headerActions = (
    <>
      <GdsSearchButton onOpen={openSearch} />
      <DocsHeaderActionSelect
        label={appShell.localeSelectLabel}
        value={effectiveLocale}
        options={routeLocaleOptions.map(([id, localeValue]) => ({
          value: id,
          label: localeValue.label,
        }))}
        onChange={setLocale}
      />
      <ThemeToggle
        onColorSchemeChange={setSiteThemeScheme}
      />
    </>
  );

  return (
    <GdsProvider
      locale={effectiveLocale}
      messages={effectiveSiteLocale.messages}
      theme={siteThemeSelection.theme}
      defaultColorScheme={siteThemeSelection.colorScheme}
      forceColorScheme={siteThemeSelection.colorScheme === 'auto' ? undefined : siteThemeSelection.colorScheme}
    >
      <GdsTourProvider>
      <GdsRouteScroll
        pathname={location.pathname}
        hash={location.hash}
        locationKey={location.key}
        navigationType={navigationType}
      />
      <GdsSiteSearch
        opened={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchIndex}
        onNavigate={(item) => navigate(item.href)}
      />
      <Routes>
      {/* Its own full screen, outside the documentation shell. */}
      <Route path="/live-proofs/full-screen-chat" element={<Suspense fallback={<GdsPageFrame component="main"><GdsContainer><RouteFallback /></GdsContainer></GdsPageFrame>}><FullScreenChatPage /></Suspense>} />
      <Route path="/live-proofs/full-screen-sign-in" element={<Suspense fallback={<GdsPageFrame component="main"><GdsContainer><RouteFallback /></GdsContainer></GdsPageFrame>}><FullScreenSignInPage /></Suspense>} />
      <Route path="/live-proofs/full-screen-workspace" element={<Suspense fallback={<GdsPageFrame component="main"><GdsContainer><RouteFallback /></GdsContainer></GdsPageFrame>}><FullScreenWorkspacePage /></Suspense>} />
      <Route path="/live-proofs/shop-page" element={<Suspense fallback={<GdsPageFrame component="main"><GdsContainer><RouteFallback /></GdsContainer></GdsPageFrame>}><ShopPage /></Suspense>} />
      <Route path="*" element={(
      <DocsShell
        brand={<InlineEmphasis>General Design System</InlineEmphasis>}
        compactBrand={<InlineEmphasis>GDS</InlineEmphasis>}
        primaryNavigation={primaryNavigation}
        secondaryNavigation={secondaryNavigation}
        headerContext={headerContext}
        actions={headerActions}
        mobileNavigationMode="drawer"
        keyboardBehavior="fit"
        pageFooter={<SiteFooter />}
        documentTitleSuffix="General Design System"
      >
        {locale !== effectiveLocale ? (
          <ReferenceLocaleNotice
            localeLabel={appShell.localeFallbackLabel}
            detail={appShell.localeFallbackDetail.replace('{localeLabel}', getSiteLocale(locale).label)}
          />
        ) : isMachineTranslatedLocale(effectiveLocale) ? (
          <MachineTranslationNotice
            locale={effectiveLocale}
            localeLabel={effectiveSiteLocale.label}
            pageUrl={typeof window === 'undefined' ? location.pathname : window.location.href}
          />
        ) : null}
        <Routes>
          <Route
            path="/"
            element={(
              <Suspense fallback={<RouteFallback />}>
                <OverviewPage
                  initialThemeSelection={siteThemeSelection}
                  onSiteThemeSelectionChange={handleSiteThemeSelectionChange}
                />
              </Suspense>
            )}
          />
          <Route path="/patterns" element={<Suspense fallback={<RouteFallback />}><PatternsIndexPage /></Suspense>} />
          {/* Old catalog URL for foundations redirects via getLegacyRedirects. */}
          <Route path="/foundations" element={<Suspense fallback={<RouteFallback />}><FoundationsPatternPage /></Suspense>} />
          <Route path="/patterns/public" element={<Suspense fallback={<RouteFallback />}><PublicPatternPage /></Suspense>} />
          <Route path="/patterns/operations" element={<Suspense fallback={<RouteFallback />}><OperationsPatternPage /></Suspense>} />
          <Route path="/patterns/data" element={<Suspense fallback={<RouteFallback />}><DataPatternPage /></Suspense>} />
          <Route path="/patterns/access" element={<Suspense fallback={<RouteFallback />}><AccessPatternPage /></Suspense>} />
          <Route path="/patterns/feedback" element={<Suspense fallback={<RouteFallback />}><FeedbackPatternPage /></Suspense>} />
          <Route path="/components" element={<Suspense fallback={<RouteFallback />}><ComponentsIndexPage /></Suspense>} />
          <Route path="/systems" element={<Suspense fallback={<RouteFallback />}><SystemsPage /></Suspense>} />
          <Route path="/coverage" element={<Suspense fallback={<RouteFallback />}><CoveragePage /></Suspense>} />
          <Route path="/api" element={<Suspense fallback={<RouteFallback />}><ApiReferencePage /></Suspense>} />
          <Route path="/maturity" element={<Suspense fallback={<RouteFallback />}><MaturityPage /></Suspense>} />
          <Route path="/use-cases" element={<Suspense fallback={<RouteFallback />}><UseCasesPage /></Suspense>} />
          <Route path="/install" element={<Suspense fallback={<RouteFallback />}><InstallPage /></Suspense>} />
          <Route path="/governance" element={<Suspense fallback={<RouteFallback />}><RulebookPage /></Suspense>} />
          <Route
            path="/themes"
            element={(
              <Suspense fallback={<RouteFallback />}>
                <TokensPage
                  initialThemeSelection={siteThemeSelection}
                  onSiteThemeSelectionChange={handleSiteThemeSelectionChange}
                />
              </Suspense>
            )}
          />
          <Route path="/live-proofs" element={<Suspense fallback={<RouteFallback />}><LiveProofsPage /></Suspense>} />
          <Route path="/live-proofs/surfaces" element={<Suspense fallback={<RouteFallback />}><CardsPage /></Suspense>} />
          <Route path="/live-proofs/layouts" element={<Suspense fallback={<RouteFallback />}><LayoutsPage /></Suspense>} />
          <Route path="/live-proofs/semantics" element={<Suspense fallback={<RouteFallback />}><VocabularyPage /></Suspense>} />
          <Route path="/live-proofs/food" element={<Suspense fallback={<RouteFallback />}><FoodMenuPage /></Suspense>} />
          <Route path="/live-proofs/playback" element={<Suspense fallback={<RouteFallback />}><PlaybackPage /></Suspense>} />
          <Route path="/live-proofs/analytics" element={<Suspense fallback={<RouteFallback />}><AnalyticsPage /></Suspense>} />
          <Route path="/request-feature" element={<Suspense fallback={<RouteFallback />}><RequestFeaturePage /></Suspense>} />
          <Route path="/ai" element={<Suspense fallback={<RouteFallback />}><AiPage /></Suspense>} />
          <Route path="/releases" element={<Suspense fallback={<RouteFallback />}><ReleaseNotesPage /></Suspense>} />
          <Route path="/style-profiles" element={<Suspense fallback={<RouteFallback />}><StyleProfilesPage /></Suspense>} />
          {getLegacyRedirects().map((redirect) => (
            <Route
              key={redirect.legacyPath}
              path={redirect.legacyPath}
              element={<LegacyRedirect to={redirect.to} />}
            />
          ))}
        </Routes>
      </DocsShell>
      )} />
      </Routes>
      </GdsTourProvider>
    </GdsProvider>
  );
}

// Keeps the query and #fragment, so an old deep link still lands on its section.
function LegacyRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

export default function App() {
  return (
    <Router basename="/general-design-system">
      <PlaygroundContent />
    </Router>
  );
}
