import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { de, he } from './locales';
import { ProviderIdentityButton } from './ProviderIdentityButtons';

describe('ProviderIdentityButton default label (#1116)', () => {
  it('follows the locale, as text and as the name', () => {
    renderWithGds(<ProviderIdentityButton provider="google" description="Work account" />, { locale: 'de', messages: de });
    const button = screen.getByRole('button', { name: 'Weiter mit Google' });
    expect(button).toHaveTextContent('Weiter mit GoogleWork account');
  });

  it('works for a provider that is not registered, in a right-to-left language', () => {
    renderWithGds(<ProviderIdentityButton provider="$&Acme" />, { locale: 'he', messages: he });
    expect(screen.getByRole('button', { name: 'המשך עם $&Acme' })).toBeInTheDocument();
  });

  it('keeps a label and a name of the application', () => {
    renderWithGds(<><ProviderIdentityButton provider="google" label="Mit Google" /><ProviderIdentityButton provider="apple" ariaLabel="Apple öffnen" /></>, { locale: 'de', messages: de });
    expect(screen.getByRole('button', { name: 'Mit Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apple öffnen' })).toHaveTextContent('Weiter mit Apple');
  });
});
