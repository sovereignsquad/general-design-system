import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { gdsTheme } from '@sovereignsquad/gds-theme';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { GdsMessageThread } from './GdsMessageThread';
import { ListingCard } from './ListingCard';
import { ProductCard } from './ProductCard';
import { GdsResponsiveVisibility, createGdsStyleContract } from './SafeStyles';

const styles = readFileSync(createRequire(import.meta.url).resolve('../../gds-theme/styles.css'), 'utf8');
const show = (node: ReactElement) => render(<MantineProvider theme={gdsTheme}>{node}</MantineProvider>);

describe('surfaces reported by consumer apps', () => {
  it('declares the state text colours of a tone without a preset', () => {
    for (const state of ['success', 'warning', 'danger']) expect(styles).toContain(`  --gds-state-${state}-text: light-dark(`);
  });

  it('leaves a base visibility to the class when a breakpoint changes it', () => {
    show(<GdsResponsiveVisibility visibility={{ base: 'hidden', md: 'visible' }}>Wide</GdsResponsiveVisibility>);
    expect(screen.getByText('Wide').style.display).toBe('');
    const { className, css, style } = createGdsStyleContract('x', { visibility: { base: 'hidden', md: 'visible' } });
    expect(css.startsWith(`.${className}{display:none;}@media (min-width: 768px){.${className}{`)).toBe(true);
    expect(style.display).toBeUndefined();
    expect(createGdsStyleContract('x', { visibility: { base: 'visible', md: 'screen-reader-only' } }).css).toContain('height:1px;');
  });

  it('keeps a single visibility value inline', () => {
    expect(createGdsStyleContract('x', { visibility: 'hidden' })).toMatchObject({ css: '', style: { display: 'none' } });
  });

  it('writes avatar initials in the text colour', () => {
    const { container } = show(<GdsMessageThread currentUserId="me" messages={[{ id: '1', senderId: 'a', senderName: 'Ada Lovelace', content: 'Hello', createdAt: '2026-01-01T10:00:00Z' }]} />);
    expect(container.querySelector<HTMLElement>('.mantine-Avatar-root')!.style.getPropertyValue('--avatar-color')).toBe('var(--gds-text-primary)');
  });

  it('wraps a long product status and takes a block as a metadata value', () => {
    show(<ProductCard title="Pass" status="Waiting for approval" metadata={[{ label: 'State', value: <div>Active</div> }]} />);
    expect(screen.getByText('Waiting for approval').style.whiteSpace).toBe('normal');
    expect(screen.getByText('Active').closest('p')).toBeNull();
  });

  it('puts a text overlay on the dark pill and leaves an element alone', () => {
    const { rerender } = show(<ListingCard title="Court" mediaOverlay="Outdoor" />);
    expect(screen.getByText('Outdoor').style.backgroundColor).toContain('--gds-bg-inverse');
    rerender(<MantineProvider theme={gdsTheme}><ListingCard title="Court" mediaOverlay={<b>Indoor</b>} /></MantineProvider>);
    expect(screen.getByText('Indoor').getAttribute('style')).toBeNull();
  });
});
