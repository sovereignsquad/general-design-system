import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderWithGds } from '../../../test-utils/render';
import { SectionPanel } from './SectionPanel';
import { EditorialCard } from './EditorialCard';

const themeCss = readFileSync(resolve(import.meta.dirname, '../../gds-theme/styles.css'), 'utf8');

describe('panel surfaces follow the preset card surface (#1101)', () => {
  it('a default SectionPanel sets no inline background, so the preset .gds-paper rule paints it', () => {
    const { container } = renderWithGds(<SectionPanel title="Badges">Body</SectionPanel>);
    const panel = container.querySelector<HTMLElement>('[data-gds-section-panel]')!;
    expect(panel.classList.contains('gds-paper')).toBe(true);
    expect(panel.style.background).toBe('');
    expect(themeCss).toMatch(/html\[data-gds-theme-preset\] \.gds-paper:where\(:not\(\[data-gds-fixed-tone\]\)\)/);
  });

  it.each(['warning', 'critical'] as const)('the %s tone mixes from the card surface', (tone) => {
    const { container } = renderWithGds(<SectionPanel title="Tone" tone={tone}>Body</SectionPanel>);
    const panel = container.querySelector<HTMLElement>('[data-gds-section-panel]')!;
    expect(panel.getAttribute('style')).toContain('var(--gds-bg-card');
  });

  it('a standard or featured default EditorialCard sets no inline background', () => {
    for (const variant of ['standard', 'featured'] as const) {
      const { container, unmount } = renderWithGds(<EditorialCard title="Story" variant={variant} media={<span />} />);
      const card = container.querySelector<HTMLElement>('.gds-card')!;
      expect(card.style.background).toBe('');
      unmount();
    }
  });

  it.each(['warm', 'cool'] as const)('a featured %s EditorialCard mixes from the card surface', (tone) => {
    const { container } = renderWithGds(<EditorialCard title="Story" variant="featured" tone={tone} media={<span />} />);
    const card = container.querySelector<HTMLElement>('.gds-card')!;
    expect(card.getAttribute('style')).toContain('var(--gds-bg-card');
  });

  it('neither component paints --mantine-color-body inline', () => {
    const { container } = renderWithGds(
      <>
        <SectionPanel title="A">Body</SectionPanel>
        <EditorialCard title="B" media={<span />} />
      </>,
    );
    for (const el of container.querySelectorAll<HTMLElement>('[data-gds-section-panel], .gds-card')) {
      expect(el.getAttribute('style') ?? '').not.toMatch(/background[^;]*var\(--mantine-color-body\)\s*(;|$)/);
    }
  });
});
