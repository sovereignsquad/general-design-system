import { screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { AuthShell } from './AuthShell';
import { GdsEntryLayout } from './GdsEntryLayout';
import { GdsWizardStepper } from './GdsFormControls';

const entry = (container: HTMLElement) => container.querySelector('[data-gds-entry]');
const precedes = (first: Node, second: Node) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('GdsEntryLayout', () => {
  it('puts the explanation before the steps of a flow', () => {
    const { container } = renderWithGds(
      <GdsEntryLayout explanation={<h1>Your plan</h1>}>
        <GdsWizardStepper steps={[{ id: 'a', title: 'About you' }]} activeStep={0} titleOrder={2}><input aria-label="Name" /></GdsWizardStepper>
      </GdsEntryLayout>,
    );
    expect(precedes(screen.getByRole('heading', { level: 1 }), screen.getByRole('heading', { level: 2 }))).toBe(true);
    expect(entry(container)?.getAttribute('data-gds-entry')).toBe('screen');
    expect(entry(container)?.getAttribute('data-gds-entry-align')).toBe('center');
    expect(entry(container)?.hasAttribute('data-gds-safe-area')).toBe(false);
  });

  it('takes its root, height, alignment, form width and safe area from props', () => {
    const { container } = renderWithGds(
      <GdsEntryLayout component="main" height="parent" contentVerticalAlign="start" maxContentWidth="xs" safeArea="all" explanation="Why">Form</GdsEntryLayout>,
    );
    const root = screen.getByRole('main');
    expect(root).toBe(entry(container));
    expect(root.dataset.gdsEntry).toBe('parent');
    expect(root.dataset.gdsEntryAlign).toBe('start');
    expect(root.dataset.gdsSafeArea).toBe('all');
    expect(root.style.getPropertyValue('--entry-form-width')).toBe('var(--gds-layout-container-width-xs)');
  });

  it('renders on the server', () => {
    const html = renderToString(<MantineProvider><GdsEntryLayout maxContentWidth={400} explanation="Why">Form</GdsEntryLayout></MantineProvider>);
    expect(html).toContain('--entry-form-width:calc(25rem * var(--mantine-scale))');
    expect(html.indexOf('Why')).toBeLessThan(html.indexOf('Form'));
  });
});

describe('AuthShell with an explanation', () => {
  const full = {
    title: 'Sign in',
    description: 'Use your work address.',
    brand: 'Brand',
    error: 'That did not work.',
    footer: 'New here?',
    explanation: <p>Your files on every device.</p>,
  };

  it('reads the title and the explanation, then the form and the footer, inside one main', () => {
    const { container } = renderWithGds(<AuthShell {...full}><input aria-label="Email" /></AuthShell>);
    const main = screen.getByRole('main');
    expect(main.contains(entry(container))).toBe(true);
    const order = [screen.getByText('Brand'), screen.getByRole('heading', { level: 1 }), screen.getByText('Use your work address.'), screen.getByText('Your files on every device.'), screen.getByRole('alert'), screen.getByLabelText('Email'), screen.getByText('New here?')];
    order.slice(1).forEach((node, index) => expect(precedes(order[index], node)).toBe(true));
    const part = (name: string) => container.querySelector(`[data-gds-entry-part="${name}"]`);
    expect(part('explanation')?.contains(order[3])).toBe(true);
    expect(part('form')?.contains(order[4])).toBe(true);
    expect(container.querySelector('.mantine-Card-root')).toBeNull();
  });

  it('shows the intent badge only when asked', () => {
    const { rerender } = renderWithGds(<AuthShell {...full} title="Welcome back">x</AuthShell>);
    expect(screen.queryByText('Sign in')).toBeNull();
    rerender(<AuthShell {...full} title="Welcome back" intentBadge>x</AuthShell>);
    expect(screen.getByText('Sign in')).toBeTruthy();
  });

  it('keeps the card without an explanation', () => {
    const { container } = renderWithGds(<AuthShell {...full} explanation={undefined}>x</AuthShell>);
    expect(entry(container)).toBeNull();
    expect(container.querySelector('.mantine-Card-root')?.textContent).toContain('Sign in');
  });
});
