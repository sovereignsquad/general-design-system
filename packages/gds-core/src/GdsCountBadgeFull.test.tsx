import { describe, expect, it } from 'vitest';
import { Button } from '@mantine/core';
import { screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsCountBadge } from './GdsCountBadge';

describe('GdsCountBadge anchorFit="full"', () => {
  it('leaves the anchor its role and name, with no image role or live region', () => {
    renderWithGds(<GdsCountBadge anchorFit="full" value={250} anchor={<button type="button">Inbox, 250 unread</button>} />);
    expect(screen.getByRole('button', { name: 'Inbox, 250 unread' })).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    const slot = document.querySelector('[data-gds-count-anchor-slot]')!;
    expect(slot.getAttribute('aria-hidden')).toBe('true');
    expect(slot.textContent).toBe('99+');
    expect(document.querySelector('[data-gds-badge-stack]')).toBeNull();
  });

  it('keeps the anchor and draws no pill at zero', () => {
    renderWithGds(<GdsCountBadge anchorFit="full" value={0} anchor={<button type="button">Inbox</button>} />);
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeTruthy();
    expect(document.querySelector('[data-gds-count-anchor-slot]')).toBeNull();
  });

  it('marks a dot', () => {
    renderWithGds(<GdsCountBadge anchorFit="full" dot anchor={<button type="button">News</button>} />);
    expect(document.querySelector('[data-gds-count-anchor-slot="dot"]')).toBeTruthy();
  });

  it('lets a full-width anchor fill the wrapper', () => {
    renderWithGds(<GdsCountBadge anchorFit="full" value={3} anchor={<Button fullWidth>Inbox, 3 unread</Button>} />);
    expect(document.querySelector('[data-gds-count-anchor] > [data-block]')).toBeTruthy();
  });

  it('keeps the scaled mark as the default', () => {
    renderWithGds(<GdsCountBadge value={3} label="drafts" anchor={<span>i</span>} />);
    expect(screen.getByRole('img', { name: '3 drafts' })).toBeTruthy();
  });
});
