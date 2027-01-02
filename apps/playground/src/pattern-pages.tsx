import { GdsMap, GdsMapPanel, getGdsMarkerBounds } from '@sovereignsquad/gds-core/map';
import { GdsPinSystemReference, GdsMotionSystemReference, GdsShapeElevationSystemReference, GdsDensitySpacingSystemReference, GdsThemeGeometryReference, GdsIconSystemReference, GdsPictogramSystemReference, gdsNeutralPictograms, GdsTypographySystemReference, GdsColorSystemReference, GdsAccessibilitySystemReference, GdsButtonFeedbackReference, GdsInlineLink, GdsPageContents } from '@sovereignsquad/gds-core';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useHref, useNavigate } from 'react-router';
import { GdsSearchButton, GdsSearchField, GdsSiteSearch, type GdsSearchItem } from '@sovereignsquad/gds-core';
import { useSitePhrase } from './site-phrase-translation';
import { getLegacyRedirects, getPrimaryRoutes, getRouteLabel } from './site-routes';
import { patternGuidance } from './pattern-guidance';
import { GDS_PUBLIC_COMPONENT_COUNT } from './generated-component-census';
import { releaseGroups } from './generated-release-notes';
import {
  AISearchCard,
  BottomTabBar,
  BOTTOM_TAB_MAX_ITEMS,
  BOTTOM_TAB_HEIGHT,
  GdsViewportFrame,
  GdsBrowseCanvas,
  ChatThread,
  getGdsMaturitySummary,
  getGdsRecommendedMaturityCapabilities,
  GdsAccentContrastMatrix,
  GdsDesignRuleProfilePanel,
  MediaWithFallback,
  NumberStepper,
  SearchableSelect,
  type ChatMessageModel,
  AccessSummary,
  Checkbox,
  AccessRecoveryPanel,
  ActionBar,
  AccentPanel,
  AdvancedDataTable,
  ArticleShell,
  AuthShell,
  BrowseSurface,
  ChartTokenPanel,
  CtaButtonGroup,
  ChoiceChip,
  PillBar,
  SoftChipGroup,
  FilterChipGroup,
  type GdsSelectionOption,
  ConfirmDialog,
  ConsumerDashboardGrid,
  ConsumerSection,
  type GdsAccessGateAction,
  resolveGdsAccessState,
  createGdsVocabularyPack,
  DataToolbar,
  GdsAreaChart,
  GdsLineChart,
  GdsTreeView,
  GdsBulkActionBar,
  GdsThreadList,
  GdsMention,
  GdsMessageThread,
  type GdsMessageThreadHandle,
  GdsAnalyticsTemplate,
  GdsAssetManagerTemplate,
  GdsWorkspaceInboxTemplate,
  GdsSparkline,
  GdsLongitudinalChart,
  GdsBenchmarkBarChart,
  GdsRadarChart,
  GdsMaturityRadarChart,
  GdsGaugeChart,
  getGdsSeriesColor,
  GdsDialog,
  GdsSidePanel,
  GdsSegmentedControl,
  GdsSlider,
  GdsRatingScale,
  GdsWizardStepper,
  GdsDateInput,
  GdsDivider,
  GdsList,
  GdsListItem,
  PasswordInput,
  GdsOneTimeCodeInput,
  GdsDateTimeInput,
  GdsDateRangeInput,
  MissingDataPrompt,
  ListingProvider,
  useListingState,
  ActiveFilterChips,
  ResultSummary,
  BulkActionsBar,
  SortMenu,
  DetailProfileShell,
  DetailFactsTable,
  ProviderCTA,
  DiscoveryShell,
  DocsCodeBlock,
  DocsCodeDisclosure,
  GdsReleaseNotes,
  GdsUsageGuidance,
  GdsAdminDashboardTemplate,
  GdsSettingsTemplate,
  GdsResourceManagerTemplate,
  GdsCrudEditorTemplate,
  GdsPublicEventTemplate,
  GdsErrorPageTemplate,
  GdsEmptyStateTemplate,
  type GdsRelease,
  DocsShell,
  DocsPageShell,
  EditorialCard,
  EditorialHero,
  EmptyState,
  EvidencePanel,
  FeatureBand,
  FilterDrawer,
  FoodMenuSection,
  FormField,
  FormErrorSummary,
  GdsAccessGate,
  GdsFormProvider,
  useGdsForm,
  ValidatedFieldMessage,
  GameBoardTile,
  GdsIcons,
  type GdsIconName,
  HeroSearchPanel,
  QuickStartCard,
  ListingCard,
  MapPanel,
  MediaCard,
  MediaPreviewCard,
  MediaField,
  MetricCard,
  NotificationCenter,
  Select,
  GdsToastViewport,
  GdsNotificationBell,
  OverlayManagerProvider,
  useOverlayManager,
  PartnerDiscoveryFilters,
  PartnerDiscoveryShell,
  PartnerListIndex,
  PartnerMapListShell,
  PartnerNewsletterForm,
  PartnerPlaceDetailTemplate,
  partnerDiscoveryDefaultAmenities,
  GdsNotificationProvider,
  useGdsNotifications,
  createGdsNotificationId,
  BannerNotice,
  BoundedPreviewSurface,
  Box,
  InlineAlert,
  PlaybackSurface,
  PeriodSelector,
  PlaceholderPanel,
  ProgressCard,
  GdsMeter,
  GdsStatFigure,
  PageBand,
  ProductCard,
  PublicBrandFooter,
  PublicFlowShell,
  PublicFoodCard,
  PublicNav,
  PublicProductCard,
  PublicShell,
  PublicSiteFooter,
  ReferenceLinkGrid,
  ReferenceLocaleNotice,
  ReferenceSection,
  ReportingSection,
  SectionPanel,
  SectionTitle,
  SemanticButton,
  ShareButtonGroup,
  SidebarNav,
  SidebarNavItem,
  SidebarNavSection,
  SocialAuthButtons,
  StateBlock,
  StatusBadge,
  CountBadge,
  LabelTag,
  GdsBadgeShapeCircle,
  GdsBadgeShapeSquircle,
  GdsBadgeShapeHexagon,
  GdsBadgeShapeShield,
  GdsBadgeShapeRosette,
  GdsBadgeShapePin,
  GdsBadge,
  GdsBadgeStack,
  GdsBadgeStackLayer,
  GdsActionIcon,
  GdsButton,
  GdsCountBadge,
  GdsRemovableTag,
  GdsIconBadge,
  GdsSportBadge,
  GdsRatingDisplay,
  GdsGeneratedAvatar,
  GdsPageFrame,
  GdsGeneratedMark,
  GdsLogoFallback,
  GdsLogoLockup,
  GdsMapBasemapWash,
  GdsMapFilterRail,
  GdsMapPinBadge,
  GdsMapPinPreviewCard,
  GdsSavedIndicator,
  GdsSkeleton,
  GdsActionMenu,
  GdsChatComposer,
  GdsDecisionCard,
  GdsAccessibilityModeSwitch,
  GdsContextSwitcher,
  GdsEntryLayout,
  GdsPaneButton,
  GdsPaneLayout,
  type GdsPaneName,
  GdsPullToRefresh,
  GdsChipMultiSelect,
  GdsColorSwatchGroup,
  GdsColorField,
  GdsPictureChoiceGroup,
  GdsConsentBanner,
  GdsProductArt,
  GdsProductArtGroup,
  GdsUnsavedChangesDialog,
  useGdsUnsavedChangesGuard,
  createGdsLinkNavigationAdapter,
  GdsSwipeActions,
  GdsTaskRow,
  GdsSortableList,
  useGdsConfirm,
  GdsConfirmProvider,
  GdsTabNav,
  GdsCompareButton,
  GDS_GENERATED_CANVAS_WASH_RATIO,
  GdsGeneratedThumbnail,
  GdsGeneratedHero,
  gdsBadgeAccentColors,
  GdsBox,
  GdsStack,
  GdsInline,
  GdsGrid,
  GdsIcon,
  MeaningBadge,
  FitScoreChip,
  BodyText,
  InlineText,
  MetadataText,
  SimpleDataTable,
  UploadDropzone,
  GdsFileButton,
  CommandRegistryProvider,
  useCommandLauncher,
  GdsTelemetryProvider,
  useGdsTelemetry,
  ProviderIdentityButtonGroup,
  StatsSection,
  ThemeToggle,
  KanbanBoard,
  KanbanItemTitle,
  LabelText,
  type KanbanColumnData,
  GdsSchemaForm,
  type GdsFormSchema,
  TrustBadge,
  TRUST_BADGE_DEFINITIONS,
  type GdsTrustLabel,
  PriceEstimateLabel,
  LastCheckedLabel,
  ReportOutdatedLink,
  SourceBlock,
  ConfirmChecklist,
  ActionIcon,
  Button,
  Container,
  CardTitle,
  InlineEmphasis,
  TextInput,
  GdsExampleScope,
} from '@sovereignsquad/gds-core';
// Excluded from the main barrel so consumers who don't use it don't bundle it.
import { GdsRichTextEditor } from '@sovereignsquad/gds-core/rich-text-editor';
import { VibeThemePicker, GdsBrandScope, getGdsThemeColors, GdsVibeThemeScope, GdsIconStyleContext, getGdsVibeThemes, getGdsVibeThemeCssVariables, GDS_STYLE_PROFILE_IDS, createGdsThemePresetSelection, getGdsThemePresets, getGdsThemeLayoutStructure, useGdsAmbientTheme, useGdsTranslation, type GdsThemePresetId, type GdsBadgeIconStyle, type GdsStyleProfile } from '@sovereignsquad/gds-theme';
import type { GdsCategoryDefinition, GdsGlyphKey } from '@sovereignsquad/gds-core';
import {
  AdminResourceManager,
  AdminSelect,
  AdminTextarea,
  AdminTextInput,
  AppShell,
  ContentOpsActionBar,
  ContentOpsEditor,
  ContentOpsSection,
  DataTable,
  EditorScaffold,
  FormSection,
  InfoCard,
  PageHeader,
  ReferenceSiteShell,
  ResponsiveDataView,
  SemanticNavLink,
  StatsStrip,
  WorkspaceHeader,
} from '@sovereignsquad/gds-admin';
import {
  getFamilyEntries,
  patternRegistry,
  type PatternFamily,
  type PatternRegistryEntry,
} from './pattern-registry';
import { familyMeta, patternsDefinition, sectionSlug } from './pattern-family-meta';
import { SiteTourLauncher } from './SiteTourLauncher';
import { GDS_LOGO_LOCKUP_DEMO_MARK } from './logo-lockup-demo-asset';
import { GDS_AVATAR_BROKEN_PHOTO, GDS_AVATAR_FRAME_ART, GDS_AVATAR_SAMPLE_PHOTO } from './avatar-photo-demo-asset';
import { loadPatternUsage, patternUsageIds } from './generated-pattern-usage';

const catalogEntryCount = patternRegistry.length;

// The demo renders the latest real release from CHANGELOG.md, loaded like the Releases page.
// A sample warm theme for the neutral paint swatches, mixed from the bronze accent.
const warm = (percent: number) => `color-mix(in srgb, var(--gds-accent-bronze-base) ${percent}%, var(--mantine-color-white))`;
const NEUTRAL_PAINT_SAMPLE = {
  '--gds-neutral-page': warm(8),
  '--gds-neutral-panel': warm(4),
  '--gds-neutral-white': warm(4),
  '--gds-neutral-control': warm(4),
  '--gds-neutral-control-hover': warm(14),
  '--gds-neutral-field': warm(4),
  '--gds-neutral-ink': 'var(--gds-accent-bronze-deepest)',
  '--gds-neutral-muted': 'var(--gds-accent-bronze-deeper)',
  '--gds-neutral-placeholder': 'var(--gds-accent-bronze-deep)',
  '--gds-neutral-border': warm(70),
  '--gds-neutral-divider': warm(22),
  '--gds-neutral-soft': warm(14),
  '--gds-neutral-soft-hover': warm(22),
  '--gds-neutral-disabled': warm(16),
  '--gds-neutral-disabled-text': warm(50),
  '--gds-neutral-disabled-border': warm(24),
};

function ReleaseNotesDemo() {
  const [releases, setReleases] = useState<GdsRelease[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    releaseGroups[0]?.load()
      .then((loaded) => { if (active) setReleases(loaded.slice(0, 1)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  if (failed) return <StateBlock variant="error" title="Release notes could not be loaded" />;
  if (!releases) return <StateBlock variant="loading" title="Loading the latest release" />;
  return (
    <GdsReleaseNotes
      headingLevel={3}
      issueHref={(issue) => `https://github.com/sovereignsquad/general-design-system/issues/${issue}`}
      releases={releases}
    />
  );
}

// Each template with small sample content; the templates own their layout and states.
function PageTemplatesDemo() {
  const orders = [
    { id: 'A-1001', customer: 'Northwind', status: 'Paid' },
    { id: 'A-1002', customer: 'Contoso', status: 'Pending' },
  ];
  return (
    <GdsStack gap="lg">
      <BoundedPreviewSurface minHeight="22rem">
        <GdsAdminDashboardTemplate
          title="Admin dashboard"
          description="Metrics and sections behind one shared loading, empty and error gate."
          metrics={[{ label: 'Open orders', value: '24' }, { label: 'Paid today', value: '€1,840' }]}
          sections={[{ id: 'recent', title: 'Recent activity', content: <BodyText>Two orders were paid in the last hour.</BodyText> }]}
        />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="18rem">
        <GdsSettingsTemplate
          title="Settings"
          groups={[{ id: 'profile', title: 'Profile', fields: <TextInput label="Display name" defaultValue="Ada" /> }]}
        />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="18rem">
        <GdsResourceManagerTemplate
          title="Orders"
          columns={[{ key: 'id', header: 'Order' }, { key: 'customer', header: 'Customer' }, { key: 'status', header: 'Status' }]}
          rows={orders}
          getRowKey={(row) => row.id}
        />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="18rem">
        <GdsCrudEditorTemplate
          title="Edit order A-1001"
          form={<TextInput label="Customer" defaultValue="Northwind" />}
          destructiveZone={<SemanticButton action="delete" destructive />}
        />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="18rem">
        <GdsPublicEventTemplate
          title="Design systems meetup"
          when="Thursday, 18:00"
          location="Budapest"
          details={<BodyText>Talks on tokens, theming and accessibility.</BodyText>}
        />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="14rem">
        <GdsErrorPageTemplate code="404" title="Page not found" />
      </BoundedPreviewSurface>
      <BoundedPreviewSurface minHeight="14rem">
        <GdsEmptyStateTemplate title="No orders yet" description="Orders appear here after the first purchase." />
      </BoundedPreviewSurface>
    </GdsStack>
  );
}

// The demo searches this site's own primary pages; the header search covers everything.
function SiteSearchDemo() {
  const navigate = useNavigate();
  const [opened, setOpened] = useState(false);
  const items = useMemo<GdsSearchItem[]>(() => getPrimaryRoutes().map((route) => ({
    id: route.id,
    title: getRouteLabel(route),
    href: route.path,
    group: 'Pages',
  })), []);
  return (
    <GdsStack gap="sm">
      <GdsSearchButton onOpen={() => setOpened(true)} shortcut={false} />
      <GdsSiteSearch opened={opened} onClose={() => setOpened(false)} items={items} onNavigate={(item) => navigate(item.href)} />
      <GdsSearchField items={items} onNavigate={(item) => navigate(item.href)} />
    </GdsStack>
  );
}

function ListingFrameworkDemo() {
  const { state, dispatch } = useListingState();
  const resultCount = state.search ? 4 : 12;

  return (
    <GdsStack gap="sm">
      <DataToolbar
        searchSlot={(
          <input
            aria-label="Search dataset"
            value={state.search}
            onChange={(event) => dispatch({ type: 'set-search', value: event.currentTarget.value })}
          />
        )}
        filterSlot={<Button variant="default" size="compact-sm" type="button" onClick={() => dispatch({ type: 'toggle-filter', value: 'Published' })}>Toggle published</Button>}
        sortSlot={(
          <SortMenu
            value={state.sort}
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest' },
              { value: 'a-z', label: 'A-Z' },
            ]}
            onChange={(value) => dispatch({ type: 'set-sort', value })}
            label="Sort by"
          />
        )}
        resetAction={<Button variant="default" size="compact-sm" type="button" onClick={() => dispatch({ type: 'reset-query' })}>Reset</Button>}
        createAction={<Button variant="default" size="compact-sm" type="button">Create</Button>}
        activeFilters={state.filters.map((filter) => ({
          label: filter,
          onRemove: () => dispatch({ type: 'toggle-filter', value: filter }),
        }))}
      />
      <br />
      <ResultSummary
        resultCount={resultCount}
        noun="records"
        description={`Sort: ${state.sort}. Active filters: ${state.filters.length}.`}
      />
      <br />
      <ActiveFilterChips
        filters={state.filters.map((filter) => ({
          id: filter,
          label: filter,
          onRemove: () => dispatch({ type: 'toggle-filter', value: filter }),
        }))}
      />
      <br />
      <BulkActionsBar
        selectedCount={state.selection.length}
        actions={<Button variant="default" size="compact-sm" type="button" onClick={() => dispatch({ type: 'toggle-selection', value: 'row-1' })}>Toggle row-1</Button>}
        clearAction={<Button variant="default" size="compact-sm" type="button" onClick={() => dispatch({ type: 'clear-selection' })}>Clear selection</Button>}
      />
      <Button variant="default" size="compact-sm" type="button" onClick={() => dispatch({ type: 'toggle-selection', value: 'row-1' })}>
        {state.selection.includes('row-1') ? 'Unselect row-1' : 'Select row-1'}
      </Button>
    </GdsStack>
  );
}

function ChoiceChipFamilyDemo() {
  const options: GdsSelectionOption[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'archived', label: 'Archived' },
    { value: 'legacy', label: 'Legacy', disabled: true },
  ];
  const [pill, setPill] = useState<string | null>('all');
  const [soft, setSoft] = useState<string | null>('active');
  const [filter, setFilter] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>(['Published']);
  const toggleTag = (tag: string) =>
    setTags((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]));

  return (
    <GdsStack gap="sm">
      <GdsStack gap="sm">
        <ChoiceChip label="Draft" active />
        <ChoiceChip label="Published" onClick={() => {}} />
        <ChoiceChip label="Archived" />
      </GdsStack>
      <br />
      <PillBar options={options} value={pill} onChange={setPill} ariaLabel="Filter by lifecycle (pill)" />
      <br />
      <SoftChipGroup options={options} value={soft} onChange={setSoft} ariaLabel="Filter by lifecycle (soft)" />
      <br />
      <FilterChipGroup options={options} value={filter} onChange={setFilter} ariaLabel="Filter by lifecycle (filter)" />
      <br />
      <GdsStack gap="sm">
        {['Published', 'Draft', 'Archived'].map((tag) => (
          <ChoiceChip key={tag} label={tag} active={tags.includes(tag)} onClick={() => toggleTag(tag)} />
        ))}
      </GdsStack>
    </GdsStack>
  );
}

function FormControlFamilyDemo() {
  const [assessment, setAssessment] = useState<string>('overview');
  const [rating, setRating] = useState<number>(4);
  const [effort, setEffort] = useState<number>(3);
  const [boundary, setBoundary] = useState<number>(5);
  const [wizardStep, setWizardStep] = useState<number>(0);
  const [signInCode, setSignInCode] = useState('');
  const [signInCodeError, setSignInCodeError] = useState<string | null>(null);
  const [sessionDate, setSessionDate] = useState<Date | null>(new Date('2026-07-24'));
  const [checkInTime, setCheckInTime] = useState<Date | null>(new Date('2026-07-24T09:00:00'));
  const [coverageWindow, setCoverageWindow] = useState<[Date | null, Date | null]>([
    new Date('2026-07-24'),
    new Date('2026-08-07'),
  ]);

  const [question, setQuestion] = useState<number>(0);
  const answers = useGdsForm({ initialValues: { goal: '', tools: '', contact: '' }, onSubmit: async () => undefined });
  const questions = [
    { id: 'goal', title: 'What should improve first?', section: 'Your work', optional: true },
    { id: 'tools', title: 'Which tools do you use?', section: 'Your work', optional: true },
    { id: 'contact', title: 'How may we contact you?', section: 'Contact', optional: true },
  ] as const;
  const answered = Object.values(answers.snapshot.fields).filter((field) => field.value).length;

  const wizardSteps = [
    { id: 'profile', title: 'Profile', description: 'Confirm patient identity and clinic.' },
    { id: 'metrics', title: 'Metrics', description: 'Capture readiness and recovery scores.', optional: true },
    { id: 'review', title: 'Review', description: 'Confirm and save the booking.', completed: wizardStep > 2 },
  ];

  return (
    <GdsStack gap="lg">
      <SectionPanel title="Segmented control" description="Overflow-safe section tabs, including a many-item scroll case.">
        <GdsStack gap="md">
          <GdsSegmentedControl
            ariaLabel="Settings section"
            value={assessment}
            onChange={setAssessment}
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'activity', label: 'Activity' },
              { value: 'billing', label: 'Billing' },
              { value: 'archived', label: 'Archived', disabled: true },
            ]}
          />
          <GdsSegmentedControl
            ariaLabel="Settings section (overflow)"
            value={assessment}
            onChange={setAssessment}
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'activity', label: 'Activity' },
              { value: 'billing', label: 'Billing' },
              { value: 'members', label: 'Members' },
              { value: 'integrations', label: 'Integrations' },
              { value: 'security', label: 'Security' },
              { value: 'reports', label: 'Reports' },
            ]}
          />
          <GdsSegmentedControl
            ariaLabel="Disabled settings section"
            value={assessment}
            onChange={setAssessment}
            disabled
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'activity', label: 'Activity' },
            ]}
          />
          <Checkbox label="Email me updates" defaultChecked />
        </GdsStack>
      </SectionPanel>
      <SectionPanel title="Slider and rating" description="1-10 effort slider, a boundary case where min equals max, and a 1-5 rating scale.">
        <GdsStack gap="md">
          <GdsSlider
            label="Satisfaction"
            description="Rate your experience from 1 to 10."
            value={effort}
            onChange={setEffort}
            min={1}
            max={10}
          />
          <GdsSlider
            label="Single fixed checkpoint"
            description="Boundary case where the minimum equals the maximum."
            value={boundary}
            onChange={setBoundary}
            min={5}
            max={5}
            disabled
          />
          <GdsRatingScale
            label="Session satisfaction"
            description="Five-point rating scale."
            value={rating}
            onChange={setRating}
            scale={5}
          />
        </GdsStack>
      </SectionPanel>
      <SectionPanel title="Wizard stepper" description="Save-and-next progression across first, middle, and last steps.">
        <GdsWizardStepper
          steps={wizardSteps}
          activeStep={wizardStep}
          onStepChange={setWizardStep}
        />
      </SectionPanel>
      <SectionPanel title="Questionnaire" description="One question at a time, with the answer above the buttons. The bar shows how many questions are answered.">
        <GdsWizardStepper
          ariaLabel="Questionnaire"
          steps={[...questions]}
          activeStep={question}
          stepNavigation="none"
          showOptionalNote={false}
          titleOrder={3}
          progress={{ value: (answered / questions.length) * 100, label: 'Questions answered', text: `${question + 1} / ${questions.length}` }}
          onStepChange={setQuestion}
        >
          <TextInput
            label="Your answer"
            value={String(answers.snapshot.fields[questions[question].id].value)}
            onChange={(event) => answers.setFieldValue(questions[question].id, event.currentTarget.value)}
          />
        </GdsWizardStepper>
      </SectionPanel>
      <SectionPanel title="Date and time inputs" description="Governed date/time/date-range pickers wrapping @mantine/dates behind a GDS-owned contract.">
        <GdsStack gap="md">
          <GdsDateInput label="Session date" value={sessionDate} onChange={setSessionDate} />
          <GdsDateTimeInput label="Check-in time" value={checkInTime} onChange={setCheckInTime} />
          <GdsDateRangeInput label="Coverage window" value={coverageWindow} onChange={setCoverageWindow} />
        </GdsStack>
      </SectionPanel>
      <SectionPanel title="Sign-in fields" description="A password with an icon, a divider between two ways in, and a one-time code.">
        <GdsStack gap="md">
          <PasswordInput label="Password" placeholder="Enter your password" size="md" autoComplete="off" required leftSection={<GdsIcons.Lock size="1rem" aria-hidden="true" />} />
          <GdsDivider label="or" />
          <GdsOneTimeCodeInput
            value={signInCode}
            onChange={(code) => { setSignInCode(code); setSignInCodeError(null); }}
            onComplete={() => setSignInCodeError('The code does not match. Try again.')}
            error={signInCodeError}
          />
          <GdsOneTimeCodeInput label="Backup code" length={8} disabled />
        </GdsStack>
      </SectionPanel>
    </GdsStack>
  );
}

function AdminEditorFlowsDemo() {
  const [visibility, setVisibility] = useState<string | null>('public');
  const [slug, setSlug] = useState('catalog-admin-shell');
  const [notes, setNotes] = useState('');
  const [body, setBody] = useState('<BodyText>Describe the catalog item here.</BodyText>');

  return (
    <ContentOpsEditor
      header={<PageHeader title="Catalog admin shell" description="Canonical content operations workflow." />}
      status={(
        <ContentOpsActionBar
          dirty
          status="Editing in shared governance mode."
          actions={{
            primary: { action: 'save' },
            secondary: [{ action: 'cancel' }],
            tertiary: [{ action: 'preview' }],
          }}
        />
      )}
      sections={(
        <>
        <ContentOpsSection id="visibility" title="Visibility" description="Use shared sections and form contracts.">
          {/* size="xs"/"sm"/default all exercise the mobile input-focus auto-zoom guard (gdsTheme's Input.vars). */}
          <AdminSelect
            name="visibility"
            label="Visibility"
            description="Governed control and descriptive labels."
            size="xs"
            value={visibility}
            onChange={setVisibility}
            data={[{ value: 'public', label: 'Public' }, { value: 'private', label: 'Private' }]}
          />
          <AdminTextInput
            name="slug"
            label="Slug"
            size="sm"
            value={slug}
            onChange={setSlug}
          />
          <AdminTextarea
            name="notes"
            label="Internal notes"
            value={notes}
            onChange={setNotes}
          />
        </ContentOpsSection>
        <ContentOpsSection id="body" title="Description" description="Content Ops Editor composes GdsRichTextEditor for the actual text-editing surface, closing the previous gap where this shell owned only the surrounding layout.">
          <GdsRichTextEditor label="Description" value={body} onChange={setBody} />
        </ContentOpsSection>
        </>
      )}
      preview={
        <SectionPanel title="Live preview" description="Shared preview rail for editor contexts.">
          <BodyText>Keep previews close to the current editing state.</BodyText>
        </SectionPanel>
      }
      settings={
        <SectionPanel title="Settings" description="Operations settings stay in the same contract.">
          <BodyText>Settings remain grouped and stable for team-wide governance.</BodyText>
        </SectionPanel>
      }
      actionBar={<ContentOpsActionBar actions={{ primary: { action: 'save' }, secondary: [{ action: 'refresh' }] }} />}
    />
  );
}

const templateTrend = [
  { label: 'Week 1', value: 42 },
  { label: 'Week 2', value: 55 },
  { label: 'Week 3', value: 61 },
  { label: 'Week 4', value: 78 },
];

function AnalyticsTemplateDemo() {
  const [period, setPeriod] = useState('30d');
  return (
    <GdsAnalyticsTemplate
      landmark="none"
      title="Release health"
      description="Adoption and quality for the current release."
      metrics={[
        { label: 'Active projects', value: '128', trend: { tone: 'positive', label: '+12%' } },
        { label: 'Open defects', value: '7', trend: { tone: 'negative', label: '+2' } },
        { label: 'Passing checks', value: '100%' },
        { label: 'Median build', value: '11 min' },
      ]}
      periodControl={(
        <PeriodSelector
          label="Period"
          value={period}
          onChange={setPeriod}
          options={[{ value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }]}
        />
      )}
      charts={[
        <GdsAreaChart key="adoption" title="Adoption" summary="Active projects rose every week of the period." data={templateTrend} axisLabels />,
        <GdsLineChart key="builds" title="Build time" summary="Median build time per week." data={templateTrend} axisLabels />,
      ]}
      rows={templateTrend}
      columns={[{ key: 'label', header: 'Week' }, { key: 'value', header: 'Active projects' }]}
    />
  );
}

function AssetManagerTemplateDemo() {
  const [selected, setSelected] = useState(2);
  return (
    <GdsAssetManagerTemplate
      landmark="none"
      title="Brand assets"
      description="Logos, photography and templates for every product."
      tree={(
        <GdsTreeView
          ariaLabel="Asset folders"
          defaultExpandedIds={['brand']}
          defaultSelectedId="logos"
          nodes={[
            { id: 'brand', label: 'Brand', children: [{ id: 'logos', label: 'Logos' }, { id: 'photos', label: 'Photography' }] },
            { id: 'templates', label: 'Templates' },
          ]}
        />
      )}
      bulkActions={{ selectedCount: selected, actions: [{ action: 'download', onClick: () => setSelected(0) }, { action: 'delete', onClick: () => setSelected(0) }], onClearSelection: () => setSelected(0) }}
      table={(
        <SimpleDataTable
          rows={[{ name: 'logo-primary.svg', size: '12 KB' }, { name: 'logo-mark.svg', size: '4 KB' }, { name: 'logo-mono.svg', size: '9 KB' }]}
          columns={[{ key: 'name', header: 'Name' }, { key: 'size', header: 'Size' }]}
        />
      )}
      grid={(
        <GdsGrid columns={{ base: 1, sm: 3 }} gap="md">
          {['logo-primary.svg', 'logo-mark.svg', 'logo-mono.svg'].map((name) => <SectionPanel key={name} title={name} titleOrder={2}><BodyText>SVG</BodyText></SectionPanel>)}
        </GdsGrid>
      )}
    />
  );
}

function WorkspaceInboxTemplateDemo() {
  const [selected, setSelected] = useState<string | null>('t1');
  return (
    <GdsWorkspaceInboxTemplate
      landmark="none"
      title="Inbox"
      regionHeight="28rem"
      hasSelection={selected !== null}
      detailTitle="Design lead"
      onBack={() => setSelected(null)}
      threadList={(
        <GdsThreadList
          ariaLabel="Conversations"
          selectedId={selected}
          onSelect={setSelected}
          threads={[
            { id: 't1', title: 'Design lead', preview: 'Can you check the dark preview?', timestamp: '2026-11-13T09:13:00', unread: true },
            { id: 't2', title: 'Engineering lead', preview: 'Shipping the nav states next.', timestamp: '2026-11-14T08:05:00' },
          ]}
        />
      )}
      detail={(
        <GdsMessageThread
          ariaLabel="Conversation with the design lead"
          selfId="you"
          messages={[
            { id: 'm1', senderId: 'lead', senderName: 'Design lead', content: 'Can you check the dark preview?', createdAt: '2026-11-13T09:13:00' },
            { id: 'm2', senderId: 'you', senderName: 'You', content: 'I checked it, and every series is easy to read.', createdAt: '2026-11-13T09:20:00' },
          ]}
        />
      )}
    />
  );
}

const PANE_LAYOUT_TOPICS = [
  { id: 'shape', title: 'Shape', text: 'Corners, borders and shadows come from one shape profile of the theme.', about: 'Change the theme to see the corners change.' },
  { id: 'spacing', title: 'Spacing', text: 'The space between elements comes in named steps, so every screen looks even.', about: 'The density setting changes all steps together.' },
  { id: 'colour', title: 'Colour', text: 'Colours are named by what they mean, such as a border or an error.', about: 'Each pair of text and background is checked for contrast.' },
];

function PaneLayoutDemo() {
  const [view, setView] = useState<GdsPaneName>('list');
  const [selected, setSelected] = useState('shape');
  const topic = PANE_LAYOUT_TOPICS.find((item) => item.id === selected)!;
  return (
    <GdsStack gap="sm">
      <GdsViewportFrame width="expanded" height="24rem" label="Frame as wide as this page column">
        <GdsPaneLayout
          view={view}
          onViewChange={setView}
          label="Topic"
          list={{
            label: 'Topics',
            content: (
              <SidebarNav ariaLabel="Topics">
                {PANE_LAYOUT_TOPICS.map((item) => (
                  <SidebarNavItem
                    key={item.id}
                    component="button"
                    label={item.title}
                    active={item.id === selected}
                    onClick={() => {
                      setSelected(item.id);
                      setView('content');
                    }}
                  />
                ))}
              </SidebarNav>
            ),
          }}
          info={{
            label: 'About this topic',
            content: (
              <GdsStack gap="sm">
                <GdsPaneButton to="content">Topic</GdsPaneButton>
                <BodyText>{topic.about}</BodyText>
              </GdsStack>
            ),
          }}
        >
          <GdsStack gap="sm">
            <GdsInline>
              <GdsPaneButton to="list">Topics</GdsPaneButton>
              <GdsPaneButton to="info">About this topic</GdsPaneButton>
            </GdsInline>
            <CardTitle order={3}>{topic.title}</CardTitle>
            <BodyText>{topic.text}</BodyText>
          </GdsStack>
        </GdsPaneLayout>
      </GdsViewportFrame>
      <GdsInlineLink href="/general-design-system/live-proofs/full-screen-workspace">Open the full-screen workspace</GdsInlineLink>
    </GdsStack>
  );
}

function ThreadListDemo() {
  const [selected, setSelected] = useState('t1');
  return (
    <GdsThreadList
      ariaLabel="Conversations"
      selectedId={selected}
      onSelect={setSelected}
      hasMore
      onLoadMore={() => {}}
      threads={[
        { id: 't1', title: 'Design lead', preview: 'Can you check the dark preview?', timestamp: '2026-11-13T09:13:00', unread: true },
        { id: 't2', title: 'Engineering lead', preview: 'Shipping the nav states next.', timestamp: '2026-11-14T08:05:00' },
        { id: 't3', title: 'Design review', preview: 'Notes are in the doc.', timestamp: '2026-11-10T15:40:00' },
      ]}
    />
  );
}

function BulkActionBarDemo() {
  const [selected, setSelected] = useState(3);
  return (
    <GdsBulkActionBar
      selectedCount={selected}
      actions={[
        { action: 'download', onClick: () => setSelected(0) },
        { action: 'delete', onClick: () => setSelected(0) },
      ]}
      onClearSelection={() => setSelected(0)}
    />
  );
}

const RESOURCE_VOCAB = createGdsVocabularyPack('records', {
  activate: { defaultMessage: 'Activate', icon: GdsIcons.Toggle },
});

function ResourceManagerDemo() {
  const [records, setRecords] = useState([
    { id: 'listing', title: 'ListingCard', active: true },
    { id: 'map', title: 'MapPanel', active: false },
  ]);

  return (
    <AdminResourceManager
      title="Resources"
      hideWhenNoMedia
      vocabularyPacks={[RESOURCE_VOCAB]}
      records={records.map((record) => ({
        ...record,
        status: record.active ? 'Active' : 'Archived',
        statusTone: record.active ? 'success' : 'neutral',
        statusWrapper: 'badge',
      }))}
      actions={[
        {
          id: 'activate',
          label: 'Activate',
          kind: 'secondary',
          semanticAction: 'records:activate',
          onSelect: ({ id }) => setRecords((current) => current.map((record) => (record.id === id ? { ...record, active: true } : record))),
          disabled: (record) => record.status === 'Active',
        },
        {
          id: 'remove',
          label: 'Remove asset',
          kind: 'danger',
          onSelect: ({ id }) => setRecords((current) => current.filter((record) => record.id !== id)),
        },
      ]}
    />
  );
}

function ChartWrapperFamilyDemo() {
  const trend = [
    { label: 'Wk 1', value: 42 },
    { label: 'Wk 2', value: 55 },
    { label: 'Wk 3', value: 61 },
    { label: 'Wk 4', value: 78 },
  ];
  const radar = [
    { label: 'Speed', value: 4 },
    { label: 'Reliability', value: 5 },
    { label: 'Support', value: 3 },
    { label: 'Usability', value: 4 },
  ];
  const gauge = [{ label: 'Quarterly target', value: 72 }];

  return (
    <GdsStack gap="sm">
      <SectionPanel title="Populated chart wrappers" description="Every wrapper renders its visual plus the mandatory accessible table fallback.">
        <GdsAreaChart title="Orders trend" summary="Weekly orders for the online store." data={trend} />
        <br />
        <GdsSparkline title="Active users sparkline" summary="Compact active-user trend across recent weeks." data={trend} />
        <br />
        <GdsLongitudinalChart title="Longitudinal progression" summary="Longitudinal progression across the quarter." data={trend} />
        <br />
        <GdsBenchmarkBarChart title="Benchmark comparison" summary="Store metrics compared against the category benchmark." data={trend} seriesTone="info" />
        <br />
        <GdsRadarChart title="Capability profile" summary="Multi-dimension capability profile." data={radar} />
        <br />
        <GdsMaturityRadarChart title="Maturity profile" summary="Maturity coverage across capability dimensions." data={radar} />
        <br />
        <GdsGaugeChart title="Target gauge" summary="Current progress against the quarterly sales target." data={gauge} />
      </SectionPanel>
      <SectionPanel title="Empty and loading states" description="Empty data and loading states surface the accessible fallback instead of a blank chart.">
        <GdsAreaChart title="Empty orders trend" summary="No orders recorded for this period yet." data={[]} />
        <br />
        <GdsBenchmarkBarChart title="Loading benchmark" summary="Benchmark data is loading." data={trend} state="loading" />
      </SectionPanel>
    </GdsStack>
  );
}

function RowActionMenuDemo() {
  const [chosen, setChosen] = useState('');
  const actions = ['Reply', 'Pin', 'Delete'].map((label) => ({
    id: label,
    label,
    destructive: label === 'Delete',
    onSelect: () => setChosen(label),
  }));
  return (
    <GdsInline gap="sm">
      <GdsActionMenu label="Row actions" actions={actions} />
      <BodyText>{chosen}</BodyText>
    </GdsInline>
  );
}

const THREAD_HISTORY = [
  { id: 'm1', senderId: 'ada', senderName: 'Design lead', content: 'The chart tokens are on main.', createdAt: '2026-11-13T09:12:00' },
  { id: 'm2', senderId: 'ada', senderName: 'Design lead', content: <><GdsMention self>@you</GdsMention> Can you check the dark preview?</>, createdAt: '2026-11-13T09:13:00' },
  { id: 'm3', senderId: 'you', senderName: 'You', content: 'I checked it, and every series is easy to read.', createdAt: '2026-11-13T09:20:00' },
  { id: 'm4', senderId: 'lee', senderName: 'Engineering lead', content: 'Shipping the nav states next.', createdAt: '2026-11-14T08:05:00' },
];

const REPORT_ROUTES = ['/foundations', '/patterns/actions', '/patterns/data', '/patterns/feedback', '/patterns/operations', '/themes'];

function MessageThreadDemo() {
  const [older, setOlder] = useState(false);
  const [liked, setLiked] = useState(false);
  const [pinned, setPinned] = useState('');
  const thread = useRef<GdsMessageThreadHandle>(null);
  return (
    <GdsStack gap="sm">
      <Button variant="default" onClick={() => thread.current?.scrollToMessage('m2')}>Show the first question</Button>
      <GdsMessageThread
        ref={thread}
        ariaLabel="Release planning"
        selfId="you"
        height={420}
        actionsPlacement="beside"
        swipeActions
        hasOlder={!older}
        onLoadOlder={() => setOlder(true)}
        reactionOptions={[{ id: 'up', name: 'Thumbs up', symbol: '👍' }]}
        onReactionToggle={() => setLiked(!liked)}
        messages={[
          ...(older ? [{ id: 'm0', senderId: 'lee', senderName: 'Engineering lead', content: 'Planning starts today.', createdAt: '2026-11-12T16:00:00' }] : []),
          ...THREAD_HISTORY.map((message) => ({
            ...message,
            actions: [{ id: 'pin', label: 'Pin', onSelect: () => setPinned(message.id) }],
            reactions: message.id === 'm4' && liked ? [{ id: 'up', name: 'Thumbs up', symbol: '👍', count: 1, reacted: true }] : undefined,
          })),
          { id: 'm5', senderId: 'system', senderName: 'System', system: true, collapsible: true, content: (
            <GdsStack gap="xs">
              <BodyText>Nightly checks passed on every route. No route failed, no route was skipped, and no warning was reported.</BodyText>
              {REPORT_ROUTES.map((route) => <BodyText key={route}>{route}</BodyText>)}
            </GdsStack>
          ), createdAt: '2026-11-14T08:10:00' },
          ...(pinned ? [{ id: 'm6', senderId: 'system', senderName: 'System', system: true, content: 'Message pinned.', createdAt: '2026-11-14T08:11:00' }] : []),
        ]}
      />
    </GdsStack>
  );
}

function CompactMessageThreadDemo() {
  const [pinned, setPinned] = useState(false);
  const { locale } = useGdsTranslation();
  return (
    <GdsMessageThread
      ariaLabel="Conversation with the design lead"
      selfId="you"
      bubbleWidth="wide"
      actionsPlacement="below"
      showSelfAvatar
      systemVariant="compact"
      formatTime={(date) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)}
      formatDay={(date) => new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date)}
      messages={[
        { ...THREAD_HISTORY[2], actions: [{ id: 'pin', label: 'Pin', onSelect: () => setPinned(true) }] },
        { ...THREAD_HISTORY[3], tone: 'success', senderAccent: 'forest' },
        ...(pinned ? [{ id: 'm7', senderId: 'system', senderName: 'System', system: true, content: 'Message pinned.', createdAt: '2026-11-14T08:11:00' }] : []),
      ]}
    />
  );
}

function ChatComposerDemo() {
  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [sent, setSent] = useState('');
  return (
    <GdsStack gap="sm">
      <BodyText>{sent}</BodyText>
      <GdsChatComposer
        value={value}
        onChange={setValue}
        attachments={attachments}
        onAttachmentsChange={setAttachments}
        mentions={[{ id: 'ana', label: 'Ana' }, { id: 'ben', label: 'Ben' }]}
        maxLength={500}
        onSend={(message) => {
          setSent(message.text);
          setValue('');
          setAttachments([]);
        }}
      />
    </GdsStack>
  );
}

const DECISION_OPTIONS = [
  { id: 'ship', label: 'Release this week', recommended: true },
  { id: 'wait', label: 'Release later', requiresText: true },
];

function DecisionCardDemo() {
  const [decision, setDecision] = useState<{ optionId: string; text?: string }>();
  return (
    <GdsStack gap="sm">
      <GdsDecisionCard
        question="When should the release go out?"
        reasoning={<BodyText>The checks pass and the notes are ready.</BodyText>}
        options={DECISION_OPTIONS}
        state={decision ? 'decided' : 'pending'}
        decision={decision}
        onSubmit={setDecision}
      />
      <GdsDecisionCard question="Who owns the rollback plan?" options={DECISION_OPTIONS} state="decided" decision={{ optionId: 'ship' }} />
      <GdsDecisionCard question="Should the preview stay open?" options={DECISION_OPTIONS} state="expired" />
      <GdsDecisionCard question="Should the archive move?" options={DECISION_OPTIONS} state="pending" readOnly />
    </GdsStack>
  );
}

function MissingDataPromptDemo() {
  return (
    <GdsStack gap="sm">
      <StateBlock
        variant="info"
        title="Shared feedback surface"
        description="State content can now use contract-driven centered presentation directly."
        minHeight={320}
        presentation="centered"
        contentAlign="center"
        contentJustify="center"
        compact
      />
      <br />
      <SectionPanel title="Missing data prompt" description="Default i18n-resolved recovery copy with a required-fields list and call to action.">
        <MissingDataPrompt
          missingFields={['Readiness score', 'Recovery notes']}
          action={<SemanticButton action="add" />}
        />
      </SectionPanel>
      <GdsBox role="status">
        <SectionPanel title="Missing data status region" description="Same prompt announced through a status region for assistive technology.">
          <MissingDataPrompt
            title="Assessment incomplete"
            description="Provide the outstanding inputs before the readiness view can be trusted."
          />
        </SectionPanel>
      </GdsBox>
    </GdsStack>
  );
}

function FilterDrawerDemo() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const close = () => setFiltersOpen(false);

  return (
    <>
      <Button variant="default" size="compact-sm" type="button" onClick={() => setFiltersOpen(true)}>Open filters</Button>
      <FilterDrawer
        opened={filtersOpen}
        onClose={close}
        title="Filter set"
        description="One shared drawer contract for filters."
        applyAction={<SemanticButton action="save" onClick={close} />}
        resetAction={<SemanticButton action="reset" onClick={close} />}
      >
        <SectionPanel title="Filter controls" description="Scope, sort, and type remain bounded.">
          <BodyText>Controls should stay compact and auditable.</BodyText>
        </SectionPanel>
      </FilterDrawer>
    </>
  );
}

function OverlayAliasDemo() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  return (
    <OverlayManagerProvider>
      <SectionPanel title="Dialog and side panel aliases" description="Product-vocabulary overlay wrappers over the governed modal and drawer primitives.">
        <Button variant="default" size="compact-sm" id="open-alias-dialog" type="button" onClick={() => setDialogOpen(true)}>Open dialog</Button>
        {' '}
        <Button variant="default" size="compact-sm" id="open-alias-panel" type="button" onClick={() => setPanelOpen(true)}>Open side panel</Button>
        <GdsDialog
          id="alias-dialog"
          opened={dialogOpen}
          onClose={() => setDialogOpen(false)}
          invokerId="open-alias-dialog"
          title="Assessment dialog"
          description="Focus is trapped, Escape closes, and focus returns to the trigger."
        >
          <BodyText>Dialog body content stays on an opaque governed overlay surface.</BodyText>
          <SemanticButton action="confirm" onClick={() => setDialogOpen(false)} />
        </GdsDialog>
        <GdsSidePanel
          id="alias-side-panel"
          opened={panelOpen}
          onClose={() => setPanelOpen(false)}
          invokerId="open-alias-panel"
          title="Details side panel"
          description="Side panel wrapper with scroll lock and focus return."
        >
          <BodyText>Side panel body content for extended context.</BodyText>
          <SemanticButton action="close" onClick={() => setPanelOpen(false)} />
        </GdsSidePanel>
      </SectionPanel>
    </OverlayManagerProvider>
  );
}

function ConfirmServiceDemo() {
  const { prompt, confirmDestructive } = useGdsConfirm();
  const [name, setName] = useState('Launch plan');
  const [note, setNote] = useState('');
  const draft = useRef('');
  return (
    <GdsStack gap="sm">
      <BodyText>Project name: <bdi translate="no">{name}</bdi></BodyText>
      {note ? <BodyText>{note}</BodyText> : null}
      <GdsInline gap="sm">
        <SemanticButton
          action="edit"
          label="Rename project"
          variant="default"
          onClick={async () => {
            const next = await prompt({ title: 'Rename project', label: 'Project name', defaultValue: name, maxLength: 40 });
            if (next !== null) setName(next);
          }}
        />
        <SemanticButton
          action="edit"
          label="Write a note"
          variant="default"
          onClick={async () => {
            const next = await prompt({
              title: 'Note for the team',
              label: 'Note',
              description: 'The text stays here if you close this window before saving.',
              multiline: true,
              defaultValue: draft.current,
              onChange: (value) => { draft.current = value; },
              maxLength: 400,
            });
            if (next !== null) setNote(next);
          }}
        />
        <SemanticButton
          action="delete"
          label="Delete project"
          variant="default"
          onClick={() => void confirmDestructive({ title: 'Delete project', message: 'This removes the project.', targetName: name, requireTypedTarget: true, typedTargetMatch: 'case-insensitive' })}
        />
      </GdsInline>
    </GdsStack>
  );
}

const DEMO_CONTEXTS = [
  { id: 'design', label: 'Design', secondary: 'Shared library' },
  { id: 'support', label: 'Support', secondary: 'Customer requests', unread: true, count: 4, countLabel: 'new messages' },
];

const DEMO_BRAND_COLOURS = [
  { name: 'White brand colour', color: getGdsThemeColors('high-contrast').light.surface },
  { name: 'Black brand colour', color: getGdsThemeColors('high-contrast').dark.page },
  { name: 'Gold brand colour', color: getGdsThemeColors('gilded').dark.brand },
  { name: 'Blue brand colour', color: getGdsThemeColors('cobalt').light.brand },
];

function MeterColourDemo() {
  return (
    <GdsStack gap="md">
      <GdsStack gap="xs">
        <MetadataText>Storage used, 45 percent: plenty of space</MetadataText>
        <GdsMeter value={45} label="Storage used" valueText="45 percent, plenty of space" tone="success" />
        <MetadataText>Seats taken, 92 percent: almost full</MetadataText>
        <GdsMeter value={92} label="Seats taken" valueText="92 percent, almost full" tone="warning" />
      </GdsStack>
      <BodyText>One brand colour per block, for example the colour of a customer. Each is made darker or lighter only as far as it needs to show on a light or a dark page.</BodyText>
      <GdsGrid columns="auto-fit" minColumnWidth="aside" gap="md">
        {DEMO_BRAND_COLOURS.map(({ name, color }) => (
          <GdsBrandScope key={color} color={color}>
            <GdsStack gap="xs">
              <GdsInline gap="sm" align="center">
                <GdsGeneratedAvatar name="Ada Lovelace" fill="flat" size="md" />
                <BodyText>{name}</BodyText>
              </GdsInline>
              <GdsMeter value={60} label="Questions answered" tone="brand" />
              <Button>Continue</Button>
            </GdsStack>
          </GdsBrandScope>
        ))}
      </GdsGrid>
    </GdsStack>
  );
}

type NavigationPlace = 'theme' | 'sidebar' | 'sidebar-end' | 'top' | 'drawer';

function DiscoveryShellDemo() {
  const [context, setContext] = useState('design');
  const ambient = useGdsAmbientTheme();
  const { preset } = createGdsThemePresetSelection({ preset: ambient.preset as GdsThemePresetId });
  const [place, setPlace] = useState<NavigationPlace>('theme');
  return (
    <GdsStack gap="md">
    <PillBar<NavigationPlace>
      ariaLabel="Place of the navigation"
      value={place}
      onChange={setPlace}
      options={[{ value: 'theme', label: 'As the theme sets it' }, { value: 'sidebar', label: 'Sidebar' }, { value: 'sidebar-end', label: 'Sidebar on the far side' }, { value: 'top', label: 'Top bar' }, { value: 'drawer', label: 'Drawer' }]}
    />
    <GdsVibeThemeScope presetId={preset} scheme={ambient.colorScheme} structure={place === 'theme' ? undefined : { navigation: place }}>
    <BoundedPreviewSurface minHeight="32rem">
      <DiscoveryShell
        header={(
          <GdsInline gap="sm">
            <GdsContextSwitcher presentation="button" items={DEMO_CONTEXTS} value={context} onChange={setContext} prefix="Harbour School /" footer={(close) => <Button variant="default" fullWidth onClick={close}>Add a workspace</Button>} />
            <Box visibleFrom="sm"><BodyText>Catalog workspace</BodyText></Box>
          </GdsInline>
        )}
        sidebar={(
          <GdsStack gap="sm">
          <GdsContextSwitcher presentation="rail" items={DEMO_CONTEXTS} value={context} onChange={setContext} footer={<Button variant="default" fullWidth>Add a workspace</Button>} />
          <SidebarNav ariaLabel="Reference navigation">
            <SidebarNavSection label="Primary">
              <SidebarNavItem action="dashboard" href="/general-design-system/live-proofs/surfaces" active />
              <SidebarNavItem action="settings" href="/general-design-system/patterns" />
            </SidebarNavSection>
          </SidebarNav>
          </GdsStack>
        )}
      >
        <PageHeader title="Stable discovery surface" description="Canonical sidebar-first shell for authenticated apps." />
        <ActionBar primary={{ action: 'save', size: 'sm' }} secondary={[{ action: 'cancel', size: 'sm' }]} />
      </DiscoveryShell>
    </BoundedPreviewSurface>
    </GdsVibeThemeScope>
    </GdsStack>
  );
}

const DEMO_OFFICES = [
  { id: 'hq', position: { lat: 51.5154, lng: -0.0922 }, accent: 'ocean' as const, label: 'Head office', description: 'Reception, meeting rooms and the help desk.' },
  { id: 'studio', position: { lat: 51.5033, lng: -0.1195 }, accent: 'plum' as const, label: 'Design studio', description: 'Workshops and the material library.' },
];
const DEMO_OFFICES_VIEWPORT = { center: { lat: 51.5094, lng: -0.1058 }, zoom: 13 };

function MapPanelDemo() {
  return (
    <GdsStack gap="md">
      <MapPanel
        title="Map containment"
        description="Shared map/iframe contract keeps embed behavior explicit."
        loading={false}
        renderMap={() => (
          <GdsMap label="Office locations" height="240px" markers={DEMO_OFFICES} defaultViewport={DEMO_OFFICES_VIEWPORT} />
        )}
      />
      <MetadataText>GdsBrowseCanvas in a bounded frame (fill=&quot;container&quot;)</MetadataText>
      <GdsViewportFrame width="expanded" height="36rem" label="GdsBrowseCanvas filling its container">
        <GdsBrowseCanvas
          fill="container"
          defaultViewMode="split"
          list={({ selectedId, onSelect }) => (
            <GdsStack gap="sm">
              {DEMO_OFFICES.map((office) => (
                <GdsBox key={office.id} data-gds-browse-selected={office.id === selectedId ? '' : undefined}>
                  <ListingCard
                    title={office.label}
                    description={office.description}
                    mediaSeed={office.id}
                    selected={office.id === selectedId}
                    primaryAction={<SemanticButton action="preview" label={`Select ${office.label}`} aria-pressed={office.id === selectedId} onClick={() => onSelect(office.id)} />}
                  />
                </GdsBox>
              ))}
            </GdsStack>
          )}
          mapAdapter={({ selectedId, onSelect }) => (
            <GdsMap
              label="Office locations beside the list"
              height="100%"
              markers={DEMO_OFFICES}
              selectedMarkerId={selectedId}
              onMarkerSelect={onSelect}
              defaultViewport={DEMO_OFFICES_VIEWPORT}
            />
          )}
        />
      </GdsViewportFrame>
    </GdsStack>
  );
}

function DestructiveActionDemo() {
  const [open, setOpen] = useState(false);
  const [typedOpen, setTypedOpen] = useState(false);
  return (
    <SectionPanel title="Destructive confirmation" description="Irreversible actions require an explicit, dismissible confirmation — never a permanently-open dialog.">
      <SemanticButton action="delete" onClick={() => setOpen(true)} />
      <ConfirmDialog
        opened={open}
        onClose={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
        title="Delete this pattern"
        confirmAction="delete"
        isDanger
      >
        The pattern is deleted for everyone. This cannot be undone.
      </ConfirmDialog>
      <SemanticButton action="delete" label="Delete with typed name" variant="default" onClick={() => setTypedOpen(true)} />
      <ConfirmDialog
        opened={typedOpen}
        onClose={() => setTypedOpen(false)}
        onConfirm={() => setTypedOpen(false)}
        title="Delete project"
        confirmAction="delete"
        requireText="Launch plan"
        isDanger
      >
        Type the project name to delete it permanently.
      </ConfirmDialog>
      <GdsConfirmProvider>
        <ConfirmServiceDemo />
      </GdsConfirmProvider>
    </SectionPanel>
  );
}

function BadgeCardCompositionDemo() {
  return (
    <SectionPanel title="Badges on cards" description="A card's status slot and footer accept any node, so a badge replaces the plain status pill and a cluster of badges summarizes categories or reasons at a glance.">
      <GdsInline gap="lg" align="start">
        <ProductCard
          title="Beginner pottery course"
          description="Eight-week evening course at the community studio."
          status={<GdsBadge tone="success" icon="Success" label="Enrollment open" />}
          metadata={[
            { label: 'Ages', value: '16+' },
            { label: 'Sessions', value: '8' },
          ]}
          footer={
            <GdsInline gap="xs">
              <GdsBadge accent="teal" shape="hexagon" icon="Habit" label="Ceramics" />
              <GdsBadge accent="ocean" shape="circle" icon="Location" label="Studio 2" />
            </GdsInline>
          }
        />
        <ListingCard
          title="Riverside choir"
          description="All-ages community choir, no audition required."
          metadata={[{ id: 'schedule', label: 'Thursdays, 6pm' }]}
          score={<GdsBadge tone="info" icon="Info" label="Great fit" />}
          reason={
            <GdsInline gap="xs">
              <GdsBadge accent="grape" shape="circle" icon="Users" label="Choir" />
              <GdsBadge accent="forest" shape="shield" icon="Verify" label="Verified host" />
            </GdsInline>
          }
        />
      </GdsInline>
    </SectionPanel>
  );
}

function ListingCardContractDemo() {
  const [saved, setSaved] = useState(false);
  return (
    <SectionPanel title="A full card and the smallest one" description="The full card fills every expected slot, over a bright picture. The smallest one has a title and an action, and leaves no gap where the rest would be.">
      <GdsGrid columns={{ base: 1, sm: 2 }}>
        <ListingCard
          title="Riverside Print Studio"
          href="/general-design-system/patterns/public#entry-listing-card"
          description="Six printing presses by the water, with lessons for beginners every evening."
          image={
            <GdsGeneratedThumbnail
              seed="venue-riverside-print"
              categories={[{ key: 'print', label: 'Printing', icon: 'Print' }]}
              paletteSource="category"
              accentPalette={['var(--gds-accent-teal-base)']}
              tintWithBackground="var(--gds-bg-surface)"
              mixRatio={GDS_GENERATED_CANVAS_WASH_RATIO}
              badges="none"
            />
          }
          mediaOverlay="New"
          mediaAffordance={{ action: 'save', presentation: 'outline-on-media', onClick: () => setSaved((value) => !value) }}
          saved={saved}
          metadata={[
            { id: 'location', label: 'Budapest', icon: <GdsIcons.Location size="1rem" stroke={1.75} /> },
            { id: 'places', label: 'Places', value: '6' },
          ]}
          price="€24"
          rating="4.8"
          primaryAction={<SemanticButton action="confirm" label="Book" />}
        />
        <ListingCard title="Old Town Print Studio" mediaSeed="venue-old-town" primaryAction={<SemanticButton action="confirm" label="Book" />} />
      </GdsGrid>
    </SectionPanel>
  );
}

function ListingCardSlotsDemo() {
  return (
    <SectionPanel title="An offer and an enrolment" description="The company, the headline, the state and the progress each have their own place on the card.">
      <GdsGrid columns={{ base: 1, sm: 2 }}>
        <ListingCard
          title="Ten evening meals"
          eyebrow="Riverside Bakery"
          highlight="Feeds ten neighbours tonight"
          description="Bread, soup and pastries from today, packed and ready to collect."
          mediaSeed="offer-evening-meals"
          metadata={[{ id: 'pickup', label: 'Pickup', value: '18:00' }]}
          primaryAction={<SemanticButton action="preview" label="View offer" />}
        />
        <ListingCard
          title="Pottery for beginners"
          description="Short daily lessons, from wedging the clay to the first glaze."
          mediaSeed="course-pottery"
          status={{ label: 'Enrolled', tone: 'success' }}
          progress={{ value: 45, label: 'Progress', detail: 'Day 14 of 30' }}
          primaryAction={<SemanticButton action="preview" label="Continue" />}
        />
      </GdsGrid>
    </SectionPanel>
  );
}

function BadgeButtonAnchorDemo() {
  return (
    <SectionPanel title="Badges beside buttons" description="A count badge sits on the corner of a button or an icon button. The control keeps its own size and states the count in its accessible name. A plain badge can also sit beside a labeled button as a status echo.">
      <GdsInline gap="xl">
        <GdsCountBadge
          anchorFit="full"
          value={126}
          anchor={
            <GdsActionIcon tone="neutral" variant="subtle" size="xl" aria-label="Notifications, 99+ unread">
              <GdsIcon icon="Notifications" size="lg" />
            </GdsActionIcon>
          }
        />
        <GdsCountBadge anchorFit="full" value={4} anchor={<GdsButton variant="outline" aria-label="Inbox, 4 unread">Inbox</GdsButton>} />
        <ActionIcon variant="subtle" size="xl" aria-label="Save this listing">
          <GdsCountBadge dot label="new activity on this listing" tone="info" anchor={<GdsIcon icon="Star" size="lg" />} anchorSize="1.75rem" />
        </ActionIcon>
        <GdsInline gap="xs">
          <SemanticButton action="save" />
          <GdsBadge tone="success" icon="Success" label="Saved" />
        </GdsInline>
      </GdsInline>
    </SectionPanel>
  );
}

const MAP_PIN_MARKERS: Array<{
  id: string;
  position: { lat: number; lng: number };
  accent: keyof typeof gdsBadgeAccentColors;
  icon: GdsGlyphKey;
  label: string;
}> = [
  { id: 'cafe', position: { lat: 51.5079, lng: -0.0877 }, accent: 'ocean', icon: 'Location', label: 'Bankside café' },
  { id: 'library', position: { lat: 51.5133, lng: -0.0886 }, accent: 'teal', icon: 'Course', label: 'Barbican library' },
  { id: 'gallery', position: { lat: 51.5031, lng: -0.1195 }, accent: 'grape', icon: 'Gallery', label: 'South Bank gallery' },
  { id: 'coworking', position: { lat: 51.5014, lng: -0.0993 }, accent: 'forest', icon: 'Verify', label: 'Borough co-working' },
];

// Keyed by the same ids as MAP_PIN_MARKERS: activity drives the filter rail, the rest
// renders in the preview card when that pin is selected.
const MAP_PIN_DETAILS: Record<string, {
  category: string; categoryId: string; neighbourhood: string; summary: string;
  audience: string; priceEstimate?: string; lastChecked?: string;
  verified?: boolean; categoryIcon: GdsGlyphKey;
}> = {
  // Four different domains, deliberately: the pin system is domain-agnostic.
  cafe: { category: 'Coffee', categoryId: 'coffee', neighbourhood: 'Bankside', summary: 'Independent roastery with long tables and reliable wifi.', audience: 'All ages', priceEstimate: '~\u00a34 / visit', lastChecked: 'Checked last week', categoryIcon: 'Location' },
  library: { category: 'Reading', categoryId: 'reading', neighbourhood: 'Barbican', summary: 'Public library with quiet study floors and weekly author talks.', audience: 'All ages', priceEstimate: 'Free entry', lastChecked: 'Checked this month', categoryIcon: 'reading' },
  gallery: { category: 'Art', categoryId: 'art', neighbourhood: 'South Bank', summary: 'Riverside gallery with rotating exhibitions and guided tours.', audience: '12+', categoryIcon: 'art' },
  coworking: { category: 'Co-working', categoryId: 'coworking', neighbourhood: 'Borough', summary: 'Hot desks, bookable meeting rooms and a shared kitchen.', audience: '18+', priceEstimate: '~\u00a3180 / month', lastChecked: 'Checked last week', verified: true, categoryIcon: 'Verify' },
};

function BadgeMapDemo() {
  return (
    <SectionPanel title="Badges on a map" description="Map markers use GdsMapPinBadge — a governed pin marker, correct by construction, so consumers never hand-tune the centering/stroke/contrast constants themselves.">
      <PinSystemDemo />
      <MapSurfaceDemo />
    </SectionPanel>
  );
}

// Extracted so the pin-system and gds-map entries each prove themselves independently.
function PinSystemDemo() {
  return <GdsPinSystemReference />;
}

const MAP_PANEL_MARKERS = MAP_PIN_MARKERS.map((pin) => ({ id: pin.id, position: pin.position, accent: pin.accent, label: pin.label, icon: pin.icon }));

function MapPanelStatesDemo() {
  const [selectedId, setSelectedId] = useState<string>();
  const phrase = useSitePhrase(useGdsTranslation().locale);
  const markers = useMemo(() => MAP_PANEL_MARKERS.map((marker) => ({ ...marker, label: phrase(marker.label) })), [phrase]);
  return (
    <GdsStack gap="xl">
      <GdsMapPanel
        title={phrase('Nearby places')}
        titleOrder={4}
        status={<GdsBadge tone="neutral" label={`${phrase('On the map')}: ${markers.length}`} />}
        height="320px"
        markers={markers}
        selectedMarkerId={selectedId}
        onMarkerSelect={setSelectedId}
      />
      <GdsMapPanel title={phrase('New area')} titleOrder={4} height="240px" markers={[]} />
    </GdsStack>
  );
}

function MapSurfaceDemo() {
  // Rail counts and preview card both derive from the same markers the map renders.
  const [activityFilter, setActivityFilter] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | undefined>(undefined);
  const [savedPins, setSavedPins] = useState<Record<string, boolean>>({});

  const visibleMarkers = MAP_PIN_MARKERS.filter(
    (pin) => activityFilter === null || MAP_PIN_DETAILS[pin.id].categoryId === activityFilter,
  );
  const activities = [...new Set(MAP_PIN_MARKERS.map((pin) => MAP_PIN_DETAILS[pin.id].categoryId))];
  const railOptions = activities.map((activityId) => ({
    id: activityId,
    label: MAP_PIN_DETAILS[MAP_PIN_MARKERS.find((pin) => MAP_PIN_DETAILS[pin.id].categoryId === activityId)!.id].category,
    count: MAP_PIN_MARKERS.filter((pin) => MAP_PIN_DETAILS[pin.id].categoryId === activityId).length,
  }));

  return (
    <MapPanel
      title="Nearby places"
      description="Real OpenStreetMap tiles via GdsMap, composed under GdsMapBasemapWash — the tiles desaturate and take a tint of the active theme's canvas colour, so the basemap reads as part of the page rather than a foreign surface. The filter rail's counts come from the same markers the map renders, and selecting a pin opens its preview card. Tiles, markers and the ODbL credit are all governed, and switching the theme above re-initialises the map because Leaflet holds imperative DOM the CSS cascade cannot reach."
      minHeight={320}
      renderMap={() => (
        <GdsStack gap="sm">
          <GdsMapFilterRail
            ariaLabel="Filter places by category"
            options={railOptions}
            value={activityFilter}
            onChange={(next) => {
              setActivityFilter(next);
              setSelectedPinId(undefined);
            }}
          />
          <GdsMapBasemapWash>
            <GdsMap
              label="Nearby places"
              height="320px"
              markers={visibleMarkers.map((pin) => ({
                id: pin.id,
                position: pin.position,
                accent: pin.accent,
                label: pin.label,
                icon: MAP_PIN_DETAILS[pin.id].categoryIcon,
              }))}
              selectedMarkerId={selectedPinId}
              onMarkerSelect={(markerId) => setSelectedPinId((current) => (current === markerId ? undefined : markerId))}
              fitBounds={getGdsMarkerBounds(MAP_PIN_MARKERS)}
              renderMarkerPreview={(markerId) => {
                const pin = MAP_PIN_MARKERS.find((entry) => entry.id === markerId);
                const detail = MAP_PIN_DETAILS[markerId];
                if (!pin || !detail) return null;
                return (
                  <GdsMapPinPreviewCard
                    title={pin.label}
                    category={detail.category}
                    neighbourhood={detail.neighbourhood}
                    summary={detail.summary}
                    audience={detail.audience}
                    trust={detail.verified ? { variant: 'validation', label: 'Verified provider' } : undefined}
                    priceEstimate={detail.priceEstimate}
                    lastChecked={detail.lastChecked}
                    thumbnailSeed={pin.id}
                    categories={[{ key: detail.categoryId, label: detail.category, icon: detail.categoryIcon }]}
                    primaryAction={<SemanticButton action="preview" fullWidth />}
                    saved={Boolean(savedPins[pin.id])}
                    saveLabel={`Save ${pin.label}`}
                    unsaveLabel={`Remove ${pin.label} from saved`}
                    onSaveChange={(next) => setSavedPins((current) => ({ ...current, [pin.id]: next }))}
                    onClose={() => setSelectedPinId(undefined)}
                    closeLabel={`Close ${pin.label} preview`}
                  />
                );
              }}
            />
          </GdsMapBasemapWash>
        </GdsStack>
      )}
    />
  );
}

/**
 * Consumer-domain vocabulary, not a GDS-owned enum. `icon` uses existing GdsIconKey
 * stand-ins — no domain-specific icon exists in the closed registry.
 */
const EMOJI_MODE_CATEGORIES: GdsCategoryDefinition[] = [
  // Three different domains, deliberately: emoji mode is domain-agnostic.
  { key: 'gardening', label: 'Gardening', accent: 'forest', icon: 'Habit', emoji: '🌱' },
  { key: 'painting', label: 'Painting', accent: 'terracotta', icon: 'Gallery', emoji: '🎨' },
  { key: 'cooking', label: 'Cooking', accent: 'bronze', icon: 'Star', emoji: '🍜' },
];

function EmojiModeDemo() {
  // Defaults to emoji: the forced-colors runtime gate is a static snapshot with no click
  // simulation, so it only ever sees whatever mode is default.
  const [mode, setMode] = useState<GdsBadgeIconStyle>('emoji');
  return (
    <SectionPanel
      title="Badge glyph mode: Tabler or emoji"
      description="A client asked for emoji as an alternative to Tabler icons in badges. The mode below is ambient — set once (here, scoped to just this demo section via GdsIconStyleContext; a real app sets it once on GdsProvider's defaultBadgeIconStyle) and every badge/pin whose category has an emoji switches to it. A category with no emoji keeps its Tabler icon even in emoji mode — that's the failsafe, not a gap. The generated thumbnail on the right never reads emoji at all: it keeps rendering from the same category's icon regardless of this toggle, by construction."
    >
      <PillBar<GdsBadgeIconStyle>
        ariaLabel="Badge glyph mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'tabler', label: 'Tabler icons' },
          { value: 'emoji', label: 'Emoji' },
        ]}
      />
      <GdsIconStyleContext.Provider value={{ badgeIconStyle: mode }}>
        <GdsStack gap="md" mt="md">
          <GdsInline gap="xs">
            {EMOJI_MODE_CATEGORIES.map((category) => (
              <GdsBadge key={category.key} accent={category.accent} icon={category.icon as never} emoji={category.emoji} label={category.label} />
            ))}
          </GdsInline>
          <MapPanel
            title="Activity map"
            description="GdsMapPinBadge follows the same ambient mode — the ring stays the category's accent, the pin fills with a fixed dark-neutral disc in emoji mode (never the accent), and the emoji centers on it."
            minHeight={140}
            renderMap={() => (
              <GdsBox pos="relative" w="100%" h="100%">
                {EMOJI_MODE_CATEGORIES.map((category, index) => (
                  <GdsBox key={category.key} pos="absolute" top={`${30 + index * 5}%`} left={`${22 + index * 26}%`}>
                    <GdsMapPinBadge
                      size={36}
                      accent={category.accent}
                      icon={category.icon as never}
                      emoji={category.emoji}
                      label={category.label}
                    />
                  </GdsBox>
                ))}
              </GdsBox>
            )}
          />
          <GdsInline gap="md" align="start">
            {EMOJI_MODE_CATEGORIES.map((category) => (
              <GdsStack key={category.key} gap="xs" align="center">
                <GdsBox w={160}>
                  <GdsGeneratedThumbnail
                    seed={`emoji-demo-${category.key}`}
                    categories={[{ key: category.key, label: category.label, icon: category.icon as never }]}
                    paletteSource="category"
                    category={category.accent}
                  />
                </GdsBox>
                <BodyText>{category.label} — thumbnail stays Tabler</BodyText>
              </GdsStack>
            ))}
          </GdsInline>
        </GdsStack>
      </GdsIconStyleContext.Provider>
    </SectionPanel>
  );
}

function GeneratedThumbnailDemo() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  return (
    <SectionPanel
      title="Generated card thumbnails"
      description="GdsGeneratedThumbnail composes a deterministic, zero-network SVG+HTML thumbnail from a listing's own category data — no image hosting, no AI image generation. paletteSource=&quot;theme&quot; (default, left two cards) reads the active theme's brand colors, so switching themes above restyles these along with everything else. paletteSource=&quot;category&quot; opts into the fixed curated-accent system instead, for consumers who want category color to stay stable across theme changes. The last card is badges=&quot;none&quot;: motif only, which is what a card renders when a listing has no photo — a badge there would repeat the title the card already prints beneath it."
    >
      <GdsInline gap="md" align="start">
        <GdsStack gap="xs" align="center">
          <GdsBox w={220}>
            <GdsGeneratedThumbnail
              seed="demo-listing-1"
              badges="ranked"
              categories={[
                { key: 'coffee', label: 'Coffee', icon: 'Location' },
                { key: 'painting', label: 'Painting', icon: 'Gallery' },
                { key: 'choir', label: 'Choir', icon: 'Users' },
              ]}
            />
          </GdsBox>
          <BodyText>paletteSource="theme" (default)</BodyText>
        </GdsStack>
        <GdsStack gap="xs" align="center">
          <GdsBox w={220}>
            <GdsGeneratedThumbnail
              seed="demo-listing-2"
              categories={[{ key: 'art', label: 'Art', icon: 'Gallery' }]}
            />
          </GdsBox>
          <BodyText>Single category, no secondary badges</BodyText>
        </GdsStack>
        <GdsStack gap="xs" align="center">
          <GdsBox w={220}>
            <GdsGeneratedThumbnail
              seed="demo-listing-3"
              categories={[
                { key: 'wellness', label: 'Wellness', icon: 'Favorite' },
                { key: 'massage', label: 'Massage', icon: 'Time' },
              ]}
              paletteSource="category"
              category="teal"
              shade="deep"
            />
          </GdsBox>
          <BodyText>paletteSource="category" (teal / deep)</BodyText>
        </GdsStack>

        <GdsStack gap="xs" align="center">
          <GdsBox w={220}>
            <GdsGeneratedThumbnail
              seed="demo-listing-fallback"
              categories={[{ key: 'listing', label: 'Riverside choir', icon: 'Gallery' }]}
              badges="none"
            />
          </GdsBox>
          <MetadataText>badges=&quot;none&quot; — the fallback-image case</MetadataText>
        </GdsStack>

        <GdsStack gap="xs" align="center">
          <GdsBox w={220}>
            <GdsGeneratedThumbnail
              seed="demo-listing-interactive"
              categories={[
                { key: 'coffee', label: 'Coffee', icon: 'Location', onSelect: setSelectedCategory },
                { key: 'painting', label: 'Painting', icon: 'Gallery', onSelect: setSelectedCategory },
              ]}
              tintWithBackground="var(--gds-bg-canvas)"
              mixRatio={0.65}
            />
          </GdsBox>
          <MetadataText>
            {selectedCategory ? `Selected: ${selectedCategory}` : 'Tap a badge — onSelect + tintWithBackground'}
          </MetadataText>
        </GdsStack>
      </GdsInline>
      <GdsStack gap="xs" mt="md">
        <BodyText>Every aspect ratio in the vocabulary:</BodyText>
        <BodyText>
          The ratio is part of the governed contract — a consumer picks from the closed union, and
          the motif recomposes for the geometry rather than stretching. All four render here so
          none of them is a claim without a proof.
        </BodyText>
        <GdsInline gap="md" align="start">
          {(['3:2', '16:9', '4:3', '1:1'] as const).map((ratio) => (
            <GdsStack key={ratio} gap="xs" align="center">
              <GdsBox w={ratio === '1:1' ? 160 : 220}>
                <GdsGeneratedThumbnail
                  seed={`ratio-proof-${ratio}`}
                  aspectRatio={ratio}
                  badges="none"
                  categories={[{ key: 'gardening', label: 'Gardening', icon: 'Habit' }]}
                />
              </GdsBox>
              <MetadataText>{ratio}</MetadataText>
            </GdsStack>
          ))}
        </GdsInline>
      </GdsStack>
    </SectionPanel>
  );
}

function GeneratedIdentityDemo() {
  return (
    <SectionPanel
      title="Generated identity: avatars and marks"
      description="The identity shapes of the generated-imagery system. GdsGeneratedAvatar renders a deterministic mark from a person's name — initials on the house gradient, with a seeded gradient angle so two people with the same initials still differ; no third-party avatar service. A photo passed as src is shown over the mark; without a photo, or when it cannot load, the mark is shown. GdsGeneratedMark fills logo-shaped slots: the gradient with one motif rendered prominently, seeded tilt for per-entity distinction. Both follow the active theme via live token references, like every generated surface."
    >
      <GdsInline gap="md" align="center">
        <GdsGeneratedAvatar name="Ada Lovelace" seed="user-1" size={56} />
        <GdsGeneratedAvatar name="Alan Lovelace" seed="user-2" size={56} />
        <GdsGeneratedAvatar name="Grace Hopper" seed="user-3" size={56} />
        <GdsGeneratedAvatar name="日本 花子" seed="user-4" size={56} />
        <GdsGeneratedMark seed="workspace-acme" icon="Habit" size={56} />
        <GdsGeneratedMark seed="workspace-nova" icon="Gallery" size={56} />
        <GdsGeneratedMark seed="workspace-tide" icon="Location" size={56} />
      </GdsInline>
      <GdsInline gap="md" align="center">
        <GdsGeneratedAvatar name="Grace Hopper" src={GDS_AVATAR_SAMPLE_PHOTO} size="xl" />
        <GdsGeneratedAvatar name="Ada Lovelace" src={GDS_AVATAR_BROKEN_PHOTO} size="xl" />
        <GdsGeneratedAvatar name="Alan Turing" size="xs" />
        <GdsGeneratedAvatar name="Alan Turing" size="sm" />
        <GdsGeneratedAvatar name="Alan Turing" size="md" />
        <GdsGeneratedAvatar name="Alan Turing" size="lg" />
        <GdsGeneratedAvatar name="Alan Turing" size="xl" />
      </GdsInline>
      <GdsInline gap="md" align="center">
        <GdsGeneratedAvatar name="Grace Hopper" size="xl" ringTone="brand" />
        <GdsGeneratedAvatar name="Ada Lovelace" size="xl" ringTone="success" />
        <GdsGeneratedAvatar name="Alan Turing" size="xl" fill="flat" />
        <GdsGeneratedAvatar name="Alan Turing" size="xl" fill="gradient" />
        <GdsGeneratedAvatar name="Alan Turing" size="xl" frame={<MediaWithFallback src={GDS_AVATAR_FRAME_ART} alt="" ratio={1} showShimmer={false} />} />
      </GdsInline>
      <GdsInline gap="md" align="center">
        <GdsGeneratedAvatar name="Grace Hopper" src={GDS_AVATAR_SAMPLE_PHOTO} size="xl" shape="avatar" />
        <GdsGeneratedAvatar name="Grace Hopper" src={GDS_AVATAR_SAMPLE_PHOTO} size="xl" shape="none" />
        <GdsGeneratedAvatar name="Grace Hopper" src={GDS_AVATAR_SAMPLE_PHOTO} size="xl" imageZoom={1.4} />
      </GdsInline>
      <BodyText>The third row shows two ring colours, the same avatar in one flat colour and as a gradient, and artwork around an avatar.</BodyText>
      <BodyText>The fourth row shows one drawing in the avatar shape, alone without that shape, and enlarged.</BodyText>
      <BodyText>
        In the second row, the first avatar has a drawing in place of a photo. The second has
        a photo that cannot load. The others show the sizes xs, sm, md, lg and xl, which are
        set by the theme.
      </BodyText>
      <BodyText>
        The first two avatars share the initials and differ only by seed — the distinction lives
        in geometry, never in hue, because hue belongs to the theme. The site&apos;s own favicon
        and social card are generated by the same system from the default theme&apos;s palette.
      </BodyText>
    </SectionPanel>
  );
}

function LogoFallbackDemo() {
  return (
    <SectionPanel
      title="Logo fallback"
      description="GdsLogoFallback stands in where a logo is missing or cannot load: a solid shape with the first letter of the name. The circle is the default, the squircle suits brands and the shield suits associations. With no accent given, the colour is picked from the name, so the same name always gets the same mark; an organisation can pass its own accent. It is drawn on screen and never stored, so the record stays without a logo until a real one is collected."
    >
      <GdsInline gap="md" align="center">
        <GdsLogoFallback name="atlas" size={56} />
        <GdsLogoFallback name="birch" size={56} />
        <GdsLogoFallback name="cedar" size={56} />
        <GdsLogoFallback name="delta" shape="squircle" size={56} />
        <GdsLogoFallback name="fjord" shape="squircle" size={56} />
        <GdsLogoFallback name="granite" shape="shield" accent="forest" shade="deep" size={56} />
        <GdsLogoFallback name="harbor" shape="shield" accent="plum" shade="base" size={56} />
        <GdsLogoFallback name="🙂" size={56} />
      </GdsInline>
      <BodyText>
        The same mark is available as a string, for an image tag, an email or a server route that answers with an image.
      </BodyText>
    </SectionPanel>
  );
}

function LogoLockupDemo() {
  return (
    <SectionPanel
      title="Logo lockup"
      description="GdsLogoLockup composes a consumer-supplied real logo asset — never generated art, unlike GdsGeneratedMark — with an optional wordmark and badge pill. `framed` renders the brand-guidelines-mandated light contrasting badge (card surface, border, radius, elevation) so the mark stays legible on any ground; `onInverse` alone adjusts text color for a dark ground but is legible-not-guideline-honoring without `framed`. The framed + onInverse pair below is the guideline-honoring presentation for a dark nav/header ground; DiscoveryShell's own header is the real placement for that pairing."
    >
      <GdsInline gap="lg" align="center">
        <GdsLogoLockup src={GDS_LOGO_LOCKUP_DEMO_MARK} alt="" wordmark="Meridian" badge="NYC" />
        <GdsLogoLockup src={GDS_LOGO_LOCKUP_DEMO_MARK} alt="Meridian, mark-only" />
        <GdsLogoLockup src={GDS_LOGO_LOCKUP_DEMO_MARK} alt="" wordmark="Meridian" badge="NYC" onInverse framed />
      </GdsInline>
    </SectionPanel>
  );
}

function GeneratedHeroDemo() {
  const badges = [
    { key: 'coffee', label: 'Coffee', icon: 'Location' as const },
    { key: 'photography', label: 'Photography', icon: 'Capture' as const },
    { key: 'talks', label: 'Talks', icon: 'Message' as const },
    { key: 'wellness', label: 'Wellness', icon: 'Favorite' as const },
    { key: 'art', label: 'Art', icon: 'Gallery' as const },
    { key: 'music', label: 'Music', icon: 'Play' as const },
  ];
  return (
    <SectionPanel
      title="Generated hero backdrops"
      description="GdsGeneratedHero shares GdsGeneratedThumbnail's palette and seed engine at banner scale: an accent wash plus one of four pluggable background strategies, and up to 6 ranked badges at a fixed size ladder (one large, two medium, three small) — fixed slots, not free placement, so the composition never reads as clutter."
    >
      <GdsStack gap="md">
        <GdsGeneratedHero seed="demo-hero-wash" label="Workshops and talks in Riverdale" badges={badges} />
        <GdsGeneratedHero seed="demo-hero-mosaic" label="Galleries across the city" background="mosaic-abstract" badges={badges} />
        <GdsGeneratedHero seed="demo-hero-icons" label="Every place, one map" background="icon-field" badges={badges} />
        <GdsGeneratedHero
          seed="demo-hero-regions"
          label="Neighborhood coverage"
          badges={badges}
          background={{
            type: 'region-mosaic',
            regions: [
              { x0: 0.05, y0: 0.1, x1: 0.32, y1: 0.55 },
              { x0: 0.3, y0: 0.15, x1: 0.5, y1: 0.42, weight: 1.6 },
              { x0: 0.55, y0: 0.2, x1: 0.78, y1: 0.6 },
              { x0: 0.62, y0: 0.55, x1: 0.9, y1: 0.92, weight: 2 },
              { x0: 0.08, y0: 0.55, x1: 0.28, y1: 0.88 },
            ],
          }}
        />
      </GdsStack>
    </SectionPanel>
  );
}

function GeneratedImageryCardPlaceholderDemo() {
  return (
    <SectionPanel
      title="As a card-image placeholder"
      description="image accepts any node on ListingCard, PublicProductCard, and PublicFoodCard — GdsGeneratedThumbnail composes directly into that slot, no changes to the card components required, so a listing keeps an on-brand thumbnail instead of a blank gray icon the moment it exists, real photo or not."
    >
      <GdsInline gap="lg" align="start">
        <ListingCard
          title="Riverside choir"
          description="No host photo on file yet — the listing still reads as finished."
          image={
            <GdsGeneratedThumbnail
              seed="listing-riverside-choir"
              categories={[{ key: 'music', label: 'Choir', icon: 'Users' }]}
              aspectRatio="4:3"
            />
          }
          metadata={[{ id: 'schedule', label: 'Thursdays, 6pm' }]}
        />
        <PublicProductCard
          title="Hand-thrown ceramic mug"
          description="New maker's first listing — no product photo yet."
          image={
            <GdsGeneratedThumbnail
              seed="product-ceramic-mug"
              categories={[{ key: 'craft', label: 'Handmade', icon: 'Star' }]}
              aspectRatio="4:3"
            />
          }
          price="€18"
          state="available"
        />
        <PublicFoodCard
          title="Chef's daily special"
          description="Same-day addition — no time for a photo shoot."
          image={
            <GdsGeneratedThumbnail
              seed="food-daily-special"
              categories={[{ key: 'kitchen', label: 'Kitchen pick', icon: 'Trophy' }]}
              aspectRatio="4:3"
            />
          }
          price="€14"
          state="available"
        />
        <MediaCard title="Riverside choir" description="No host photo on file yet — the listing still reads as finished." mediaSeed="listing-riverside-choir" />
        <MediaPreviewCard title="Hand-thrown ceramic mug" alt="Hand-thrown ceramic mug" mediaSeed="product-ceramic-mug" aspectRatio="4:3" />
      </GdsInline>
    </SectionPanel>
  );
}

function BadgeProfileClusterDemo() {
  return (
    <SectionPanel title="Badge clusters on a profile" description="Multiple badges read left-to-right in a wrapping row beside identity — never stacked on the avatar, which the GdsBadgeStack corner model reserves for a single verification mark.">
      <GdsInline gap="md" align="start">
        <GdsBadgeStack size={48} label="Jordan Rivera — verified host">
          <GdsBadgeStackLayer cutout="bottom-end">
            <GdsBadgeShapeCircle size="100%" stroke={1.5} />
          </GdsBadgeStackLayer>
          <GdsBadgeStackLayer scale={0.62}>
            <GdsIcon icon="Profile" size="100%" tone="default" />
          </GdsBadgeStackLayer>
          <GdsBadgeStackLayer corner="bottom-end" scale={0.44}>
            <GdsBadgeShapeShield size="100%" stroke={1.75} />
          </GdsBadgeStackLayer>
        </GdsBadgeStack>
        <GdsStack gap="xs">
          <BodyText>Jordan Rivera</BodyText>
          <GdsInline gap="xs">
            <GdsBadge accent="teal" shape="hexagon" icon="Habit" label="Ceramics" />
            <GdsBadge accent="grape" shape="circle" icon="Users" label="Choir" />
            <GdsBadge accent="forest" shape="shield" icon="Verify" label="Verified seller" />
            <GdsCountBadge value={3} label="badges earned this year" tone="info" />
          </GdsInline>
        </GdsStack>
      </GdsInline>
    </SectionPanel>
  );
}

function BadgeOverlayDemo() {
  const [open, setOpen] = useState(false);
  return (
    <OverlayManagerProvider>
      <SectionPanel title="Badges in overlays" description="A modal can confirm a badge was just earned; an inline alert carries a badge as its action content. Badges never appear inside a toast body, which stays text-only for assistive tech.">
        <Button variant="default" size="compact-sm" id="open-badge-dialog" type="button" onClick={() => setOpen(true)}>View achievement</Button>
        <GdsDialog
          id="badge-achievement-dialog"
          opened={open}
          onClose={() => setOpen(false)}
          invokerId="open-badge-dialog"
          title="Achievement unlocked"
          description="A new badge was added to this profile."
        >
          <GdsInline gap="md">
            <GdsBadgeStack size={56} label="Ten-session streak">
              <GdsBadgeStackLayer>
                <GdsBadgeShapeRosette size="100%" stroke={1.5} />
              </GdsBadgeStackLayer>
              <GdsBadgeStackLayer scale={0.5}>
                <GdsIcon icon="Star" size="100%" tone="default" />
              </GdsBadgeStackLayer>
            </GdsBadgeStack>
            <BodyText>Ten-session streak — keep it going!</BodyText>
          </GdsInline>
          <SemanticButton action="confirm" onClick={() => setOpen(false)} />
        </GdsDialog>
        <InlineAlert
          title="New badge available"
          message="Complete two more orders to unlock the Verified Seller badge."
          severity="info"
          action={<GdsBadge tone="info" icon="Info" label="2 orders to go" />}
        />
        <InlineAlert
          title="Verification expiring soon"
          message="Renew before the next quarter starts to keep the Verified Seller badge active."
          severity="warning"
          action={<GdsBadge tone="warning" icon="Warning" label="Renew by Sep 1" />}
        />
        <InlineAlert
          title="Verification lapsed"
          message="This badge no longer displays on the public profile until it is renewed."
          severity="error"
          action={<GdsBadge tone="danger" icon="Danger" label="Renewal required" />}
        />
      </SectionPanel>
    </OverlayManagerProvider>
  );
}

/**
 * How a state tone behaves across presets, measured rather than described: derived from
 * the same resolver the contrast gate reads. Phrases stay literals for the extractor;
 * only the choice between them is computed.
 */
const TONE_BEHAVIOUR_PHRASE = {
  anchoredBoth: 'One value in every preset, in both schemes.',
  anchoredDark: 'Anchored in dark; tinted per preset in light.',
  anchoredLight: 'Anchored in light; tinted per preset in dark.',
  tinted: 'Tinted per preset in both schemes.',
} as const;

function measureToneBehaviour(tone: 'success' | 'warning' | 'danger' | 'info') {
  const presets = getGdsVibeThemes();
  const distinct = (scheme: 'light' | 'dark') => new Set(
    presets.map((p) => getGdsVibeThemeCssVariables(p.id, scheme)[`--gds-state-${tone}`]),
  ).size;
  const light = distinct('light');
  const dark = distinct('dark');
  const key = light === 1 && dark === 1 ? 'anchoredBoth'
    : dark === 1 ? 'anchoredDark'
      : light === 1 ? 'anchoredLight'
        : 'tinted';
  return { phrase: TONE_BEHAVIOUR_PHRASE[key], light, dark, presets: presets.length };
}

const BADGE_TONES = [
  { tone: 'success', icon: 'Success', label: 'Success' },
  { tone: 'warning', icon: 'Warning', label: 'Warning' },
  { tone: 'danger', icon: 'Danger', label: 'Danger' },
  { tone: 'info', icon: 'Info', label: 'Info' },
] as const;

/**
 * The one place the analytics demo's numbers live — chart summary, legend, and table
 * fallback all read from here. A drift between them is an accessibility defect: the
 * summary is what assistive tech announces in place of the picture.
 */
const CHANNEL_SHARES = [
  { label: 'Online', share: 62, token: 'primary' as const },
  { label: 'In-store', share: 38, token: 'info' as const },
];

/** Shares must describe the whole, or the summary misleads about what the chart shows. */
if (CHANNEL_SHARES.reduce((sum, c) => sum + c.share, 0) !== 100) {
  throw new Error('CHANNEL_SHARES must total 100; the chart summary claims to account for all visible orders.');
}

const EVIDENCE_SOURCES = { covered: 18, total: 20 };

/**
 * Builds the chart's text equivalent from the same data the table renders.
 *
 * Uses `%online%`/`%instore%`, not a template literal — the phrase extractor only
 * collects string literals.
 */
function channelSummary(): string {
  return 'Online orders account for %online% percent of visible orders; in-store orders account for %instore% percent.'
    .replace(/%online%/, String(CHANNEL_SHARES[0].share))
    .replace(/%instore%/, String(CHANNEL_SHARES[1].share));
}

function ToastPositionDemo() {
  const [position, setPosition] = useState<'top-start' | 'top-end' | 'bottom-start' | 'bottom-end'>('bottom-end');
  return (
    <>
      <Select
        label="Toast position"
        description="Where GdsToastViewport anchors the toast stack. Trigger a toast with the bell above."
        value={position}
        allowDeselect={false}
        onChange={(value) => { if (value) setPosition(value as typeof position); }}
        data={[
          { value: 'top-start', label: 'Top, start edge' },
          { value: 'top-end', label: 'Top, end edge' },
          { value: 'bottom-start', label: 'Bottom, start edge' },
          { value: 'bottom-end', label: 'Bottom, end edge' },
        ]}
      />
      <GdsToastViewport position={position} />
    </>
  );
}

function NotificationBellDemo() {
  const { notifications, notify, clear } = useGdsNotifications();
  const unread = notifications.length > 0;
  return (
    <SectionPanel
      title="Notification bell"
      description="GdsNotificationBell is the trigger affordance for the notification family — a bell with an unread dot, no panel of its own. Unread here is derived from useGdsNotifications().notifications.length > 0, exactly as a header/topbar consumer would derive it."
    >
      <GdsInline gap="lg" align="center">
        <GdsNotificationBell
          unread={unread}
          onClick={() => {
            if (unread) {
              clear();
            } else {
              notify({ id: createGdsNotificationId('bell-demo'), title: 'New activity added nearby', severity: 'info' });
            }
          }}
        />
        <InlineText>{unread ? `${notifications.length} unread — click the bell to clear` : 'No unread — click the bell to add one'}</InlineText>
      </GdsInline>
    </SectionPanel>
  );
}

function SavedIndicatorDemo() {
  const [saved, setSaved] = useState(false);
  return (
    <SectionPanel
      title="Saved indicator"
      description="One governed toggle in two geometries: the corner form composes onto a map pin, the button form sits in a preview card's action row. Both are the same labelled button with aria-pressed — never a decorative heart — and both take their size from the control scale, so a compact theme moves them with everything else. The accessible name states the action available; aria-pressed carries the state, so neither is announced twice."
    >
      <GdsInline gap="lg" align="center">
        <GdsSavedIndicator
          saved={saved}
          onSaveChange={setSaved}
          saveLabel="Save Riverside Gallery"
          unsaveLabel="Remove Riverside Gallery from saved"
        />
        <InlineText>{saved ? 'Saved' : 'Not saved'}</InlineText>
        {/* The corner form takes its anchor as a prop and composes through the governed badge
            stack — no positioned wrapper for the consumer to get right. */}
        <GdsSavedIndicator
          mode="corner"
          saved={saved}
          onSaveChange={setSaved}
          saveLabel="Save Riverside Gallery"
          unsaveLabel="Remove Riverside Gallery from saved"
          anchor={<GdsMapPinBadge accent="ocean" icon="Location" label="Riverside Gallery" size={56} filled />}
        />
      </GdsInline>
    </SectionPanel>
  );
}

function CompareButtonDemo() {
  const [added, setAdded] = useState(false);
  return (
    <SectionPanel
      title="Compare button"
      description="A labelled aria-pressed toggle for compare-before-decide flows — a different semantic from GdsSavedIndicator (favoriting, icon-only): the label states the action's current outcome, not just its availability. Fully controlled: activating it calls onAddedChange with the next value, and the button re-renders correctly on an externally driven state change rather than mirroring the prop into its own state."
    >
      <GdsInline gap="lg" align="center">
        <GdsCompareButton added={added} onAddedChange={setAdded} />
        <InlineText>{added ? 'In the compare set' : 'Not in the compare set'}</InlineText>
        <Button variant="default" size="compact-sm" type="button" onClick={() => setAdded((current) => !current)}>
          Toggle from outside
        </Button>
      </GdsInline>
    </SectionPanel>
  );
}

function BadgeThemeMatrixDemo() {
  const [preset, setPreset] = useState<GdsThemePresetId>('default');
  const measured = useMemo(
    () => BADGE_TONES.map((tone) => ({ ...tone, ...measureToneBehaviour(tone.tone) })),
    [],
  );

  return (
    <SectionPanel
      title="Badges across themes"
      description="Semantic tone maps to the --gds-state-* role tokens, and the rule is deliberately not uniform: an alarm colour that moves is not an alarm, so danger is anchored, while tones that carry no urgency are tinted with the preset's own hue. Every figure below is counted from the resolved tokens at render time rather than written down, so this panel cannot fall out of step with the system it documents. The accent palette is separate: it never changes as you switch presets, because a category means the same thing in every theme. That is a contract, not a gap — a preset MAY declare its own accents, and the contrast gate then verifies that palette rather than the shared one."
    >
      <VibeThemePicker value={preset} onChange={setPreset} label="Preview preset" />
      <GdsVibeThemeScope presetId={preset} scheme="light">
        <GdsStack gap="xs">
          {measured.map((m) => (
            <GdsInline key={m.tone} gap="sm" align="center">
              <GdsBadge tone={m.tone} icon={m.icon} label={m.label} />
              <InlineText>{m.phrase}</InlineText>
              {/* Counted live: the number IS the evidence for the phrase beside it. */}
              <MetadataText>
                {`${m.light} / ${m.dark} distinct values across ${m.presets} presets (light / dark)`}
              </MetadataText>
            </GdsInline>
          ))}
          <GdsInline gap="sm" align="center">
            <GdsBadge accent="teal" icon="Habit" label="Accent" />
            <InlineText>A fixed category vocabulary, identical in every preset and scheme.</InlineText>
          </GdsInline>
        </GdsStack>
      </GdsVibeThemeScope>
    </SectionPanel>
  );
}

function FormArchitectureDemo() {
  const form = useGdsForm({
    initialValues: { title: '', status: 'Draft' },
    validate: (snapshot) => {
      const titleValue = String(snapshot.fields.title?.value ?? '').trim();
      return titleValue.length < 3
        ? [{ field: 'title', message: 'Title must contain at least 3 characters.', severity: 'blocking' as const }]
        : [];
    },
    onSubmit: async () => {},
  });

  return (
    <GdsFormProvider snapshot={form.snapshot}>
      <SectionPanel title="Shared form guidance" description="GDS governs labels, descriptions, validation, and submit-state behavior.">
        <GdsStack gap="sm">
          <FormErrorSummary />
          <FormField label="Title" description="Use shared form fields for all labels and errors.">
            <input
              id="title"
              aria-label="Title"
              aria-describedby="title-error"
              value={String(form.snapshot.fields.title?.value ?? '')}
              onChange={(event) => form.setFieldValue('title', event.currentTarget.value)}
              onBlur={() => form.touchField('title')}
            />
          </FormField>
          <ValidatedFieldMessage field="title" />
          <FormField label="Status" description="Use shared select semantics for branch choices.">
            <Select
              aria-label="Status"
              data={['Draft', 'Published']}
              value={String(form.snapshot.fields.status?.value ?? 'Draft')}
              onChange={(next) => form.setFieldValue('status', next ?? 'Draft')}
              allowDeselect={false}
            />
          </FormField>
        </GdsStack>
        <ActionBar
          primary={{ action: 'submit', onClick: () => { void form.submit(); }, loading: form.snapshot.submitState === 'submitting' || form.snapshot.submitState === 'validating' }}
          secondary={[{ action: 'cancel' }]}
        />
      </SectionPanel>
    </GdsFormProvider>
  );
}

function OverlayProbe() {
  const overlay = useOverlayManager();
  const topOverlay = overlay.stack[overlay.stack.length - 1];

  return (
    <SectionPanel title="Overlay stack governance" description={`Top overlay: ${topOverlay?.id ?? 'none'}.`}>
      <Button variant="default" size="compact-sm" type="button" onClick={() => overlay.registerOverlay({ id: 'dialog-a', kind: 'dialog', invokerId: 'open-dialog' })}>Register dialog</Button>
      <Button variant="default" size="compact-sm" type="button" onClick={() => overlay.registerOverlay({ id: 'drawer-a', kind: 'drawer', invokerId: 'open-drawer' })}>Register drawer</Button>
      <Button variant="default" size="compact-sm" type="button" onClick={() => overlay.unregisterOverlay('drawer-a')}>Unregister drawer</Button>
      <BodyText>Escape close reason for top entry: {overlay.requestClose('drawer-a', 'escape') ?? 'blocked'}</BodyText>
    </SectionPanel>
  );
}

function OverlayContractDemo() {
  return (
    <OverlayManagerProvider>
      <OverlayProbe />
    </OverlayManagerProvider>
  );
}

function CommandProbe() {
  const launcher = useCommandLauncher();

  return (
    <SectionPanel title="Command palette" description="Cmd/Ctrl+K opens the shared command surface.">
      <Button
        variant="default"
        size="compact-sm"
        type="button"
        onClick={() => launcher.registerCommands([
          { id: 'open-patterns', label: 'Open patterns', keywords: ['patterns', 'catalog'], shortcut: 'Cmd+1', run: () => {} },
          { id: 'open-governance', label: 'Open governance', keywords: ['rules'], shortcut: 'Cmd+2', run: () => {} },
        ])}
      >
        Register commands
      </Button>
      <Button variant="default" size="compact-sm" type="button" onClick={() => launcher.open()}>Open command palette</Button>
    </SectionPanel>
  );
}

function CommandPaletteDemo() {
  return (
    <CommandRegistryProvider>
      <CommandProbe />
    </CommandRegistryProvider>
  );
}

function TelemetryProbe({ events }: { events: string[] }) {
  const telemetry = useGdsTelemetry();

  return (
    <SectionPanel title="Telemetry contract" description="Cross-primitive event contract with privacy-safe defaults.">
      <Button
        variant="default"
        size="compact-sm"
        type="button"
        onClick={() => telemetry.emit({
          component: 'TelemetryDemo',
          eventType: 'action-click',
          correlationId: 'telemetry-demo',
          outcome: 'info',
          context: { route: 'patterns/alerts', locale: 'en', email: 'redacted@example.com' },
        })}
      >
        Emit event
      </Button>
      <DemoList items={events.length > 0 ? events : ['No events captured yet.']} />
    </SectionPanel>
  );
}

function TelemetryDemo() {
  const [events, setEvents] = useState<string[]>([]);

  return (
    <GdsTelemetryProvider sink={(event) => setEvents((current) => [...current, `${event.component}:${event.eventType}`])}>
      <TelemetryProbe events={events} />
    </GdsTelemetryProvider>
  );
}

function AccessGatePlaygroundDemo() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!isSigningIn) {
      return;
    }

    const timer = setTimeout(() => {
      setIsAuthenticated(true);
      setIsSigningIn(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [isSigningIn]);

  const baseContract = resolveGdsAccessState({
    gateId: 'article-paywall-demo',
    session: isSigningIn
      ? { status: 'loading' }
      : isAuthenticated
        ? { status: 'authenticated', subjectId: 'demo-user' }
        : { status: 'anonymous' },
    entitlement: isAuthenticated ? { allowed: true, label: 'Member' } : undefined,
  });

  const contract = isSigningIn
    ? {
        ...baseContract,
        state: 'unlocking' as const,
        reason: baseContract.reason ?? 'login-required',
        title: 'Signing in',
        description: 'Authenticating your sample identity and role to unlock premium content.',
      }
    : baseContract;

  const previewTitle = isAuthenticated ? 'Member unlocked' : 'Article preview';

  const beginSignIn = () => {
    if (isSigningIn || isAuthenticated) {
      return;
    }

    setIsSigningIn(true);
  };

  const beginSignOut = () => {
    setIsSigningIn(false);
    setIsAuthenticated(false);
  };

  const handleAction = (action: GdsAccessGateAction) => {
    if (action.kind === 'sign-in' || action.kind === 'sign-up') {
      beginSignIn();
    }
  };

  return (
    <GdsStack gap="sm">
      <GdsAccessGate
        {...contract}
        protectedContentPolicy="never-render-while-locked"
        teaserLabel="Article preview"
        entitlementLabel="Member"
        preview={
          <GdsStack gap="sm">
            <CardTitle order={4}>{previewTitle}</CardTitle>
            <BodyText>
              Use this boundary when a page can show summary content while protecting premium or private detail.
              The protected member section is never mounted until unlocked.
            </BodyText>
          </GdsStack>
        }
        protectedContent={() => (
          <GdsStack gap="sm">
            <CardTitle order={4}>Protected member-only article body</CardTitle>
            <BodyText>This content only mounts after the access state is unlocked.</BodyText>
          </GdsStack>
        )}
        onAction={handleAction}
      />
      <GdsStack gap="sm">
        <Button variant="default" size="compact-sm" type="button" onClick={beginSignIn} disabled={isSigningIn || isAuthenticated}>
          Click to login
        </Button>
        {isAuthenticated ? (
          <>
            {' '}
            <Button variant="default" size="compact-sm" type="button" onClick={beginSignOut}>
              Sign out
            </Button>
          </>
        ) : null}
      </GdsStack>
    </GdsStack>
  );
}


// Registered as a vocabulary pack so the footer button is a themed SemanticButton, not a raw control.
const KANBAN_LOAD_MORE_VOCAB = createGdsVocabularyPack('board', {
  loadMore: { defaultMessage: 'Load more', icon: GdsIcons.List },
});

// `backlog` is the not-yet-loaded page for the "Load more" footer; `totalCount`
// is the server total the header badge reports.
type KanbanDemoColumn = KanbanColumnData & { backlog: KanbanColumnData['items'] };

function FileButtonDemo() {
  const [names, setNames] = useState<string[]>([]);
  return (
    <SectionPanel title="File button" description="A plain button that opens the file dialog, for a place with no room for a drop area.">
      <GdsStack gap="xs">
        <GdsInline gap="xs">
          <GdsFileButton accept="image/*" multiple leftSection={<GdsIcon icon="Upload" />} onFiles={(files) => setNames(files.map((file) => file.name))}>
            Choose photos
          </GdsFileButton>
          <GdsFileButton variant="outline" accept=".csv" onFiles={(files) => setNames(files.map((file) => file.name))}>
            Import a CSV file
          </GdsFileButton>
        </GdsInline>
        <BodyText role="status">{names.join(', ')}</BodyText>
      </GdsStack>
    </SectionPanel>
  );
}

function KanbanBoardDemo() {
  const [columns, setColumns] = useState<KanbanDemoColumn[]>([
    {
      id: 'todo',
      title: 'To do',
      totalCount: 6,
      items: [
        { id: 'draft-proposal', title: 'Draft proposal', description: 'Due Friday', accent: 'ocean', accentLabel: 'Sales' },
        { id: 'schedule-review', title: 'Schedule review' },
      ],
      backlog: [
        { id: 'sync-stakeholders', title: 'Sync stakeholders' },
        { id: 'estimate-effort', title: 'Estimate effort' },
        { id: 'define-scope', title: 'Define scope' },
        { id: 'assign-owners', title: 'Assign owners' },
      ],
    },
    {
      id: 'in-progress',
      title: 'In progress',
      totalCount: 3,
      items: [{ id: 'design-review', title: 'Design review', status: 'Blocked' }],
      backlog: [
        { id: 'api-contract', title: 'API contract' },
        { id: 'copy-pass', title: 'Copy pass' },
      ],
    },
    { id: 'done', title: 'Done', totalCount: 0, items: [], backlog: [] },
  ]);
  // Controlled per-column collapse: the empty "Done" column starts collapsed.
  const [collapsedColumnIds, setCollapsedColumnIds] = useState<string[]>(['done']);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const openColumn = columns.find((column) => column.items.some((item) => item.id === openItemId));
  const openItem = openColumn?.items.find((item) => item.id === openItemId);

  function handleMoveItem(itemId: string, fromColumnId: string, toColumnId: string, toIndex?: number) {
    setColumns((current) => {
      const source = current.find((column) => column.id === fromColumnId);
      const item = source?.items.find((candidate) => candidate.id === itemId);
      if (!item) {
        return current;
      }
      return current.map((column) => {
        if (column.id === fromColumnId && column.id === toColumnId) {
          const withoutItem = column.items.filter((candidate) => candidate.id !== itemId);
          const insertAt = toIndex ?? withoutItem.length;
          return { ...column, items: [...withoutItem.slice(0, insertAt), item, ...withoutItem.slice(insertAt)] };
        }
        if (column.id === fromColumnId) {
          return { ...column, totalCount: (column.totalCount ?? column.items.length) - 1, items: column.items.filter((candidate) => candidate.id !== itemId) };
        }
        if (column.id === toColumnId) {
          const insertAt = toIndex ?? column.items.length;
          return { ...column, totalCount: (column.totalCount ?? column.items.length) + 1, items: [...column.items.slice(0, insertAt), item, ...column.items.slice(insertAt)] };
        }
        return column;
      });
    });
  }

  function loadMoreItems(columnId: string) {
    setColumns((current) =>
      current.map((column) => {
        if (column.id !== columnId || column.backlog.length === 0) {
          return column;
        }
        const nextPage = column.backlog.slice(0, 2);
        return { ...column, items: [...column.items, ...nextPage], backlog: column.backlog.slice(2) };
      }),
    );
  }

  function handleCollapsedChange(columnId: string, collapsed: boolean) {
    setCollapsedColumnIds((current) =>
      collapsed ? [...current, columnId] : current.filter((id) => id !== columnId),
    );
  }

  return (
    <OverlayManagerProvider>
      <GdsViewportFrame width="expanded" height="22rem">
        <KanbanBoard
          fillHeight
          stickyColumnHeaders
          title={
            <InlineText>
              <GdsIcons.Grid size="1rem" /> Sprint board
            </InlineText>
          }
          boardLabel="Sprint board"
          columnWidth="compact"
          columns={columns}
          onMoveItem={handleMoveItem}
          onOpenItem={(itemId) => setOpenItemId(itemId)}
          openItemId={openItemId}
          renderItem={(item) => (
            <>
              <KanbanItemTitle id={`kanban-open-${item.id}`} opensDialog>
                <LabelText>{item.title}</LabelText>
              </KanbanItemTitle>
              {item.description ? <MetadataText>{item.description}</MetadataText> : null}
            </>
          )}
          enableDrag
          reorderable
          dropOnCollapsed
          collapsible
          columnPanZone="header"
          collapsedColumnIds={collapsedColumnIds}
          onCollapsedChange={handleCollapsedChange}
          renderColumnFooter={(column) => {
            const total = column.totalCount ?? column.items.length;
            const remaining = total - column.items.length;
            if (remaining <= 0) {
              return null;
            }
            return (
              <>
                <BodyText component="span">
                  Showing {column.items.length} of {total}
                </BodyText>{' '}
                <SemanticButton
                  action="board:loadMore"
                  vocabularyPacks={[KANBAN_LOAD_MORE_VOCAB]}
                  variant="subtle"
                  size="xs"
                  onClick={() => loadMoreItems(column.id)}
                />
              </>
            );
          }}
        />
      </GdsViewportFrame>
      <GdsDialog
        id="kanban-item"
        opened={openItem !== undefined}
        onClose={() => setOpenItemId(null)}
        invokerId={`kanban-open-${openItemId}`}
        title={openItem?.title}
      >
        <BodyText>{openColumn?.title}</BodyText>
      </GdsDialog>
    </OverlayManagerProvider>
  );
}

// Exercises the checkbox-group and repeatable field types under the catalog's a11y/contrast gates.
const schemaFormDemoSchema: GdsFormSchema = {
  id: 'demo-intake',
  title: 'Project intake',
  description: 'Schema-generated form: a themed grouped multi-select and a repeatable row group.',
  fields: [
    {
      name: 'projectName',
      type: 'text',
      label: 'Project name',
      i18nKey: 'gds.form.demo-intake.projectName',
      required: true,
    },
    {
      name: 'channels',
      type: 'checkbox-group',
      label: 'Notification channels',
      i18nKey: 'gds.form.demo-intake.channels',
      required: true,
      options: [
        { label: 'Email', value: 'email' },
        { label: 'SMS', value: 'sms' },
        { label: 'In-app', value: 'in-app' },
      ],
    },
    {
      name: 'members',
      type: 'repeatable',
      label: 'Team members',
      i18nKey: 'gds.form.demo-intake.members',
      minRows: 1,
      maxRows: 4,
      addRowLabel: 'Add member',
      removeRowLabel: 'Remove member',
      fields: [
        {
          name: 'fullName',
          type: 'text',
          label: 'Full name',
          i18nKey: 'gds.form.demo-intake.members.fullName',
          required: true,
        },
        {
          name: 'role',
          type: 'select',
          label: 'Role',
          i18nKey: 'gds.form.demo-intake.members.role',
          options: [
            { label: 'Owner', value: 'owner' },
            { label: 'Editor', value: 'editor' },
            { label: 'Viewer', value: 'viewer' },
          ],
        },
      ],
    },
  ],
};

function SchemaFormDemo() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  return (
    <BoundedPreviewSurface minHeight="30rem">
      <GdsSchemaForm
        schema={schemaFormDemoSchema}
        submitLabel="Submit intake"
        onSubmit={(values) => {
          setSubmitted(JSON.stringify(values));
        }}
      />
      {submitted ? <BodyText>Submitted (demo only — no data leaves the page).</BodyText> : null}
    </BoundedPreviewSurface>
  );
}

function groupEntries(entries: PatternRegistryEntry[]) {
  return entries.reduce<Record<string, PatternRegistryEntry[]>>((acc, entry) => {
    acc[entry.section] ??= [];
    acc[entry.section].push(entry);
    return acc;
  }, {});
}

function DemoList({ items }: { items: string[] }) {
  return (
    <GdsStack role="list" gap="xs">
      {items.map((item) => (
        <BodyText role="listitem" key={item}>{item}</BodyText>
      ))}
    </GdsStack>
  );
}

function CoverageText({ entry }: { entry: PatternRegistryEntry }) {
  return (
    <MetadataText>
      {entry.docSection}
      {entry.sourceComponent ? ` • ${entry.sourceComponent}` : ''}
      {entry.importPath ? ` • ${entry.importPath}` : ''}
    </MetadataText>
  );
}

/** Each row is a GdsInline, which wraps by default, so it never clips on narrow viewports. */
function BadgeSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <GdsStack gap="xs">
      <BodyText><InlineEmphasis>{title}</InlineEmphasis></BodyText>
      <MetadataText>{description}</MetadataText>
      <GdsInline gap="sm" align="center">{children}</GdsInline>
    </GdsStack>
  );
}

// Single source: the cap the demo renders and the number the sentence beside it quotes.
const BADGE_COUNT_CAP = 99;
const BADGE_COUNT_COPY = 'A count caps rather than growing without bound, and announces its real value to assistive technology so the capped form is never the whole story. This one caps at %cap%.'
  .replace(/%cap%/, String(BADGE_COUNT_CAP));

function BadgeVocabularyDemo() {
  return (
    <GdsStack gap="lg">
      <BadgeSection
        title="Status"
        description="System state, not editorial emphasis. The label carries the meaning; colour repeats it, so a reader who cannot see the colour loses nothing."
      >
        <StatusBadge status="success">Published</StatusBadge>
        <StatusBadge status="warning">Needs review</StatusBadge>
        <StatusBadge status="danger">Blocked</StatusBadge>
        <StatusBadge status="info">Info</StatusBadge>
        <StatusBadge status="neutral">Draft</StatusBadge>
      </BadgeSection>

      <BadgeSection
        title="Status with its canonical icon"
        description="The same five states with the governed icon ahead of the label. The icon is decorative — it is the second cue, never the only one."
      >
        <StatusBadge status="success" withIcon>Published</StatusBadge>
        <StatusBadge status="warning" withIcon>Needs review</StatusBadge>
        <StatusBadge status="danger" withIcon>Blocked</StatusBadge>
        <StatusBadge status="info" withIcon>Info</StatusBadge>
      </BadgeSection>

      <BadgeSection
        title="Label tags"
        description="Neutral classification rather than state: a tag says what something is, a status says how it is doing."
      >
        <LabelTag label="Food" tone="info" />
        <LabelTag label="Community" tone="neutral" />
        <LabelTag label="Priority" tone="warning" />
      </BadgeSection>

      <BadgeSection
        title="Counts"
        description={BADGE_COUNT_COPY}
      >
        <CountBadge value={12} />
        <CountBadge value={126} cap={BADGE_COUNT_CAP} srLabel="More than ninety nine updates" />
      </BadgeSection>

      <BadgeSection
        title="Shape vocabulary"
        description="Six silhouettes drawn on the Tabler geometry, so a composed mark sits beside the icon set instead of next to it."
      >
        <GdsInline gap="xs" data-gds-badge-shapes>
          <GdsBadgeShapeCircle size={40} stroke={1.75} aria-hidden="true" />
          <GdsBadgeShapeSquircle size={40} stroke={1.75} aria-hidden="true" />
          <GdsBadgeShapeHexagon size={40} stroke={1.75} aria-hidden="true" />
          <GdsBadgeShapeShield size={40} stroke={1.75} aria-hidden="true" />
          <GdsBadgeShapeRosette size={40} stroke={1.75} aria-hidden="true" />
          <GdsBadgeShapePin size={40} stroke={1.75} aria-hidden="true" />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Composed badge — semantic tone"
        description="GdsBadge takes a tone when it reports system state, and resolves its own colour pair against the surface it sits on."
      >
        <GdsBadge tone="success" icon="Success" label="Published" />
        <GdsBadge tone="warning" icon="Warning" label="Needs review" />
        <GdsBadge tone="danger" icon="Danger" label="Blocked" />
        <GdsBadge tone="info" icon="Info" label="Heads up" />
        <GdsBadge tone="neutral" label="Draft" />
      </BadgeSection>

      <BadgeSection
        title="Composed badge — category accent"
        description="An accent names a category and means the same thing in every theme, which is why it does not shift with the preset the way a tone does."
      >
        <GdsBadge accent="teal" shape="hexagon" icon="Capture" label="Photography" />
        <GdsBadge accent="grape" shape="circle" icon="Users" label="Choir" />
        <GdsBadge accent="forest" shape="shield" icon="Verify" label="Certified" />
        <GdsBadge accent="terracotta" shape="pin" icon="Location" label="Nearby" />
      </BadgeSection>

      <BadgeSection
        title="Count badge, standalone and anchored"
        description="The same count either stands alone or anchors to an icon's corner through the badge stack — the anchor stays the accessible target."
      >
        <GdsInline gap="xs" data-gds-count-badge-demo>
          <GdsCountBadge value={7} label="notifications" />
          <GdsCountBadge value={126} cap={99} label="unread messages" tone="info" />
          <GdsCountBadge dot label="new activity" tone="danger" anchor={<GdsIcon icon="Notifications" size="lg" />} />
          <GdsCountBadge value={3} label="drafts" tone="neutral" anchor={<GdsIcon icon="Inbox" size="lg" />} />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Soft badges"
        description="Each tone as a tinted label. Use it for a state that should not compete with the buttons on the page."
      >
        <GdsInline gap="xs">
          <GdsBadge tone="primary" emphasis="soft" label="Featured" />
          <GdsBadge tone="success" emphasis="soft" label="Published" />
          <GdsBadge tone="warning" emphasis="soft" label="Expiring" />
          <GdsBadge tone="danger" emphasis="soft" label="Failed" />
          <GdsBadge tone="info" emphasis="soft" label="Scheduled" />
          <GdsBadge tone="neutral" emphasis="soft" label="Draft" />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Removable tags"
        description="A filter a reader can take off. The remove control names the filter it removes, so it is unambiguous out of context."
      >
        <GdsInline gap="xs" data-gds-removable-tag-demo>
          <GdsRemovableTag label="Music" removeLabel="Remove filter: Music" onRemove={() => {}} />
          <GdsRemovableTag label="Ages 6-8" tone="info" removeLabel="Remove filter: Ages 6-8" onRemove={() => {}} />
          <GdsRemovableTag label="Weekends" tone="success" removeLabel="Remove filter: Weekends" onRemove={() => {}} />
          <GdsRemovableTag label="Archived" removeLabel="Remove filter: Archived" onRemove={() => {}} disabled />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Icon-only category marks"
        description="A flat accent disc with no text, for a category already named by adjacent content — a legend, a caption, an aria-labelled group. Decorative by default; pass label when it stands alone."
      >
        <GdsInline gap="sm" align="center">
          <GdsIconBadge accent="teal" icon="Favorite" label="Wellness" />
          <GdsIconBadge accent="ocean" shade="deep" icon="Location" label="Nearby" />
          <GdsIconBadge accent="terracotta" icon="Calendar" label="Scheduled" />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Sport marks"
        description="One accent and one glyph per sport, read from GDS_SPORT_IDENTITIES, so a list row, a map pin and a report header show the same mark for the same sport. A sport the table does not know gets the generic mark."
      >
        <GdsInline gap="sm" align="center">
          <GdsSportBadge sport="soccer" size="2.5em" />
          <GdsSportBadge sport="basketball" size="2.5em" />
          <GdsSportBadge sport="volleyball" size="2.5em" />
          <GdsSportBadge sport="handball" size="2.5em" />
          <GdsSportBadge sport="swimming" size="2.5em" />
          <GdsSportBadge sport="darts" size="2.5em" />
          <GdsSportBadge sport="motorsport" size="2.5em" />
          <GdsSportBadge sport="curling" size="2.5em" />
        </GdsInline>
      </BadgeSection>

      <BadgeSection
        title="Rating display"
        description="Read-only value plus scale, filled/half/empty glyphs, one accessible name stating the value rather than N star images. GdsRatingScale is the separate input equivalent, for choosing a rating rather than showing one."
      >
        <GdsInline gap="lg" align="center">
          <GdsRatingDisplay value={4.5} count={128} />
          <GdsRatingDisplay value={3} max={5} />
          <GdsRatingDisplay value={5} count={2041} />
        </GdsInline>
      </BadgeSection>

      {/*
        The composed proofs the original wall ended with, kept intact and now clearly separated
        from the vocabulary above: those sections name the parts, these show them working
        together on real surfaces.
      */}
      <BadgeCardCompositionDemo />
      <BadgeButtonAnchorDemo />
      <BadgeMapDemo />
      <BadgeProfileClusterDemo />
      <BadgeOverlayDemo />
      <EmojiModeDemo />
      <SavedIndicatorDemo />
      <CompareButtonDemo />
      <BadgeThemeMatrixDemo />
    </GdsStack>
  );
}

function LoadersSkeletonsDemo() {
  const items = [
    { id: 'trust', title: 'Verified hosts', description: 'Every listing carries a checked identity before it is shown.' },
    { id: 'service', title: 'Local support', description: 'A named contact per area rather than a shared inbox.' },
    { id: 'place', title: 'Nearby first', description: 'Results are ordered by travel time, not by paid placement.' },
  ];

  return (
    <SectionPanel
      title="Loading skeletons"
      description="A skeleton reserves the shape of the content that is coming, so the layout does not jump when it arrives. Shown beside the resolved band it is standing in for — on its own it is indistinguishable from a surface that failed to load, which is exactly how it read before."
    >
      <GdsStack gap="lg">
        <GdsStack gap="xs">
          <MetadataText>Loading</MetadataText>
          <FeatureBand loading columns={3} items={[]} />
        </GdsStack>
        <GdsStack gap="xs">
          <MetadataText>Resolved — same columns, same heights</MetadataText>
          <FeatureBand columns={3} items={items} />
        </GdsStack>
      </GdsStack>
    </SectionPanel>
  );
}

function BottomTabNavigationDemo() {
  const [activeId, setActiveId] = useState('browse');
  const [sheetOpenFor, setSheetOpenFor] = useState<string | null>(null);
  const items = [
    { id: 'browse', label: 'Browse', icon: <GdsIcon icon="Search" /> },
    { id: 'saved', label: 'Saved', icon: <GdsIcon icon="Favorite" />, count: 3 },
    { id: 'book', label: 'Book', icon: <GdsIcon icon="Calendar" /> },
    { id: 'inbox', label: 'Inbox', icon: <GdsIcon icon="Inbox" />, count: 126, countLabel: 'unread messages' },
    { id: 'profile', label: 'Profile', icon: <GdsIcon icon="Profile" /> },
  ];

  return (
    <SectionPanel
      title="Bottom tab navigation"
      description="A viewport-fixed, mobile-only surface, shown inside a bounded frame that acts as its viewport. The frame is a shipped primitive, not page scaffolding: it establishes a containing block so the bar pins to the frame instead of the window, and publishes its width class so the bar's breakpoint gate resolves against the frame. Outside a frame the bar behaves exactly as before. The active tab carries aria-current. An item with an href is a real link; this example's items have none, so each renders as a button that only switches the active tab. Saved and Inbox carry a count: it is capped, shown on the icon, and read with the tab name. An item drawn by renderItem draws its own count."
    >
      <GdsViewportFrame width="compact" label="Compact width — the class this surface is built for">
        <GdsStack gap="sm">
          <BodyText>Content scrolls behind the bar; the bar stays pinned to the frame.</BodyText>
          <BottomTabBar items={items} activeId={activeId} onNavItemSelect={setActiveId} ariaLabel="Example primary navigation" />
        </GdsStack>
      </GdsViewportFrame>
      <MetadataText>
        {`Selected: ${activeId}. The bar accepts at most ${BOTTOM_TAB_MAX_ITEMS} items — it throws rather than silently dropping one — and reserves ${BOTTOM_TAB_HEIGHT}px plus the safe-area inset, which is the padding a scrolling surface owes it.`}
      </MetadataText>

      <GdsViewportFrame width="compact" label="renderItem — one item opens a sheet instead of navigating">
        <GdsStack gap="sm">
          <BodyText>
            {sheetOpenFor ? `Sheet open for: ${sheetOpenFor}` : 'No sheet open.'}
          </BodyText>
          <BottomTabBar
            items={items}
            activeId={activeId}
            ariaLabel="Example primary navigation with a custom item"
            renderItem={(item, active) => (
              item.id === 'inbox' ? (
                <Button variant="default" size="compact-sm" type="button" onClick={() => setSheetOpenFor(item.label)}>
                  <GdsStack gap="none" align="center" justify="center">
                    {item.icon}
                    <MetadataText>{active ? `${item.label} (active)` : item.label}</MetadataText>
                  </GdsStack>
                </Button>
              ) : (
                <Button variant="subtle" size="compact-sm" type="button" aria-current={active ? 'page' : undefined} onClick={() => setActiveId(item.id)}>
                  {active ? `${item.label} (active)` : item.label}
                </Button>
              )
            )}
          />
        </GdsStack>
      </GdsViewportFrame>
    </SectionPanel>
  );
}

function MaturityCapabilitiesDemo() {
  const summary = getGdsMaturitySummary();
  const capabilities = getGdsRecommendedMaturityCapabilities();

  return (
    <SectionPanel
      title="Maturity capabilities"
      description="The recommended delivery capability groups, read from the shipped registry rather than restated here. Every row carries the issue that backs it, so a roadmap claim on this site is traceable to work that exists."
    >
      <GdsStack gap="xs">
        <MetadataText>
          {`${summary.total} capability groups: ${summary['production-ready']} production-ready, ${summary['adoption-tooling']} adoption tooling, ${summary['operational-contract']} operational contract.`}
        </MetadataText>
        {capabilities.map((capability) => (
          <GdsInline key={capability.id} gap="sm" align="center">
            <StatusBadge status={capability.status === 'production-ready' ? 'success' : 'info'}>{capability.status}</StatusBadge>
            <InlineText>{capability.title}</InlineText>
            <MetadataText>{capability.packageLanes.join(', ')}</MetadataText>
          </GdsInline>
        ))}
      </GdsStack>
    </SectionPanel>
  );
}

function AccentContrastMatrixDemo() {
  const [preset, setPreset] = useState<GdsThemePresetId>('default');

  return (
    <SectionPanel
      title="Accent contrast matrix"
      description="Every accent, shade and mode for one preset, each with its measured ratio and the threshold it has to clear. The figures are produced by evaluateGdsAccentContrast() — the same function verify:accent-contrast runs in CI — so this panel cannot disagree with the build that gates it. Modes the gate does not enforce are shown as measured-only rather than hidden, because a theme author wants those numbers too."
    >
      <VibeThemePicker value={preset} onChange={setPreset} label="Measured preset" />
      <GdsAccentContrastMatrix preset={preset} colorScheme="light" title="Light scheme" />
      <GdsAccentContrastMatrix preset={preset} colorScheme="dark" title="Dark scheme" />
    </SectionPanel>
  );
}

function DesignRuleProfilePanelDemo() {
  const [preset, setPreset] = useState<GdsThemePresetId>('default');

  return (
    <SectionPanel
      title="Design rule profile"
      description="A preset's declared colour proportions, the proportions measured on the rendered page, its type-scale ratio and its colour-harmony classification. Every number is read live from the theme resolvers and a generated copy of the measurement, never typed in."
    >
      <VibeThemePicker value={preset} onChange={setPreset} label="Preset" />
      <GdsDesignRuleProfilePanel preset={preset} />
    </SectionPanel>
  );
}

function SearchableSelectDemo() {
  const [value, setValue] = useState<string | null>('riverside');

  return (
    <SectionPanel
      title="Searchable select"
      description="A combobox that filters as you type, groups its options under headings, and clears back to a null value rather than an empty string. Keyboard alone drives it: type to filter, Up/Down to move, Enter to commit, Escape to dismiss. The control announces its popup relationship through aria-haspopup, and it can load its options asynchronously with its own loading, empty and error states."
    >
      <SearchableSelect
        value={value}
        onChange={setValue}
        ariaLabel="Find a co-working space"
        placeholder="Search spaces…"
        clearable
        options={[
          { value: 'riverside', label: 'Riverside Commons', group: 'Nearby' },
          { value: 'lakeside', label: 'Lakeside Studios', group: 'Nearby' },
          { value: 'northgate', label: 'Northgate Library Hub', group: 'Nearby' },
          { value: 'harbour', label: 'Harbour Works', group: 'Further out' },
          { value: 'summit', label: 'Summit House', group: 'Further out', disabled: true },
        ]}
      />
      <MetadataText>{value ? `Selected value: ${value}` : 'No selection — the clearable control returns null, not an empty string.'}</MetadataText>
    </SectionPanel>
  );
}

function SortableListDemo() {
  const [items, setItems] = useState([
    { id: 'welcome', label: 'Welcome and introductions' },
    { id: 'tour', label: 'Tour of the workshop' },
    { id: 'safety', label: 'Safety briefing' },
    { id: 'build', label: 'First practical exercise' },
    { id: 'wrap', label: 'Questions and wrap-up' },
  ]);
  const [lastMove, setLastMove] = useState('');
  const [rooms, setRooms] = useState([
    { id: 'hall', label: 'Main hall' },
    { id: 'meeting', label: 'Small meeting room' },
    { id: 'terrace', label: 'Garden terrace' },
  ]);
  const [failNext, setFailNext] = useState(false);

  // Stands in for a request that saves the order.
  const saveRooms = async (order: string[]) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (failNext) {
      setFailNext(false);
      throw new Error('offline');
    }
    setRooms((current) => order.map((id) => current.find((room) => room.id === id)!));
  };

  return (
    <SectionPanel
      title="Sortable List"
      description="Drag a row by its handle, press Move up or Move down, or focus a handle and press Space, the arrow keys, then Space again."
    >
      <GdsStack gap="sm">
        <GdsSortableList
          label="Workshop agenda"
          items={items}
          onMove={({ previousId, nextId, order }) => {
            setLastMove(`after ${previousId ?? '—'}, before ${nextId ?? '—'}`);
            setItems((current) => order.map((id) => current.find((item) => item.id === id)!));
          }}
        />
        <MetadataText>Latest change: {lastMove || '—'}</MetadataText>
        <BodyText>Drag a row by its handle, or tap the handle for a menu with Move up and Move down. The order changes for good only after it is saved.</BodyText>
        <GdsSortableList
          label="Room list"
          items={rooms}
          moveControls="menu"
          rowProps={{ p: 'card-padding-xtight', bg: 'var(--gds-bg-surface)' }}
          onMove={({ order }) => saveRooms(order)}
        />
        <Checkbox label="Let the next save fail" checked={failNext} onChange={(event) => setFailNext(event.currentTarget.checked)} />
      </GdsStack>
    </SectionPanel>
  );
}

function TaskRowDemo() {
  const [tasks, setTasks] = useState([
    { id: 'room', title: 'Book the seminar room for the spring course', meta: 'Facilities, due Friday', accent: 'ocean' as const, done: false },
    { id: 'badges', title: 'Print name badges', meta: 'Front desk, due Monday', accent: 'forest' as const, done: true },
    { id: 'menu', title: 'Confirm the lunch menu', meta: 'Catering, due today', accent: 'terracotta' as const, done: false },
  ]);
  const [open, setOpen] = useState<string | null>('room');
  const row = (task: (typeof tasks)[number], surface: 'card' | 'plain') => (
    <GdsTaskRow
      key={task.id}
      title={task.title}
      meta={task.meta}
      accent={task.accent}
      surface={surface}
      done={task.done}
      onDoneChange={(done) => setTasks((current) => current.map((entry) => (entry.id === task.id ? { ...entry, done } : entry)))}
      onOpen={() => setOpen((current) => (current === task.id ? null : task.id))}
      expanded={open === task.id}
      current={surface === 'card' && open === task.id}
      actions={<GdsActionMenu label={task.title} actions={[{ id: 'details', label: 'Show or hide details', onSelect: () => setOpen((current) => (current === task.id ? null : task.id)) }]} />}
    >
      {open === task.id ? <BodyText>Ask for a room with a projector and space for twenty people.</BodyText> : null}
    </GdsTaskRow>
  );

  return (
    <SectionPanel title="Task Row" description="Check a task, open its details, or use its menu. In a narrow column the text moves under the checkbox and the menu.">
      <GdsGrid columns="auto-fit" minColumnWidth="aside" gap="md">
        <GdsStack gap="xs">{tasks.map((task) => row(task, 'card'))}</GdsStack>
        <GdsSortableList
          label="Task order"
          items={tasks.map((task) => ({ id: task.id, label: task.title, content: row(task, 'plain') }))}
          moveControls="menu"
          rowProps={{ p: 'card-padding-2xtight' }}
          onMove={({ order }) => setTasks((current) => order.map((id) => current.find((task) => task.id === id)!))}
        />
      </GdsGrid>
    </SectionPanel>
  );
}

function MultiChoiceControlsDemo() {
  const [days, setDays] = useState<string[]>(['mon']);
  const [colour, setColour] = useState<string | null>('ocean');
  const [status, setStatus] = useState('planned');

  return (
    <SectionPanel title="Multiple Choice and Colour Choice" description="Choose any number of days, one label colour and one status.">
      <GdsStack gap="md">
        <GdsChipMultiSelect
          label="Meeting days"
          value={days}
          onChange={setDays}
          options={[{ value: 'mon', label: 'Monday' }, { value: 'wed', label: 'Wednesday' }, { value: 'fri', label: 'Friday' }]}
        />
        <GdsColorSwatchGroup
          label="Label colour"
          value={colour}
          onChange={setColour}
          options={[
            { value: 'ocean', label: 'Ocean blue', color: 'var(--gds-accent-ocean-base)' },
            { value: 'forest', label: 'Forest green', color: 'var(--gds-accent-forest-base)' },
            { value: 'terracotta', label: 'Terracotta', color: 'var(--gds-accent-terracotta-base)' },
          ]}
        />
        <GdsSegmentedControl
          ariaLabel="Project status"
          value={status}
          onChange={setStatus}
          options={[{ value: 'planned', label: 'Planned' }, { value: 'active', label: 'Active' }, { value: 'done', label: 'Done' }]}
        />
      </GdsStack>
    </SectionPanel>
  );
}

const SHOP_FACTS = [
  { id: 'range', title: 'Range', description: '12 products' },
  { id: 'delivery', title: 'Delivery', description: 'Every Tuesday and Friday' },
  { id: 'pickup', title: 'Pick-up', description: 'Harbour Market, stall 4' },
  { id: 'contact', title: 'Contact', description: 'hello@example.com' },
];

const SHOP_PACKS = [
  { name: 'Rooibos tea', shape: 'box' as const, tone: 'inverse' as const, eyebrow: 'Tea', detail: '80 g' },
  { name: 'Fig jam', shape: 'jar' as const, tone: 'brand' as const, eyebrow: 'Pantry', detail: '220 g' },
  { name: 'Wild spice', shape: 'pouch' as const, tone: 'surface' as const, eyebrow: 'Spice', detail: '50 g' },
];

function PosterHeroDemo() {
  const [tone, setTone] = useState<'inverse' | 'brand'>('inverse');
  const phrase = useSitePhrase(useGdsTranslation().locale);
  return (
    <GdsStack gap="md">
      <PillBar<'inverse' | 'brand'> ariaLabel="Poster ground" value={tone} onChange={setTone} options={[{ value: 'inverse', label: 'Dark ground' }, { value: 'brand', label: 'Brand ground' }]} />
      <GdsBox>
        <EditorialHero
          layout="poster"
          tone={tone}
          eyebrow="Harbour Pantry"
          title={phrase('Pantry goods worth waiting for')}
          description="Small batches from makers we know by name, packed on the day they leave."
          actions={[{ label: 'Shop now', href: '/general-design-system/patterns' }, { label: 'Our makers', href: '/general-design-system/patterns/public' }]}
          media={<GdsProductArtGroup products={SHOP_PACKS.map((pack) => ({ ...pack, name: phrase(pack.name), eyebrow: phrase(pack.eyebrow) }))} />}
          badge={{ value: 12, label: 'Products' }}
        />
        <FeatureBand variant="facts" tone={tone} items={SHOP_FACTS} ariaLabel="Shop facts" />
      </GdsBox>
    </GdsStack>
  );
}

function HeroMediaFitDemo() {
  const [fit, setFit] = useState<'natural' | 'fill'>('fill');
  return (
    <GdsStack gap="md">
      <PillBar<'natural' | 'fill'> ariaLabel="Picture size" value={fit} onChange={setFit} options={[{ value: 'fill', label: 'Fills its column' }, { value: 'natural', label: 'Own size' }]} />
      <EditorialHero
        title="Meet the maker"
        description="Every jar is filled by hand in a small kitchen by the harbour. The picture beside this text fills its column, however long the text is."
        actions={[{ label: 'Our makers', href: '/general-design-system/patterns/public' }]}
        mediaFit={fit}
        media={<MediaWithFallback src={GDS_AVATAR_SAMPLE_PHOTO} alt="Portrait of the maker" ratio={1} />}
      />
    </GdsStack>
  );
}

function PageBandDemo() {
  return (
    <GdsStack gap="md">
      <BoundedPreviewSurface minHeight="22rem" maxHeight="22rem">
        <PublicShell brand={<InlineEmphasis>Harbour Pantry</InlineEmphasis>}>
          <PageBand eyebrow="Gift" title="A gift box from the harbour" description="Three products of your choice, packed by hand." />
        </PublicShell>
      </BoundedPreviewSurface>
      <GdsInlineLink href="/general-design-system/live-proofs/shop-page">Open the shop page</GdsInlineLink>
    </GdsStack>
  );
}

function ProductArtDemo() {
  const phrase = useSitePhrase(useGdsTranslation().locale);
  return (
    <SectionPanel title="Product Art" description="A drawn pack stands in for a product that has no photo yet. The colours come from the theme and the name is printed on the label.">
      <GdsGrid columns="auto-fit" minColumnWidth="aside" gap="md">
        <GdsProductArt framed name={phrase('Oak smoked salt')} shape="box" tone="brand" eyebrow={phrase('Spice')} detail="150 g" />
        <GdsProductArt framed name={phrase('Orange marmalade')} shape="jar" tone="accent" eyebrow={phrase('Pantry')} detail="220 g" />
        <GdsProductArt framed name={phrase('Butter biscuits')} shape="tin" tone="inverse" eyebrow={phrase('Gift')} detail="300 g" />
        <GdsProductArt framed name={phrase('Roasted almonds')} shape="pouch" tone="surface" eyebrow={phrase('Snack')} detail="90 g" />
        <GdsProductArt framed name={phrase('Olive oil')} shape="bottle" tone="inverse" eyebrow={phrase('Pantry')} detail="500 ml" />
        <GdsProductArt framed name={phrase('Dark chocolate')} shape="bar" tone="brand" eyebrow={phrase('Snack')} detail="90 g" />
      </GdsGrid>
    </SectionPanel>
  );
}

const PACK_OPTIONS = SHOP_PACKS.map((pack) => ({ value: pack.shape as string, label: pack.name, description: pack.detail, media: <GdsProductArt framed decorative {...pack} /> }));

function PictureChoiceDemo() {
  const [pack, setPack] = useState<string | null>('jar');
  const [extras, setExtras] = useState<string[]>(['box']);
  return (
    <SectionPanel title="Picture Choice" description="Choose one picture, or as many as you like.">
      <GdsStack gap="lg">
        <GdsPictureChoiceGroup label="Cover picture" description="It is shown first in the shop." options={PACK_OPTIONS} value={pack} onChange={setPack} />
        <GdsPictureChoiceGroup
          multiple
          label="Add to the gift box"
          options={PACK_OPTIONS}
          value={extras}
          onChange={setExtras}
          error={extras.length === 0 ? 'Choose at least one product.' : undefined}
        />
      </GdsStack>
    </SectionPanel>
  );
}

function ColorFieldDemo() {
  const { brand } = getGdsThemeColors('cobalt').light;
  const [color, setColor] = useState<string | null>(brand);
  const [ribbon, setRibbon] = useState<string | null>(null);
  return (
    <SectionPanel title="Colour Field" description="Type a colour code, open the colour picker of the device, or press a suggested colour.">
      <GdsStack gap="lg">
        <GdsColorField label="Label colour" description="Printed on every pack." value={color} onChange={setColor} required />
        <GdsColorField label="Ribbon colour" description="Leave it empty for no ribbon." value={ribbon} onChange={setRibbon} clearable swatches={[]} />
      </GdsStack>
    </SectionPanel>
  );
}

function ConsentBannerDemo() {
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <SectionPanel title="Consent Banner" description="Two equal buttons. The app keeps the answer.">
      <GdsStack gap="md">
        {answer === null ? (
          <GdsConsentBanner
            description="We would like to count visits, to see which pages help. Nothing is counted until you accept."
            details="We store the page address and the time, without your name or address."
            onAccept={() => setAnswer('Accepted')}
            onReject={() => setAnswer('Rejected')}
          />
        ) : (
          <GdsInline gap="sm">
            <BodyText>{answer}</BodyText>
            <Button variant="default" onClick={() => setAnswer(null)}>Ask again</Button>
          </GdsInline>
        )}
      </GdsStack>
    </SectionPanel>
  );
}

function UnsavedChangesDemo() {
  const [saved, setSaved] = useState('Open day');
  const [name, setName] = useState('Open day');
  const navigate = useNavigate();
  const base = useHref('/');
  // The link path includes the site's base path, which the router adds itself.
  const adapter = useMemo(
    () => createGdsLinkNavigationAdapter((href) => navigate(href.startsWith(base) ? `/${href.slice(base.length)}` : href)),
    [navigate, base],
  );
  const guard = useGdsUnsavedChangesGuard({ when: name !== saved, adapter });

  return (
    <SectionPanel title="Unsaved Changes Warning" description="Change the name, then follow the link or reload the page.">
      <GdsStack gap="sm">
        <TextInput label="Event name" value={name} onChange={(event) => setName(event.currentTarget.value)} />
        <GdsInline gap="sm">
          <Button onClick={() => setSaved(name)} disabled={name === saved}>Save</Button>
          <GdsInlineLink href={base}>Back to the overview</GdsInlineLink>
        </GdsInline>
      </GdsStack>
      <GdsUnsavedChangesDialog guard={guard} />
    </SectionPanel>
  );
}

function SwipeActionsDemo() {
  const [items, setItems] = useState(['Weekly summary', 'Room booking', 'Supply order']);

  return (
    <SectionPanel title="Swipe Actions on List Rows" description="On a touch screen, swipe a row sideways. With a keyboard or a mouse, use its menu button.">
      <GdsStack gap="sm">
        {items.map((item) => (
          <GdsSwipeActions
            key={item}
            label={item}
            group="swipe-demo"
            actions={[{ id: 'archive', label: 'Archive', onSelect: () => setItems((current) => current.filter((entry) => entry !== item)) }]}
          >
            <BodyText>{item}</BodyText>
          </GdsSwipeActions>
        ))}
        {items.length === 0 ? <MetadataText>Everything is archived.</MetadataText> : null}
      </GdsStack>
    </SectionPanel>
  );
}

function TabNavDemo() {
  const [hash, setHash] = useState('#route-tabs-venue');
  const items = [
    { href: '#route-tabs-venue', label: 'Venue' },
    { href: '#route-tabs-timetable', label: 'Timetable' },
    { href: '#route-tabs-bookings', label: 'Bookings' },
    { href: '#route-tabs-reviews', label: 'Reviews' },
  ];

  useEffect(() => {
    const read = () => {
      if (items.some((item) => item.href === window.location.hash)) setHash(window.location.hash);
    };
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  });

  return (
    <SectionPanel title="Route Tabs" description="Each tab is a link. The current page is marked, and the Tab key moves between them.">
      <GdsStack gap="sm">
        <GdsTabNav ariaLabel="Venue pages" activeHref={hash} items={items} overflow="scroll" />
        <GdsTabNav ariaLabel="Venue pages on one row" activeHref={hash} items={items} overflow="fit" />
        {items.map((item) => (
          <BodyText key={item.href} id={item.href.slice(1)}>{item.label}</BodyText>
        ))}
      </GdsStack>
    </SectionPanel>
  );
}

function PullToRefreshDemo() {
  const [reloads, setReloads] = useState(0);
  const [refreshControl, setRefreshControl] = useState<'shown' | 'focus'>('shown');

  // Stands in for a request; the indicator stays until the promise settles.
  const reload = async () => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setReloads((count) => count + 1);
  };

  return (
    <SectionPanel
      title="Pull to Refresh"
      description="On a touch screen, pull the list down from its top, or pull its header. The refresh button does the same with a keyboard or a mouse. A scrolled list, a sideways swipe and the search field never start a refresh."
    >
      <GdsStack gap="md">
      <PillBar<'shown' | 'focus'>
        ariaLabel="Place of the refresh button"
        value={refreshControl}
        onChange={setRefreshControl}
        options={[{ value: 'shown', label: 'Beside the header' }, { value: 'focus', label: 'Only when reached with the keyboard' }]}
      />
      <GdsPullToRefresh refreshControl={refreshControl} header={<TextInput aria-label="Find a co-working space" placeholder="Search spaces…" />} onRefresh={reload} maxBodyHeight="14rem">
        <GdsStack gap="sm">
          <MetadataText>Reloads so far: {reloads}</MetadataText>
          {['Riverside Commons', 'Lakeside Studios', 'Northgate Library Hub', 'Harbour Works', 'Summit House', 'Meadow Rooms', 'Old Mill Desk', 'Station Loft'].map((name) => (
            <BodyText key={name}>{name}</BodyText>
          ))}
        </GdsStack>
      </GdsPullToRefresh>
      </GdsStack>
    </SectionPanel>
  );
}

function ConversationSurfaceDemo() {
  const [messages, setMessages] = useState<ChatMessageModel[]>([
    { id: 'm1', role: 'user', content: 'Which spaces keep a quiet room open on weekday evenings?' },
    { id: 'm2', role: 'assistant', content: 'Riverside and Northgate both keep a quiet room open on weekday evenings.' },
  ]);

  // Transport and persistence belong to the caller; this appends locally only.
  const send = (text: string) => {
    setMessages((current) => [...current, { id: `m${current.length + 1}`, role: 'user', content: text }]);
  };

  return (
    <SectionPanel
      title="Conversation surface"
      description="An auto-scrolling thread that stays pinned to the newest message unless the reader has scrolled away, role-styled bubbles for user and assistant, and an input that sends on Enter and inserts a newline on Shift+Enter; on a touch screen Return inserts a newline and the send button sends. The thread is an ARIA live region, so arriving replies are announced. The second thread is the same component with streaming set, which is what reveals the typing indicator."
    >
      <ChatThread messages={messages} onSend={send} placeholder="Ask about a space…" />
      <ChatThread
        messages={[{ id: 's1', role: 'user', content: 'Do any of them offer a day pass?' }]}
        streaming
        onSend={send}
        placeholder="Input is disabled while the assistant streams"
      />
    </SectionPanel>
  );
}

function MediaWithFallbackDemo() {
  return (
    <SectionPanel
      title="Media with fallback"
      description="The box reserves its aspect ratio before anything loads, so a missing or failed image degrades in place rather than resizing the frame around it. The right-hand frame points at a path that does not resolve: it shows the branded fallback at the same size, in the same position."
    >
      <GdsGrid columns="auto-fit" minColumnWidth="aside" gap="lg">
        <MediaWithFallback alt="No source supplied — the branded fallback stands in at the reserved ratio." ratio={16 / 9} fallbackLabel="No image supplied" />
        <MediaWithFallback
          src="/general-design-system/deliberately-unresolvable.png"
          alt="A source that cannot resolve — the fallback replaces it without changing the reserved box."
          ratio={16 / 9}
          fallbackLabel="Image unavailable"
        />
      </GdsGrid>
    </SectionPanel>
  );
}

// Single source for the bound: the control's `max` and the sentence beside it.
const WORKSHOP_SEATS = 8;

function NumberStepperDemo() {
  const [quantity, setQuantity] = useState(2);

  return (
    <SectionPanel
      title="Number stepper"
      description="A bounded quantity control with spinbutton semantics: it exposes its current, minimum and maximum values to assistive technology, clamps rather than accepting an out-of-range entry, and moves in whole steps from the keyboard. The increment and decrement controls carry their own accessible names instead of relying on the glyph."
    >
      <GdsInline gap="lg" align="center">
        <NumberStepper value={quantity} onChange={setQuantity} min={1} max={WORKSHOP_SEATS} ariaLabel="Workshop seats" />
        <InlineText>{`${quantity} of ${WORKSHOP_SEATS} seats`}</InlineText>
      </GdsInline>
      <MetadataText>Bounds are enforced by the component: the controls disable at the ends rather than letting the value leave the range.</MetadataText>
    </SectionPanel>
  );
}

function AISearchCardDemo() {
  const [submitted, setSubmitted] = useState<string | null>(null);

  return (
    <SectionPanel
      title="AI search card"
      description="The governed entry point into an assistant surface: a labelled search field, a BETA meaning badge that stays distinct from system status badges, and prompt chips that fill the query. Submitting hands the raw text to the caller — the card routes intent and owns none of the answering."
    >
      <AISearchCard
        onSubmit={setSubmitted}
        placeholder="Ask about spaces, desks or opening hours"
        prompts={['Quiet desks near me', 'Weekend day passes', 'Spaces with a meeting room']}
      />
      <MetadataText>{submitted ? `Last query handed to the caller: ${submitted}` : 'Submit a query or pick a prompt — the card reports the text and does nothing else with it.'}</MetadataText>
    </SectionPanel>
  );
}

const heroSearchPanelExampleFields = [
  { key: 'guests', label: 'Guests', placeholder: 'e.g. 2' },
  { key: 'neighbourhood', label: 'Neighbourhood', placeholder: 'e.g. Riverside' },
  { key: 'date', label: 'Date', placeholder: 'e.g. This weekend' },
  { key: 'category', label: 'Category', placeholder: 'e.g. Photography' },
  { key: 'budget', label: 'Budget', placeholder: 'e.g. Under $50' },
];

const heroSearchPanelOverflowFields = Array.from({ length: 10 }, (_, index) => ({
  key: `overflow-${index}`,
  label: `Field ${index + 1}`,
  placeholder: `Value ${index + 1}`,
}));

function HeroSearchPanelDemo() {
  const [submittedValues, setSubmittedValues] = useState<Record<string, string> | null>(null);

  return (
    <SectionPanel
      title="Hero search panel"
      description="A homepage intent-capture surface: a wrapping row of consumer-defined text fields, a primary and optional secondary CTA, and an optional trust line. Field configuration and every visible string are consumer data — the component supplies structure, tokens, and value collection, and hands the current values to the caller verbatim on submit."
    >
      <GdsStack gap="lg">
        <HeroSearchPanel
          fields={heroSearchPanelExampleFields}
          onSubmit={setSubmittedValues}
          secondaryActionLabel="Browse all events"
          onSecondaryAction={() => setSubmittedValues(null)}
          trustLine="Source-backed listings · Clear estimates · Confirm final details with providers"
        />
        <MetadataText>
          {submittedValues
            ? `Submitted verbatim: ${JSON.stringify(submittedValues)}`
            : 'Submit the panel above — the caller receives the current field values unchanged, with no trimming, coercion, or validation.'}
        </MetadataText>
        <GdsStack gap="xs">
          <MetadataText>Zero fields is a valid, honest state — a CTA-only hero with no row at all:</MetadataText>
          <HeroSearchPanel fields={[]} onSubmit={() => {}} ariaLabel="CTA-only search" />
        </GdsStack>
        <GdsStack gap="xs">
          <MetadataText>One field:</MetadataText>
          <HeroSearchPanel
            fields={[{ key: 'query', label: 'What are you looking for?', placeholder: 'e.g. Cooking classes' }]}
            onSubmit={() => {}}
            ariaLabel="Single-field search"
          />
        </GdsStack>
        <GdsStack gap="xs">
          <MetadataText>Ten fields — wraps onto multiple rows as the panel narrows:</MetadataText>
          <HeroSearchPanel fields={heroSearchPanelOverflowFields} onSubmit={() => {}} ariaLabel="Ten-field search" />
        </GdsStack>
      </GdsStack>
    </SectionPanel>
  );
}

const quickStartScenarios: Array<{ icon: GdsIconName; label: string; description?: string }> = [
  { icon: 'Calendar', label: 'This weekend' },
  { icon: 'Time', label: 'This evening' },
  { icon: 'Currency', label: 'Free & low-cost' },
  { icon: 'Home', label: 'Indoor events' },
  { icon: 'Flag', label: 'Workshops open now' },
  { icon: 'Reward', label: 'Gift ideas' },
  { icon: 'Users', label: 'Group bookings' },
  { icon: 'Habit', label: 'STEM & coding' },
  { icon: 'Trophy', label: 'Talks & events' },
  { icon: 'Location', label: 'Near me' },
];

function QuickStartCardDemo() {
  const [activated, setActivated] = useState<string | null>(null);

  return (
    <SectionPanel
      title="Quick start card"
      description="A clickable scenario card for homepage quick-start grids: an icon square, a bold label, and an optional one-line description. Hover raises the card via the package stylesheet's token-bound lift, which disappears under reduced motion; click, Enter, and Space all activate it through native button semantics."
    >
      <GdsGrid columns={{ base: 1, xs: 2, sm: 3 }} gap="sm">
        {quickStartScenarios.map((scenario) => (
          <QuickStartCard
            key={scenario.label}
            icon={scenario.icon}
            label={scenario.label}
            description={scenario.description}
            onClick={() => setActivated(scenario.label)}
          />
        ))}
      </GdsGrid>
      <MetadataText>{activated ? `Activated: ${activated}` : 'Activate a card above — the caller decides what happens next.'}</MetadataText>
    </SectionPanel>
  );
}

function renderEntryDemo(entry: PatternRegistryEntry) {
  const vocab = createGdsVocabularyPack('camera', {
    urgent: {
      defaultMessage: 'Urgent',
      icon: GdsIcons.Danger,
    },
  });

  switch (entry.id) {
    case 'stable-shell':
    case 'shell-contracts':
    case 'discovery-shell':
      return <DiscoveryShellDemo />;
    case 'primary-navigation':
      return (
        <PublicNav
          activeId="patterns"
          items={[
            { id: 'overview', label: 'Overview', href: '/general-design-system/' },
            { id: 'patterns', label: 'Patterns', href: '/general-design-system/patterns' },
            { id: 'install', label: 'Install', href: '/general-design-system/install' },
          ]}
        />
      );
    case 'mobile-navigation':
      return (
        <FeatureBand
          columns={2}
          variant="compact"
          items={[
            {
              id: 'visible',
              title: 'Always-visible destinations',
              description: 'Keep routine destinations reachable without hiding everything in a drawer.',
            },
            {
              id: 'overflow',
              title: 'Overflow secondary controls',
              description: 'Move secondary actions into a compact mobile section.',
            },
          ]}
        />
      );
    case 'page-headers':
      return (
        <PageHeader
          title="Governed header"
          description="Headers answer where the user is and what the surface is for."
          primaryAction={<ActionBar primary={{ action: 'save' }} />}
        />
      );
    case 'theme-toggle':
      // PatternEntryCard's own SectionPanel already carries this entry's title and
      // description from the registry -- a second, near-duplicate SectionPanel wrapping one
      // small toggle button added a whole bordered card with no content of its own.
      return <ThemeToggle />;
    case 'accessibility-mode':
      return <GdsAccessibilityModeSwitch />;
    case 'partner-discovery-system':
      return (
        <PartnerDiscoveryShell
          logo={<InlineEmphasis>Partner Baby</InlineEmphasis>}
          navItems={[
            { id: 'add', label: 'Add to Map' },
            { id: 'lists', label: 'Lists', current: true },
            { id: 'about', label: 'About' },
          ]}
          footer={{
            copyright: 'Partner LLC ©2026',
            legalLinks: [{ id: 'privacy', label: 'Privacy Policy' }],
          }}
        >
          <>
            <SectionTitle>Partner discovery reference</SectionTitle>
            <BodyText>Fake data only. Consumers supply copy, assets, data, map adapters, and submission endpoints.</BodyText>
            <PartnerDiscoveryFilters
              value={{ query: '', amenities: ['wifi'], prices: ['$$'] }}
              labels={{
                search: 'Search places',
                searchPlaceholder: 'Search by amenity, cuisine, or neighborhood',
                filters: 'Filters',
                reset: 'Reset',
                close: 'Close',
                apply: 'Apply',
                amenities: 'Amenities',
                price: 'Price',
                selected: 'Selected filters',
              }}
              amenities={partnerDiscoveryDefaultAmenities}
            />
            <PartnerMapListShell
              places={[
                { id: 'green-cafe', title: 'Green Cafe', category: 'Cafe', neighborhood: 'Downtown', amenities: ['wifi', 'step-free'], price: '$$' },
                { id: 'park-tacos', title: 'Park Tacos', category: 'Mexican', neighborhood: 'Parkside', amenities: ['outdoor-seating'], price: '$' },
              ]}
              filters={{ query: '', amenities: [], prices: [] }}
              activePlaceId="green-cafe"
            />
            <PartnerPlaceDetailTemplate
              backHref="#entry-partner-discovery-system"
              labels={{ back: 'Back', photos: 'Photos', website: 'Website', menu: 'Menu', share: 'Share', tip: 'Tip', copied: 'Copied', shareFailed: 'Share failed' }}
              place={{
                id: 'green-cafe',
                title: 'Green Cafe',
                address: '1 Main St',
                neighborhood: 'Downtown',
                category: 'Cafe',
                tip: 'Quiet tables by the window in the mornings.',
                amenities: [{ id: 'wifi', label: 'Free wifi' }, { id: 'step-free', label: 'Step-free access' }],
                links: { shareUrl: 'https://example.com/places/green-cafe' },
              }}
            />
            <PartnerNewsletterForm
              email=""
              state="idle"
              labels={{ title: 'New places every week', description: 'Get the weekly list.', emailLabel: 'Email', submitLabel: 'Join', dismissLabel: 'Close', successMessage: 'Subscribed', errorMessage: 'Retry signup' }}
            />
            <PartnerListIndex title="Partner lists" items={[{ id: 'cafes', title: 'Best cafés to work from' }]} />
          </>
        </PartnerDiscoveryShell>
      );
    case 'form-field':
      return (
        <GdsStack gap="sm">
          <FormField label="Canonical field" description="Visible label, helper text, and error placement are owned by GDS." error="Example validation message">
            <TextInput aria-label="Canonical field" defaultValue="Reference value" />
          </FormField>
          <br />
          <FormControlFamilyDemo />
        </GdsStack>
      );
    case 'game-board-tile':
      return (
        <GdsStack gap="sm">
          <GameBoardTile face="GDS" revealed matched={false} disabled={false} onPress={() => {}} />
        </GdsStack>
      );
    case 'sidebar-navigation':
      return (
        <SidebarNav ariaLabel="Pattern reference sidebar">
          <SidebarNavSection label="Primary">
            <SidebarNavItem action="dashboard" href="/general-design-system/foundations" active />
            <SidebarNavItem action="profile" href="/general-design-system/patterns/operations" />
          </SidebarNavSection>
          <SidebarNavSection label="More">
            <SidebarNavItem action="list" href="/general-design-system/patterns/data" />
            <SidebarNavItem action="notifications" href="/general-design-system/patterns/feedback" />
          </SidebarNavSection>
          <SidebarNavSection label="Pattern families">
            <SidebarNavItem label="Open group" defaultOpened>
              <SidebarNavItem label="Public" href="/general-design-system/patterns/public" />
              <SidebarNavItem label="Access" href="/general-design-system/patterns/access" active />
            </SidebarNavItem>
            <SidebarNavItem label="Collapsed group">
              <SidebarNavItem label="Operations" href="/general-design-system/patterns/operations" />
            </SidebarNavItem>
          </SidebarNavSection>
        </SidebarNav>
      );
    case 'dashboards':
      return (
        <ConsumerDashboardGrid columns={3}>
          <MetricCard label="Next action" value="Publish docs" description="Prioritize next action first." />
          <ProgressCard label="Coverage" value={`${catalogEntryCount} entries`} progress={100} progressLabel="Pattern-site coverage" />
          <MetricCard label="Critical exceptions" value="0" description="Urgent errors should stay visible above broad analytics." />
        </ConsumerDashboardGrid>
      );
    case 'forms':
      return (
        <GdsStack gap="sm">
          <FormArchitectureDemo />
          <br />
          <FormControlFamilyDemo />
          <br />
          <SchemaFormDemo />
          <br />
          <DecisionCardDemo />
        </GdsStack>
      );
    case 'inputs':
    case 'selects-combobox':
    case 'checkboxes-radios':
      return <FormArchitectureDemo />;
    case 'admin-editor-flows':
      return <AdminEditorFlowsDemo />;
    case 'search-filters-lists':
      return (
        <ResponsiveDataView
          data={[
            { id: '1', surface: 'DiscoveryShell', status: 'Ready' },
            { id: '2', surface: 'ListingCard', status: 'Ready' },
          ]}
          columns={[
            { key: 'surface', label: 'Surface' },
            { key: 'status', label: 'Status' },
          ]}
          renderCard={(item) => (
            <SectionPanel title={item.surface} description={item.status}>
              <BodyText>Canonical searchable and filterable surface contract.</BodyText>
            </SectionPanel>
          )}
        />
      );
    case 'destructive-actions':
      return <DestructiveActionDemo />;
    case 'pattern-service-reuse':
      return <PublicBrandFooter brandTitle="Pattern reuse" description="Shared primitives avoid local component drift." />;
    case 'semantic-actions':
      return (
        <ActionBar
          primary={{ action: 'save' }}
          secondary={[{ action: 'cancel' }]}
          tertiary={[{ action: 'preview' }, { action: 'refer' }]}
          iconOnly={[{ action: 'settings' }]}
        />
      );
    case 'detail-surfaces':
    case 'detail-profile-shell':
      return (
        <GdsStack gap="xl">
          <DetailProfileShell
            hero={<PageHeader title="Universal profile" description="Canonical detail shell example." />}
            actions={<ActionBar primary={{ action: 'edit' }} secondary={[{ action: 'refer' }]} />}
            sections={[
              <SectionPanel key="overview" title="Overview" description="One detail contract for page and drawer modes.">
                <BodyText>Use one reusable composition, not local detail shells.</BodyText>
              </SectionPanel>,
            ]}
          />
          {(['card-padding-tight', 'card-padding', 'card-padding-loose'] as const).map((padding) => (
            <GdsStack key={padding} gap="sm">
              <MetadataText>{`padding="${padding}"`}</MetadataText>
              <DetailProfileShell
                mode="drawer"
                padding={padding}
                hero={<PageHeader title="Universal profile" />}
                sections={[<BodyText key="body">The surface padding follows the theme's card-padding role.</BodyText>]}
              />
            </GdsStack>
          ))}
        </GdsStack>
      );
    case 'detail-facts-provider-cta':
      return (
        <GdsStack gap="xl">
          <GdsStack gap="sm">
            <MetadataText>Page mode</MetadataText>
            <DetailProfileShell
              mode="page"
              hero={<PageHeader title="Weekend Photography Workshop" description="Key facts and provider claim composed as governed sections." />}
              sections={[
                <DetailFactsTable
                  key="facts"
                  values={{
                    audience: '16+',
                    category: 'Photography',
                    format: 'Small group',
                    location: 'Prospect Park, Brooklyn',
                  }}
                />,
                <ProviderCTA key="cta" onAction={() => {}} secondaryLabel="Not the provider" onSecondary={() => {}} />,
              ]}
            />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Drawer mode</MetadataText>
            <DetailProfileShell
              mode="drawer"
              hero={<PageHeader title="Weekend Photography Workshop" description="The same sections inside the bordered drawer surface." />}
              sections={[
                <DetailFactsTable key="facts" values={{ price: '$45 / session' }} />,
                <ProviderCTA key="cta" onAction={() => {}} />,
              ]}
            />
          </GdsStack>
        </GdsStack>
      );
    case 'trust-layer': {
      const trustLabels = Object.keys(TRUST_BADGE_DEFINITIONS) as GdsTrustLabel[];
      return (
        <GdsStack gap="xl">
          <GdsStack gap="sm">
            <MetadataText>All 8 trust labels (TrustBadge) — an unrecognized label falls back to "Public source"</MetadataText>
            <GdsInline gap="sm" wrap="wrap">
              {trustLabels.map((label) => <TrustBadge key={label} label={label} />)}
              <TrustBadge label={'not_a_real_label' as GdsTrustLabel} />
            </GdsInline>
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Price certainty states (PriceEstimateLabel)</MetadataText>
            <GdsStack gap="xs">
              <PriceEstimateLabel price={0} />
              <PriceEstimateLabel price={null} />
              <PriceEstimateLabel price={45} unit="session" status="confirmed" />
              <PriceEstimateLabel price={45} unit="session" status="estimated" />
            </GdsStack>
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Freshness (LastCheckedLabel) — fresh and stale</MetadataText>
            <GdsStack gap="xs">
              <LastCheckedLabel date={new Date('2026-06-01')} />
              <LastCheckedLabel date={new Date('2025-01-01')} stale />
            </GdsStack>
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Report action (ReportOutdatedLink) — activate it to see the persistent confirmation</MetadataText>
            <ReportOutdatedLink onReport={() => {}} />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Detail-page source card (SourceBlock) with data</MetadataText>
            <SourceBlock
              sourceType="Official provider website"
              sourceUrl="https://example.org/weekend-photography-workshop"
              lastChecked={new Date('2026-06-01')}
              priceStatus="confirmed"
              scheduleStatus="needs-confirmation"
              onReport={() => {}}
            />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>SourceBlock with no source data yet — every row still renders, stating the unknown value</MetadataText>
            <SourceBlock />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Check before booking (ConfirmChecklist) — six default items; check one to see the line-through</MetadataText>
            <ConfirmChecklist />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>One item</MetadataText>
            <ConfirmChecklist items={['Exact schedule']} />
          </GdsStack>
          <GdsStack gap="sm">
            <MetadataText>Explicit empty list renders nothing</MetadataText>
            <ConfirmChecklist items={[]} />
          </GdsStack>
        </GdsStack>
      );
    }
    case 'embed-surfaces':
    case 'map-panel':
      return <MapPanelDemo />;
    case 'buttons':
      return (
        <CtaButtonGroup
          primary={<SemanticButton action="save" />}
          secondary={<SemanticButton action="cancel" variant="default" />}
          tertiary={(
            <CtaButtonGroup
              primary={<SemanticButton action="preview" variant="subtle" />}
              secondary={<SemanticButton action="delete" destructive />}
            />
          )}
        />
      );
    case 'choice-chips':
      return <ChoiceChipFamilyDemo />;
    case 'icon-buttons':
      return <ActionBar primary={{ action: 'save' }} iconOnly={[{ action: 'settings' }, { action: 'search' }, { action: 'help' }]} />;
    case 'product-cards':
      return (
        <ConsumerDashboardGrid columns={3}>
          <ProductCard
            eyebrow="Pantry"
            title="Spacious product"
            media={<GdsProductArt framed decorative name="Fig jam" shape="jar" tone="brand" />}
            mediaFit="edge"
            description="XL spacious card using the shared resolver for title hierarchy, spacing, and metadata rhythm."
            status="Published"
            size="xl"
            density="spacious"
            variant="media-left"
            metadata={[{ label: 'Price', value: '€39' }]}
            primaryAction={<GdsInlineLink href="/general-design-system/patterns/public">Open</GdsInlineLink>}
            secondaryActions={[
              { label: 'Save', href: '/general-design-system/patterns' },
              { label: 'Share', href: '/general-design-system/patterns' },
            ]}
          />
          <ProductCard
            title="Compact product"
            media={<GdsProductArt framed decorative name="Olive oil" shape="bottle" tone="inverse" />}
            mediaFit="inset"
            description="Dense contract for tighter lists without local CSS."
            status="Draft"
            size="xs"
            density="compact"
            variant="compact"
            metadata={[{ label: 'Price', value: '€12' }]}
          />
          <PublicProductCard
            title="Public media card"
            description="Shared public card using the same size and density API."
            price="€24"
            state="limited"
            size="lg"
            density="comfortable"
            metadata={[{ label: 'Contract', value: 'GDS-owned' }]}
            primaryAction={<GdsInlineLink href="/general-design-system/live-proofs/surfaces">Open</GdsInlineLink>}
          />
        </ConsumerDashboardGrid>
      );
    case 'public-product-cards':
      return (
        <PublicProductCard
          title="Public product card"
          description="Flat media-first variant for licensed surfaces."
          price="€39"
          size="lg"
          state="available"
          metadata={[{ label: 'Scope', value: 'UI primitives' }]}
          interactiveMode="surface-button"
          onSurfaceActivate={() => {}}
          primaryAction={<GdsInlineLink href="/general-design-system/live-proofs/surfaces">Buy</GdsInlineLink>}
        />
      );
    case 'media-card':
      return (
        <MediaCard
          title="Media compatibility card"
          description="Use only where the full PublicProductCard contract is not needed."
          status="Compatibility"
          image={<GdsBox />}
          overlay={<StatusBadge status="info">Media</StatusBadge>}
          actions={[{ label: 'Preview' }]}
        />
      );
    case 'accent-panels':
      return (
        <AccentPanel tone="violet" title="Accent band">
          <BodyText>Use accent panel for advisory messaging.</BodyText>
          <BodyText>Shared tonal semantics preserve readability across surfaces.</BodyText>
        </AccentPanel>
      );
    case 'metric-cards':
      return (
        <GdsStack gap="sm">
          <MetricCard label="Coverage" value="100%" description="Live catalog coverage." trend={{ tone: 'positive', label: '+2%' }} />
          <ProgressCard label="Adoption" value="18 apps" progress={86} progressLabel="Connected teams" />
          <GdsStatFigure label="Coverage" value="100%" size="h1" />
          <GdsStatFigure label="Coverage" value="100%" size="h2" />
          <GdsStatFigure label="Coverage" value="100%" size="h3" />
          <GdsStatFigure label="Coverage" value="100%" size="h4" />
          <GdsStack gap="xs">
            <MetadataText>Fit score — a static measurement, role=&quot;meter&quot; not role=&quot;progressbar&quot;</MetadataText>
            <GdsMeter value={72} label="Fit score" />
          </GdsStack>
          <MeterColourDemo />
        </GdsStack>
      );
    case 'data-toolbars':
      return (
        <ListingProvider>
          <ListingFrameworkDemo />
        </ListingProvider>
      );
    case 'state-blocks':
      return (
        <GdsStack gap="sm">
          <MissingDataPromptDemo />
          <GdsSkeleton count={2} />
          <GdsSkeleton shape="card" count={2} columns={2} />
        </GdsStack>
      );
    case 'surface-presentation':
      return (
        <GdsStack gap="sm">
          <SectionPanel title="Centered presentation" description="Shared presentation helper powers panel and state body alignment." presentation="centered" minHeight={220}>
            <StateBlock variant="empty" title="Centered state" description="No local wrapper needed for body alignment." compact />
          </SectionPanel>
          <SectionPanel title="Fill presentation" description="Fill mode keeps bounded state surfaces stable." presentation="fill" minHeight={180}>
            <BodyText>Content fills the governed panel body without custom layout CSS.</BodyText>
          </SectionPanel>
        </GdsStack>
      );
    case 'action-bar':
      return (
        <GdsStack gap="sm">
          <ActionBar primary={{ action: 'save' }} secondary={[{ action: 'cancel' }]} tertiary={[{ action: 'preview' }]} iconOnly={[{ action: 'settings' }]} />
          <RowActionMenuDemo />
        </GdsStack>
      );
    case 'listing-card':
      return (
        <GdsStack gap="lg">
        <ListingCard
          title="Shared listing card"
          description="Governed metadata rows and consistent affordance placement."
          metadata={[
            { id: 'date', label: 'Date', value: 'June 14' },
            { id: 'location', label: 'Location', value: 'Budapest' },
          ]}
          primaryAction={<GdsInlineLink href="/general-design-system/patterns">Open</GdsInlineLink>}
          saveAction={{ action: 'save' }}
          shareAction={{ action: 'refer' }}
          size="lg"
          interactiveMode="flip"
          revealContent={<BodyText>Flip-side content slot for extended context and compliance-safe disclosure text.</BodyText>}
        />
        <ListingCardContractDemo />
        <ListingCardSlotsDemo />
        </GdsStack>
      );
    case 'share-button-group':
      return <ShareButtonGroup url="https://sovereignsquad.github.io/general-design-system/patterns" title="GDS pattern catalog" text="Inspect the shipped pattern inventory." compact />;
    case 'public-food-card':
      return (
        <PublicFoodCard
          title="Smoked paprika chicken bowl"
          description="Controlled freshness and helper copy contract."
          state="preorder"
          price="€12.50"
          helperText="Pickup window closes at 18:00."
          pickupNote="Today, 17:15-18:00"
          freshnessNote="Prepared in small daily batches"
          markers={[
            { id: 'featured', label: 'Featured', tone: 'positive' },
            { id: 'hot', label: 'Limited batch', tone: 'warning' },
          ]}
          primaryAction={<GdsInlineLink href="/general-design-system/live-proofs/food">Reserve pickup</GdsInlineLink>}
        />
      );
    case 'food-menu-section':
      return (
        <FoodMenuSection
          title="Weekly menu"
          sectionNote="Pickup window: Saturday 09:00-12:00"
          categories={[
            {
              id: 'featured',
              title: 'Featured dishes',
              items: [
                {
                  id: 'dish',
                  title: 'Citrus chicken bowl',
                  description: 'Shared food-card contract.',
                  state: 'available',
                  price: '€12.50',
                  primaryAction: <GdsInlineLink href="/general-design-system/live-proofs/surfaces">Reserve</GdsInlineLink>,
                },
              ],
            },
          ]}
        />
      );
    case 'playback-surface':
      return (
        <PlaybackSurface
          title="Playback contract"
          state="ready"
          statusMessage="Accessible timed-media containment."
          media={<GdsBox />}
        />
      );
    case 'public-shells':
      return (
        <GdsStack gap="md">
          <GdsViewportFrame width="medium" height="36rem" label="Content centred between the header and the bottom">
            <PublicShell brand={<InlineEmphasis>Centred page</InlineEmphasis>} contentVerticalAlign="center" contentFill="container" footer="Footer at the bottom">
              <SectionPanel title="Request received" description="A short page sits in the middle of the screen.">
                <BodyText>Nothing else is needed from you.</BodyText>
              </SectionPanel>
            </PublicShell>
          </GdsViewportFrame>
          <BoundedPreviewSurface minHeight="30rem">
            <PublicShell
              brand={<InlineEmphasis>General Design System</InlineEmphasis>}
              navItems={[
                { id: 'overview', label: 'Overview', href: '/general-design-system/patterns' },
                { id: 'docs', label: 'Docs', href: '/general-design-system/themes' },
              ]}
              activeNavId="overview"
              actions={<Button variant="default" size="compact-sm" type="button">Sign in</Button>}
              mobileNavigationMode="inline-collapse"
              contentFill="viewport"
              mobileNavigation={<GdsInlineLink href="/general-design-system/patterns">Patterns</GdsInlineLink>}
              footer={<PublicBrandFooter brandTitle="GDS" description="Canonical public shell." />}
              maxContentWidth="lg"
            >
              <SectionPanel title="Public content area" description="Bounded public shell for docs and marketing pages.">
                <BodyText>Public chrome should not be re-implemented locally.</BodyText>
              </SectionPanel>
            </PublicShell>
          </BoundedPreviewSurface>
        </GdsStack>
      );
    case 'public-nav':
      return <PublicNav activeId="patterns" items={[{ id: 'overview', label: 'Overview', href: '/general-design-system/' }, { id: 'install', label: 'Install', href: '/general-design-system/install' }]} />;
    case 'auth-shells':
      return (
        <GdsStack gap="md">
          <BoundedPreviewSurface minHeight="28rem">
            <GdsPageFrame component="div">
              <AuthShell
                title="Sign in to GDS"
                titleOrder={3}
                description="Canonical auth placement with provider errors, guest entry, and support fallback."
                intent="sign-in"
                error="The last provider attempt timed out. Choose a provider, retry, or continue as guest if your product allows it."
                socialAuth={<SocialAuthButtons layout="grid" providers={[{ id: 'google', policyNote: 'Approved by identity policy.' }, { id: 'github', tenantDisabledReason: 'Disabled by tenant policy.' }]} />}
                guestAction={<Button variant="default" size="compact-sm" type="button">Continue as guest</Button>}
                supportAction={<Button variant="default" size="compact-sm" type="button">Contact support</Button>}
                helper="Keep provider logic in the app; keep layout in GDS."
              >
                <BodyText>Social auth remains part of the shared auth shell contract.</BodyText>
              </AuthShell>
            </GdsPageFrame>
          </BoundedPreviewSurface>
          <GdsViewportFrame width="expanded" height="24rem" label="Frame as wide as this page column">
            <GdsEntryLayout height="parent" explanation={<><CardTitle order={3}>Three short questions</CardTitle><BodyText>The explanation is beside the form where both fit, and above it otherwise.</BodyText></>}>
              <TextInput label="Your answer" size="md" />
            </GdsEntryLayout>
          </GdsViewportFrame>
          <GdsInlineLink href="/general-design-system/live-proofs/full-screen-sign-in">Open the full-screen sign-in</GdsInlineLink>
        </GdsStack>
      );
    case 'social-auth-buttons':
      return <SocialAuthButtons layout="grid" providers={[{ id: 'google' }, { id: 'apple' }, { id: 'github', error: 'Provider returned an error.' }, { id: 'microsoft', tenantDisabledReason: 'Tenant policy disabled Microsoft.' }]} />;
    case 'provider-identity-buttons':
      return (
        <ProviderIdentityButtonGroup
          layout="grid"
          providers={[
            { provider: 'google', policyNote: 'Provider color authority remains governed.' },
            { provider: 'apple' },
            { provider: 'github', tenantDisabledReason: 'Disabled by tenant policy.' },
            { provider: 'email', description: 'Fallback identity lane.' },
          ]}
        />
      );
    case 'article-shells':
      return (
        <ArticleShell
          eyebrow="Editorial"
          title="How reference docs stay strict"
          lead="Article content stays in one shared shell."
          sideRail={
            <SectionPanel title="Side rail" description="Related docs and indexes.">
              <BodyText>Surface side rails show indexes and adjacent references.</BodyText>
            </SectionPanel>
          }
          meta={<InlineText>Scope: Pattern catalog</InlineText>}
        >
          <BodyText>Use ArticleShell for docs, legal, and editorial readability.</BodyText>
        </ArticleShell>
      );
    case 'docs-page-shell':
      return (
        <DocsPageShell
          title="Reference docs shell"
          lead="Docs surface with shared breadcrumbs and body layout."
          breadcrumbs={[{ label: 'Docs', href: '/general-design-system' }, { label: 'Patterns' }]}
        >
          <BodyText>The docs shell is now fully controlled by GDS.</BodyText>
          <GdsPageContents items={[{ id: 'entry-docs-page-shell', label: 'Docs Page Shell' }, { id: 'entry-docs-shell', label: 'Docs Shell' }]} />
          <BodyText>With pageNavigation, the shell builds this list from its own section headings and adds a Back to top button once the reader scrolls past the first screen, as on this page.</BodyText>
        </DocsPageShell>
      );
    case 'site-search':
      return <SiteSearchDemo />;
    case 'page-templates':
      return <PageTemplatesDemo />;
    case 'usage-guidance':
      return <GdsUsageGuidance {...patternGuidance.buttons} headingOrder={3} />;
    case 'docs-shell':
      return (
        <BoundedPreviewSurface minHeight="30rem">
          <DocsShell
            brand={<InlineEmphasis>General Design System</InlineEmphasis>}
            primaryNavigation={<SidebarNavItem action="home" href="/general-design-system/patterns/public" active />}
            secondaryNavigation={<SidebarNavItem action="theme" href="/general-design-system/themes" />}
            headerContext="Canonical docs/reference shell contract"
            actions={<SemanticButton action="theme" size="sm" />}
            contentWidth="full"
          >
            <SectionPanel title="Docs shell content" description="Reference/docs content belongs in package-owned shell framing.">
              <BodyText>The official site should use this contract instead of page-local shell wrappers.</BodyText>
            </SectionPanel>
          </DocsShell>
        </BoundedPreviewSurface>
      );
    case 'reference-section':
      return (
        <ReferenceSection
          title="Governed section framing"
          description="Reference pages should use one canonical section rhythm for heading, summary, and actionable content."
        >
          <BodyText>This section is the package-owned docs contract used across the official site.</BodyText>
        </ReferenceSection>
      );
    case 'reference-link-grid':
      return (
        <ReferenceLinkGrid
          columns={2}
          items={[
            {
              id: 'install',
              title: 'Install Guide',
              description: 'Open the canonical install path and versioned package guidance.',
              href: '/general-design-system/install',
            },
            {
              id: 'governance',
              title: 'Governance',
              description: 'Read strict adoption and theme-ownership requirements.',
              href: '/general-design-system/governance',
            },
          ]}
        />
      );
    case 'reference-locale-notice':
      return (
        <ReferenceLocaleNotice
          localeLabel="Deutsch"
          detail="The reference-site narrative remains English while semantic vocabulary is already localized."
        />
      );
    case 'reference-theme-explorer':
      return (
        <GdsStack gap="sm">
          <BodyText>
            The full reference theme explorer owns the document runtime and is mounted on the Themes route.
            The catalog keeps this entry bounded so pattern previews cannot overwrite the active page color scheme.
          </BodyText>
          <ReferenceLinkGrid
            columns={2}
            items={[
              {
                id: 'themes-runtime',
                title: 'Open theme runtime',
                description: 'Inspect presets, color-scheme behavior, font lanes, and preview diagnostics in the canonical route.',
                href: '/general-design-system/themes',
                badge: 'Runtime owner',
              },
            ]}
          />
        </GdsStack>
      );
    case 'reference-site-shell':
      return (
        <BoundedPreviewSurface minHeight="30rem">
          <ReferenceSiteShell
            logoText="General Design System"
            primaryNavigation={<SidebarNavItem action="home" href="/general-design-system" active />}
            secondaryNavigation={<SidebarNavItem action="grid" href="/general-design-system/patterns" />}
            headerContext="Reference website shell"
            locale="en"
            localeOptions={[{ id: 'en', label: 'English' }]}
            onLocaleChange={() => {}}
          >
            <SectionPanel title="Reference-site composition" description="Legacy reference shell retained for bounded compatibility lanes.">
              <BodyText>Prefer DocsShell for the official site path, keep this contract only where explicitly required.</BodyText>
            </SectionPanel>
          </ReferenceSiteShell>
        </BoundedPreviewSurface>
      );
    case 'editorial-hero':
      return (
        <GdsStack gap="lg">
        <EditorialHero
          eyebrow="Editorial"
          title="Shipped editorial hero"
          description="Hero surface with media and action controls."
          actions={[{ label: 'Get started', href: '/general-design-system/patterns' }]}
          media={<GdsBox />}
          mediaPosition="left"
        />
        <HeroMediaFitDemo />
        </GdsStack>
      );
    case 'poster-hero':
      return <PosterHeroDemo />;
    case 'feature-band':
      return (
        <GdsStack gap="lg">
        <FeatureBand
          columns={3}
          items={[
            { id: 'one', title: 'Shared contracts', description: 'Use one structure for feature messaging.' },
            { id: 'two', title: 'Fewer wrappers', description: 'Avoid local component duplication.' },
            { id: 'three', title: 'Predictable rhythm', description: 'Keep spacing and typography in one place.' },
          ]}
        />
        <FeatureBand variant="facts" items={SHOP_FACTS} />
        <FeatureBand variant="facts" tone="brand" columns={3} items={SHOP_FACTS.slice(0, 3)} />
        </GdsStack>
      );
    case 'browse-surface':
      return (
        <BrowseSurface
          title="Catalog discoverability"
          description="Single browse surface contract for search, filters, and sort."
          resultCount={3}
          scopeOptions={[{ id: 'all', label: 'All', active: true }, { id: 'public', label: 'Public' }]}
          toolbar={{ searchSlot: <TextInput aria-label="Search discoverables" />, createAction: <Button variant="default" size="compact-sm" type="button">Create</Button> }}
          mobileFilters={<Button variant="default" size="compact-sm" type="button">Filters</Button>}
          content={<DemoList items={['Discovery Shell', 'Listing Card', 'Map Panel']} />}
        />
      );
    case 'editorial-cards':
      return (
        <EditorialCard
          title="Neighborhood guide"
          description="Shared editorial card contract for story surfaces."
          badge="Featured"
          ctaLabel="Read more"
          href="/general-design-system/patterns/public"
          tone="cool"
        />
      );
    case 'generated-imagery':
      return (
        <GdsStack gap="sm">
          <GeneratedThumbnailDemo />
          <br />
          <GeneratedIdentityDemo />
          <br />
          <LogoFallbackDemo />
          <br />
          <GeneratedHeroDemo />
          <br />
          <GeneratedImageryCardPlaceholderDemo />
        </GdsStack>
      );
    case 'logo-lockup':
      return <LogoLockupDemo />;
    case 'consumer-sections':
      return (
        <ConsumerSection
          title="Account section"
          description="Shared section container for consumer surfaces."
          action={<ActionBar primary={{ action: 'save' }} />}
        >
          <SectionPanel title="Section content" description="Actions and metadata stay composable.">
            <BodyText>Section children are now explicit to satisfy required layout contract.</BodyText>
          </SectionPanel>
        </ConsumerSection>
      );
    case 'consumer-dashboard-grid':
      return (
        <ConsumerDashboardGrid columns={3}>
          <MetricCard label="Requests" value="42" description="Operations coverage." />
          <MetricCard label="Errors" value="0" description="Recovery surfaces remain clear." />
          <MetricCard label="Uptime" value="99.9%" description="Monitored states remain visible." />
        </ConsumerDashboardGrid>
      );
    case 'media-fields':
      return (
        <GdsStack gap="sm">
          {/* Preview uses the generated-imagery system: deterministic, zero-network, theme-following. */}
          <MediaField
            label="Hero image"
            description="Use the media-field contract for upload, URL entry, preview, status, and recovery."
            value="https://cdn.example.com/hero.jpg"
            preview={(
              <GdsGeneratedThumbnail
                seed="media-field-hero"
                categories={[{ key: 'hero', label: 'Hero image', icon: 'Gallery' }]}
              />
            )}
            uploadControl={<Button variant="default" size="compact-sm" type="button">Upload image</Button>}
            urlInput={<TextInput aria-label="Image URL" defaultValue="https://cdn.example.com/hero.jpg" />}
            helpText="Prefer authored media with descriptive alt text."
            policyText="Public assets must be licensed for reuse and include alt text before publishing."
            acceptedTypes="JPEG, PNG, WebP"
            maxSize="10 MB max"
            progress={64}
            replaceAction={<Button variant="default" size="compact-sm" type="button">Replace</Button>}
            retryAction={<Button variant="default" size="compact-sm" type="button">Retry</Button>}
            onReset={() => {}}
            onRemove={() => {}}
            state="uploading"
          />
          <MediaField
            label="Locked campaign logo"
            description="Readonly mode keeps preview and policy context visible while suppressing edit controls."
            value="https://cdn.example.com/logo.png"
            preview={(
              <GdsGeneratedThumbnail
                seed="media-field-campaign-logo"
                categories={[{ key: 'logo', label: 'Campaign logo', icon: 'Gallery' }]}
              />
            )}
            policyText="This asset is controlled by the brand system owner."
            acceptedTypes="PNG"
            maxSize="2 MB max"
            readonly
          />
        </GdsStack>
      );
    case 'content-operations-editor':
      return (
        <ContentOpsEditor
          header={<PageHeader title="Content operations" description="Reusable operations editor composition." />}
          sections={(
            <ContentOpsSection id="general" title="General settings" description="Shared sectioning for ops workflows.">
              <FormField label="Title" description="Use the same pattern for every editor." >
                <TextInput aria-label="Content title" />
              </FormField>
            </ContentOpsSection>
          )}
          actionBar={<ContentOpsActionBar dirty actions={{ primary: { action: 'save' }, secondary: [{ action: 'refresh' }] }} />}
        />
      );
    case 'admin-app-shell':
      return (
        <BoundedPreviewSurface minHeight="30rem">
          <AppShell
            logoText="Admin GDS"
            primaryNavigation={<SemanticNavLink action="dashboard" href="/general-design-system/patterns/operations" active />}
            secondaryNavigation={<SemanticNavLink action="settings" href="/general-design-system/patterns" />}
            headerContext="Admin compatibility shell"
            showThemeToggle={false}
          >
            <SectionPanel title="Admin shell content" description="AppShell is backed by DiscoveryShell and remains an admin compatibility path.">
              <BodyText>Use DiscoveryShell directly for new sidebar-first apps when possible.</BodyText>
            </SectionPanel>
          </AppShell>
        </BoundedPreviewSurface>
      );
    case 'editor-scaffold':
      return (
        <EditorScaffold
          header={<WorkspaceHeader title="Editor scaffold" description="Header, form, preview, settings, and footer stay in one scaffold." />}
          form={<FormSection title="Form" description="Canonical grouped editor body."><FormField label="Name"><TextInput aria-label="Name" /></FormField></FormSection>}
          preview={<SectionPanel title="Preview" description="Bounded preview rail."><BodyText>Preview content</BodyText></SectionPanel>}
          settings={<SectionPanel title="Settings" description="Bounded settings rail."><BodyText>Settings content</BodyText></SectionPanel>}
          footer={<ContentOpsActionBar actions={{ primary: { action: 'save' }, secondary: [{ action: 'cancel' }] }} />}
          stickyFooter
        />
      );
    case 'form-section':
      return (
        <FormSection title="Publication settings" description="Use FormSection for grouped admin form content.">
          <FormField label="Visibility"><Select aria-label="Visibility" data={['Public', 'Members only', 'Private']} defaultValue="Public" allowDeselect={false} /></FormField>
        </FormSection>
      );
    case 'kanban-board':
      return <KanbanBoardDemo />;
    case 'workspace-header':
      return (
        <WorkspaceHeader
          breadcrumbs={[<GdsInlineLink href="/general-design-system/patterns" key="patterns">Patterns</GdsInlineLink>, <InlineText key="operations">Operations</InlineText>]}
          eyebrow="Workspace"
          title="Operations workspace"
          description="Governed workspace context and action placement."
          primaryAction={<SemanticButton action="save" />}
          secondaryActions={<SemanticButton action="preview" />}
        />
      );
    case 'section-panels':
      return (
        <SectionPanel
          title="Reusable section panel"
          description="Shared bordered section for content chunks, including contract-driven body framing."
          presentation="fill"
          minHeight={280}
          contentAlign="start"
          contentJustify="start"
        >
          <BodyText>
            Use this panel as the canonical bounded composition for grouped content.
          </BodyText>
          <BodyText>Fill-mode examples can keep state surfaces stable without local wrappers.</BodyText>
        </SectionPanel>
      );
    case 'public-brand-footer':
      return (
        <PublicBrandFooter
          brandTitle="General Design System"
          description="Canonical footer for public surfaces."
          actions={<Button variant="default" size="compact-sm" type="button">Contact</Button>}
          legal="© General Design System"
        />
      );
    case 'public-site-footer':
      return (
        <GdsStack gap="md">
          <PublicSiteFooter meta="Versioned public reference surface">
            Lightweight public footer for simple site meta and legal copy.
          </PublicSiteFooter>
          <BoundedPreviewSurface minHeight={0}>
            <Container>
              <PublicSiteFooter tone="inverse" meta="Harbour Market, stall 4">
                Every Tuesday and Friday
              </PublicSiteFooter>
            </Container>
          </BoundedPreviewSurface>
        </GdsStack>
      );
    case 'filter-drawer':
      return <FilterDrawerDemo />;
    case 'docs-code-blocks':
      return (
        <GdsStack gap="sm">
          <DocsCodeBlock title="Install" language="bash" code="npm install @sovereignsquad/gds" />
          <DocsCodeDisclosure label="Show an example" language="tsx" code={"import { ListingCard } from '@sovereignsquad/gds-core';\n\n<ListingCard title=\"Studio space\" />"} />
        </GdsStack>
      );
    case 'release-notes':
      return <ReleaseNotesDemo />;
    case 'cta-button-groups':
      return (
        <CtaButtonGroup
          primary={<Button variant="default" size="compact-sm" type="button">Save</Button>}
          secondary={<Button variant="default" size="compact-sm" type="button">Cancel</Button>}
          tertiary={<Button variant="default" size="compact-sm" type="button">Learn more</Button>}
        />
      );
    case 'upload-surfaces':
      return (
        <GdsStack gap="sm">
          <FileButtonDemo />
          <UploadDropzone
            title="Upload reference assets"
            description="Use the shared dropzone in upload-first flows. GDS renders state and policy; the product owns storage."
            acceptedTypesLabel="PDF, PNG, JPEG"
            maxSizeLabel="5 MB max"
            selectedFiles={['brief.pdf']}
            policyText="Do not upload private customer data or unsupported file types."
            state="selected"
            retryAction={<Button variant="default" size="compact-sm" type="button">Retry upload</Button>}
            removeAction={<Button variant="default" size="compact-sm" type="button">Remove asset</Button>}
          />
          <UploadDropzone
            title="Logo upload failed"
            description="Error states must keep the next action visible and accessible."
            acceptedTypesLabel="PNG only"
            maxSizeLabel="2 MB max"
            policyText="Replace the file with a compressed PNG before retrying."
            state="too-large"
            error="The selected file is larger than the allowed size."
            retryAction={<Button variant="default" size="compact-sm" type="button">Choose another file</Button>}
            removeAction={<Button variant="default" size="compact-sm" type="button">Remove file</Button>}
          />
          <UploadDropzone
            title="Archived asset"
            description="Readonly upload surfaces preserve asset context without accepting new files."
            selectedFiles={['brand-mark.png']}
            readonly
          />
        </GdsStack>
      );
    case 'access-summaries':
      return <AccessSummary title="Shared access summary" roles={['platform-ui', 'maintainers']} scope="Reference site" state="permission-limited" owner="platform-ui" recoveryHint="Request the docs-admin scope to unlock private evidence." description="Access and scope stay explicit." />;
    case 'access-recovery-panels':
      return (
        <GdsStack gap="sm">
          <AccessRecoveryPanel state="unauthenticated" onSignIn={() => {}} onBack={() => {}} />
          <AccessRecoveryPanel state="timeout" onRetry={() => {}} onBack={() => {}} supportAction={{ action: 'help', onClick: () => {}, variant: 'subtle' }} />
        </GdsStack>
      );
    case 'access-gates':
      return <AccessGatePlaygroundDemo />;
    case 'placeholder-panels':
      return (
        <PlaceholderPanel
          mode="placeholder"
          title="Under development section"
          description="This surface is intentionally not live yet."
          badge="Placeholder"
          footer="Use placeholder when governance requires visible placeholder state."
        />
      );
    case 'simple-data-tables':
      return (
        <SimpleDataTable
          columns={[
            { key: 'surface', header: 'Surface' },
            { key: 'coverage', header: 'Coverage' },
          ]}
          rows={[
            { id: '1', surface: 'DiscoveryShell', coverage: 'Live' },
            { id: '2', surface: 'ListingCard', coverage: 'Live' },
          ]}
          getRowKey={(row) => row.id}
        />
      );
    case 'admin-data-table':
      return (
        <AdvancedDataTable
          rows={[
            { id: '1', surface: 'Admin AppShell', status: 'Compatibility' },
            { id: '2', surface: 'ResponsiveDataView', status: 'Canonical' },
          ]}
          columns={[
            { key: 'surface', label: 'Surface', sortable: true },
            { key: 'status', label: 'Status', sortable: true },
          ]}
          rowId={(row) => String(row.id)}
          stickyHeader
          responsiveFallback="stacked-cards"
        />
      );
    case 'responsive-data-view':
      return (
        <GdsStack gap="lg">
          <ResponsiveDataView
            data={[
              { id: '1', surface: 'ListingCard', state: 'Live proof' },
              { id: '2', surface: 'MapPanel', state: 'Live proof' },
            ]}
            columns={[
              { key: 'surface', label: 'Surface' },
              { key: 'state', label: 'State' },
            ]}
            activeFilters={[{ label: 'Live proof', onRemove: () => {} }]}
            renderCard={(item) => (
              <SectionPanel title={String(item.surface)} description={String(item.state)}>
                <BodyText>Card fallback is owned by the consumer slot, not the responsive contract.</BodyText>
              </SectionPanel>
            )}
            getRowKey={(row) => String(row.id)}
            showViewToggle
          />
          <ResourceManagerDemo />
        </GdsStack>
      );
    case 'tree-view':
      return (
        <GdsTreeView
          ariaLabel="Pattern families"
          defaultExpandedIds={['families']}
          nodes={[
            { id: 'families', label: 'Pattern families', children: [
              { id: 'public', label: 'Public' },
              { id: 'operations', label: 'Operations', children: [{ id: 'kanban', label: 'Kanban' }, { id: 'forms', label: 'Forms' }] },
              { id: 'data', label: 'Data' },
            ] },
            { id: 'foundations', label: 'Foundations', children: [{ id: 'shape', label: 'Shape' }, { id: 'color', label: 'Color' }] },
          ]}
        />
      );
    case 'bulk-action-bar':
      return <BulkActionBarDemo />;
    case 'pane-layout':
      return <PaneLayoutDemo />;
    case 'thread-list':
      return <ThreadListDemo />;
    case 'analytics-template':
      return <AnalyticsTemplateDemo />;
    case 'asset-manager-template':
      return <AssetManagerTemplateDemo />;
    case 'workspace-inbox-template':
      return <WorkspaceInboxTemplateDemo />;
    case 'message-thread':
      return (
        <GdsStack gap="sm">
          <MessageThreadDemo />
          <ChatComposerDemo />
          <CompactMessageThreadDemo />
          <GdsInlineLink href="/general-design-system/live-proofs/full-screen-chat">Open the full-screen chat</GdsInlineLink>
        </GdsStack>
      );
    case 'stats-strip':
      return <StatsStrip stats={[{ label: 'Routes', value: 8, diff: 12 }, { label: 'Exports', value: 92, diff: 4 }, { label: 'Mismatches', value: 0, diff: 0 }]} />;
    case 'info-card':
      return <InfoCard title="Coverage" value="Export tracked" description="Admin information card with governed emphasis." icon={<GdsIcons.Info size="1rem" />} />;
    case 'semantic-nav-link':
      return (
        <SidebarNav ariaLabel="Semantic admin navigation">
          <SidebarNavSection label="Semantic">
            <SemanticNavLink action="dashboard" href="/general-design-system/patterns/data" active />
            <SemanticNavLink action="settings" href="/general-design-system/patterns" />
          </SidebarNavSection>
        </SidebarNav>
      );
    case 'empty-state':
      return <EmptyState title="Nothing to show yet" description="Compatibility empty state remains visible in the catalog." action={<SemanticButton action="add" />} />;
    case 'stats-sections':
      return <StatsSection title="Threshold-aware statistics" belowThreshold thresholdMessage="Not enough data yet for this report." />;
    case 'reporting-contracts':
      return (
        <GdsStack gap="sm">
        <ReportingSection
          title="Operational evidence report"
          description="A governed reporting section keeps period controls, metrics, chart summaries, evidence, and fallback tables in one predictable flow."
          state="partial"
          stateMessage="Two locations are missing from this period. The visible aggregate remains usable but must be disclosed."
          periodControl={(
            <PeriodSelector
              label="Reporting period"
              description="Use a canonical period control before inventing date-range chrome."
              value="last-30"
              timezone="Europe/Budapest"
              scope="All restaurants"
              filtered
              stale
              helperText="The consumer owns fetching and timezone math; GDS owns visible control structure."
              options={[
                { value: 'last-7', label: 'Last 7 days', description: 'Short-term operational view.' },
                { value: 'last-30', label: 'Last 30 days', description: 'Default board reporting view.' },
                { value: 'quarter', label: 'Quarter to date', description: 'Strategic planning view.' },
              ]}
            />
          )}
          metrics={(
            <GdsStack gap="sm">
              <MetricCard label="Orders" value="1,240" description="Visible aggregate." trend={{ label: '+8%', tone: 'positive' }} />
              {/*
                `progress` is computed from the fraction rather than written beside it. It read
                `value="18 / 20" progress={90}` — two copies of one fact, and the bar is what a
                sighted reader believes while the text is what a screen reader announces. The
                two must not be able to disagree.
              */}
              <ProgressCard
                label="Evidence coverage"
                value={`${EVIDENCE_SOURCES.covered} / ${EVIDENCE_SOURCES.total}`}
                progress={Math.round((EVIDENCE_SOURCES.covered / EVIDENCE_SOURCES.total) * 100)}
                progressLabel="Reporting sources"
              />
            </GdsStack>
          )}
          chart={(
            <ChartTokenPanel
              title="Orders by channel"
              description="Chart wrappers must provide text summaries, tokenized legends, and table fallback."
              /*
                The summary is the chart's TEXT EQUIVALENT — what a screen-reader user is given
                instead of the picture. It used to state 62/38 in prose while the table
                fallback stated 62/38 again in its own literals: one fact, three copies, and
                nothing to stop them drifting apart. A text equivalent that disagrees with the
                data is worse than none, because it is trusted.
                Both are now built from CHANNEL_SHARES.
              */
              summary={channelSummary()}
              state="permission-limited"
              legend={CHANNEL_SHARES.map((c) => ({ label: c.label, token: getGdsSeriesColor(c.token) }))}
              tableFallback={(
                <SimpleDataTable
                  columns={[{ key: 'channel', header: 'Channel' }, { key: 'share', header: 'Share' }]}
                  rows={CHANNEL_SHARES.map((c) => ({ channel: c.label, share: `${c.share}%` }))}
                />
              )}
            />
          )}
          evidence={(
            <EvidencePanel
              title="Evidence trail"
              description="Evidence panels disclose source, freshness, confidence, count, and access limitations."
              source="Point-of-sale export"
              freshness="Updated 12 minutes ago"
              confidence="High"
              evidenceCount={18}
              state="permission-limited"
              permissionNote="Private customer-level evidence is intentionally hidden from this aggregate."
              retryAction={<Button variant="default" size="compact-sm" type="button">Refresh evidence</Button>}
            />
          )}
        />
        <br />
        <ChartWrapperFamilyDemo />
        </GdsStack>
      );
    case 'alerts':
      return <TelemetryDemo />;
    case 'loaders-skeletons':
      return <LoadersSkeletonsDemo />;
    case 'public-flow-shell':
      return (
        <PublicFlowShell
          stage={{
            id: 'public-flow',
            title: 'Public flow surface',
            description: 'Canonical stepper-like flow shell for staged experiences.',
            status: 'ready',
            actions: [
              { action: 'save', priority: 'primary' },
              { action: 'cancel', priority: 'secondary' },
            ],
          }}
          eyebrow="Flow Experience"
          exitAction={<GdsInlineLink href="/general-design-system/patterns">Close</GdsInlineLink>}
        />
      );
    case 'notifications':
      return (
        <GdsNotificationProvider>
          <SectionPanel title="Notification surface" description="Notifications remain contextual, actionable, and explicit.">
            <GdsStack gap="sm">
              <NotificationBellDemo />
              <br />
              <BannerNotice
                eyebrow="Service status"
                severity="warning"
                title="One partner connector is degraded"
                message="Background sync is delayed. Critical failures are still shown inline as well."
              />
              <br />
              <InlineAlert
                severity="info"
                title="Publishing queue active"
                message="New items will appear once validation completes."
              />
              <br />
              <NotificationCenter />
              <ToastPositionDemo />
            </GdsStack>
          </SectionPanel>
        </GdsNotificationProvider>
      );
    case 'meaning-badge':
      return (
        <GdsStack gap="sm">
          <MeaningBadge variant="attention" label="Featured" />
          <MeaningBadge variant="validation" label="Verified" icon="Success" />
          <MeaningBadge variant="info" label="Editorial pick" />
          <MeaningBadge variant="urgency" label="Ends soon" icon="Warning" />
        </GdsStack>
      );
    case 'fit-score-chip':
      return (
        <GdsStack gap="sm">
          <FitScoreChip value={92} dimensions={[{ label: 'Budget' }, { label: 'Location' }]} />
          <FitScoreChip value={64} />
          <FitScoreChip value={31} />
        </GdsStack>
      );
    case 'badges':
      return <BadgeVocabularyDemo />;
    case 'modals':
      return (
        <GdsStack gap="sm">
          <OverlayContractDemo />
          <br />
          <OverlayAliasDemo />
        </GdsStack>
      );
    case 'drawers':
      return (
        <GdsStack gap="sm">
          <CommandPaletteDemo />
          <br />
          <OverlayAliasDemo />
        </GdsStack>
      );
    case 'small-screen-priority':
      return (
        <ConsumerDashboardGrid columns={1}>
          <SectionPanel title="Small-screen priority" description="Prioritize next action, then secondary actions and helper content.">
            <ActionBar primary={{ action: 'save' }} secondary={[{ action: 'cancel' }]} tertiary={[{ action: 'preview' }]} />
          </SectionPanel>
        </ConsumerDashboardGrid>
      );
    case 'table-responsive-strategies':
      return (
        <DataTable
          data={[
            { id: '1', surface: 'DiscoveryShell', approach: 'card-first' },
            { id: '2', surface: 'DataTable', approach: 'grid' },
          ]}
          columns={[
            { key: 'surface', label: 'Surface' },
            { key: 'approach', label: 'Responsive approach' },
          ]}
          getRowKey={(row: Record<string, string>, index: number) => `${row.id}-${index}`}
        />
      );
    case 'mobile-action-density':
      return (
        <SectionPanel title="Mobile action density" description="Keep one primary action plus compact secondary stack on small viewports.">
          <ActionBar
            primary={{ action: 'save' }}
            secondary={[{ action: 'cancel' }, { action: 'export' }]}
            iconOnly={[{ action: 'notifications', ariaLabel: 'More actions' }]}
          />
        </SectionPanel>
      );
    case 'searchable-selection':
      return (
        <GdsStack gap="sm">
          <ActionBar primary={{ action: 'search' }} secondary={[{ action: 'submit' }]} />
          <DataToolbar
            searchSlot={<SearchableSelectDemo />}
            filterSlot={<TextInput aria-label="Filter selection" />}
            sortSlot={<Button variant="default" size="compact-sm" type="button">Sort</Button>}
            resetAction={<Button variant="default" size="compact-sm" type="button">Reset</Button>}
            createAction={<Button variant="default" size="compact-sm" type="button">Create</Button>}
            activeFilters={[{ label: 'Selected', onRemove: () => {} }]}
          />
          <DemoList items={['Open', 'Selected', 'Filtered']} />
        </GdsStack>
      );
    case 'vocabulary-extension-lane':
      return (
        <ActionBar
          vocabularyPacks={[vocab]}
          primary={{ action: 'camera:urgent' }}
          secondary={[{ action: 'refresh' }]}
          tertiary={[{ action: 'save' }]}
          iconOnly={[{ action: 'help' }]}
        />
      );
    case 'bottom-tab-navigation':
      return <BottomTabNavigationDemo />;
    case 'maturity-capabilities':
      return <MaturityCapabilitiesDemo />;
    case 'pin-system':
      return <PinSystemDemo />;
    case 'motion-system':
      return <GdsMotionSystemReference />;
    case 'shape-elevation':
      return <GdsShapeElevationSystemReference />;
    case 'density-spacing':
      return <GdsDensitySpacingSystemReference />;
    case 'theme-geometry':
      return <GdsThemeGeometryReference />;
    case 'icon-system':
      return <GdsIconSystemReference />;
    case 'activity-pictograms':
      return <GdsPictogramSystemReference family={gdsNeutralPictograms} />;
    case 'typography':
      return (
        <GdsStack gap="lg">
          <GdsTypographySystemReference />
          <SectionPanel>
            <BodyText><InlineEmphasis>Lists</InlineEmphasis></BodyText>
            <BodyText>Bulleted points and numbered steps. A list inside an item is nested.</BodyText>
            <GdsList ordered>
              <GdsListItem>Choose a theme.</GdsListItem>
              <GdsListItem>
                Add the stylesheets:
                <GdsList>
                  <GdsListItem>one for the components</GdsListItem>
                  <GdsListItem>one for the date fields</GdsListItem>
                </GdsList>
              </GdsListItem>
            </GdsList>
          </SectionPanel>
        </GdsStack>
      );
    case 'color-theming':
      return <GdsColorSystemReference neutralSample={NEUTRAL_PAINT_SAMPLE} />;
    case 'accessibility-floor':
      return <GdsAccessibilitySystemReference />;
    case 'button-feedback':
      return <GdsButtonFeedbackReference />;
    case 'gds-map-panel':
      return <MapPanelStatesDemo />;
    case 'gds-map':
      return <MapSurfaceDemo />;
    case 'accent-contrast-matrix':
      return <AccentContrastMatrixDemo />;
    case 'design-rule-profile-panel':
      return <DesignRuleProfilePanelDemo />;
    case 'searchable-select':
      return <SearchableSelectDemo />;
    case 'conversation-surface':
      return <ConversationSurfaceDemo />;
    case 'sortable-list':
      return <SortableListDemo />;
    case 'multi-choice-controls':
      return <MultiChoiceControlsDemo />;
    case 'page-band':
      return <PageBandDemo />;
    case 'product-art':
      return <ProductArtDemo />;
    case 'picture-choice':
      return <PictureChoiceDemo />;
    case 'color-field':
      return <ColorFieldDemo />;
    case 'consent-banner':
      return <ConsentBannerDemo />;
    case 'unsaved-changes':
      return <UnsavedChangesDemo />;
    case 'task-row':
      return <TaskRowDemo />;
    case 'swipe-actions':
      return <SwipeActionsDemo />;
    case 'tab-nav':
      return <TabNavDemo />;
    case 'pull-to-refresh':
      return <PullToRefreshDemo />;
    case 'media-with-fallback':
      return <MediaWithFallbackDemo />;
    case 'number-stepper':
      return <NumberStepperDemo />;
    case 'ai-search-card':
      return <AISearchCardDemo />;
    case 'hero-search-panel':
      return <HeroSearchPanelDemo />;
    case 'quick-start-card':
      return <QuickStartCardDemo />;
    default:
      // verify:pattern-live-proof fails the build if a live-proof entry lands here.
      return (
        <SectionPanel title="Live reference note" description="This documented pattern is represented through the shared component family.">
          <BodyText>No interactive demo renders here — this pattern is implemented through the exports and coverage details listed above.</BodyText>
        </SectionPanel>
      );
  }
}

function PatternUsage({ entry }: { entry: PatternRegistryEntry }) {
  if (!patternUsageIds.has(entry.id)) return null;
  return <DocsCodeDisclosure label="Usage" language="tsx" loadCode={() => loadPatternUsage(entry.id)} />;
}

function PatternEntryCard({ entry }: { entry: PatternRegistryEntry }) {
  if (entry.id === 'partner-discovery-system') {
    return (
      <GdsBox id={`entry-${entry.id}`}>
        <CoverageText entry={entry} />
        <GdsExampleScope>{renderEntryDemo(entry)}</GdsExampleScope>
        <PatternUsage entry={entry} />
      </GdsBox>
    );
  }

  return (
    // id enables deep links: /patterns/<family>#entry-<id>.
    <SectionPanel id={`entry-${entry.id}`} title={entry.title} description={entry.summary}>
      <CoverageText entry={entry} />
      <GdsExampleScope>{renderEntryDemo(entry)}</GdsExampleScope>
      {patternGuidance[entry.id] ? <GdsUsageGuidance {...patternGuidance[entry.id]} headingOrder={3} /> : null}
      <PatternUsage entry={entry} />
    </SectionPanel>
  );
}

// Families with their own top-level page (/foundations, /components, /systems): their old
// /patterns/<family> path redirects there.
const topLevelFamilies = new Set(
  getLegacyRedirects()
    .map((redirect) => redirect.legacyPath.match(/^\/patterns\/([a-z-]+)$/)?.[1])
    .filter((family): family is string => Boolean(family)),
);

export function PatternsIndexPage() {
  const compositionFamilies = Object.entries(familyMeta).filter(([family]) => !topLevelFamilies.has(family));
  const compositionCount = compositionFamilies.reduce((sum, [family]) => sum + getFamilyEntries(family as PatternFamily).length, 0);
  const counts = compositionFamilies.map(([family, meta]) => ({
    id: family,
    title: meta.title,
    description: meta.description,
    href: `/general-design-system/patterns/${family}`,
    badge: `${getFamilyEntries(family as PatternFamily).length} entries`,
  }));

  return (
    <DocsPageShell
      title="Pattern Catalog"
      eyebrow="How components combine"
      lead={patternsDefinition}
    >
      <ReferenceSection title="Three ways into GDS" description="The site has three catalogues, each answering a different question.">
        <ReferenceLinkGrid
          columns={3}
          items={[
            { id: 'components', title: 'Components', description: `Every exported building block, A to Z: ${GDS_PUBLIC_COMPONENT_COUNT} components.`, href: '/general-design-system/components' },
            { id: 'patterns', title: 'Patterns', description: `Compositions of those components for a task: ${compositionCount} entries in ${compositionFamilies.length} families, below.`, href: '/general-design-system/patterns' },
            { id: 'systems', title: 'Systems', description: `Generated imagery, maps and badges: ${getFamilyEntries('systems').length} entries.`, href: '/general-design-system/systems' },
          ]}
        />
      </ReferenceSection>
      <SiteTourLauncher
        tourId="gds-patterns"
        steps={[
          { id: 'patterns-families', target: 'patterns-families', title: 'Browse pattern families', body: 'Each family is a public route grouping documented patterns. Open one to inspect its live, governed runtime contract.', placement: 'bottom' },
          { id: 'patterns-coverage', target: 'patterns-coverage', title: 'Every pattern is traceable', body: 'The catalog stays a strict consumer of shipped primitives — each entry matches the documented component inventory, never a local fork.', placement: 'top' },
        ]}
      />
      <GdsBox data-gds-tour-target="patterns-families">
      <ReferenceSection title="Browse pattern families" description="Every documented pattern is grouped into a public route so visitors can inspect the live contract.">
        <ReferenceLinkGrid items={counts} />
      </ReferenceSection>
      </GdsBox>
      <GdsBox data-gds-tour-target="patterns-coverage">
      <ReferenceSection title="Coverage promise" description="The official site is expected to remain a strict consumer of the primitives it documents.">
        <FeatureBand
          columns={3}
          items={[
            { id: 'live', title: 'Live proofs', description: 'Documented patterns should be represented by shipped package surfaces or bounded examples.' },
            { id: 'traceable', title: 'Matches the docs', description: 'Each entry keeps its section, family, route, and summary aligned with the canonical markdown inventory.' },
            { id: 'governed', title: 'No local authority', description: 'When the site needs a reusable surface, it belongs in GDS rather than in the app layer.' },
          ]}
        />
      </ReferenceSection>
      </GdsBox>
    </DocsPageShell>
  );
}


/**
 * Filter + jump-to-section + grouped-sections rendering for a set of registry entries.
 * Shared by PatternFamilyPage, ComponentsIndexPage, and SystemsPage.
 */
export function FamilyEntryBrowser({ entries }: { entries: PatternRegistryEntry[] }) {
  const [query, setQuery] = useState('');
  const filteredEntries = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter((entry) =>
      entry.title.toLowerCase().includes(needle)
      || entry.section.toLowerCase().includes(needle)
      || entry.summary.toLowerCase().includes(needle)
      || entry.sourceComponent?.toLowerCase().includes(needle));
  }, [entries, query]);
  const groupedEntries = groupEntries(entries);
  const groupedFilteredEntries = groupEntries(filteredEntries);

  return (
    <>
      <ReferenceSection
        title="Jump to section"
        description={`The ${Object.keys(groupedEntries).length} section${Object.keys(groupedEntries).length === 1 ? '' : 's'} on this page, largest first. The filter below searches every entry on this page.`}
      >
        <ReferenceLinkGrid
          columns={3}
          items={Object.entries(groupedEntries)
            .sort(([, a], [, b]) => b.length - a.length)
            .map(([section, sectionEntries]) => ({
              id: sectionSlug(section),
              title: section,
              description: `${sectionEntries.length} documented pattern${sectionEntries.length === 1 ? '' : 's'}.`,
              href: `#${sectionSlug(section)}`,
            }))}
        />
        <AdminTextInput
          name="pattern-family-filter"
          label="Filter"
          placeholder="e.g. button, motion, checkbox…"
          value={query}
          onChange={setQuery}
        />
        <BodyText>
          Showing {filteredEntries.length} of {entries.length}.
        </BodyText>
      </ReferenceSection>
      {Object.entries(groupedFilteredEntries).map(([section, sectionEntries]) => (
        <ReferenceSection
          key={section}
          id={sectionSlug(section)}
          title={section}
          description={`${sectionEntries.length} documented pattern${sectionEntries.length === 1 ? '' : 's'} in this section.`}
        >
          {sectionEntries.map((entry) => (
            <PatternEntryCard key={entry.id} entry={entry} />
          ))}
        </ReferenceSection>
      ))}
    </>
  );
}

export function PatternFamilyPage({ family }: { family: PatternFamily }) {
  const meta = familyMeta[family];
  const entries = getFamilyEntries(family);

  return (
    <DocsPageShell pageNavigation
      title={meta.title}
      eyebrow="Pattern family"
      lead={meta.description}
      // Top-level families sit beside Patterns in the menu, so they take no Patterns breadcrumb.
      breadcrumbs={topLevelFamilies.has(family) ? [] : [
        { label: 'Patterns', href: '/general-design-system/patterns' },
        { label: meta.title },
      ]}
    >
      <ReferenceSection
        title="How to use this family"
        description="Use docs routes for policy and usage guidance, then validate behavior against live proofs where interaction/runtimes are relevant."
      >
        <ReferenceLinkGrid
          columns={3}
          items={[
            {
              id: 'install-path',
              title: 'Install path',
              description: 'Use the canonical package and provider setup before adopting patterns locally.',
              href: '/general-design-system/install',
            },
            {
              id: 'governance-rules',
              title: 'Governance rules',
              description: 'Review strict adoption boundaries, exceptions, and deletion expectations.',
              href: '/general-design-system/governance',
            },
            {
              id: 'live-runtime-proof',
              title: 'Live runtime proof',
              description: 'Use live proof routes to verify runtime behavior, not just static documentation copy.',
              href: '/general-design-system/live-proofs',
            },
          ]}
        />
      </ReferenceSection>
      <FamilyEntryBrowser entries={entries} />
    </DocsPageShell>
  );
}

type StyleProfileTemplateId = 'inbox' | 'files' | 'analytics';

const styleProfileTemplates: Record<StyleProfileTemplateId, { label: string; render: () => ReactNode }> = {
  inbox: { label: 'Workspace inbox', render: () => <WorkspaceInboxTemplateDemo /> },
  files: { label: 'Asset manager', render: () => <AssetManagerTemplateDemo /> },
  analytics: { label: 'Analytics', render: () => <AnalyticsTemplateDemo /> },
};

type SideBySideAxis = 'profiles' | 'presets';

/** One preset per distinct page structure, in catalog order, read from the theme package. */
const structurePresets = (() => {
  const seen = new Set<string>();
  return getGdsThemePresets().filter((preset) => {
    const key = JSON.stringify(getGdsThemeLayoutStructure(preset.id));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
})();

const styleProfileLabels: Record<GdsStyleProfile, string> = {
  default: 'Preset default',
  minimal: 'Minimal',
  soft: 'Soft',
  structured: 'Structured',
};

export function StyleProfilesPage() {
  const [template, setTemplate] = useState<StyleProfileTemplateId>('inbox');
  const [axis, setAxis] = useState<SideBySideAxis>('profiles');
  const [comparedPresets, setComparedPresets] = useState<GdsThemePresetId[]>(() => structurePresets.slice(0, 4).map((preset) => preset.id as GdsThemePresetId));
  const ambient = useGdsAmbientTheme();
  // Validates the ambient preset id and maps deprecated ids, falling back to `default`.
  const presetId = createGdsThemePresetSelection({ preset: ambient.preset as GdsThemePresetId }).preset;
  return (
    <DocsPageShell
      eyebrow="Theming"
      title="Themes side by side"
      lead="The same shipped template under every style profile in the current colour preset, or under several colour presets. Switch the scheme to compare light and dark. A profile changes corner radius, density, resting elevation and the area-chart gradient; a colour preset also brings its own geometry, fonts and page structure."
    >
      <GdsStack gap="lg">
        <PillBar<StyleProfileTemplateId>
          ariaLabel="Template"
          value={template}
          onChange={setTemplate}
          options={(Object.keys(styleProfileTemplates) as StyleProfileTemplateId[]).map((id) => ({ value: id, label: styleProfileTemplates[id].label }))}
        />
        <PillBar<SideBySideAxis>
          ariaLabel="Compare"
          value={axis}
          onChange={setAxis}
          options={[{ value: 'profiles', label: 'Style profiles' }, { value: 'presets', label: 'Colour presets' }]}
        />
        {axis === 'profiles' ? (
          <>
            <MetadataText>Every cell renders the template from the package with that profile applied to its own subtree.</MetadataText>
            <GdsGrid columns="auto-fit" minColumnWidth="content" gap="lg">
              {GDS_STYLE_PROFILE_IDS.map((profile) => (
                <SectionPanel key={profile} title={styleProfileLabels[profile]}>
                  <GdsVibeThemeScope presetId={presetId} scheme={ambient.colorScheme} styleProfile={profile}>
                    <BoundedPreviewSurface minHeight="32rem">{styleProfileTemplates[template].render()}</BoundedPreviewSurface>
                  </GdsVibeThemeScope>
                </SectionPanel>
              ))}
            </GdsGrid>
          </>
        ) : (
          <>
            <MetadataText>Every cell renders the template from the package under the preset picked above it, with that preset's geometry, fonts and page structure applied to its own subtree. The cells start on four presets with different page structures.</MetadataText>
            <GdsGrid columns="auto-fit" minColumnWidth="content" gap="lg">
              {comparedPresets.map((preset, index) => (
                <SectionPanel key={index} title={getGdsThemePresets().find((entry) => entry.id === preset)?.label ?? preset}>
                  <VibeThemePicker value={preset} onChange={(next) => setComparedPresets((current) => current.map((value, at) => (at === index ? next : value)))} label={`Preset ${index + 1}`} />
                  <GdsVibeThemeScope presetId={preset} scheme={ambient.colorScheme}>
                    <BoundedPreviewSurface minHeight="32rem">{styleProfileTemplates[template].render()}</BoundedPreviewSurface>
                  </GdsVibeThemeScope>
                </SectionPanel>
              ))}
            </GdsGrid>
          </>
        )}
      </GdsStack>
    </DocsPageShell>
  );
}
