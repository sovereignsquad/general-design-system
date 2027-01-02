'use client';
import { gdsScaleWithText, useGdsAccessibilityMode, useGdsLayoutStructure, useGdsTranslation } from '@sovereignsquad/gds-theme';
import type { GdsHeaderStyle, GdsNavigationPlacement, GdsPhoneNavigation, GdsSidebarStyle } from '@sovereignsquad/gds-theme';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { GdsNavPresentation } from './NavPresentation.client';
import { AppShell as MantineAppShell, Box, Burger, Group, ScrollArea, rem, useDirection } from '@mantine/core';
import type { MantineBreakpoint, MantineSpacing } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { gdsBreakpointByAlias } from './breakpoints';
import { useEnlargedBreakpoint } from './enlarged-breakpoint.client';
import { GDS_SHELL_FOOTER_STYLE, gdsShellFooterHeight } from './shell-footer';
import { useGdsShellLandmark, type GdsSkipLink } from './GdsShellLandmark.client';
import { gdsClearInset, gdsInset, gdsSidePadding, type GdsSafeArea } from './safe-area';
import { GdsNavPresentationProvider } from './NavPresentation.client';
import { useGdsHeaderContentHeight } from './useGdsHeaderContentHeight.client';
import { useGdsLayoutClass } from './useGdsLayoutClass.client';
import { useGdsScrollPadding } from './useGdsScrollPadding.client';
import { keepGdsPageAtTop, useGdsKeyboardSnapshot } from './useGdsKeyboard.client';

/** Sidebar open/close state plus imperative controls returned by `useDiscoveryShellState`. */
export interface DiscoveryShellState {
  opened: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setOpened: (next: boolean) => void;
}

/** Options for `useDiscoveryShellState`. */
export interface UseDiscoveryShellStateOptions {
  /** Initial open state before any stored value is read; defaults to false. */
  defaultSidebarOpen?: boolean;
  /** localStorage key used to persist and restore the sidebar open state. */
  sidebarStorageKey?: string;
  /** Called whenever the open state changes. */
  onSidebarOpenedChange?: (opened: boolean) => void;
}

/**
 * Manages sidebar open/close state for `DiscoveryShell`, optionally persisting it
 * to `localStorage` under `sidebarStorageKey` and notifying `onSidebarOpenedChange`.
 */
export function useDiscoveryShellState({
  defaultSidebarOpen = false,
  sidebarStorageKey,
  onSidebarOpenedChange,
}: UseDiscoveryShellStateOptions = {}): DiscoveryShellState {
  const [opened, setOpenedState] = useState(defaultSidebarOpen);

  useEffect(() => {
    if (!sidebarStorageKey || typeof window === 'undefined') {
      return;
    }
    const stored = window.localStorage.getItem(sidebarStorageKey);
    if (stored === 'open') {
      setOpenedState(true);
    }
    if (stored === 'closed') {
      setOpenedState(false);
    }
  }, [sidebarStorageKey]);

  const persistAndNotify = (next: boolean) => {
    if (sidebarStorageKey && typeof window !== 'undefined') {
      window.localStorage.setItem(sidebarStorageKey, next ? 'open' : 'closed');
    }
    onSidebarOpenedChange?.(next);
  };

  const setOpened = (next: boolean) => {
    setOpenedState(next);
    persistAndNotify(next);
  };

  const open = () => setOpened(true);
  const close = () => setOpened(false);
  const toggle = () => {
    setOpenedState((current) => {
      const next = !current;
      persistAndNotify(next);
      return next;
    });
  };

  return { opened, open, close, toggle, setOpened };
}

/** Props for `DiscoveryShell`. */
export interface DiscoveryShellProps {
  header?: ReactNode;
  sidebar: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Accessible label for the mobile navigation toggle; defaults to "Toggle navigation". */
  mobileNavigationLabel?: string;
  /** Hides this shell's own mobile navigation burger — for a caller (e.g. `DocsShell` in `inline-collapse` mode) that renders its own mobile toggle instead, so the two don't both render side by side. Defaults to false. */
  hideMobileNavigationToggle?: boolean;
  defaultSidebarOpen?: boolean;
  sidebarStorageKey?: string;
  /** Controlled sidebar open state; when set, the shell defers to the caller instead of its own state. */
  sidebarOpened?: boolean;
  onSidebarOpenedChange?: (opened: boolean) => void;
  /** Keeps the sidebar sticky within the viewport; defaults to true. */
  stickySidebar?: boolean;
  /** Allows collapsing the sidebar on desktop via a burger; defaults to false. */
  desktopCollapsible?: boolean;
  /** Accessible label for the desktop sidebar toggle; defaults to "Toggle sidebar". */
  desktopNavigationLabel?: string;
  /**
   * Sidebar width; defaults to `var(--gds-layout-sidebar-width, 280px)`, or
   * `var(--gds-layout-rail-width, 72px)` when the sidebar style is `rail`.
   */
  sidebarWidth?: number | string;
  /**
   * Header height; defaults to `var(--gds-layout-header-height, 60px)`, or
   * `var(--gds-layout-header-height-tall, 72px)` when the header style is `tall`, and the default
   * is never below `var(--gds-layout-header-min-height, 3.25rem)`. A value given here is used as is.
   * In accessibility mode the height follows the text size, and the header grows when its content
   * wraps onto more rows. Taller than a third of the screen, it scrolls away with the page.
   */
  headerHeight?: number | string;
  /** Main-content padding; defaults to "md". */
  shellPadding?: MantineSpacing | number;
  /** Breakpoint at which the sidebar collapses into the mobile drawer; defaults to "sm". */
  collapseBreakpoint?: MantineBreakpoint;
  /** Closes the mobile drawer when a nav item is activated; defaults to true. */
  closeMobileNavigationOnItemSelect?: boolean;
  /**
   * Where the sidebar sits at desktop width. Defaults to the active theme's layout structure.
   *
   * `adaptive` places it by layout class (`gdsLayoutClassQuery`): a bottom bar on a phone held
   * upright, an icon rail at the side on a phone held sideways or a tablet held upright, and a side
   * bar with labels above that. One navigation moves between the three in CSS, so it is right from
   * the first paint and keeps its state and focus when the device turns. It replaces `sidebarStyle`,
   * `phoneNavigation`, `collapseBreakpoint`, `desktopCollapsible` and the toggles. `safeArea` then
   * defaults to `all`, `sidebarWidth` to `--gds-layout-side-rail-width`, and `footer`, when set, takes
   * the place of the navigation in the bottom bar and is not shown in the wider classes.
   */
  navigation?: GdsNavigationPlacement | 'adaptive';
  /** How the sidebar renders at desktop width. Defaults to the active theme's layout structure. */
  sidebarStyle?: GdsSidebarStyle;
  /** Header height style when `headerHeight` is not set. Defaults to the active theme's layout structure. */
  headerStyle?: GdsHeaderStyle;
  /**
   * Phone-width navigation. `bottom-bar` renders the navigation in a bar fixed to the bottom edge,
   * raised by the safe-area inset, in place of the drawer and its toggle; `footer`, when set,
   * fills that bar instead, and is not rendered at wider widths. `drawer` and `auto` open the
   * navigation from the header toggle and render `footer` at every width. Defaults to the active
   * theme's layout structure.
   */
  phoneNavigation?: GdsPhoneNavigation;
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
   * `all` also keeps the header, navigation, content and footer clear of the left and right
   * safe-area insets. Defaults to `vertical`: top and bottom only.
   */
  safeArea?: GdsSafeArea;
  /**
   * What the shell does while a touch device's on-screen keyboard is open. `hide-bottom-bar` hides
   * the bottom bar or footer. `fit` also keeps the header inside the visible area, scrolls the
   * focused field into it, and on a phone held sideways hides the header and top navigation. A part
   * that holds the focused field is never hidden. Defaults to `none`, or to `fit` with
   * `contentLayout="anchored"`.
   */
  keyboardBehavior?: GdsKeyboardOpenBehavior;
  /**
   * `anchored` gives the content exactly the height between the header and the bottom bar or
   * footer, so that the page does not scroll: a `GdsAnchoredLayout` in it fills that height, and
   * anything else scrolls inside it. With `fit`, the content ends on the phone keyboard. Defaults
   * to `page`: the content is as tall as it is and the page scrolls.
   */
  contentLayout?: GdsShellContentLayout;
}

/** See `DiscoveryShellProps.contentLayout`. */
export type GdsShellContentLayout = 'page' | 'anchored';

/** See `DiscoveryShellProps.keyboardBehavior`. */
export type GdsKeyboardOpenBehavior = 'none' | 'hide-bottom-bar' | 'fit';

/** Keeps a focus ring at the edge of the shell's scroll areas from being cut off. */
const FOCUS_RING_ROOM = 'max(0px, var(--gds-focus-ring-width, 2px) + var(--gds-focus-ring-offset, 2px))';
// No tab stop of their own: the links inside are the stops. Safari gives a tapped link's focus to the
// nearest focusable box around it, which would then draw a clipped focus ring.
const NAVIGATION_VIEWPORT = {};

const HORIZONTAL_NAV: GdsNavPresentation = { orientation: 'horizontal', rail: false };
const ADAPTIVE_NAV: GdsNavPresentation = { orientation: 'vertical', rail: false, adaptive: true };

const navigationActivationSelector = 'a[href], button, [role="menuitem"], [data-gds-nav-close]';

function isNavigationActivationTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest(navigationActivationSelector));
}

/**
 * DiscoveryShell is the canonical sidebar-first application shell for GDS.
 * It owns the responsive header, sidebar, and main-content layout contract.
 */
export function DiscoveryShell({
  header,
  sidebar,
  footer,
  children,
  mobileNavigationLabel: mobileNavigationLabelProp,
  hideMobileNavigationToggle = false,
  defaultSidebarOpen = false,
  sidebarStorageKey,
  sidebarOpened,
  onSidebarOpenedChange,
  stickySidebar = true,
  desktopCollapsible = false,
  desktopNavigationLabel: desktopNavigationLabelProp,
  sidebarWidth: sidebarWidthProp,
  headerHeight: headerHeightProp,
  shellPadding = 'panel-padding',
  collapseBreakpoint = 'sm',
  closeMobileNavigationOnItemSelect = true,
  navigation,
  sidebarStyle: sidebarStyleProp,
  headerStyle: headerStyleProp,
  phoneNavigation: phoneNavigationProp,
  skipLink,
  skipLinks,
  safeArea: safeAreaProp,
  keyboardBehavior: keyboardBehaviorProp,
  contentLayout = 'page',
}: DiscoveryShellProps) {
  const anchored = contentLayout === 'anchored';
  const keyboardBehavior = keyboardBehaviorProp ?? (anchored ? 'fit' : 'none');
  const structure = useGdsLayoutStructure();
  const placement = navigation ?? structure.navigation;
  const adaptive = placement === 'adaptive';
  const layoutClass = useGdsLayoutClass();
  const safeArea = safeAreaProp ?? (adaptive ? 'all' : 'vertical');
  const landmark = useGdsShellLandmark({ skipLink, skipLinks, safeArea });
  const { dir } = useDirection();
  const allSides = safeArea === 'all';
  const sidebarStyle = sidebarStyleProp ?? structure.sidebarStyle;
  const headerStyle = headerStyleProp ?? structure.headerStyle;
  const phoneNavigation = phoneNavigationProp ?? structure.phoneNavigation;
  const drawerAtEveryWidth = placement === 'drawer';
  const atEnd = placement === 'sidebar-end';
  // Pixel sizes do not follow the root font size, so the shell scales them with the text.
  const { enabled: enlarged } = useGdsAccessibilityMode();
  const scaled = <T extends number | string>(size: T) => (enlarged ? gdsScaleWithText(size) : size);
  const baseSidebarWidth = sidebarWidthProp ?? (sidebarStyle === 'rail'
    ? 'var(--gds-layout-rail-width, 72px)'
    : 'var(--gds-layout-sidebar-width, 280px)');
  // The enlarged sidebar leaves at least half the viewport to the content.
  const scaledSidebarWidth = scaled(baseSidebarWidth);
  const sidebarWidth = enlarged
    ? `min(${typeof scaledSidebarWidth === 'number' ? `${scaledSidebarWidth}px` : scaledSidebarWidth}, 50%)`
    : baseSidebarWidth;
  // The floor wraps the scaled default: a rem value inside it would stop the scaling.
  const baseHeaderHeight = headerHeightProp !== undefined
    ? scaled(headerHeightProp)
    : `max(${scaled(headerStyle === 'tall'
      ? 'var(--gds-layout-header-height-tall, 72px)'
      : 'var(--gds-layout-header-height, 60px)')}, var(--gds-layout-header-min-height, 3.25rem))`;
  const headerContent = useGdsHeaderContentHeight(enlarged);
  const { t } = useGdsTranslation();
  const mobileNavigationLabel = mobileNavigationLabelProp ?? t('gds.discoveryShell.mobileNavigationLabel', "Toggle navigation");
  const desktopNavigationLabel = desktopNavigationLabelProp ?? t('gds.discoveryShell.desktopNavigationLabel', "Toggle sidebar");

  // Enlarged, the sidebar needs more room before it can stand beside the content.
  const enlargedCollapse = useEnlargedBreakpoint(collapseBreakpoint);
  const belowCollapse = useMediaQuery(`(max-width: ${enlargedCollapse ? `${enlargedCollapse}px` : gdsBreakpointByAlias[collapseBreakpoint as keyof typeof gdsBreakpointByAlias]})`);
  // The stylesheet moves an adaptive navigation; it is never the drawer.
  const isMobile = adaptive ? false : belowCollapse;
  const shellState = useDiscoveryShellState({ defaultSidebarOpen, sidebarStorageKey, onSidebarOpenedChange });
  const opened = sidebarOpened ?? shellState.opened;
  const close = onSidebarOpenedChange ? () => onSidebarOpenedChange(false) : shellState.close;
  const toggle = onSidebarOpenedChange ? () => onSidebarOpenedChange(!opened) : shellState.toggle;
  const atTop = placement === 'top' && !isMobile;
  const verticalNav = useMemo(() => ({ orientation: 'vertical' as const, rail: sidebarStyle === 'rail' && !isMobile }), [sidebarStyle, isMobile]);
  // At phone width a `bottom-bar` theme puts the navigation in the bottom bar, not the drawer.
  const bottomBar = adaptive ? layoutClass === 'stack' : phoneNavigation === 'bottom-bar' && isMobile === true;
  // `hidden` closes the desktop column until the header toggle opens it, like `desktopCollapsible`.
  const collapsibleAtDesktop = !adaptive && (desktopCollapsible || sidebarStyle === 'hidden');
  const overlaysContent = (isMobile && !bottomBar) || drawerAtEveryWidth;
  // A tall header leaves too little of the screen to the page and to the open navigation: it
  // scrolls away with the page, and shows its toggle only while the navigation is open. A toggle
  // of the app's own is part of the header content, which then stays whole.
  const ownToggleShown = (!hideMobileNavigationToggle && !bottomBar) || (drawerAtEveryWidth && hideMobileNavigationToggle && !isMobile);
  const navigationOverContent = overlaysContent && opened;
  const headerToggleOnly = headerContent.tall && navigationOverContent && ownToggleShown;
  const headerReleased = headerContent.tall && !navigationOverContent && !anchored;
  // A sidebar beside the content goes with the header, at the height of the whole screen.
  const navigationReleased = headerReleased && !overlaysContent;
  const headerHeight = headerContent.height && !headerToggleOnly
    ? `max(${typeof baseHeaderHeight === 'number' ? rem(baseHeaderHeight) : baseHeaderHeight}, ${headerContent.height}px)`
    : baseHeaderHeight;
  const footerAtThisWidth = bottomBar || (!adaptive && Boolean(footer) && phoneNavigation !== 'bottom-bar');
  const navbarId = `gds-discovery-shell-nav-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const keyboard = useGdsKeyboardSnapshot(keyboardBehavior !== 'none');
  const fit = keyboardBehavior === 'fit' && keyboard.open;
  const headerRef = useRef<HTMLElement>(null);
  // The part at the bottom edge: the footer, or an adaptive navigation.
  const footerRef = useRef<HTMLElement | null>(null);
  // The navbar's element type differs between Mantine majors; a callback fits both.
  const navigationBarRef = useCallback((node: HTMLElement | null) => {
    footerRef.current = node;
  }, []);
  const topNavigationRef = useRef<HTMLDivElement>(null);
  const holdsField = (part: HTMLElement | null) => Boolean(keyboard.field && part?.contains(keyboard.field));
  const shortFit = fit && keyboard.shortLandscape;
  const headerHidden = shortFit && !holdsField(headerRef.current);
  const topNavigationHidden = shortFit && !holdsField(topNavigationRef.current);
  const footerHidden = keyboard.open && !holdsField(footerRef.current);
  // The top safe-area inset is added above the header's content.
  const insetHeaderHeight = `calc(${typeof headerHeight === 'number' ? rem(headerHeight) : headerHeight} + var(--gds-safe-area-inset-top, 0px))`;
  const headerOffset = headerHidden ? '0px' : insetHeaderHeight;
  const heldHeaderOffset = headerReleased ? '0px' : headerOffset;
  const scrollOffset = fit ? `calc(${keyboard.visibleTop}px + ${heldHeaderOffset})` : heldHeaderOffset;
  const keyboardInset = fit ? keyboard.inset : 0;
  const bottomBarHeight = scaled('var(--gds-layout-bottom-bar-height, 64px)');
  const footerBarHeight = bottomBar ? bottomBarHeight : scaled('var(--gds-layout-footer-height, 68px)');
  // Above the keyboard there is no home indicator to clear.
  const footerHeight = fit ? footerBarHeight : gdsShellFooterHeight(footerBarHeight);

  useGdsScrollPadding('top', scrollOffset);
  // The bottom bar or footer, and the keyboard.
  const footerShown = footerAtThisWidth && !footerHidden;
  useGdsScrollPadding('bottom', [footerShown ? footerHeight : '', keyboardInset ? `${keyboardInset}px` : ''].filter(Boolean).join(' + ') || undefined);

  // Declared after the scroll paddings, which it relies on. The visible top is left out: scrolling
  // moves it, and must not be pulled back to the field.
  useEffect(() => {
    if (!fit) return;
    keyboard.field?.scrollIntoView?.({ block: 'nearest' });
  }, [fit, keyboard.field, keyboard.visibleHeight, headerHidden]);

  // An anchored page has nothing to scroll to, though iOS can leave it scrolled: after the keyboard
  // closes, and when the app comes back from the background.
  useEffect(() => {
    if (!anchored || keyboard.open) return undefined;
    return keepGdsPageAtTop();
  }, [anchored, keyboard.open]);

  // Escape closes the open mobile navigation and returns focus to its toggle.
  useEffect(() => {
    if (!overlaysContent || !opened) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      mobileToggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [overlaysContent, opened, close]);

  const openMobileNavbarStyle = isMobile && opened
    ? ({
        [atEnd ? '--app-shell-aside-transform' : '--app-shell-navbar-transform']: 'translateX(0)',
        [atEnd ? '--app-shell-aside-transform-rtl' : '--app-shell-navbar-transform-rtl']: 'translateX(0)',
      } as CSSProperties)
    : undefined;
  // The side navigation covers one screen edge, so it widens by the part of that edge's inset
  // that its own padding does not absorb. As a phone drawer it covers both edges.
  const navigationSide = (dir === 'rtl') === atEnd ? 'left' : 'right';
  const gutter = 'var(--gds-space-panel-padding)';
  const sideGutters = allSides ? gdsSidePadding(gutter) : undefined;
  const navigationPadding = allSides
    ? {
        ...(isMobile ? gdsSidePadding(gutter) : navigationSide === 'left'
          ? { pl: gdsClearInset(gutter, 'left') }
          : { pr: gdsClearInset(gutter, 'right') }),
        ...(footerAtThisWidth ? undefined : { pb: gdsClearInset(gutter, 'bottom') }),
      }
    : undefined;
  // Mantine names the offsets by inline start and end; the insets are physical.
  const mainBottom = 'calc(var(--app-shell-footer-offset, 0rem) + var(--app-shell-padding))';
  const sidePadding = allSides
    ? {
        paddingInlineStart: gdsClearInset('calc(var(--app-shell-navbar-offset, 0rem) + var(--app-shell-padding))', dir === 'rtl' ? 'right' : 'left'),
        paddingInlineEnd: gdsClearInset('calc(var(--app-shell-aside-offset, 0rem) + var(--app-shell-padding))', dir === 'rtl' ? 'left' : 'right'),
        paddingBottom: gdsClearInset(mainBottom, 'bottom'),
      }
    : undefined;
  // Room to scroll the end of the page above the keyboard. Mantine's padding transition would add it
  // after the field is scrolled into view.
  const pagePadding = keyboardInset
    ? { ...sidePadding, transition: 'none', paddingBottom: `calc(${mainBottom} + ${keyboardInset}px)` }
    : sidePadding;
  // The screen less the shell's own offsets, fixed like the header and the bottom bar: iOS can leave
  // the page scrolled after the keyboard, which would move content in the flow of the page. With the
  // keyboard open the visible part of the viewport has no layout unit, so it is measured.
  const anchoredStyle: CSSProperties = {
    ...sidePadding,
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    minHeight: 0,
    overflow: 'clip',
    ...(fit ? {
      top: keyboard.visibleTop,
      bottom: 'auto',
      height: keyboard.visibleHeight,
      // A little room for the focus ring of a field on the keyboard.
      paddingBottom: footerShown ? footerHeight : 'var(--gds-space-stack-gap-xtight)',
    } : undefined),
  };
  const mainStyle = anchored ? anchoredStyle : pagePadding;
  const navigationConfig = {
    width: allSides
      ? `calc(${typeof sidebarWidth === 'number' ? rem(sidebarWidth) : sidebarWidth} + max(0px, ${gdsInset(navigationSide)} - ${gutter}))`
      : sidebarWidth,
    breakpoint: enlargedCollapse ?? collapseBreakpoint,
    collapsed: {
      mobile: !opened,
      desktop: collapsibleAtDesktop || drawerAtEveryWidth ? !opened : false,
    },
  };
  const ownNavigation = !adaptive && !atTop && !bottomBar;
  const adaptiveStyle = adaptive && sidebarWidthProp !== undefined
    ? ({ '--adaptive-sidebar-width': typeof sidebarWidthProp === 'number' ? rem(sidebarWidthProp) : sidebarWidthProp } as CSSProperties)
    : undefined;
  const NavigationRegion = atEnd ? MantineAppShell.Aside : MantineAppShell.Navbar;

  return landmark.scope(
    <MantineAppShell
      header={{ height: insetHeaderHeight, collapsed: headerHidden }}
      footer={footerAtThisWidth && !adaptive ? { height: footerHeight, collapsed: footerHidden } : undefined}
      navbar={ownNavigation && !atEnd ? navigationConfig : undefined}
      aside={ownNavigation && atEnd ? navigationConfig : undefined}
      padding={shellPadding}
      data-gds-page-shell=""
      data-gds-navigation={placement}
      data-gds-sidebar-style={isMobile || adaptive ? undefined : sidebarStyle}
      data-gds-header-style={headerStyle}
      data-gds-phone-navigation={adaptive ? undefined : phoneNavigation}
      data-gds-bar-hidden={adaptive && footerHidden ? '' : undefined}
      data-gds-bar={adaptive ? (footer ? 'footer' : 'navigation') : undefined}
      style={adaptiveStyle}
    >
      {landmark.skipLink}
      <MantineAppShell.Header
        ref={headerRef}
        style={{
          paddingTop: 'var(--gds-safe-area-inset-top, 0px)',
          // A keyboard can push the layout viewport up; the header follows the visible top.
          ...(fit && !headerReleased ? { top: keyboard.visibleTop } : undefined),
          ...(headerReleased ? { position: 'absolute' } : undefined),
          ...(headerHidden ? { visibility: 'hidden' } : undefined),
        }}
      >
        <Group h="100%" px="panel-padding" gap="inline-gap-tight" wrap="nowrap" align={headerReleased ? 'flex-start' : 'center'} {...sideGutters}>
          {hideMobileNavigationToggle || bottomBar || adaptive || (enlargedCollapse && !isMobile && !drawerAtEveryWidth) ? null : (
            <Burger
              ref={mobileToggleRef}
              opened={opened}
              onClick={toggle}
              hiddenFrom={drawerAtEveryWidth || enlargedCollapse ? undefined : collapseBreakpoint}
              size="sm"
              aria-label={mobileNavigationLabel}
              aria-expanded={opened}
              aria-controls={navbarId}
            />
          )}
          {(drawerAtEveryWidth ? hideMobileNavigationToggle : collapsibleAtDesktop && !atTop) && !(enlargedCollapse && isMobile) ? (
            <Burger
              opened={opened}
              onClick={toggle}
              visibleFrom={enlargedCollapse ? undefined : collapseBreakpoint}
              size="sm"
              aria-label={desktopNavigationLabel}
              aria-expanded={opened}
              aria-controls={navbarId}
            />
          ) : null}
          <Box
            ref={headerContent.contentRef}
            className="gds-shell-header-content"
            style={{ flex: 1, minWidth: 0, ...(enlarged ? { padding: FOCUS_RING_ROOM, margin: `0 calc(-1 * ${FOCUS_RING_ROOM})` } : undefined), ...(headerToggleOnly ? { visibility: 'hidden' } : undefined) }}
          >
            {header}
          </Box>
        </Group>
      </MantineAppShell.Header>

      {adaptive ? (
        <MantineAppShell.Navbar
          id={navbarId}
          ref={footer ? undefined : navigationBarRef}
          data-gds-adaptive-nav=""
          style={navigationReleased && layoutClass !== 'stack' ? { position: 'absolute', height: '100dvh' } : undefined}
        >
          <Box data-gds-adaptive-items="">
            <GdsNavPresentationProvider value={ADAPTIVE_NAV}>{sidebar}</GdsNavPresentationProvider>
          </Box>
        </MantineAppShell.Navbar>
      ) : null}
      {adaptive && footer ? (
        <MantineAppShell.Footer ref={footerRef} data-gds-adaptive-footer="">
          {footer}
        </MantineAppShell.Footer>
      ) : null}

      {!ownNavigation ? null : (
      <NavigationRegion
        id={navbarId}
        p="panel-padding"
        data-gds-mobile-navbar-open={isMobile && opened ? 'true' : undefined}
        {...navigationPadding}
        style={navigationReleased ? { position: 'absolute', height: '100dvh' } : openMobileNavbarStyle}
        onClickCapture={(event) => {
          if (closeMobileNavigationOnItemSelect && opened && overlaysContent && isNavigationActivationTarget(event.target)) {
            close();
          }
        }}
      >
        <ScrollArea h="100%" type="auto" viewportProps={NAVIGATION_VIEWPORT}>
          <Box
            h="100%"
            style={
              stickySidebar
                ? {
                    display: 'flex',
                    flexDirection: 'column',
                  }
                : undefined
            }
          >
            <GdsNavPresentationProvider value={verticalNav}>{sidebar}</GdsNavPresentationProvider>
          </Box>
        </ScrollArea>
      </NavigationRegion>
      )}

      {footerAtThisWidth && !adaptive ? (
        <MantineAppShell.Footer
          data-gds-bottom-bar={bottomBar ? '' : undefined}
          ref={footerRef}
          style={{
            ...GDS_SHELL_FOOTER_STYLE,
            ...(fit ? { bottom: keyboard.inset, paddingBottom: 0 } : undefined),
            ...(footerHidden ? { visibility: 'hidden' } : undefined),
          }}
        >
          {bottomBar && !footer ? (
            <ScrollArea id={navbarId} h="100%" type="auto" viewportProps={NAVIGATION_VIEWPORT} scrollbars="x" px="panel-padding" {...sideGutters} data-gds-nav-orientation="horizontal">
              <Group h={bottomBarHeight} wrap="nowrap">
                <GdsNavPresentationProvider value={HORIZONTAL_NAV}>{sidebar}</GdsNavPresentationProvider>
              </Group>
            </ScrollArea>
          ) : (
            <Group h="100%" px="panel-padding" justify="space-around" wrap="nowrap" {...sideGutters}>
              {footer}
            </Group>
          )}
        </MantineAppShell.Footer>
      ) : null}

      <MantineAppShell.Main {...landmark.mainProps} style={mainStyle} data-gds-shell-main="" data-gds-content-layout={contentLayout} onClick={() => {
        if (overlaysContent) {
          close();
        }
      }}
      >
        {atTop ? (
          <ScrollArea
            ref={topNavigationRef}
            id={navbarId}
            display={topNavigationHidden ? 'none' : undefined}
            type="auto" viewportProps={NAVIGATION_VIEWPORT}
            scrollbars="x"
            mb="section-gap-tight"
            style={anchored ? { flex: 'none' } : undefined}
            data-gds-top-navigation=""
            data-gds-nav-orientation="horizontal"
          >
            <GdsNavPresentationProvider value={HORIZONTAL_NAV}>{sidebar}</GdsNavPresentationProvider>
          </ScrollArea>
        ) : null}
        {anchored ? (
          // Positioned, so that absolutely placed content scrolls with it instead of lengthening the page.
          <Box data-gds-anchored-content="" style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 0%', minHeight: 0, overflowY: 'auto', padding: FOCUS_RING_ROOM, margin: `calc(-1 * ${FOCUS_RING_ROOM})` }}>
            {children}
          </Box>
        ) : children}
      </MantineAppShell.Main>
    </MantineAppShell>
  );
}
