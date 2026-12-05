import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { ReferenceLocaleNotice } from './ReferenceLocaleNotice';

describe('ReferenceLocaleNotice', () => {
  it('keeps the default title and renders only the detail when no link is given', () => {
    renderWithGds(<ReferenceLocaleNotice localeLabel="Deutsch" detail="Shown in English." />);
    expect(screen.getByText('Localization status')).toBeTruthy();
    expect(screen.getByText('Deutsch')).toBeTruthy();
    expect(screen.getByText('Shown in English.')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('renders a given title and link, and passes axe (issue 1057)', async () => {
    const { container } = renderWithGds(
      <ReferenceLocaleNotice
        localeLabel="Deutsch"
        title="Machine translation"
        detail="Translated by machine."
        link={{ href: 'https://example.com/report', label: 'Report a translation error', external: true }}
      />,
    );
    expect(screen.getByText('Machine translation')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Report a translation error/ });
    expect(link.getAttribute('href')).toBe('https://example.com/report');
    expect(link.getAttribute('target')).toBe('_blank');
    await expectNoAxeViolations(container);
  });
});
