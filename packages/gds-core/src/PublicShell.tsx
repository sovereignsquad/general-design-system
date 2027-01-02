'use client';

import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AppShell, Box, Burger, Container, Group, Stack, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useGdsAccessibilityMode, useGdsLayoutStructure, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { useGdsShellLandmark, type GdsSkipLink } from './GdsShellLandmark.client';
import { PublicNav, type PublicNavItem } from './PublicNav';
import { BottomTabBar } from './BottomTabBar';
import { BOTTOM_TAB_HEIGHT, GDS_BOTTOM_TAB_BAR_SIZE } from './BottomTabBar.shared';
import { GDS_SHELL_FOOTER_STYLE, gdsShellFooterHeight } from './shell-footer';
import { useGdsHeaderContentHeight } from './useGdsHeaderContentHeight.client';
import { useGdsScrollPadding } from './useGdsScrollPadding.client';
import { gdsContainerSidePadding, type GdsSafeArea } from './safe-area';
import { gdsBreakpointByAlias } from './breakpoints';

/** Header presentation variant for {@link PublicShell}. */
export type PublicShellHeaderVariant = 'default' | 'branded-quiet' | 'compact';
/** How mobile navigation is presented: bottom sheet, inline collapse, drawer, or bottom tab bar. */
export type PublicShellMobileNavigationMode = 'sheet' | 'inline-collapse' | 'drawer' | 'bottom-tab';

/** Vertical placement of the content of a {@link PublicShell}. */
export type PublicShellContentAlign = 'start' | 'center';

/** Options for the `bottom-tab` mobile navigation mode. */
export interface PublicShellBottomTabOptions {
  /** Item id rendered as a raised center action (e.g. an assistant entry). */
  emphasizedItemId?: string;
  /** Hard cap on rendered tabs (max 5). */
  maxItems?: 3 | 4 | 5;
  /** Analytics hook fired when a tab is selected. */
  onNavItemSelect?: (id: string) => void;
}

/** Optional class-name overrides for the shell's structural regions. */
export interface PublicShellClassNames {
  root?: string;
  header?: string;
  brand?: string;
  navigation?: string;
  actions?: string;
  content?: string;
  mobileNavigation?: string;
}

/** Props for {@link PublicShell}. */
export interface PublicShellProps {
  brand: ReactNode;
  /** Nav items rendered by the built-in {@link PublicNav} when no `navigation` node is provided. */
  navItems?: PublicNavItem[];
  activeNavId?: string;
  /** Custom desktop navigation node; overrides `navItems` when set. */
  navigation?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  mobileNavigation?: ReactNode;
  /**
   * Content that spans the whole width of the shell, directly under the header and above the page
   * content, such as a poster `EditorialHero` with its facts band.
   */
  hero?: ReactNode;
  children: ReactNode;
  headerBordered?: boolean;
  compact?: boolean;
  /**
   * `center` fills the area below the header and centres the content vertically in it, with the
   * `footer` at the bottom. Content taller than the area scrolls normally. Defaults to `start`.
   */
  contentVerticalAlign?: PublicShellContentAlign;
  /**
   * What `contentVerticalAlign="center"` fills: the viewport (default), or `container`, a parent
   * of definite height such as `GdsViewportFrame`.
   */
  contentFill?: 'viewport' | 'container';
  /**
   * Max content width: a Mantine container size or an explicit pixel width. Defaults to the
   * active theme's content width, or `lg` (`md` when `compact`) when the theme leaves it `auto`.
   */
  maxContentWidth?: number | 'sm' | 'md' | 'lg';
  /**
   * Header variant. Defaults to `compact` when the active theme's header style is `compact`,
   * otherwise `default`, whose height is `--gds-layout-header-height-tall`,
   * never below `--gds-layout-header-min-height`.
   */
  headerVariant?: PublicShellHeaderVariant;
  /**
   * Mobile navigation mode. Defaults to `bottom-tab` when the active theme's phone navigation is
   * `bottom-bar` and `navItems` are set, `drawer` when it is `drawer`, otherwise `sheet`.
   */
  mobileNavigationMode?: PublicShellMobileNavigationMode;
  /** Options applied when `mobileNavigationMode` is `bottom-tab`. */
  bottomTab?: PublicShellBottomTabOptions;
  /**
   * Renders the "Skip to main content" link as the shell's first focusable element; defaults to
   * `true`. Set `false` only when the application renders its own skip link.
   */
  skipLink?: boolean;
  /**
   * Further skip links after "Skip to main content", in this order, for a part that is far down the
   * tab order, such as the message box of a chat. Only the outermost shell renders them.
   */
  skipLinks?: GdsSkipLink[];
  /**
   * `all` also keeps the header, content, footer and phone navigation clear of the left and right
   * safe-area insets. Defaults to `vertical`: top and bottom only.
   */
  safeArea?: GdsSafeArea;
  classNames?: PublicShellClassNames;
}

const navigationActivationSelector = 'a[href], button, [role="menuitem"], [data-gds-nav-close]';

/** The container size behind each content width of a theme; `full` has none. */
const CONTENT_WIDTH_CONTAINER = { auto: 'lg', narrow: 'sm', standard: 'md', wide: 'xl', full: 'xl' } as const;

function isNavigationActivationTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest(navigationActivationSelector));
}

function InlineMobileNavigation({
  mobileNavigation,
  className,
  mode,
}: {
  mobileNavigation: ReactNode;
  className?: string;
  mode: Extract<PublicShellMobileNavigationMode, 'inline-collapse' | 'drawer'>;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const { t } = useGdsTranslation();

  return (
    <Box component="details" hiddenFrom="sm" className={className} ref={detailsRef}>
      <Box
        component="summary"
        aria-label={mode === 'drawer' ? t('gds.publicShell.openNavigationDrawer', "Open site navigation drawer") : t('gds.publicShell.openNavigation', "Open site navigation")}
        style={{
          listStyle: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--gds-space-inline-gap-xtight)',
        }}
      >
        <Burger opened={false} aria-hidden />
        <Text size="sm" fw={600} visibleFrom="sm">
          {t('gds.publicShell.menu', "Menu")}
        </Text>
      </Box>
      <Box
        mt="section-gap-tight"
        p="panel-padding-tight"
        onClickCapture={(event) => {
          if (isNavigationActivationTarget(event.target) && detailsRef.current) {
            detailsRef.current.open = false;
          }
        }}
        style={{
          borderRadius: 'var(--gds-radius-panel)',
          border: '1px solid var(--mantine-color-default-border)',
          background:
            mode === 'drawer'
              ? 'light-dark(var(--mantine-color-white), color-mix(in srgb, var(--mantine-color-dark-7) 92%, black))'
              : 'var(--mantine-color-body)',
        }}
      >
        <Stack gap="stack-gap-tight">{mobileNavigation}</Stack>
      </Box>
    </Box>
  );
}

/**
 * The governed page frame for public-facing surfaces: a Mantine `AppShell` with a
 * branded header, desktop navigation, an actions slot, main content, an optional
 * footer, and one of several mobile-navigation modes (sheet, inline-collapse,
 * drawer, or bottom-tab). Compose page content as its children. In-page jumps stop below the
 * header and above a phone bar.
 */
export function PublicShell({
  brand,
  navItems,
  activeNavId,
  navigation,
  actions,
  footer,
  mobileNavigation,
  hero,
  children,
  headerBordered = true,
  compact = false,
  contentVerticalAlign = 'start',
  contentFill = 'viewport',
  maxContentWidth,
  headerVariant: headerVariantProp,
  mobileNavigationMode: mobileNavigationModeProp,
  bottomTab,
  classNames,
  skipLink,
  skipLinks,
  safeArea = 'vertical',
}: PublicShellProps) {
  const landmark = useGdsShellLandmark({ skipLink, skipLinks, safeArea });
  const sideGutters = safeArea === 'all' ? gdsContainerSidePadding() : undefined;
  const structure = useGdsLayoutStructure();
  const headerVariant = headerVariantProp ?? (structure.headerStyle === 'compact' ? 'compact' : 'default');
  const mobileNavigationMode = mobileNavigationModeProp ?? (
    structure.phoneNavigation === 'bottom-bar' && navItems?.length ? 'bottom-tab'
      : structure.phoneNavigation === 'drawer' ? 'drawer'
        : 'sheet');
  const resolvedNavigation = navigation ?? (navItems ? <PublicNav items={navItems} activeId={activeNavId} /> : null);
  const containerSize = maxContentWidth ?? (compact ? 'md' : 'var(--gds-layout-content-width, var(--container-size-lg))');
  // A full-width band in the hero slot lines its text up with the container below it.
  const bandWidth = typeof maxContentWidth === 'number' ? `${maxContentWidth}px`
    : !maxContentWidth && !compact && structure.contentWidth === 'full' ? '100cqi'
      : `var(--gds-layout-container-width-${maxContentWidth ?? (compact ? 'md' : CONTENT_WIDTH_CONTAINER[structure.contentWidth])})`;
  const { enabled: enlarged } = useGdsAccessibilityMode();
  const scaled = (size: string) => (enlarged ? `calc(${size} * var(--gds-text-scale))` : size);
  const baseHeaderHeight =
    headerVariant === 'compact' ? 'var(--gds-shell-height-header-compact, 64px)'
      : headerVariant === 'branded-quiet' ? 'var(--gds-shell-height-header-branded-quiet, 88px)'
        : 'var(--gds-layout-header-height-tall, 72px)';
  const headerRow = useGdsHeaderContentHeight(enlarged);
  const oneRowHeaderHeight = headerVariant === 'default'
    ? `max(${scaled(baseHeaderHeight)}, var(--gds-layout-header-min-height, 3.25rem))`
    : scaled(baseHeaderHeight);
  const headerHeight = headerRow.height
    ? `max(${oneRowHeaderHeight}, calc(${headerRow.height}px + 2 * var(--gds-space-${headerVariant === 'branded-quiet' ? 'section-gap-tight' : '2xs'})))`
    : oneRowHeaderHeight;
  const mainPadding = headerVariant === 'compact' ? 'section-gap-loose' : 'section-gap-xloose';
  const usesBottomTabNavigation = mobileNavigationMode === 'bottom-tab' && Boolean(navItems?.length);
  const usesInlineMobileNavigation =
    Boolean(mobileNavigation) && mobileNavigationMode !== 'sheet' && mobileNavigationMode !== 'bottom-tab';
  const usesSheetMobileNavigation = Boolean(mobileNavigation) && mobileNavigationMode === 'sheet';

  const centered = contentVerticalAlign === 'center';
  const fillsContainer = centered && contentFill === 'container';
  const headerSize = `calc(${headerHeight} + var(--gds-safe-area-inset-top, 0px))`;
  const footerSize = usesSheetMobileNavigation ? gdsShellFooterHeight(scaled('var(--gds-layout-footer-height, 68px)')) : undefined;
  const belowSm = useMediaQuery(`(max-width: ${gdsBreakpointByAlias.sm})`) === true;
  // A bounded shell scrolls in its container, and a tall header scrolls away with the page.
  useGdsScrollPadding('top', fillsContainer || headerRow.tall ? undefined : headerSize);
  useGdsScrollPadding('bottom', fillsContainer ? undefined
    : footerSize ?? (usesBottomTabNavigation && belowSm ? GDS_BOTTOM_TAB_BAR_SIZE : undefined));
  // `AppShell` writes its offsets to the document root, where an enclosing shell's values win. A
  // bounded shell therefore declares its own on its root element.
  const containerStyle = fillsContainer
    ? {
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100%',
        '--app-shell-padding': '0px',
        '--app-shell-header-height': headerSize,
        '--app-shell-header-offset': headerSize,
        '--app-shell-footer-height': footerSize ?? '0px',
        '--app-shell-footer-offset': footerSize ?? '0px',
      } as CSSProperties
    : undefined;
  // The tab bar shows below `sm` only, and the last block of the main region clears it. Responsive
  // style props are used because a `py` prop overrides a `paddingBottom` in `style`.
  const tabBarClearance = usesBottomTabNavigation
    ? `calc(${scaled(`var(--gds-layout-content-bottom-padding, calc(${BOTTOM_TAB_HEIGHT}px + var(--mantine-spacing-xl)))`)} + env(safe-area-inset-bottom, 0px))`
    : undefined;
  const clearingPadding = (padding: string) => (tabBarClearance ? { base: tabBarClearance, sm: padding } : padding);
  // Centred content without a footer takes the clearance's margin above as well, so that it sits
  // midway between the header and the tab bar.
  const centredTopPadding = centered && !footer && tabBarClearance
    ? { base: `calc(${tabBarClearance} - var(--gds-layout-bottom-bar-height, ${BOTTOM_TAB_HEIGHT}px) - env(safe-area-inset-bottom, 0px))`, sm: mainPadding }
    : mainPadding;

  return landmark.scope(
    <AppShell
      style={containerStyle}
      className={classNames?.root}
      data-gds-page-shell=""
      header={{ height: headerSize }}
      footer={footerSize ? { height: footerSize } : undefined}
      padding={0}
    >
      {landmark.skipLink}
      <AppShell.Header style={{ paddingTop: 'var(--gds-safe-area-inset-top, 0px)', ...(headerRow.tall ? { position: 'absolute' } : undefined) }} withBorder={headerBordered} className={classNames?.header} data-header-variant={headerVariant}>
        <Container className="gds-shell-header-content" size={containerSize} h="100%" py={headerVariant === 'branded-quiet' ? 'section-gap-tight' : 0} style={enlarged ? { ...sideGutters, display: 'flex', flexDirection: 'column', justifyContent: 'center' } : sideGutters}>
          <Group
            ref={headerRow.contentRef}
            h={enlarged ? undefined : '100%'}
            justify="space-between"
            wrap="nowrap"
            gap={headerVariant === 'compact' ? 'inline-gap-tight' : 'inline-gap-loose'}
          >
            <Group wrap="nowrap" gap={headerVariant === 'compact' ? 'inline-gap-xtight' : 'inline-gap-tight'} miw={0} className={classNames?.brand}>
              {usesInlineMobileNavigation ? (
                <InlineMobileNavigation
                  mobileNavigation={mobileNavigation}
                  className={classNames?.mobileNavigation}
                  mode={mobileNavigationMode}
                />
              ) : null}
              <Box miw={0}>{brand}</Box>
            </Group>
            <Group visibleFrom="sm" gap={headerVariant === 'compact' ? 'inline-gap' : 'inline-gap-loose'} className={classNames?.navigation}>
              {resolvedNavigation}
            </Group>
            <Group gap="inline-gap-tight" wrap="nowrap" style={{ flexShrink: 0 }} className={classNames?.actions}>
              {actions}
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      {usesSheetMobileNavigation ? (
        <AppShell.Footer withBorder style={GDS_SHELL_FOOTER_STYLE}>
          <Container size={containerSize} h="100%" style={sideGutters}>
            <Group h="100%" justify="space-around" wrap="nowrap">
              {mobileNavigation}
            </Group>
          </Container>
        </AppShell.Footer>
      ) : null}

      <AppShell.Main
        {...landmark.mainProps}
        {...(centered ? {
          'data-gds-content-align': 'center',
          // The main region already pads for the header and footer, so it only has to be as tall
          // as what it fills.
          style: {
            display: 'flex',
            flexDirection: 'column' as const,
            ...(fillsContainer ? { flex: '1 0 auto', minHeight: 0 } : { minHeight: 'var(--gds-viewport-height, 100dvh)' }),
          },
        } : undefined)}
      >
        {hero ? <div data-gds-shell-hero="" style={{ '--gds-band-content-width': bandWidth } as CSSProperties}>{hero}</div> : null}
        <Container
          size={containerSize}
          pt={centredTopPadding}
          pb={footer ? mainPadding : clearingPadding(mainPadding)}
          className={classNames?.content}
          style={{ ...sideGutters, ...(centered ? { display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: '1 0 auto', width: '100%' } : undefined) }}
        >
          <Stack gap="stack-gap-xloose">{children}</Stack>
        </Container>
        {footer ? (
          <Box component={typeof footer === 'string' ? 'footer' : 'div'} data-gds-shell-footer="" pt="panel-padding-xloose" pb={clearingPadding('panel-padding-xloose')}>
            <Container size={containerSize} style={sideGutters}>
              {typeof footer === 'string' ? (
                <Text size="sm" c="dimmed">
                  {footer}
                </Text>
              ) : (
                footer
              )}
            </Container>
          </Box>
        ) : null}
      </AppShell.Main>

      {usesBottomTabNavigation && navItems ? (
        <BottomTabBar
          items={navItems}
          activeId={activeNavId}
          emphasizedItemId={bottomTab?.emphasizedItemId}
          maxItems={bottomTab?.maxItems}
          onNavItemSelect={bottomTab?.onNavItemSelect}
          className={classNames?.mobileNavigation}
          safeArea={safeArea}
        />
      ) : null}
    </AppShell>
  );
}
