'use client';

import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { GdsDocumentTitleProvider } from './GdsDocumentTitle.client';
import { Box, Burger, Container, Divider, Group, NativeSelect, Paper, Stack, Text, Transition, VisuallyHidden } from '@mantine/core';
import type { NativeSelectProps } from '@mantine/core';
import { useGdsAccessibilityMode, useGdsLayoutStructure, useGdsTranslation } from '@sovereignsquad/gds-theme';
import type { GdsContentWidthMode, GdsHeaderAlign } from '@sovereignsquad/gds-theme';
import { useBelowEnlarged } from './enlarged-breakpoint.client';
import { DiscoveryShell } from './DiscoveryShell';
import type { GdsKeyboardOpenBehavior } from './DiscoveryShell';
import { useGdsNavPresentation } from './NavPresentation.client';
import { resolveGdsContentContainerSize } from './content-width';
import type { GdsSkipLink } from './GdsShellLandmark.client';

/** Props for {@link DocsShell}. */
export interface DocsShellProps {
  brand: ReactNode;
  /**
   * Short brand (such as an acronym) shown instead of `brand` below the `sm` breakpoint, where the
   * full brand would be cut off. With it, the header actions get the width a select needs on a phone.
   */
  compactBrand?: ReactNode;
  /** Main navigation shown in the sidebar under a "Primary" heading. */
  primaryNavigation?: ReactNode;
  /** Secondary navigation shown in the sidebar under a "More" heading. */
  secondaryNavigation?: ReactNode;
  /** Contextual text shown next to the brand on wider viewports. */
  headerContext?: ReactNode;
  actions?: ReactNode;
  /** Navigation surfaced on small viewports. */
  mobileNavigation?: ReactNode;
  /** Whether mobile navigation collapses inline under the header or opens in a drawer. Defaults to `'drawer'`. */
  mobileNavigationMode?: 'inline-collapse' | 'drawer';
  /** A fixed bar along the bottom of the viewport (`--gds-layout-footer-height` tall), such as a mobile tab bar. */
  footer?: ReactNode;
  /** Site footer shown after the page content on every page, in the document flow (links, licence, version). */
  pageFooter?: ReactNode;
  /** Site name appended to each `DocsPageShell` title in `document.title` ("Install · Site"). Omit to leave the title alone. */
  documentTitleSuffix?: string;
  children: ReactNode;
  /**
   * Content container width: a width mode (`narrow`, `standard`, `wide`, `full`), a Mantine
   * container size or a number. Defaults to the active theme's layout structure.
   */
  contentWidth?: number | 'sm' | 'md' | 'lg' | 'xl' | GdsContentWidthMode;
  /** Brand position in the header. Defaults to the active theme's layout structure. */
  headerAlign?: GdsHeaderAlign;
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
  /** Passed to `DiscoveryShell`: what happens while an on-screen keyboard is open. */
  keyboardBehavior?: GdsKeyboardOpenBehavior;
}

interface DocsShellSidebarProps {
  primaryNavigation?: ReactNode;
  secondaryNavigation?: ReactNode;
}

/** A single option in a {@link DocsHeaderActionSelect}. */
export interface DocsHeaderActionSelectOption {
  value: string;
  label: string;
}

/** Props for {@link DocsHeaderActionSelect}. */
export interface DocsHeaderActionSelectProps extends Omit<NativeSelectProps, 'data' | 'onChange'> {
  /** Accessible label for the select (rendered as `aria-label`). */
  label: string;
  options: DocsHeaderActionSelectOption[];
  /** Called with the selected option's value. */
  onChange: (value: string) => void;
}

const navigationActivationSelector = 'a[href], button, [role="menuitem"], [data-gds-nav-close]';

function isNavigationActivationTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest(navigationActivationSelector));
}

function DocsShellSidebar({ primaryNavigation, secondaryNavigation }: DocsShellSidebarProps) {
  const { t } = useGdsTranslation();
  const { orientation, rail } = useGdsNavPresentation();
  const horizontal = orientation === 'horizontal';
  const Section = horizontal ? Group : Stack;
  const heading = (label: string) => (horizontal || rail ? (
    <VisuallyHidden data-gds-nav-heading="">{label}</VisuallyHidden>
  ) : (
    <Text size="xs" fw={700} c="dimmed" data-gds-nav-heading="">
      {label}
    </Text>
  ));

  return (
    <Section gap="stack-gap" h={horizontal ? undefined : '100%'} wrap={horizontal ? 'nowrap' : undefined}>
      {primaryNavigation ? (
        <Section gap="stack-gap-xtight" wrap={horizontal ? 'nowrap' : undefined}>
          {heading(t('gds.navigation.primary', 'Primary'))}
          {primaryNavigation}
        </Section>
      ) : null}
      {secondaryNavigation ? (
        <>
          {horizontal ? null : <Divider />}
          <Section gap="stack-gap-xtight" wrap={horizontal ? 'nowrap' : undefined}>
            {heading(t('gds.navigation.more', 'More'))}
            {secondaryNavigation}
          </Section>
        </>
      ) : null}
    </Section>
  );
}

/** Compact, width-clamped native select for the docs header action row (e.g. version/language pickers). */
export function DocsHeaderActionSelect({
  label,
  options,
  value,
  onChange,
  ...props
}: DocsHeaderActionSelectProps) {
  return (
    <NativeSelect
      aria-label={label}
      data={options}
      value={value}
      onChange={(event) => {
        onChange(event.currentTarget.value);
      }}
      size="sm"
      // A header control is a tap target: the md control height (44px), not the sm input's 36px.
      styles={{ input: { minHeight: 'var(--gds-control-height-md)' } }}
      miw={0}
      w={{ base: 'clamp(6rem, 31vw, 8.75rem)', sm: '10rem' }}
      data-gds-docs-shell-action-select
      {...props}
    />
  );
}

/**
 * Documentation app shell built on {@link DiscoveryShell}: a brand/context header
 * with actions, a primary/secondary sidebar, optional inline-collapse or drawer
 * mobile navigation, and a width-constrained content container.
 */
export function DocsShell({
  brand,
  compactBrand,
  primaryNavigation,
  secondaryNavigation,
  headerContext,
  actions,
  mobileNavigation,
  mobileNavigationMode = 'drawer',
  footer,
  pageFooter,
  documentTitleSuffix,
  children,
  contentWidth: contentWidthProp,
  headerAlign: headerAlignProp,
  skipLink,
  skipLinks,
  keyboardBehavior,
}: DocsShellProps) {
  const structure = useGdsLayoutStructure();
  const contentWidth = contentWidthProp ?? structure.contentWidth;
  const centered = (headerAlignProp ?? structure.headerAlign) === 'center';
  // Enlarged, the brand and the actions take a row each once they no longer fit side by side.
  const { enabled: enlarged } = useGdsAccessibilityMode();
  const navigationFolded = useBelowEnlarged('sm');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { t } = useGdsTranslation();
  const inlineNavId = `gds-docs-shell-inline-nav-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const inlineToggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the inline mobile navigation and returns focus to its toggle.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileNavOpen(false);
      inlineToggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  return (
    <DiscoveryShell
      skipLink={skipLink}
      skipLinks={skipLinks}
      keyboardBehavior={keyboardBehavior}
      header={(
        <Box
          data-gds-docs-shell-header
          data-gds-header-align={centered ? 'center' : 'start'}
          h="100%"
          w="100%"
          miw={0}
          style={{
            alignItems: 'center',
            columnGap: 'var(--gds-space-inline-gap-xtight)',
            ...(enlarged ? { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between' } : {
              display: 'grid',
              gridTemplateColumns: centered ? 'minmax(0, 1fr) auto minmax(0, 1fr)' : 'minmax(0, 1fr) auto',
              overflow: 'hidden',
            }),
          }}
        >
          <Group
            data-gds-docs-shell-brand-row
            gap="inline-gap-tight"
            align="center"
            wrap="nowrap"
            miw={0}
            justify={centered ? 'center' : undefined}
            style={enlarged ? undefined : { overflow: 'hidden', gridColumn: centered ? 2 : undefined }}
          >
            {mobileNavigationMode === 'inline-collapse' && mobileNavigation ? (
              <>
                <Burger
                  ref={inlineToggleRef}
                  opened={mobileNavOpen}
                  onClick={() => setMobileNavOpen((value) => !value)}
                  hiddenFrom={navigationFolded ? undefined : 'sm'}
                  size="sm"
                  aria-label={t('gds.navigation.openMobile', 'Open docs navigation')}
                  aria-expanded={mobileNavOpen}
                  aria-controls={inlineNavId}
                />
                <Transition mounted={mobileNavOpen} transition="pop" duration={120}>
                  {(styles) => (
                    <Box style={styles}>
                      <Paper
                        id={inlineNavId}
                        mt="section-gap-xtight"
                        p="card-padding-tight"
                        radius="var(--gds-radius-surface)"
                        withBorder
                        onClickCapture={(event) => {
                          if (isNavigationActivationTarget(event.target)) {
                            setMobileNavOpen(false);
                          }
                        }}
                      >
                        {mobileNavigation}
                      </Paper>
                    </Box>
                  )}
                </Transition>
              </>
            ) : null}
            <Box
              data-gds-docs-shell-brand
              flex="1 1 auto"
              miw={0}
              maw="100%"
              style={{
                display: 'block',
                ...(enlarged ? undefined : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
              }}
            >
              {compactBrand ? (
                <>
                  <Box component="span" hiddenFrom="sm">{compactBrand}</Box>
                  <Box component="span" visibleFrom="sm">{brand}</Box>
                </>
              ) : brand}
            </Box>
            {headerContext ? (
              <Text visibleFrom="sm" size="sm" c="dimmed" lineClamp={1} miw={0} flex="0 1 auto">
                {headerContext}
              </Text>
            ) : null}
          </Group>
          <Group
            data-gds-docs-shell-actions
            gap="inline-gap-xtight"
            wrap="nowrap"
            justify="flex-end"
            miw={0}
            style={enlarged ? undefined : { overflow: 'hidden', gridColumn: centered ? 3 : undefined }}
            maw={enlarged ? '100%' : { base: compactBrand ? '64vw' : '46vw', sm: '40vw' }}
          >
            {actions}
          </Group>
        </Box>
      )}
      sidebar={(
        <DocsShellSidebar
          primaryNavigation={primaryNavigation}
          secondaryNavigation={secondaryNavigation}
        />
      )}
      footer={footer}
      mobileNavigationLabel={t('gds.navigation.openMobile', 'Open docs navigation')}
      hideMobileNavigationToggle={mobileNavigationMode === 'inline-collapse' && Boolean(mobileNavigation)}
    >
      <Container data-gds-docs-shell-content size={resolveGdsContentContainerSize(contentWidth, '100%')} py="section-gap-loose" w="100%">
        {documentTitleSuffix ? (
          <GdsDocumentTitleProvider suffix={documentTitleSuffix}>{children}</GdsDocumentTitleProvider>
        ) : children}
        {pageFooter ? (
          <Box data-gds-docs-shell-page-footer mt="section-gap-xloose">
            {pageFooter}
          </Box>
        ) : null}
      </Container>
    </DiscoveryShell>
  );
}
