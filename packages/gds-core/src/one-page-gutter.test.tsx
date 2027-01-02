import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Container } from '@mantine/core';
import { describe, expect, it } from 'vitest';
import { ArticleShell } from './ArticleShell';
import { DiscoveryShell } from './DiscoveryShell';
import { GdsBleed, GdsContainer } from './LayoutPrimitives';
import { GdsViewportFrame } from './GdsViewportFrame';
import { PublicShell } from './PublicShell';
import { renderWithGds } from '../../../test-utils/render';

const css = readFileSync(resolve(__dirname, '../../gds-theme/styles.css'), 'utf8');

describe('one page gutter', () => {
  it('gives a container in a shell what the padding of the shell leaves of the gutter', () => {
    const { container } = renderWithGds(<DiscoveryShell header="Header" sidebar="Navigation"><Container>Page</Container></DiscoveryShell>);
    expect(container.querySelector('main')).toHaveAttribute('data-gds-shell-main');
    expect(css).toMatch(/:where\(\[data-gds-shell-main\]\) > \* \{\s*--gds-container-gutter: max\(0px, var\(--gds-space-page-gutter\) - var\(--app-shell-padding, 0px\)\);/);
    expect(css).toMatch(/\.mantine-Container-root \{\s*padding-inline: var\(--gds-container-gutter, var\(--mantine-spacing-md\)\);/);
  });

  it('leaves the gutter of GdsContainer to the stylesheet unless it has a padding', () => {
    const { getByText } = renderWithGds(<><GdsContainer>Default</GdsContainer><GdsContainer padding="lg">Own</GdsContainer></>);
    expect(getByText('Default')).toHaveAttribute('data-gds-container');
    expect(getByText('Default').style.padding).not.toContain('gutter');
    expect(getByText('Own')).not.toHaveAttribute('data-gds-container');
  });

  it('lets GdsBleed reach past both sides of its parent', () => {
    const { getByText } = renderWithGds(<><GdsBleed>Wide</GdsBleed><GdsBleed maxWidth="content">Held</GdsBleed></>);
    expect(getByText('Wide').style.maxWidth).toBe('none');
    expect(getByText('Held').style.maxWidth).not.toBe('none');
  });

  it('declares the text of an article as reading text', () => {
    const { container } = renderWithGds(<ArticleShell title="Title">Text</ArticleShell>);
    expect(container.querySelector('[data-gds-fit="reading"]')).toHaveTextContent('Text');
  });

  it('keeps the sizes of a shell in a frame off the page around it', () => {
    const { container } = renderWithGds(<GdsViewportFrame><PublicShell brand="Site">Page</PublicShell></GdsViewportFrame>);
    const sizes = [...container.querySelectorAll('style')].map((style) => style.innerHTML).filter((rule) => rule.includes('--app-shell-padding'));
    expect(sizes.length).toBeGreaterThan(0);
    for (const rule of sizes) expect(rule).not.toContain(':root');
  });
});
