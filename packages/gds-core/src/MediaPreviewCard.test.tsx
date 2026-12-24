import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { MediaPreviewCard } from './MediaPreviewCard';
import { StatusBadge, type StatusVariant } from './StatusBadge';

const badges = (container: HTMLElement) => container.querySelectorAll('.mantine-Badge-root');
const variants: StatusVariant[] = ['success', 'warning', 'danger', 'info', 'neutral'];

describe('MediaPreviewCard status', () => {
  it.each(variants)('paints one %s badge from the soft badge tokens', (tone) => {
    const { container } = renderWithGds(<MediaPreviewCard title="Setup" alt="Setup" status="Active" statusTone={tone} />);

    expect(badges(container)).toHaveLength(1);
    const badge = badges(container)[0];
    expect(badge).toHaveTextContent('Active');
    expect(badge).toHaveAttribute('data-gds-status-tone', tone);
    expect(badge.getAttribute('style')).toContain(`var(--gds-badge-soft-${tone})`);
    expect(badge.getAttribute('style')).toContain(`var(--gds-badge-soft-${tone}-fg)`);
  });

  it('wraps a status in one untoned badge by default', () => {
    const { container } = renderWithGds(<MediaPreviewCard title="Setup" alt="Setup" status="Active" />);

    expect(badges(container)).toHaveLength(1);
    expect(badges(container)[0]).not.toHaveAttribute('data-gds-status-tone');
  });

  it('renders a caller-built badge as given with statusWrapper="none"', () => {
    const { container } = renderWithGds(
      <MediaPreviewCard title="Setup" alt="Setup" status={<StatusBadge status="success">Active</StatusBadge>} statusWrapper="none" />,
    );

    expect(badges(container)).toHaveLength(1);
  });

  it('renders a string status without a badge with statusWrapper="none"', () => {
    const { container } = renderWithGds(<MediaPreviewCard title="Setup" alt="Setup" status="Active" statusWrapper="none" />);

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(badges(container)).toHaveLength(0);
  });
});
