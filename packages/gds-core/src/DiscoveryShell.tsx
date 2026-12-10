'use client';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';

import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AppShell as MantineAppShell, Box, Burger, Group, ScrollArea } from '@mantine/core';
import type { MantineBreakpoint, MantineSpacing } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { gdsBreakpointByAlias } from './breakpoints';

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
  /** Sidebar width; defaults to `var(--gds-layout-sidebar-width, 280px)`. */
  sidebarWidth?: number | string;
  /** Header height; defaults to `var(--gds-layout-header-height, 60px)`. */
  headerHeight?: number | string;
  /** Main-content padding; defaults to "md". */
  shellPadding?: MantineSpacing | number;
  /** Breakpoint at which the sidebar collapses into the mobile drawer; defaults to "sm". */
  collapseBreakpoint?: MantineBreakpoint;
  /** Closes the mobile drawer when a nav item is activated; defaults to true. */
  closeMobileNavigationOnItemSelect?: boolean;
}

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
  sidebarWidth = 'var(--gds-layout-sidebar-width, 280px)',
  headerHeight = 'var(--gds-layout-header-height, 60px)',
  shellPadding = 'panel-padding',
  collapseBreakpoint = 'sm',
  closeMobileNavigationOnItemSelect = true,
}: DiscoveryShellProps) {
  const { t } = useGdsTranslation();
  const mobileNavigationLabel = mobileNavigationLabelProp ?? t('gds.discoveryShell.mobileNavigationLabel', "Toggle navigation");
  const desktopNavigationLabel = desktopNavigationLabelProp ?? t('gds.discoveryShell.desktopNavigationLabel', "Toggle sidebar");

  const isMobile = useMediaQuery(`(max-width: ${gdsBreakpointByAlias[collapseBreakpoint as keyof typeof gdsBreakpointByAlias]})`);
  const shellState = useDiscoveryShellState({ defaultSidebarOpen, sidebarStorageKey, onSidebarOpenedChange });
  const opened = sidebarOpened ?? shellState.opened;
  const close = onSidebarOpenedChange ? () => onSidebarOpenedChange(false) : shellState.close;
  const toggle = onSidebarOpenedChange ? () => onSidebarOpenedChange(!opened) : shellState.toggle;
  const navbarId = `gds-discovery-shell-nav-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const scrollOffset = typeof headerHeight === 'number' ? `${headerHeight}px` : headerHeight;

  // Fragment jumps and scrollIntoView stop below the fixed header instead of under it.
  useEffect(() => {
    const rootStyle = document.documentElement.style;
    const previous = rootStyle.getPropertyValue('scroll-padding-top');
    rootStyle.setProperty('scroll-padding-top', `calc(${scrollOffset} + var(--gds-space-xs, 0.5rem))`);
    return () => {
      if (previous) rootStyle.setProperty('scroll-padding-top', previous);
      else rootStyle.removeProperty('scroll-padding-top');
    };
  }, [scrollOffset]);

  // Escape closes the open mobile navigation and returns focus to its toggle.
  useEffect(() => {
    if (!isMobile || !opened) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      mobileToggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobile, opened, close]);

  const openMobileNavbarStyle = isMobile && opened
    ? ({
        '--app-shell-navbar-transform': 'translateX(0)',
        '--app-shell-navbar-transform-rtl': 'translateX(0)',
      } as CSSProperties)
    : undefined;

  return (
    <MantineAppShell
      header={{ height: headerHeight }}
      footer={footer ? { height: 'var(--gds-layout-footer-height, 68px)' } : undefined}
      navbar={{
        width: sidebarWidth,
        breakpoint: collapseBreakpoint,
        collapsed: {
          mobile: !opened,
          desktop: desktopCollapsible ? !opened : false,
        },
      }}
      padding={shellPadding}
    >
      <MantineAppShell.Header>
        <Group h="100%" px="panel-padding" gap="inline-gap-tight" wrap="nowrap">
          {hideMobileNavigationToggle ? null : (
            <Burger
              ref={mobileToggleRef}
              opened={opened}
              onClick={toggle}
              hiddenFrom={collapseBreakpoint}
              size="sm"
              aria-label={mobileNavigationLabel}
              aria-expanded={opened}
              aria-controls={navbarId}
            />
          )}
          {desktopCollapsible ? (
            <Burger
              opened={opened}
              onClick={toggle}
              visibleFrom={collapseBreakpoint}
              size="sm"
              aria-label={desktopNavigationLabel}
              aria-expanded={opened}
              aria-controls={navbarId}
            />
          ) : null}
          <Box style={{ flex: 1, minWidth: 0 }}>
            {header}
          </Box>
        </Group>
      </MantineAppShell.Header>

      <MantineAppShell.Navbar
        id={navbarId}
        p="panel-padding"
        data-gds-mobile-navbar-open={isMobile && opened ? 'true' : undefined}
        style={openMobileNavbarStyle}
        onClickCapture={(event) => {
          if (closeMobileNavigationOnItemSelect && opened && isMobile && isNavigationActivationTarget(event.target)) {
            close();
          }
        }}
      >
        <ScrollArea h="100%" type="auto">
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
            {sidebar}
          </Box>
        </ScrollArea>
      </MantineAppShell.Navbar>

      {footer ? (
        <MantineAppShell.Footer>
          <Group h="100%" px="panel-padding" justify="space-around" wrap="nowrap">
            {footer}
          </Group>
        </MantineAppShell.Footer>
      ) : null}

      <MantineAppShell.Main onClick={() => {
        if (isMobile) {
          close();
        }
      }}
      >
        {children}
      </MantineAppShell.Main>
    </MantineAppShell>
  );
}
