import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { BottomTabBar } from './BottomTabBar';
import { PublicNav } from './PublicNav';
import { PartnerDiscoveryFooter, PartnerDiscoveryHeader, PartnerListIndex, PartnerPlaceResultCard } from './PartnerDiscovery';

describe('nav items without href', () => {
  it('BottomTabBar renders a button that reports selection and keeps links for items with href', async () => {
    const onSelect = vi.fn();
    renderWithGds(
      <BottomTabBar
        items={[{ id: 'browse', label: 'Browse' }, { id: 'help', label: 'Help', href: '/help' }]}
        activeId="browse"
        onNavItemSelect={onSelect}
      />,
    );
    const button = screen.getByRole('button', { name: 'Browse' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');
    await userEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith('browse');
  });

  it('PublicNav renders a button for an item without href and reports selection', async () => {
    const onSelect = vi.fn();
    renderWithGds(<PublicNav items={[{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', href: '/b' }]} onNavItemSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Alpha' }));
    expect(onSelect).toHaveBeenCalledWith('a');
    expect(screen.getByRole('link', { name: 'Beta' })).toHaveAttribute('href', '/b');
  });
});

describe('partner items without href', () => {
  it('renders header, footer and list items as text, not links', () => {
    renderWithGds(
      <>
        <PartnerDiscoveryHeader logo="Logo" navItems={[{ id: 'lists', label: 'Lists', current: true }, { id: 'about', label: 'About', href: '/about' }]} />
        <PartnerDiscoveryFooter copyright="©" legalLinks={[{ id: 'privacy', label: 'Privacy' }]} />
        <PartnerListIndex title="Lists" items={[{ id: 'cafes', title: 'Best cafés' }]} />
      </>,
    );
    expect(screen.queryByRole('link', { name: 'Lists' })).toBeNull();
    expect(screen.getByText('Lists', { selector: 'span' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(screen.queryByRole('link', { name: 'Privacy' })).toBeNull();
    expect(screen.getByText('Privacy')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Best cafés/ })).toBeNull();
    expect(screen.getByText('Best cafés')).toBeInTheDocument();
  });

  it('PartnerPlaceResultCard selects the place from a title button and omits the details link', async () => {
    const onSelect = vi.fn();
    renderWithGds(<PartnerPlaceResultCard place={{ id: 'one', title: 'Green Cafe', amenities: [] }} onSelect={onSelect} />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Green Cafe' }));
    expect(onSelect).toHaveBeenCalledWith('one');
  });
});
