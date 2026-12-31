// Public barrel for `@sovereignsquad/gds-theme`.
//
// Grouped by role (themes → presets → reporting → tokens → runtime → provider →
// i18n → motion → brand → viewport). Grouping is documentation only; it carries
// no runtime meaning. Value and type exports are kept adjacent per feature so a
// consumer can find both in one place.

// ── Core themes & extension helpers ──
export { gdsTheme, gdsDarkPublicTheme, gdsFlatSurfaceTheme, gdsEditorialPublicTheme, createPublicBrandTheme, extendGdsTheme, withGdsMotion } from './theme';

// ── Theme presets & vibe themes ──
export { getGdsThemePresets, resolveGdsThemePreset, partnerDiscoveryThemePreset, harborThemePreset, ochreThemePreset, classUsaThemePreset, goldAthleteThemePreset } from './theme-presets';
export { GDS_THEME_PRESET_ALIASES, normalizeGdsThemePresetId, type GdsDeprecatedThemePresetId } from './presets/aliases';
export { GDS_GEOMETRY_ARCHETYPES, GDS_GEOMETRY_ARCHETYPE_IDS, gdsArchetypeAxes, mergeGdsThemeAxes, type GdsGeometryArchetype, type GdsGeometryArchetypeId, type GdsGeometryDeviations } from './presets/archetypes';
export type { GdsCurrentThemePresetId, GdsThemePreset, GdsThemePresetId, GdsThemePresetOptions } from './theme-presets';
export { padelAfricaThemePreset, PADEL_AFRICA_ROLES, PADEL_AFRICA_RAMPS, PADEL_AFRICA_CORE_PALETTE, PADEL_AFRICA_ACCESSIBLE_CTA, PADEL_AFRICA_BASE_INDEX, buildPadelAfricaRamp } from './padel-africa';
export type { PadelAfricaRamp } from './padel-africa';
export { yourFieldThemePreset, YOUR_FIELD_ROLES, YOUR_FIELD_RAMPS, YOUR_FIELD_CORE_PALETTE, YOUR_FIELD_RAMP_ANCHOR_INDEX, YOUR_FIELD_NAVY, YOUR_FIELD_NAVY_DEEP, YOUR_FIELD_PEACH, YOUR_FIELD_PEACH_DEEP, YOUR_FIELD_SAGE, YOUR_FIELD_SAGE_TEXT, YOUR_FIELD_CREAM, YOUR_FIELD_CHARCOAL, YOUR_FIELD_SCOUT, YOUR_FIELD_SCOUT_2, YOUR_FIELD_STAR } from './your-field';
export type { YourFieldColorRampName, YourFieldRamp } from './your-field';
export { gdsRadius, resolveGdsShapeTokens, validateGdsShapeAxis, GdsAxisError, GDS_DEFAULT_SHAPE_AXIS, GDS_RADIUS_STEPS, GDS_RADIUS_ROLES, GDS_SHAPE_PROFILES, GDS_SHAPE_PROFILE_NAMES, resolveGdsShapeProfileRoles } from './axes';
export { GdsThemeBoundary } from './GdsThemeBoundary';
export type { GdsThemeBoundaryProps } from './GdsThemeBoundary';
export { computeGdsThemeIdentity, gdsThemeIdentityChanged } from './theme-identity';
export type { GdsThemeIdentity, GdsThemeApplicationMode, GdsThemeIdentityInput } from './theme-identity';
export { resolveGdsAccentTokens, evaluateGdsAccentContrast, deriveGdsAccentShades, GdsAccentError, GDS_DEFAULT_ACCENT_AXIS, GDS_ACCENT_NAMES, GDS_ACCENT_SHADES, GDS_ACCENT_MODES, GDS_DEFAULT_SHADE_FACTORS, GDS_ACCENT_EMOJI_DISC, GDS_ACCENT_MODE_ENFORCEMENT, GDS_ACCENT_DARK_SURFACE_REFERENCE, GDS_ACCENT_DARK_FILL_SEPARATION, GDS_ACCENT_GLYPH_CONTRAST, GDS_ACCENT_DARK_GLYPH, liftGdsAccentForDarkSurface, resolveGdsAccentGlyph } from './accent-axis';
export type { GdsStateRole, GdsStateHue, GdsStateHues } from './semantic-token-source';
export { resolveGdsStateRoles, GdsStateHueError, deriveGdsReadableGrey, applyGdsGreyWhenText, GDS_GREY_WHEN_TEXT_ROLES, emitSurfaceHierarchyCssVariables, GDS_SURFACE_STEP_MIN, GDS_DARK_CARD_SEPARATION_MIN } from './semantic-token-source';
export { deltaE76 } from './color-math';
export { emitChartCssVariables, evaluateGdsChartContrast, GDS_CHART_SERIES_COUNT, GDS_CHART_SERIES_MIN_CONTRAST, GDS_CHART_AXIS_TEXT_MIN_CONTRAST, GDS_CHART_AREA_OPACITY } from './chart-tokens';
export type { GdsChartContrastResult } from './chart-tokens';
export type { GdsAccentAxis, GdsAccentRamp, GdsAccentName, GdsAccentShade, GdsAccentMode, GdsAccentContrastResult } from './accent-axis';
export { gdsAccessibilityFloorRules, validateGdsAccessibilityFloor, auditGdsAccessibilityFloor, describeGdsAccessibilityFloor, GDS_SURFACE_JND_DELTA_E } from './accessibility-floor';
export type { GdsFloorRule, GdsFloorViolation, GdsFloorContext, GdsFloorSeverity } from './accessibility-floor';
export { resolveGdsMotionTokens, resolveGdsReactionTokens, GDS_DEFAULT_REACTION_AXIS, GDS_DEFAULT_FOCUS_RING } from './axes';
export type { GdsMotionAxis, GdsReactionAxis, GdsReactionIntensity, GdsFocusRingSpec } from './axes';
export { resolveGdsSurfaceTokens, GDS_DEFAULT_SURFACE_AXIS, GDS_STROKE_STYLES, GDS_ACCENT_STRIPES, GDS_CARD_HEADER_TREATMENTS, GDS_DISCLOSURE_FRAMES, GDS_PRIMARY_ACTION_STYLES } from './axes';
export type { GdsSurfaceAxis, GdsStrokeStyle, GdsAccentStripe, GdsCardHeaderTreatment, GdsDisclosureFrame, GdsPrimaryActionStyle } from './axes';
export { gdsElevation, resolveGdsTypographyTokens, resolveGdsElevationTokens, GDS_DEFAULT_TYPOGRAPHY_AXIS, GDS_DEFAULT_ELEVATION_AXIS, GDS_DEFAULT_TEXT_TREATMENTS, GDS_TEXT_ROLES, GDS_DEFAULT_HEADING_SCALE, GDS_DEFAULT_POSTER_TITLE, GDS_HEADING_LEVELS, GDS_CONTAINER_SIZES, GDS_TEXT_STEPS, GDS_WEIGHT_NAMES, GDS_ELEVATION_STEPS, GDS_ELEVATION_ROLES } from './axes';
export type { GdsTypographyAxis, GdsElevationAxis, GdsTextSizeStep, GdsWeightName, GdsFontLaneRole, GdsElevationStep, GdsElevationValue, GdsElevationRole, GdsFontStyle, GdsTextRole, GdsTextTreatment, GdsTextTransform, GdsHeadingLevel, GdsHeadingSpec, GdsPosterTitleSpec, GdsContainerSize } from './axes';
export { resolveGdsLengthPx, formatGdsLengthPx, type GdsLengthPxOptions } from './length';
export { gdsSpace, resolveGdsDensityTokens, resolveGdsShellHeightTokens, GDS_SHELL_HEIGHTS, validateGdsDensityAxis, GDS_DEFAULT_DENSITY_AXIS, GDS_BRAND_LANE_DENSITY_AXIS, GDS_SPACE_STEPS, GDS_SPACE_ROLES, GDS_SPACE_TIERS, GDS_SPACE_ROLE_KEYS, GDS_DEFAULT_SPACE_ROLES, gdsSpaceRoleKey, GDS_CONTROL_SIZES, GDS_MIN_TARGET_PX, GDS_CONTROL_HEIGHT_EXCEPTIONS } from './axes';
export type { GdsThemeAxes, GdsShapeAxis, GdsRadiusStep, GdsRadiusRole, GdsResolvedShapeTokens, GdsShapeProfile } from './axes';
export type { GdsDensityAxis, GdsSpaceStep, GdsSpaceRole, GdsSpaceTier, GdsSpaceRoleKey, GdsControlSize, GdsDensityMode } from './axes';
export { resolveGdsAxisTokens, resolveGdsLayoutTokens, resolveGdsLayoutStructure, validateGdsLayoutAxis, GDS_DEFAULT_LAYOUT_AXIS, GDS_LAYOUT_DIMENSION_EXCEPTIONS, GDS_NAVIGATION_PLACEMENTS, GDS_SIDEBAR_STYLES, GDS_HEADER_ALIGNS, GDS_HEADER_STYLES, GDS_PHONE_NAVIGATIONS, GDS_CONTENT_WIDTH_MODES } from './axes';
export type { GdsNavigationPlacement, GdsSidebarStyle, GdsHeaderAlign, GdsHeaderStyle, GdsPhoneNavigation, GdsContentWidthMode, GdsLayoutStructure } from './axes';
export type { GdsLayoutAxis } from './axes';

// ── Design rule profile (issue 643) ──
export { validateGdsDesignRuleProfile, GDS_DEFAULT_DESIGN_RULE_PROFILE } from './axes';
export type { GdsDesignRuleProfile, GdsColorProportionRule, GdsColorProportionClassification, GdsColorHarmony, GdsTypeScaleRatio, GdsContrastTarget } from './axes';
export { DOMINANT_ROLES, SECONDARY_ROLES, ACCENT_ROLES, colorProportionClassificationByPreset, resolveGdsColorProportionProfile } from './color-proportion-classification';
export { resolveGdsTypeScaleProfile, NAMED_TYPE_SCALE_RATIO_LABELS } from './type-scale-profile';
export { resolveGdsColorHarmonyProfile } from './color-harmony-classification';
export { getGdsVibeThemes, resolveGdsVibeTheme, getGdsThemeLayoutStructure, getGdsThemeFontLanes, isGdsThemeSketch, getGdsVibeThemeCssVariables, getGdsDefaultLaneCssVariables, getGdsVibeCardSurface, GdsCardSurfaceError, deriveVibeSemanticCssVariables, getGdsAiAccentLane } from './vibe-themes';
export { applyGdsStyleProfile, getGdsStyleProfileCssVariables, normalizeGdsStyleProfile, GDS_STYLE_PROFILES, GDS_STYLE_PROFILE_IDS, GDS_UTILITY_RADIUS_CAP, GDS_UTILITY_RADIUS_ROLES, type GdsStyleProfile, type GdsStyleProfileDefinition } from './style-profiles';
export type { GdsVibeTheme, GdsAiAccentLane } from './vibe-themes';
export { VibeThemePicker } from './VibeThemePicker.client';
export type { VibeThemePickerProps } from './VibeThemePicker.client';
export { GdsVibeThemeScope } from './VibeThemeScope';
export { GdsBrandScope } from './BrandScope.client';
export { useGdsThemeColors } from './theme-colors.client';
export type { GdsBrandScopeProps } from './BrandScope.client';
export { getGdsBrandScopeColors } from './brand-scope';
export type { GdsBrandScopeSchemeColors } from './brand-scope';
export type { GdsVibeThemeScopeProps } from './VibeThemeScope';

// ── Accessibility & contrast reporting ──
export { createGdsThemeAccessibilityReport, validateGdsThemeAccessibility } from './accessibility-report';
export type { GdsAccessibilityFindingSeverity, GdsContrastCheck, GdsContrastFinding, GdsContrastMode, GdsContrastRole, GdsForcedColorRole, GdsThemeAccessibilityReport } from './accessibility-report';
export { getGdsMapAreaFill, GDS_MAP_AREA_FILL_ACCENT_WEIGHT, GDS_MAP_AREA_FILL_OPACITY } from './map-area-fill';
export type { GdsMapAreaFill } from './map-area-fill';
export { mixCssColors } from './color-math';
export { getGdsContrastRatio, getGdsExactContrastRatio, getGdsRelativeLuminance, checkGdsContrast, pickGdsAutoForeground } from './contrast';
export type { GdsContrastLevel, GdsContrastResult, GdsContrastTextSize, GdsAutoForegroundOptions } from './contrast';

// ── Token graph, diffing & compatibility ──
export { createGdsTokenDiff, createGdsTokenGraph, createGdsThemeCompatibilityReport, validateGdsTokenGraph } from './token-operations';
export type { GdsThemeCompatibilityReport, GdsThemeCompatibilityResult, GdsThemeCompatibilitySurface, GdsTokenDiffChangeType, GdsTokenDiffEntry, GdsTokenDiffReport, GdsTokenGraph, GdsTokenNode, GdsTokenSeverity, GdsTokenValidationFinding, GdsTokenValidationReport } from './token-operations';

// ── Font lanes ──
export { getGdsFontLanes, resolveGdsFontLane, applyGdsFontLane, getGdsFontLaneStylesheetUrls, isGdsFontLaneId, createGdsFontStack, GDS_STATIC_FONT_LANE } from './font-lanes';
export { getGdsThemePresetDocument, type GdsThemePresetDocument } from './theme-preset-document';
export type { GdsFontLane, GdsFontLaneId, GdsFontLaneLoadStrategy, GdsFontLaneSource, GdsFontStackKind } from './font-lanes';

// ── Theme-preset runtime state ──
export { createGdsThemePresetSelection, useGdsThemePresetState, useGdsAmbientTheme, useGdsLayoutStructure } from './theme-runtime';
export { useGdsLocalePreference } from './locale-preference';
export { useGdsAccessibilityMode, GDS_ACCESSIBILITY_TEXT_SIZES } from './accessibility-mode.client';
export type { GdsAccessibilityModeSettings, GdsAccessibilityModeState, GdsAccessibilityTextSize } from './accessibility-mode.client';
export type { UseGdsLocalePreferenceOptions, UseGdsLocalePreferenceResult } from './locale-preference';
export type { GdsAmbientTheme } from './theme-runtime';
export type { GdsStoredThemePresetState, GdsThemePresetSelection, GdsThemeScheme, UseGdsThemePresetStateOptions, UseGdsThemePresetStateResult } from './theme-runtime';

// ── Provider & overlay adapter ──
export { GdsProvider } from './GdsProvider';
export type { GdsProviderProps } from './GdsProvider';
export type { GdsSafeAreaSides } from './safe-area-sides.client';
export { OverlayAdapterProvider, useOverlayAdapter, mantineOverlayAdapter, defaultGdsOverlayConfig } from './overlay-adapter';
export type { OverlayAdapter, GdsOverlayConfig, GdsOverlayPlacement, GdsOverlayRole, GdsOverlayDismissReason } from './overlay-adapter';

// ── Internationalization ──
export { GdsI18nContext, useGdsTranslation } from './i18n';
export type { GdsI18nContextValue } from './i18n';
export { gdsLocaleMetadata, getGdsLocaleIds, getGdsLocaleIdsByScript, getGdsLocaleMetadata, getGdsLocaleScripts, isGdsRtlLocale } from './locale-metadata';
export type { GdsLocaleDirection, GdsLocaleId, GdsLocaleScript } from './locale-metadata';

// ── Badge icon style (issue 525) ──
export { GdsIconStyleContext, useGdsBadgeIconStyle } from './icon-style';
export type { GdsBadgeIconStyle, GdsIconStyleContextValue } from './icon-style';

// ── Notifications ──
export { dismissAllGdsNotifications, showGdsNotification } from './notifications';
export type { GdsNotificationOptions, GdsNotificationTone } from './notifications';

// ── Motion & z-index ──
export { createGdsMotionCssVariables, gdsMotionDurations, gdsMotionEasings, gdsMotionPresets, getGdsMotionPreset } from './motion';
export { gdsZIndexToken } from './z-index';
export type { GdsZIndexTier } from './z-index';
export type { GdsMotionDurationToken, GdsMotionEasingToken, GdsMotionPreset, GdsMotionPresetId, GdsReducedMotionPolicy, GdsResolvedMotionPreset } from './motion';
export { useGdsReducedMotion } from './motion.client';
export type { UseGdsReducedMotionResult } from './motion.client';

// ── Brand theming ──
export { createBrandTheme, deriveBrandSemanticTokens, brandContrastRatio, GdsBrandThemeError } from './brand-tokens';
export type { CreateRoleBrandThemeOptions, RoleBrandThemeResult, GdsBrandContrastFinding, GdsBrandRoles, GdsBrandRoleValue } from './brand-tokens';
export type { BrandColorRamp, BrandColorRamps, BrandFonts, ClassUsaColorRampName, ClassUsaColorRamps, CreateBrandThemeOptions, GdsBrandGeometryOptions, GdsBrandCssVariableOptions, CreateClassUsaBrandThemeOptions, GoldAthleteColorRampName, GoldAthleteColorRamps, CreateGoldAthleteBrandThemeOptions, BrandSemanticRole, BrandThemeResult } from './brand-tokens';

// ── Text scale ──
export { gdsScaleWithText } from './text-scale';

// ── PWA viewport ──
export { getGdsPwaViewportMetaContent } from './viewport';
export { getGdsAppearanceScript } from './appearance';
export type { GdsAppearanceScriptOptions } from './appearance';
export type { GdsPwaViewportOptions, GdsViewportZoomPolicy } from './viewport';
export { getGdsWebAppManifest, gdsSafeAreaInset } from './pwa';
export type { GdsWebAppManifest, GdsWebAppManifestOptions, GdsWebAppManifestIcon, GdsWebAppManifestDisplay } from './pwa';
export { getGdsThemeColors, getGdsThemeColorMeta } from './theme-colors';
export type { GdsThemeColors, GdsThemeColorSource, GdsThemeColorMeta, GdsThemeSchemeColors } from './theme-colors';
export { useGdsStandaloneDisplayMode } from './pwa.client';
export type { GdsStandaloneDisplayModeState } from './pwa.client';

// ── Development diagnostics ──
export { gdsDevWarnOnce, resetGdsDevWarnings } from './dev-warnings';
export { GDS_NEUTRAL_TOKENS } from './neutral-tokens';
export type { GdsNeutralToken } from './neutral-tokens';
