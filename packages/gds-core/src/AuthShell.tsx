'use client';

import type { ReactNode } from 'react';
import { useGdsShellLandmark } from './GdsShellLandmark.client';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Alert, Badge, Box, Card, Container, Group, Stack, Text } from '@mantine/core';
import { GdsDivider } from './GdsDivider';
import { GdsTitle } from './GdsExampleScope.client';
import { gdsClearInset, gdsContainerSidePadding, type GdsSafeArea } from './safe-area';

/** Props for {@link AuthShell}. */
export interface AuthShellProps {
  /** Card heading, rendered at `titleOrder` (an `h1` by default) in `h2` size. Name the flow here; the intent badge is not a sufficient cue on its own. */
  title: string;
  /**
   * Heading level of the title; defaults to 1, so a route that is only the shell has its `h1`.
   * Set it when the shell sits under an existing `h1`. The visual size does not change.
   */
  titleOrder?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Supporting copy under the title. Rendered in a `div`, so block content such as `Text` is allowed. */
  description?: ReactNode;
  /**
   * Auth flow the shell frames; drives the intent badge. Defaults to `'sign-in'`.
   *
   * - sign-in: `'sign-in'`
   * - account creation: `'sign-up'`
   * - linking an identity provider to an existing account: `'account-linking'`
   * - continuing without an account: `'guest-entry'`
   *
   * No intent exists for password recovery, sign-out, verification or access denied, and the badge
   * always renders: it cannot be hidden, and an omitted `intent` shows the sign-in badge. For
   * access denied and an expired session, render `AccessRecoveryPanel` (`forbidden`,
   * `expired-session`) instead. The badge label is the intent id with its first hyphen replaced by
   * a space, and is not translated.
   */
  intent?: 'sign-in' | 'sign-up' | 'account-linking' | 'guest-entry';
  /** Brand mark shown in the header. */
  brand?: ReactNode;
  /** Header-level actions (e.g. a locale switcher). */
  headerActions?: ReactNode;
  /**
   * Footer copy shown below the card. Rendered in a `div`, so block content is allowed. A
   * sign-in/sign-up switch here is a `Button variant="subtle" type="button"` or an `Anchor` with
   * `href`, never an `Anchor` with only `onClick`, which is not keyboard-focusable.
   */
  footer?: ReactNode;
  /** Helper copy shown inside the card, below the form. Rendered in a `div`, so block content is allowed. */
  helper?: ReactNode;
  /** Error banner shown above the form. */
  error?: ReactNode;
  /** Guest-entry action shown in the card's action row. */
  guestAction?: ReactNode;
  /** Support/help action shown in the card's action row. */
  supportAction?: ReactNode;
  /** Social/identity sign-in block; when present a divider separates it from the form. */
  socialAuth?: ReactNode;
  /** Label for the divider between social auth and the form. */
  dividerLabel?: ReactNode;
  /** The form (or other primary content) rendered inside the card. */
  children: ReactNode;
  /**
   * Renders the "Skip to main content" link as the shell's first focusable element; defaults to
   * `true`. Set `false` only when the application renders its own skip link.
   */
  skipLink?: boolean;
  /**
   * Keeps the shell clear of safe-area insets: `vertical` for top and bottom, `all` for every
   * side. Unset, no inset is applied.
   */
  safeArea?: GdsSafeArea;
}

/**
 * Centered authentication scaffold for sign-in/sign-up/linking/guest flows: an
 * optional brand + header actions, a card holding an intent badge, title, error
 * banner, optional social-auth block with divider, the form (`children`), and
 * guest/support actions plus helper and footer copy.
 *
 * The shell renders no `<form>`. Put one in `children` so Enter in a field submits: wire it to
 * `useGdsForm`, give each field an `id` equal to its form field name (the `FormErrorSummary`
 * links target `#<field>`), and give the submit button `type="submit"`, because `SemanticButton`
 * and Mantine `Button` default to `type="button"`. `useGdsForm` keeps the `validate` and
 * `onSubmit` from the render in which its snapshot last changed, so key the form component by any
 * value those callbacks read, such as the sign-in/sign-up mode. A flow with only provider buttons
 * needs no `<form>`; pass them as `socialAuth`. A multi-step flow uses one `<form>` per step. Full
 * example with field errors: COMPONENTS_AND_PATTERNS.md, "AuthShell form composition".
 *
 * @example
 * ```tsx
 * <AuthShell
 *   intent={mode}
 *   title={mode === 'sign-in' ? copy.signInTitle : copy.signUpTitle}
 *   footer={(
 *     <Button variant="subtle" type="button" onClick={toggleMode}>
 *       {mode === 'sign-in' ? copy.toSignUp : copy.toSignIn}
 *     </Button>
 *   )}
 * >
 *   <CredentialsForm key={mode} mode={mode} onSubmit={submitCredentials} />
 * </AuthShell>
 *
 * // Inside CredentialsForm:
 * const form = useGdsForm({ initialValues: { identity: '', password: '' }, validate, onSubmit });
 * const { submitState } = form.snapshot;
 *
 * <form noValidate onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
 *   <GdsFormProvider snapshot={form.snapshot}>
 *     <Stack gap="stack-gap">
 *       <FormErrorSummary />
 *       <TextInput
 *         id="identity"
 *         autoComplete="username"
 *         label={copy.identity}
 *         value={String(form.snapshot.fields.identity?.value ?? '')}
 *         onChange={(event) => form.setFieldValue('identity', event.currentTarget.value)}
 *         onBlur={() => form.touchField('identity')}
 *       />
 *       <PasswordInput
 *         id="password"
 *         autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
 *         label={copy.password}
 *         value={String(form.snapshot.fields.password?.value ?? '')}
 *         onChange={(event) => form.setFieldValue('password', event.currentTarget.value)}
 *         onBlur={() => form.touchField('password')}
 *       />
 *       <SemanticButton
 *         type="submit"
 *         action={mode === 'sign-in' ? 'login' : 'register'}
 *         loading={submitState === 'validating' || submitState === 'submitting'}
 *       />
 *     </Stack>
 *   </GdsFormProvider>
 * </form>
 * ```
 */
export function AuthShell({
  title,
  titleOrder = 1,
  description,
  intent = 'sign-in',
  brand,
  headerActions,
  footer,
  helper,
  error,
  guestAction,
  supportAction,
  socialAuth,
  dividerLabel: dividerLabelProp,
  children,
  skipLink,
  safeArea,
}: AuthShellProps) {
  const landmark = useGdsShellLandmark({ skipLink, safeArea });
  const { t } = useGdsTranslation();
  const dividerLabel = dividerLabelProp ?? t('gds.authShell.dividerLabel', "Or continue with your account");

  const blockPadding = { base: 'section-gap-xloose', md: 'section-gap-2xloose' };
  const clearBlock = (side: 'top' | 'bottom') => ({
    base: gdsClearInset(`var(--gds-space-${blockPadding.base})`, side),
    md: gdsClearInset(`var(--gds-space-${blockPadding.md})`, side),
  });

  return landmark.scope(
    <Box {...(safeArea ? { pt: clearBlock('top'), pb: clearBlock('bottom') } : { py: blockPadding })}>
      {landmark.skipLink}
      <Container {...landmark.mainProps} size="var(--gds-layout-form-max-width, 540px)" style={safeArea === 'all' ? gdsContainerSidePadding() : undefined}>
        <Stack gap="stack-gap-xloose">
          {brand || headerActions ? (
            <Group justify={brand && headerActions ? 'space-between' : 'center'} align="center">
              {brand ? <Box>{brand}</Box> : <Box />}
              {headerActions ? <Group gap="inline-gap-tight">{headerActions}</Group> : null}
            </Group>
          ) : null}
          <Card withBorder padding="card-padding-xloose">
            <Stack gap="stack-gap-loose">
              <Stack gap="stack-gap-xtight" ta="center">
                <Group justify="center">
                  <Badge variant="light" color={intent === 'account-linking' ? 'blue' : intent === 'guest-entry' ? 'gray' : 'teal'}>
                    {intent.replace('-', ' ')}
                  </Badge>
                </Group>
                <GdsTitle order={titleOrder} size="h2">{title}</GdsTitle>
                {description ? (
                  <Text component="div" c="dimmed" size="sm">
                    {description}
                  </Text>
                ) : null}
              </Stack>
              {error ? (
                <Alert color="red" variant="light" role="alert">
                  {error}
                </Alert>
              ) : null}
              {socialAuth ? <Box>{socialAuth}</Box> : null}
              {socialAuth ? <GdsDivider label={dividerLabel} /> : null}
              {children}
              {(guestAction || supportAction) ? (
                <Group justify="center" gap="inline-gap-tight">
                  {guestAction}
                  {supportAction}
                </Group>
              ) : null}
              {helper ? (
                <Text component="div" size="sm" c="dimmed" ta="center">
                  {helper}
                </Text>
              ) : null}
            </Stack>
          </Card>
          {footer ? (
            <Text component="div" size="sm" c="dimmed" ta="center">
              {footer}
            </Text>
          ) : null}
        </Stack>
      </Container>
    </Box>
  );
}
