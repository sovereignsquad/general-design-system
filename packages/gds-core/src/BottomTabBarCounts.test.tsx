import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { BottomTabBar } from './BottomTabBar';

const items = [
  { id: 'browse', label: 'Browse', href: '/browse' },
  { id: 'inbox', label: 'Inbox', href: '/inbox', count: 3, countLabel: 'unread messages' },
  { id: 'saved', label: 'Saved', count: 250 },
];

const pills = () => [...document.querySelectorAll('[data-gds-count-badge="value"]')].map((node) => node.textContent);

describe('BottomTabBar counts (#1156)', () => {
  it('puts the capped count and its label in the tab accessible name, after the tab label', () => {
    renderWithGds(<BottomTabBar items={items} />);
    expect(screen.getByRole('link', { name: /^Inbox\s*3 unread messages$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Saved\s*99\+ new$/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse' })).toBeTruthy();
    expect(pills()).toEqual(['3', '99+']);
  });

  it('takes a per-item cap and badges the emphasized tab', () => {
    renderWithGds(<BottomTabBar items={[{ id: 'a', label: 'Add', count: 12, countCap: 9 }]} emphasizedItemId="a" />);
    expect(pills()).toEqual(['9+']);
    expect(screen.getByRole('button', { name: /^Add\s*9\+ new$/ })).toBeTruthy();
  });

  it('hides the badge and its text at zero', () => {
    const { rerender } = renderWithGds(<BottomTabBar items={[{ id: 'a', label: 'Inbox', count: 0 }]} />);
    expect(pills()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeTruthy();
    rerender(<BottomTabBar items={[{ id: 'a', label: 'Inbox', count: 1 }]} />);
    expect(screen.getByRole('button', { name: /^Inbox\s*1 new$/ })).toBeTruthy();
  });

  it('keeps the count outside a status region, which a control name would not include', () => {
    renderWithGds(<BottomTabBar items={items} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('adds nothing to items without a count or to renderItem output', () => {
    const { container, unmount } = renderWithGds(<BottomTabBar items={[items[0]]} />);
    expect(container.querySelector('[data-gds-tab-count]')).toBeNull();
    unmount();
    const custom = renderWithGds(<BottomTabBar items={items} renderItem={(item) => <span>{item.label}</span>} />);
    expect(custom.container.querySelector('[data-gds-tab-count]')).toBeNull();
    expect(screen.queryByText(/unread messages/)).toBeNull();
  });
});
