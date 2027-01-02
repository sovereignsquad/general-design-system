import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { formatGdsDate } from './GdsI18nRuntime.shared';
import { GdsFormattedDate } from './GdsI18nRuntime';
import { ChatMessage } from './ChatSurface';
import { GdsDecisionCard } from './GdsDecisionCard.client';
import { GdsMessageThread } from './GdsMessageThread';
import { GdsThreadList } from './GdsThreadList';

describe.each(['America/New_York', 'Pacific/Honolulu', 'Asia/Tokyo', 'Pacific/Kiritimati'])('date-only strings in %s', (timeZone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', timeZone);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('formats the calendar day', () => {
    expect(formatGdsDate('2026-09-30', { locale: 'en' })).toBe('9/30/2026');
    expect(formatGdsDate('2026-01-01', { locale: 'en', dateStyle: 'long' })).toBe('January 1, 2026');
  });

  it('keeps the calendar day when a timeZone option is passed', () => {
    expect(formatGdsDate('2026-09-30', { locale: 'en', timeZone: 'America/Los_Angeles' })).toBe('9/30/2026');
    expect(formatGdsDate('2026-09-30', { locale: 'en', timeZone: 'Asia/Tokyo' })).toBe('9/30/2026');
  });

  it('keeps the calendar day when the options are rejected', () => {
    expect(formatGdsDate('2026-09-30', { locale: 'en', dateStyle: 'long', month: 'long' })).toBe('9/30/2026');
  });

  it('shows the day in threads, messages and decisions, without a time', () => {
    const { container } = renderWithGds(<>
      <GdsThreadList ariaLabel="Inbox" threads={[{ id: 'a', title: 'Ada', timestamp: '2026-09-30' }]} />
      <GdsMessageThread ariaLabel="Room" selfId="me" messages={[{ id: '1', senderId: 'ada', senderName: 'Ada', content: 'Hello', createdAt: '2026-08-31' }]} />
      <ChatMessage message={{ id: '2', role: 'user', content: 'Hi', createdAt: '2026-07-31' }} />
      <GdsDecisionCard question="Release?" options={[{ id: 'yes', label: 'Yes' }]} state="decided" decision={{ optionId: 'yes', decidedAt: '2026-06-30' }} />
    </>);
    for (const day of ['Sep 30, 2026', 'Aug 31, 2026', 'Jul 31, 2026', 'Jun 30, 2026']) expect(container.textContent).toContain(day);
    expect(container.textContent).not.toMatch(/\d:\d\d/);
    expect(container.querySelector('[data-gds-message-day]')?.textContent).toBe('Aug 31, 2026');
  });

  it('writes the date-only string as the dateTime of GdsFormattedDate', () => {
    const { container } = renderWithGds(<GdsFormattedDate value="2026-09-30" locale="en" />);
    const time = container.querySelector('time');
    expect(time).toHaveAttribute('datetime', '2026-09-30');
    expect(time).toHaveTextContent('9/30/2026');
  });
});

describe('instants', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keep the time zone of the caller or the runtime', () => {
    vi.stubEnv('TZ', 'America/New_York');
    expect(formatGdsDate('2026-09-30T00:00:00Z', { locale: 'en', timeZone: 'America/New_York' })).toBe('9/29/2026');
    expect(formatGdsDate('2026-09-30T00:00:00Z', { locale: 'en', timeZone: 'Asia/Tokyo' })).toBe('9/30/2026');
    expect(formatGdsDate('2026-09-30T23:00:00', { locale: 'en', timeZone: 'America/New_York' })).toBe('9/30/2026');
  });
});
