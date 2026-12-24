import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Text } from '@mantine/core';
import { renderWithGds } from '../../../test-utils/render';
import { AuthShell } from './AuthShell';
import { EmptyState } from './EmptyState';
import { GdsExampleScope } from './GdsExampleScope.client';
import { GdsStatFigure } from './GdsStatFigure.client';
import { renderGdsLayout } from './LayoutBlocks';
import { MetricCard } from './MetricCard';
import { ProgressCard } from './ProgressCard';

const flowInPhrasing = 'h1 p, h2 p, h3 p, h4 p, h5 p, h6 p, p p, p div';
const block = <Text size="sm">0xabc</Text>;

describe('GdsStatFigure', () => {
  it('is a group named by its label, with no heading', () => {
    const { container } = renderWithGds(<GdsStatFigure label="Orders" value="1,240" />);
    expect(screen.getByRole('group', { name: 'Orders' })).toHaveTextContent('1,240');
    expect(screen.queryByRole('heading')).toBeNull();
    expect(container.querySelector(flowInPhrasing)).toBeNull();
  });

  it('holds block content as the value', () => {
    const { container } = renderWithGds(<GdsStatFigure label="Address" value={block} size="h2" />);
    expect(screen.getByText('0xabc')).toBeInTheDocument();
    expect(container.querySelector(flowInPhrasing)).toBeNull();
  });

  it('renders the label as a heading at labelOrder, one lower in an example', () => {
    const { unmount } = renderWithGds(<GdsStatFigure label="Orders" value="3" labelOrder={3} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^Orders$/);
    unmount();
    renderWithGds(<GdsExampleScope><GdsStatFigure label="Orders" value="3" labelOrder={3} /></GdsExampleScope>);
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(/^Orders$/);
  });

  it.each(['positive', 'negative', 'neutral'] as const)('paints the %s tone from the soft badge tokens', (tone) => {
    renderWithGds(<GdsStatFigure label="Change" value="+2%" tone={tone} />);
    const lane = { positive: 'success', negative: 'danger', neutral: 'neutral' }[tone];
    const style = screen.getByText('+2%').getAttribute('style');
    expect(style).toContain(`var(--gds-badge-soft-${lane})`);
    expect(style).toContain(`var(--gds-badge-soft-${lane}-fg)`);
  });
});

describe('MetricCard heading outline', () => {
  it('names one group per card and emits no heading', () => {
    renderWithGds(
      <>
        <MetricCard label="Orders" value="1,240" />
        <MetricCard label="Refunds" value={0} />
        <MetricCard label="Address" value="" />
      </>,
    );
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    for (const name of ['Orders', 'Refunds', 'Address']) expect(screen.getByRole('group', { name })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Refunds' })).toHaveTextContent('0');
  });

  it('makes the label, not the value, the heading at labelOrder', () => {
    renderWithGds(<MetricCard label="Orders" value="1,240" labelOrder={3} />);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^Orders$/);
  });

  it('keeps block values valid', () => {
    const { container } = renderWithGds(<MetricCard label="Address" value={block} />);
    expect(container.querySelector(flowInPhrasing)).toBeNull();
  });
});

describe('AuthShell and EmptyState heading order', () => {
  it('AuthShell defaults to the only h1 and keeps its size at any order', () => {
    const first = renderWithGds(<AuthShell title="Sign in"><span /></AuthShell>);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    const asH1 = screen.getByRole('heading', { level: 1, name: 'Sign in' }).getAttribute('style');
    first.unmount();
    renderWithGds(<AuthShell title="Sign in" titleOrder={2}><span /></AuthShell>);
    const asH2 = screen.getByRole('heading', { level: 2, name: 'Sign in' }).getAttribute('style');
    expect(asH1).toContain('h2');
    expect(asH2).toBe(asH1);
  });

  it('EmptyState defaults to h3 and honours titleOrder at one size', () => {
    const first = renderWithGds(<EmptyState title="Nothing" description="Yet" />);
    const size = screen.getByRole('heading', { level: 3, name: 'Nothing' }).getAttribute('style');
    first.unmount();
    for (const order of [2, 4, 5, 6] as const) {
      const view = renderWithGds(<EmptyState title="Nothing" description="Yet" titleOrder={order} />);
      expect(screen.getByRole('heading', { level: order, name: 'Nothing' }).getAttribute('style')).toBe(size);
      view.unmount();
    }
  });
});

describe('LayoutBlocks stats', () => {
  it('shows stat values as text in named groups', () => {
    renderWithGds(<>{renderGdsLayout({ version: '1', blocks: [{ id: 's', type: 'stats', props: { items: [{ label: 'Orders', value: '12' }] } }] })}</>);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('group', { name: 'Orders' })).toHaveTextContent('12');
  });
});

describe('LayoutBlocks stat label ids', () => {
  const layout = (value: string) => renderGdsLayout({
    version: '1',
    blocks: [{ id: 'landing stats', type: 'stats', props: { items: [{ label: 'Orders', value }, { label: 'Refunds', value: `${value}0` }] } }],
  });

  it('are unique across layouts and hold for block ids with spaces', () => {
    const { container } = renderWithGds(<>{layout('1')}{layout('2')}</>);
    const groups = screen.getAllByRole('group');
    const ids = groups.map((group) => group.getAttribute('aria-labelledby') ?? '');
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) expect(id).not.toMatch(/\s/);
    expect(screen.getAllByRole('group', { name: 'Orders' })).toHaveLength(2);
    expect(container.querySelectorAll('[id]').length).toBe(new Set([...container.querySelectorAll('[id]')].map((node) => node.id)).size);
  });
});

describe('ProgressCard heading outline', () => {
  it('is a group named by its label, with no heading', () => {
    const { container } = renderWithGds(<ProgressCard label="Adoption" value={block} progress={60} />);
    expect(screen.getByRole('group', { name: 'Adoption' })).toHaveTextContent('0xabc');
    expect(screen.queryByRole('heading')).toBeNull();
    expect(container.querySelector(flowInPhrasing)).toBeNull();
  });

  it('makes the label, not the value, the heading at labelOrder', () => {
    renderWithGds(<ProgressCard label="Adoption" value="18 apps" progress={60} labelOrder={3} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^Adoption$/);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });
});
