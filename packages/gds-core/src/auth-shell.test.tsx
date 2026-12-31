import { screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { AuthShell } from './AuthShell';
import { getGdsMessages } from './locales';

const INTENTS = { 'sign-in': 'signIn', 'sign-up': 'signUp', 'account-linking': 'accountLinking', 'guest-entry': 'guestEntry' } as const;

describe('AuthShell badge and card (#1326)', () => {
  it.each(Object.entries(INTENTS))('names the %s intent in the reader\'s language', (intent, key) => {
    const messages = getGdsMessages('de');
    renderWithGds(<AuthShell title="T" intent={intent as keyof typeof INTENTS}>x</AuthShell>, { locale: 'de', messages });
    expect(screen.getByText(messages[`gds.authShell.intent.${key}`])).toBeInTheDocument();
    expect(screen.queryByText(intent.replace('-', ' '))).toBeNull();
  });

  it('leaves the badge out on request', () => {
    renderWithGds(<AuthShell title="Reset your password" intentBadge={false}>x</AuthShell>);
    expect(screen.queryByText('Sign in')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reset your password');
  });

  it('centres and sizes the card only when asked', () => {
    const html = (props: object) => renderToString(<MantineProvider><AuthShell title="T" {...props}>x</AuthShell></MantineProvider>);
    expect(html({})).toContain('var(--gds-layout-form-max-width, 540px)');
    expect(html({})).not.toContain('data-gds-content-align');
    const set = html({ contentVerticalAlign: 'center', maxContentWidth: 400 });
    expect(set).toContain('data-gds-content-align="center"');
    expect(set).toContain('min-height:var(--gds-viewport-height, 100dvh)');
    expect(set).toContain('calc(25rem * var(--mantine-scale))');
  });
});
