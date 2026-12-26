import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithGds } from '../../../test-utils/render';
import { ConfirmDialog } from './ConfirmDialog';
import { DiscoveryShell } from './DiscoveryShell';
import { PublicShell } from './PublicShell';

const INSET = 'var(--gds-safe-area-inset-top, 0px)';
const styles = () => Array.from(document.querySelectorAll('style')).map((node) => node.textContent).join('\n');

describe('shell header and the top safe-area inset (#1207)', () => {
  it.each([
    ['DiscoveryShell', <DiscoveryShell key="d" header="Brand" sidebar="Nav">Page</DiscoveryShell>],
    ['DiscoveryShell with a numeric height', <DiscoveryShell key="n" headerHeight={50} header="Brand" sidebar="Nav">Page</DiscoveryShell>],
    ['PublicShell', <PublicShell key="p" brand="Brand">Page</PublicShell>],
  ])('%s grows by the inset and pads its content down', (_name, shell) => {
    renderWithGds(shell);
    const header = document.querySelector('header') as HTMLElement;
    expect(styles()).toMatch(/--app-shell-header-height:\s*calc\(.+ \+ var\(--gds-safe-area-inset-top, 0px\)\)/);
    expect(header.getAttribute('style')).toContain(INSET);
  });
});

describe('destructive confirm icon (#1207)', () => {
  const icon = () => screen.getByRole('button', { name: 'Confirm' }).querySelector('svg')?.getAttribute('class');

  it('shows the delete icon and keeps the Confirm label', () => {
    renderWithGds(<ConfirmDialog opened title="Delete" onClose={() => {}} onConfirm={() => {}}>x</ConfirmDialog>);
    expect(icon()).toContain('trash');
  });

  it('keeps the confirm icon when not destructive', () => {
    renderWithGds(<ConfirmDialog opened isDanger={false} title="Publish" onClose={() => {}} onConfirm={() => {}}>x</ConfirmDialog>);
    expect(icon()).toContain('thumb-up');
  });
});
