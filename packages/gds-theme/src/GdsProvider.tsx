'use client';

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import type { CSSVariablesResolver, MantineThemeOverride } from '@mantine/core';
import { MantineProvider, DirectionProvider, Box, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { GdsAccessibilityModeProvider, type GdsAccessibilityModeSettings } from './accessibility-mode.client';
import { useBrowserLayoutEffect, useGdsHydrating } from './hydration.client';
import { useGdsCameraSideInset, type GdsSafeAreaSides } from './safe-area-sides.client';
import { gdsTheme, withGdsGovernedVariants } from './theme';
import { GDS_COLOR_SCHEMES, GDS_COLOR_SCHEME_ATTRIBUTE } from './appearance';
import { computeGdsThemeIdentity, gdsThemeIdentityChanged, type GdsThemeApplicationMode, type GdsThemeIdentity } from './theme-identity';
import { GdsI18nContext, useGdsProviderMessages } from './i18n';
import { isGdsRtlLocale } from './locale-metadata';
import { resolvePrimaryHoverVariables } from './filled-hover';
import { warnMissingLanguageFont } from './language-font-warning';
import { GDS_NEUTRAL_TOKENS, resolveGdsNeutralVariables } from './neutral-tokens';
import { GdsIconStyleContext, type GdsBadgeIconStyle } from './icon-style';
import { OverlayAdapterProvider, mantineOverlayAdapter, type OverlayAdapter } from './overlay-adapter';

/**
 * Props for `GdsProvider`, the root provider mounted once per React root. The app entry also
 * imports `@sovereignsquad/gds/styles.css` (split install: `@sovereignsquad/gds-theme/styles.css`); the provider does not load it.
 */
export interface GdsProviderProps {
  children: React.ReactNode;
  /**
   * Accessibility mode: text at 200% and no viewport zoom lock while on. Off by default; the
   * reader turns it on with `GdsAccessibilityModeSwitch`, and the choice is remembered on the device.
   */
  accessibilityMode?: GdsAccessibilityModeSettings;
  /**
   * `camera` keeps the left or right safe-area inset only on the side of the camera when a phone
   * whose browser reports the same inset on both sides is held sideways. Everything that reads the
   * `--gds-safe-area-inset-*` tokens follows, such as a shell with `safeArea="all"`. Applied once
   * the app runs, and only by a provider with `applyDocumentColorScheme`. Defaults to `both`.
   */
  safeAreaSides?: GdsSafeAreaSides;
  /**
   * Active locale id; drives translations and text direction. Defaults to `'en'`. Component texts
   * follow it once the locale's `@sovereignsquad/gds-core/locales/lazy/<locale>` entry is imported
   * in the module that renders the provider, or `messages` holds them.
   */
  locale?: string;
  /** Translation dictionary keyed by message id. Wins over the imported locale entry, key by key. */
  messages?: Record<string, string>;
  /**
   * Mantine theme for the subtree. Defaults to `gdsTheme`.
   *
   * The value replaces `gdsTheme`; it is not merged onto it. The provider adds only the governed
   * `light` variant resolver (`withGdsGovernedVariants`). A theme that does not descend from
   * `gdsTheme` renders without what `gdsTheme` defines in `theme.ts`, including the `gds-*` class
   * hooks that `styles.css` keys on, the `Input` font-size floor that stops iOS browsers zooming on
   * focus, the `NavLink` touch-target minimum height, the component default props, and the
   * governed shadows and heading scale.
   *
   * Inputs that descend from `gdsTheme`: `gdsTheme`, `gdsDarkPublicTheme`, `gdsFlatSurfaceTheme`,
   * `gdsEditorialPublicTheme`, `createPublicBrandTheme(...)`, `createBrandTheme(...).mantineTheme`,
   * and `applyGdsFontLane(theme, lane)` over one of these. `resolveGdsThemePreset(id)` descends
   * from `gdsTheme` for some presets only. To change a lane, pass
   * `createPublicBrandTheme({ overrides })`, which deep-merges; a spread of `gdsTheme` with its own
   * `components` key replaces the whole component map.
   *
   * `theme.other.gdsCssVariables`, when present, is a flat record of custom properties; a
   * dark-scheme value uses the same name with a `-dark` suffix. Only string values whose key starts
   * with `--gds-` are applied. They are set inline on the colour-scheme root and, resolved for the
   * computed scheme, on the provider's wrapper element. `createBrandTheme` populates it; `gdsTheme`,
   * the other lanes and `createPublicBrandTheme` do not. The `--gds-neutral-*` entries also replace Mantine's neutral
   * variables (page, panel, control, ink, border, placeholder, disabled), per scheme.
   *
   * See THEME_GOVERNANCE.md, "What `GdsProvider` does with `theme`" and
   * "`theme.other.gdsCssVariables`".
   */
  theme?: MantineThemeOverride;
  /**
   * Colour scheme applied when `forceColorScheme` is unset and no choice is stored. Defaults to
   * `'light'`. Recipes per product shape: THEME_GOVERNANCE.md, "Colour scheme".
   */
  defaultColorScheme?: 'light' | 'dark' | 'auto';
  /**
   * localStorage key under which the reader's colour scheme is remembered. Without it the provider
   * stores nothing and a reload returns to `defaultColorScheme`. Tabs do not sync. Pass the same
   * key to `getGdsAppearanceScript` so the stored scheme is painted before the app loads.
   */
  colorSchemeStorageKey?: string;
  /**
   * Pins the colour scheme, overriding `defaultColorScheme`. While it is set, Mantine's
   * `setColorScheme` does nothing, so a `ThemeToggle` (including the `AppShell` built-in one)
   * renders but has no effect unless its `onColorSchemeChange` updates this prop. A single-scheme
   * product also hides the toggle (`AppShell` `showThemeToggle={false}`).
   */
  forceColorScheme?: 'light' | 'dark';
  /** Returns the element the color-scheme attribute is written to. Defaults to `<html>`. */
  colorSchemeRootElement?: () => HTMLElement | undefined;
  /** CSS selector Mantine emits its theme variables under. Defaults to `':root'`. */
  cssVariablesSelector?: string;
  /** When `true` (default), sets `data-mantine-color-scheme` on the document root. */
  applyDocumentColorScheme?: boolean;
  /**
   * When `true`, sets `lang` and `dir` on the document root from `locale`, and restores them on
   * unmount. Defaults to `applyDocumentColorScheme`, so a scoped preview provider leaves them alone.
   */
  applyDocumentLanguage?: boolean;
  /**
   * Overlay engine adapter. Defaults to the Mantine-backed adapter.
   * Provide a custom adapter to swap the overlay engine without changing any
   * consumer code or component API.
   */
  overlayAdapter?: OverlayAdapter;
  /**
   * Ambient badge glyph mode for `GdsBadge`/`GdsMapPinBadge`.
   * Defaults to `'tabler'`. Set to `'emoji'` to render an emoji icon for
   * badge categories that have one; categories without one fall back to
   * their Tabler icon. Individual badges can override via `iconStyle`.
   */
  defaultBadgeIconStyle?: GdsBadgeIconStyle;
  /**
   * How a theme change is applied. Defaults to `remount`: the themed subtree is
   * keyed on the theme identity, so values read outside the CSS cascade are re-created rather
   * than left holding the previous theme.
   */
  themeApplicationMode?: GdsThemeApplicationMode;
  /** Convenience alias for `themeApplicationMode: 'reload'`. */
  reloadOnThemeChange?: boolean;
  /** Called BEFORE re-application, so a consumer can persist state that would not survive it. */
  onBeforeThemeApply?: (next: GdsThemeIdentity, previous: GdsThemeIdentity) => void;
  /** Called after re-application completes. */
  onAfterThemeApply?: (identity: GdsThemeIdentity) => void;
}

type GdsMantineColorScheme = 'light' | 'dark' | 'auto';

interface GdsMantineColorSchemeManager {
  get: (defaultValue: GdsMantineColorScheme) => GdsMantineColorScheme;
  set: (value: GdsMantineColorScheme) => void;
  subscribe: (onUpdate: (colorScheme: GdsMantineColorScheme) => void) => void;
  unsubscribe: () => void;
  clear: () => void;
}

function resolveDocumentColorScheme(colorScheme: GdsMantineColorScheme) {
  if (colorScheme !== 'auto') {
    return colorScheme;
  }
  if (typeof window === 'undefined') {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredColorScheme(key: string | undefined): GdsMantineColorScheme | undefined {
  if (!key) return undefined;
  try {
    const stored = window.localStorage.getItem(key);
    return GDS_COLOR_SCHEMES.find((scheme) => scheme === stored);
  } catch {
    return undefined;
  }
}

/** A `null` value removes the choice. Without storage the choice lasts for this page load. */
function storeColorScheme(key: string | undefined, value: GdsMantineColorScheme | null) {
  if (!key) return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

function getThemeOwnedCssVariables(theme: MantineThemeOverride): Record<string, string> {
  const variables = (theme as { other?: { gdsCssVariables?: unknown } }).other?.gdsCssVariables;
  if (!variables || typeof variables !== 'object' || Array.isArray(variables)) {
    return {};
  }

  return Object.entries(variables as Record<string, unknown>).reduce<Record<string, string>>((acc, [property, value]) => {
    if (property.startsWith('--gds-') && typeof value === 'string') {
      acc[property] = value;
    }
    return acc;
  }, {});
}

/**
 * Collapses a flat `{ '--gds-foo': lightValue, '--gds-foo-dark': darkValue }`
 * pair (the shape `createBrandTheme`/`getThemeOwnedCssVariables` emit) onto a
 * single active value per base property name, for the given resolved scheme.
 *
 * Without this, both variants are set as literal inline-style properties and
 * neither shadows the other, so a rule reading the base name (e.g.
 * `color: var(--gds-text-body)`) always gets the light value regardless of
 * the active color scheme.
 */
function resolveSchemeCssVariables(variables: Record<string, string>, colorScheme: 'light' | 'dark'): Record<string, string> {
  if (colorScheme !== 'dark') {
    return variables;
  }

  const resolved: Record<string, string> = { ...variables };
  Object.entries(variables).forEach(([property, value]) => {
    if (property.endsWith('-dark')) {
      resolved[property.slice(0, -'-dark'.length)] = value;
    }
  });
  // A neutral token without a dark value leaves the dark scheme at its default.
  Object.keys(GDS_NEUTRAL_TOKENS).forEach((token) => {
    if (!(`${token}-dark` in variables)) delete resolved[token];
  });
  return resolved;
}

/**
 * Renders the themed wrapper `Box` with `variables` resolved against the
 * live color scheme via `useComputedColorScheme`. Must be nested under
 * `MantineProvider` for the hook's context, so it re-resolves on scheme change.
 */
function GdsThemeVariablesScope({ variables, rootElement, dir, children }: { variables: Record<string, string>; rootElement?: () => HTMLElement | undefined; dir: 'ltr' | 'rtl'; children: React.ReactNode }) {
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true });
  const resolvedVariables = useMemo(() => resolveSchemeCssVariables(variables, computedColorScheme), [variables, computedColorScheme]);

  // Portals render outside this scope and read the root element's copy.
  useEffect(() => {
    const root = rootElement?.() ?? document.documentElement;
    const entries = Object.entries(resolvedVariables);
    entries.forEach(([property, value]) => root.style.setProperty(property, value));
    // styles.css paints Paper from the panel token only under this attribute.
    const paintsPanels = '--gds-neutral-panel' in resolvedVariables;
    if (paintsPanels) root.setAttribute('data-gds-panel-paint', '');

    return () => {
      entries.forEach(([property]) => root.style.removeProperty(property));
      if (paintsPanels) root.removeAttribute('data-gds-panel-paint');
    };
  }, [rootElement, resolvedVariables]);

  return (
    <Box
      data-gds-provider-scope=""
      dir={dir}
      mih="100vh"
      h="100%"
      bg="var(--mantine-color-body)"
      c="var(--mantine-color-text)"
      style={{ ...resolvedVariables, transition: 'background-color var(--gds-motion-duration-fast) var(--gds-motion-ease-standard), color var(--gds-motion-duration-fast) var(--gds-motion-ease-standard)' }}
    >
      {children}
    </Box>
  );
}

/**
 * Hands the remembered scheme to Mantine after hydration, which had to render the server's one.
 * In a layout effect, so the page is not painted in between.
 */
function StoredColorSchemeRestore({ scheme, hydrated }: { scheme: () => GdsMantineColorScheme; hydrated: React.RefObject<boolean> }) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  useBrowserLayoutEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const stored = scheme();
    if (stored !== colorScheme) setColorScheme(stored);
  }, [scheme, hydrated, colorScheme, setColorScheme]);
  return null;
}

/**
 * Root provider for a GDS application, mounted once per React root alongside a one-time
 * `import '@sovereignsquad/gds/styles.css'` (split install: `gds-theme/styles.css`) in the app entry, before app styles.
 *
 * The provider supplies the Mantine theme (`theme`, default `gdsTheme`) and its `--mantine-*`
 * variables, colour-scheme handling, text direction, locale and messages, the overlay adapter, and
 * the modals and notifications mounts. It writes `--gds-*` variables only from
 * `theme.other.gdsCssVariables`, and it loads no fonts.
 *
 * The stylesheet supplies the rest: the Mantine core and notifications sheets, the bundled Google
 * fonts (Chinese, Japanese and Korean: `fonts/zh.css`, `fonts/ja.css`, `fonts/ko.css`), the default `--gds-*` role, overlay and motion tokens, the theme-preset rules, and the
 * global `:focus-visible`, `forced-colors` and `prefers-reduced-motion` rules. Without it, every
 * `var(--gds-…)` that relies on the default layer is undefined, overlay surfaces lose their opaque
 * background, and the GDS focus-visible, forced-colors and reduced-motion rules do not apply. The
 * provider does not detect a missing stylesheet. Do not also import `@mantine/core/styles.css` or
 * `@mantine/notifications/styles.css`; the stylesheet already imports both.
 */
export function GdsProvider({
  children,
  accessibilityMode,
  safeAreaSides = 'both',
  locale = 'en',
  messages,
  theme = gdsTheme,
  defaultColorScheme = 'light',
  forceColorScheme,
  colorSchemeStorageKey,
  colorSchemeRootElement,
  cssVariablesSelector = ':root',
  applyDocumentColorScheme = true,
  applyDocumentLanguage,
  overlayAdapter = mantineOverlayAdapter,
  defaultBadgeIconStyle = 'tabler',
  themeApplicationMode = 'remount',
  reloadOnThemeChange = false,
  onBeforeThemeApply,
  onAfterThemeApply,
}: GdsProviderProps) {
  // One identity over every themed input, hashed from the resolved tokens: two declarations
  // that render identically do not remount; a change to any axis does.
  const themeIdentity = useMemo(
    () => computeGdsThemeIdentity({
      preset: (theme as { other?: { gdsPresetId?: string } }).other?.gdsPresetId ?? 'default',
      colorScheme: resolveDocumentColorScheme(forceColorScheme ?? defaultColorScheme),
    }),
    [theme, forceColorScheme, defaultColorScheme],
  );
  const mode: GdsThemeApplicationMode = reloadOnThemeChange ? 'reload' : themeApplicationMode;
  const previousIdentity = useRef<string | undefined>(undefined);

  useEffect(() => {
    const previous = previousIdentity.current;
    previousIdentity.current = themeIdentity;
    if (!gdsThemeIdentityChanged(previous, themeIdentity)) return;

    // Runs before re-application so the consumer can persist state that would not survive it.
    onBeforeThemeApply?.(themeIdentity, previous as string);

    if (mode === 'reload' && typeof window !== 'undefined') {
      // Full reload: the only way to guarantee application on a surface that cannot re-read
      // a theme (third-party canvas, embedded engine).
      window.location.reload();
      return;
    }
    onAfterThemeApply?.(themeIdentity);
  }, [themeIdentity, mode, onBeforeThemeApply, onAfterThemeApply]);
  useGdsCameraSideInset(safeAreaSides === 'camera' && applyDocumentColorScheme);
  const providerMessages = useGdsProviderMessages(locale, messages);
  const isRtl = isGdsRtlLocale(locale);
  const dir = isRtl ? 'rtl' : 'ltr';
  const appliesLanguage = applyDocumentLanguage ?? applyDocumentColorScheme;

  useEffect(() => (appliesLanguage ? warnMissingLanguageFont(locale) : undefined), [appliesLanguage, locale]);

  useEffect(() => {
    if (!appliesLanguage) return undefined;
    const root = document.documentElement;
    const previous = { lang: root.getAttribute('lang'), dir: root.getAttribute('dir') };
    root.setAttribute('lang', locale);
    root.setAttribute('dir', dir);
    return () => {
      for (const [name, value] of Object.entries(previous)) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
    };
  }, [appliesLanguage, locale, dir]);
  const themeCssVariables = useMemo(() => getThemeOwnedCssVariables(theme), [theme]);
  const variablesResolver = useMemo<CSSVariablesResolver>(() => {
    const neutral = resolveGdsNeutralVariables(themeCssVariables);
    return (resolvedTheme) => {
      const hover = resolvePrimaryHoverVariables(resolvedTheme);
      const paint = neutral?.(resolvedTheme);
      return { variables: {}, light: { ...hover.light, ...paint?.light }, dark: { ...hover.dark, ...paint?.dark } };
    };
  }, [themeCssVariables]);
  const hydrating = useGdsHydrating();
  const hydrated = useRef(!hydrating);
  const readColorScheme = useCallback(
    () => forceColorScheme ?? readStoredColorScheme(colorSchemeStorageKey) ?? defaultColorScheme,
    [forceColorScheme, colorSchemeStorageKey, defaultColorScheme],
  );
  const colorSchemeManager = useMemo<GdsMantineColorSchemeManager>(() => {
    const apply = (value: GdsMantineColorScheme) => {
      (colorSchemeRootElement?.() ?? document.documentElement).setAttribute(GDS_COLOR_SCHEME_ATTRIBUTE, resolveDocumentColorScheme(value));
    };
    return {
      get: () => (hydrated.current ? readColorScheme() : forceColorScheme ?? defaultColorScheme),
      set: (value) => {
        storeColorScheme(colorSchemeStorageKey, value);
        apply(value);
      },
      subscribe: () => {},
      unsubscribe: () => {},
      clear: () => {
        storeColorScheme(colorSchemeStorageKey, null);
        apply(defaultColorScheme);
      },
    };
  }, [colorSchemeRootElement, colorSchemeStorageKey, defaultColorScheme, readColorScheme, forceColorScheme]);

  useEffect(() => {
    if (!applyDocumentColorScheme) {
      return;
    }

    document.documentElement.setAttribute(GDS_COLOR_SCHEME_ATTRIBUTE, resolveDocumentColorScheme(readColorScheme()));
  }, [applyDocumentColorScheme, readColorScheme]);

  return (
    <DirectionProvider initialDirection={dir}>
      <GdsI18nContext.Provider value={{ locale, messages: providerMessages }}>
        <GdsAccessibilityModeProvider settings={accessibilityMode} applyDocument={applyDocumentColorScheme}>
        {/*
          The remount does not wrap the whole provider subtree — keying everything under
          GdsProvider would reset the state of any theme control inside it. Full
          re-application is opt-in per subtree via `GdsThemeBoundary`; `reload` remains
          available when that is not enough.
        */}
        <GdsIconStyleContext.Provider value={{ badgeIconStyle: defaultBadgeIconStyle }}>
          <MantineProvider
            cssVariablesResolver={variablesResolver}
            /* Light variant governed here, not on the theme object — a caller-supplied
               theme would otherwise drop it silently. */
            theme={withGdsGovernedVariants(theme)}
            withCssVariables
            withGlobalClasses
            colorSchemeManager={colorSchemeManager}
            defaultColorScheme={defaultColorScheme}
            forceColorScheme={forceColorScheme}
            getRootElement={colorSchemeRootElement}
            cssVariablesSelector={cssVariablesSelector}
          >
            <StoredColorSchemeRestore scheme={readColorScheme} hydrated={hydrated} />
            <ModalsProvider>
              <OverlayAdapterProvider adapter={overlayAdapter}>
                <Notifications />
                <GdsThemeVariablesScope variables={themeCssVariables} rootElement={colorSchemeRootElement} dir={dir}>
                  {children}
                </GdsThemeVariablesScope>
              </OverlayAdapterProvider>
            </ModalsProvider>
          </MantineProvider>
        </GdsIconStyleContext.Provider>
        </GdsAccessibilityModeProvider>
      </GdsI18nContext.Provider>
    </DirectionProvider>
  );
}
