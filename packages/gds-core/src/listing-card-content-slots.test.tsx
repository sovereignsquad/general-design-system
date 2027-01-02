import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GdsProvider } from '@sovereignsquad/gds-theme';
import { ListingCard, type ListingCardProps } from './ListingCard';
import { GDS_LISTING_TILE_SIZE_PX } from './ListingCard.shared';
import { ja } from './locales/ja';

const renderCard = (props: ListingCardProps, locale = 'en', messages?: Record<string, string>) =>
  render(<GdsProvider locale={locale} messages={messages}><ListingCard {...props} /></GdsProvider>);

const slot = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-gds-listing-${name}]`);
const clampOf = (el: HTMLElement | null) => el?.getAttribute('data-line-clamp') ? el.style.getPropertyValue('--text-line-clamp') : null;

const progress = { value: 45, label: 'Progress', detail: 'Day 14 of 30' };

describe('ListingCard content slots (issue 811)', () => {
  it('leaves no trace of a slot that is not given', () => {
    const { container } = renderCard({ title: 'Studio space', description: 'A room.' });
    for (const name of ['eyebrow', 'highlight', 'progress', 'status']) expect(slot(container, name)).toBeNull();
    expect(screen.queryByRole('meter')).toBeNull();
    expect(container.querySelector('[aria-describedby]')).toBeNull();
  });

  it('keeps eyebrow, title, highlight and description apart, in that order, each with its own line limit', () => {
    const { container } = renderCard({ title: 'Ten meals', eyebrow: 'Bakery', highlight: 'Feeds ten people', description: 'Bread from the day before.' });
    const title = screen.getByRole('heading', { name: 'Ten meals' });
    const description = screen.getByText('Bread from the day before.');
    const order = [slot(container, 'eyebrow'), title, slot(container, 'highlight'), description] as HTMLElement[];
    for (let i = 1; i < order.length; i += 1) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(clampOf(slot(container, 'eyebrow'))).toBe('1');
    expect(clampOf(slot(container, 'highlight'))).toBe('2');
    expect(clampOf(description)).toBe('3');
    expect(screen.getAllByRole('heading')).toEqual([title]);
  });

  it('takes the highlight colour from its own role', () => {
    const { container } = renderCard({ title: 'Ten meals', highlight: 'Feeds ten people' });
    const style = slot(container, 'highlight')?.getAttribute('style') ?? '';
    expect(style).toContain('--gds-listing-highlight');
    expect(style).not.toContain('accent-action');
  });

  it('shows one named meter with a localized value and its detail', () => {
    renderCard({ title: 'Course', progress });
    const meter = screen.getByRole('meter', { name: 'Progress' });
    expect(meter).toHaveAttribute('aria-valuetext', '45%');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('Day 14 of 30')).toBeInTheDocument();
  });

  it.each([[140, '100'], [-5, '0'], [0, '0']])('holds a progress of %s at %s', (value, shown) => {
    renderCard({ title: 'Course', progress: { value, label: 'Progress' } });
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', shown);
    expect(meter).toHaveAttribute('aria-valuetext', `${shown}%`);
  });

  it('states value and maximum in the locale when a maximum is given', () => {
    renderCard({ title: 'コース', progress: { value: 3, max: 10, label: '進捗' } }, 'ja', ja);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', '10 中 3');
  });

  it('leaves the detail out in compact density and keeps the meter', () => {
    const { container } = renderCard({ title: 'Course', progress, compact: true, interactiveMode: 'surface-button' });
    expect(screen.getByRole('meter')).toBeInTheDocument();
    expect(screen.queryByText('Day 14 of 30')).toBeNull();
    for (const id of container.querySelector('[aria-describedby]')!.getAttribute('aria-describedby')!.split(' ')) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });

  it('shows the status after the featured badge, with the disclosure at the end', () => {
    const { container } = renderCard({ title: 'Course', featured: true, status: { label: 'Completed', tone: 'success' }, sponsoredDisclosure: 'Sponsored' });
    const featured = screen.getByText('Featured');
    const status = slot(container, 'status') as HTMLElement;
    const disclosure = screen.getByText('Sponsored');
    expect(within(status).getByText('Completed')).toBeInTheDocument();
    expect(featured.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status.compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status.innerHTML).toContain('--gds-badge-solid-success');
  });

  it('gives a status without a tone the neutral one', () => {
    const { container } = renderCard({ title: 'Course', status: { label: 'Draft' } });
    expect(slot(container, 'status')?.innerHTML).toContain('--gds-bg-card');
  });

  it('keeps every slot in the text column of a row tile', () => {
    const { container } = renderCard({ title: 'Course', variant: 'media-left', eyebrow: 'School', highlight: 'Free', status: { label: 'Enrolled' }, progress });
    const tile = slot(container, 'row-tile') as HTMLElement;
    expect(tile.style.width).toBe(`${GDS_LISTING_TILE_SIZE_PX}px`);
    for (const name of ['eyebrow', 'highlight', 'progress', 'status']) {
      const el = slot(container, name) as HTMLElement;
      expect(el).not.toBeNull();
      expect(tile.contains(el)).toBe(false);
    }
  });

  it.each(['surface-link', 'surface-button', 'flip'] as const)('describes a %s card by its slots and keeps the title as its name', (interactiveMode) => {
    const { container } = renderCard({
      title: 'Course', href: '/course', interactiveMode, revealContent: 'More',
      eyebrow: 'School', highlight: 'Free', status: { label: 'Enrolled' }, progress,
    });
    const surface = container.querySelector('[data-gds-listing-card]') as HTMLElement;
    expect(surface.getAttribute('aria-label')).toContain('Course');
    const text = surface.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent).join(' | ');
    expect(text).toBe('Enrolled | School | Free | Progress45% | Day 14 of 30');
  });

  it('holds the slots on the front face only', () => {
    const { container } = renderCard({ title: 'Course', interactiveMode: 'flip', defaultFlipped: true, revealContent: 'More', eyebrow: 'School', progress });
    expect(slot(container, 'eyebrow')).toBeNull();
    expect(screen.queryByRole('meter')).toBeNull();
    expect(container.querySelector('[data-gds-listing-card]')).not.toHaveAttribute('aria-describedby');
  });

  it('takes block content without putting it in a paragraph', () => {
    const block = <div><div>Block</div></div>;
    const html = renderToStaticMarkup(
      <GdsProvider><ListingCard title="Course" eyebrow={block} highlight={block} progress={{ value: 1, label: 'Progress', detail: block }} /></GdsProvider>,
    );
    expect(html.match(/Block/g)).toHaveLength(3);
    expect(html).not.toMatch(/<p(?: [^>]*)?>(?:(?!<\/p>).)*<div/);
  });
});
