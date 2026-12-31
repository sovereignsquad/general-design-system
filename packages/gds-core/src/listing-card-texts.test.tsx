import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { ListingCard } from './ListingCard';
import { gdsLocales, type GdsLocale } from './locales';

describe('ListingCard texts and price (#1326)', () => {
  it.each(Object.keys(gdsLocales) as GdsLocale[])('says how to flip the card in %s', (locale) => {
    const messages = gdsLocales[locale];
    renderWithGds(
      <ListingCard title="$& Atlas" interactiveMode="flip" revealContent={<p>Back</p>} />,
      { locale, messages },
    );
    expect(screen.getByText(messages['gds.listingCard.revealHint'])).toBeInTheDocument();
    expect(messages['gds.listingCard.toggleDetails']).toContain('{title}');
    const card = screen.getByRole('button', { name: messages['gds.listingCard.toggleDetails'].replace('{title}', () => '$& Atlas') });
    fireEvent.click(card);
    expect(screen.getByText('Back')).toBeInTheDocument();
  });

  it('gives the price the width of its text before the actions share the row', () => {
    const { container } = renderWithGds(<ListingCard title="Atlas" price="1 290 000 Ft" primaryAction={<button type="button">Go</button>} />);
    const { flexGrow, flexBasis } = container.querySelector<HTMLElement>('[data-gds-listing-price]')!.style;
    expect([flexGrow, flexBasis]).toEqual(['1', '']);
  });
});
