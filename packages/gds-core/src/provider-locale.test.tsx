import { GdsProvider, resetGdsDevWarnings, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { de } from './locales/de';
import './locales/lazy/de';

function Save() {
  return <output>{useGdsTranslation().t('gds.action.save', 'Save')}</output>;
}

describe('GdsProvider locale (#1326)', () => {
  beforeEach(() => {
    resetGdsDevWarnings();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(['de', 'de-AT'])('takes the texts of an imported locale entry for %s', (locale) => {
    render(<GdsProvider locale={locale}><Save /></GdsProvider>);
    expect(screen.getByRole('status')).toHaveTextContent(de['gds.action.save']);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("lets the app's own messages win", () => {
    render(<GdsProvider locale="de" messages={{ 'gds.action.save': 'Sichern' }}><Save /></GdsProvider>);
    expect(screen.getByRole('status')).toHaveTextContent('Sichern');
  });

  it('names the missing import when a locale has no messages', () => {
    render(<GdsProvider locale="fr"><Save /></GdsProvider>);
    expect(screen.getByRole('status')).toHaveTextContent('Save');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('gds-core/locales/lazy/fr'));
  });
});
