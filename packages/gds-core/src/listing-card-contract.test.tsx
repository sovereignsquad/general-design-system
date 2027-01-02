import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { ListingCard, type ListingCardProps } from './ListingCard';
import { hu } from './locales/hu';

const renderCard = (props: ListingCardProps, locale = 'en', messages?: Record<string, string>) =>
  render(<GdsProvider locale={locale} messages={messages}><ListingCard {...props} /></GdsProvider>);

const action = <button type="button">Open</button>;
const actionSlot = (c: HTMLElement) => c.querySelector('[data-gds-primary-action-slot]');
const priceBlock = (c: HTMLElement) => c.querySelector('[data-gds-listing-price]');

describe('ListingCard content contract (issue 689)', () => {
  it('names the save control after the listing and states whether it is pressed', () => {
    const { rerender } = renderCard({ title: 'Go Padel', saveAction: { action: 'save' } });
    expect(screen.getByRole('button', { name: 'Save Go Padel' })).toHaveAttribute('aria-pressed', 'false');
    rerender(<GdsProvider><ListingCard title="Go Padel" saved saveAction={{ action: 'save' }} /></GdsProvider>);
    expect(screen.getByRole('button', { name: 'Save Go Padel' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('names it in the locale, and keeps a name that is given', () => {
    renderCard({ title: 'Go Padel', saveAction: { action: 'save' }, shareAction: { action: 'refer', ariaLabel: 'Tell a friend' } }, 'hu', hu);
    expect(screen.getByRole('button', { name: 'Mentés: Go Padel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tell a friend' })).not.toHaveAttribute('aria-pressed');
  });

  it('falls back to the action alone when the title is not text', () => {
    renderCard({ title: <em>Go Padel</em>, saveAction: { action: 'save' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('shows one save control when both places ask for it, on the media, with the saved state', () => {
    const { container } = renderCard({ title: 'Go Padel', saved: true, saveAction: { action: 'save' }, mediaAffordance: { action: 'save', presentation: 'outline-on-media' }, primaryAction: action });
    const saves = screen.getAllByRole('button', { name: 'Save Go Padel' });
    expect(saves).toHaveLength(1);
    expect(saves[0]).toHaveAttribute('aria-pressed', 'true');
    expect(saves[0].closest('[data-gds-listing-card]')).toBe(container.querySelector('[data-gds-listing-card]'));
    expect(actionSlot(container)?.parentElement?.contains(saves[0])).toBe(false);
  });

  it('keeps both controls when they do different things', () => {
    renderCard({ title: 'Go Padel', saveAction: { action: 'save' }, mediaAffordance: { action: 'refer' } });
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('gives the action the whole footer when nothing stands beside it', () => {
    const { container } = renderCard({ title: 'Go Padel', primaryAction: action });
    expect(priceBlock(container)).toBeNull();
    expect(actionSlot(container)).toHaveAttribute('data-gds-primary-action-slot', 'fill');
  });

  it.each([['a price', { price: '€10' }], ['a price of zero', { price: 0 }], ['a word as price', { price: 'Free' }], ['a rating', { rating: '4.8' }]])('puts %s beside the action', (_, props) => {
    const { container } = renderCard({ title: 'Go Padel', primaryAction: action, ...props });
    expect(priceBlock(container)?.textContent).toBe(String(Object.values(props)[0]));
    expect(actionSlot(container)).toHaveAttribute('data-gds-primary-action-slot', '');
  });

  it('leaves out every block that has no content', () => {
    const { container } = renderCard({ title: 'Go Padel' });
    const card = container.querySelector('[data-gds-listing-card]')!;
    expect(priceBlock(container)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    // Media and title.
    expect(card.firstElementChild!.children).toHaveLength(2);
    expect(card.textContent).toBe('Go Padel');
  });

  it('still draws a picture, overlay and save control without a photo', () => {
    const { container } = renderCard({ title: 'Go Padel', mediaOverlay: 'Outdoor', mediaAffordance: { action: 'save' } });
    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Outdoor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Go Padel' })).toBeInTheDocument();
  });

  it('places the overlay and the media control by reading direction', () => {
    const { container } = renderCard({ title: 'Go Padel', mediaOverlay: 'Outdoor', mediaAffordance: { action: 'save' } });
    const styles = [...container.querySelectorAll<HTMLElement>('[style*="position: absolute"]')].map((el) => el.getAttribute('style')!);
    expect(styles.some((s) => s.includes('inset-inline-start'))).toBe(true);
    expect(styles.some((s) => s.includes('inset-inline-end'))).toBe(true);
    expect(styles.every((s) => !/[ ;](left|right):/.test(s))).toBe(true);
  });

  it('hides metadata icons, whose meaning is in the text', () => {
    renderCard({ title: 'Go Padel', metadata: [{ id: 'place', label: 'Budapest', icon: <svg data-testid="pin" /> }] });
    expect(screen.getByTestId('pin').parentElement).toHaveAttribute('aria-hidden', 'true');
  });
});
