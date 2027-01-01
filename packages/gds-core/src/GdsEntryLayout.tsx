import type { CSSProperties, ReactNode } from 'react';
import { Box, Stack, rem } from '@mantine/core';
import type { GdsSafeArea } from './safe-area';

/** Props for {@link GdsEntryLayout}. */
export interface GdsEntryLayoutProps {
  /** The form, or the step of a multi-step flow such as `GdsWizardStepper`. */
  children: ReactNode;
  /** What the form is for, with the heading of the page. It comes before the form in reading and focus order. */
  explanation: ReactNode;
  /**
   * `screen` is at least as high as the screen, for a page of its own. `parent` fills its parent, such
   * as `DiscoveryShell contentLayout="anchored"` with `shellPadding={0}`. Defaults to `screen`.
   */
  height?: 'screen' | 'parent';
  /** Places both columns at the top or in the middle while they are side by side. Defaults to `center`. */
  contentVerticalAlign?: 'start' | 'center';
  /** Max width of the form: a container size or a pixel width. Defaults to the theme's form width. */
  maxContentWidth?: number | 'xs' | 'sm' | 'md' | 'lg';
  /** Root element; `main` for a page of its own without a shell around it. Defaults to `div`. */
  component?: 'div' | 'main';
  /** Keeps the content clear of safe-area insets: `vertical` for top and bottom, `all` for every side. */
  safeArea?: GdsSafeArea;
}

/**
 * A page that asks for something: an explanation beside its form on `split` and `full`
 * (`gdsLayoutClassQuery`), and above it on `stack` or where enlarged text leaves no room. Both columns
 * reach the edges of the screen. Beside a form that is taller than the screen, the explanation stays
 * in view. `AuthShell explanation` uses it for sign-in.
 *
 * Requires `@sovereignsquad/gds-theme/styles.css`.
 *
 * @example
 * <GdsEntryLayout
 *   component="main"
 *   safeArea="all"
 *   explanation={<><PageTitle>Your plan</PageTitle><BodyText>Three short questions.</BodyText></>}
 * >
 *   <GdsWizardStepper steps={steps} activeStep={step} onStepChange={setStep} titleOrder={2}>{fields}</GdsWizardStepper>
 * </GdsEntryLayout>
 */
export function GdsEntryLayout({ children, explanation, height = 'screen', contentVerticalAlign = 'center', maxContentWidth, component = 'div', safeArea }: GdsEntryLayoutProps) {
  const formWidth = typeof maxContentWidth === 'number' ? rem(maxContentWidth) : maxContentWidth && `var(--gds-layout-container-width-${maxContentWidth})`;
  return (
    <Box
      component={component as 'div'}
      data-gds-entry={height}
      data-gds-entry-align={contentVerticalAlign}
      data-gds-safe-area={safeArea}
      style={formWidth ? { '--entry-form-width': formWidth } as CSSProperties : undefined}
    >
      <Box data-gds-entry-parts="">
        <Box data-gds-entry-part="explanation">
          <Box data-gds-entry-body="">
            <Stack gap="stack-gap">{explanation}</Stack>
          </Box>
        </Box>
        <Box data-gds-entry-part="form">
          <Box data-gds-entry-body="">
            <Stack gap="stack-gap">{children}</Stack>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
