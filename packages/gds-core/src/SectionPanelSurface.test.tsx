import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderWithGds } from '../../../test-utils/render';
import { SectionPanel } from './SectionPanel';
import { EditorialCard } from './EditorialCard';
import { AccentPanel } from './AccentPanel';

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

describe('component tints survive !important preset surfaces (#1102)', () => {
  const tinted = (el: HTMLElement) => el.hasAttribute('data-gds-surface-tint') && el.style.getPropertyValue('--gds-surface-tint') !== '';

  it.each(['supporting', 'warning', 'critical'] as const)('a %s SectionPanel carries its tint as --gds-surface-tint', (tone) => {
    const { container } = renderWithGds(<SectionPanel title="Tone" tone={tone}>Body</SectionPanel>);
    const panel = container.querySelector<HTMLElement>('[data-gds-section-panel]')!;
    expect(tinted(panel)).toBe(true);
    expect(panel.style.getPropertyValue('--gds-surface-tint')).toBe(panel.style.background);
  });

  it('a default SectionPanel and a standard EditorialCard carry no tint', () => {
    const { container } = renderWithGds(
      <>
        <SectionPanel title="A">Body</SectionPanel>
        <EditorialCard title="B" media={<span />} />
      </>,
    );
    for (const el of container.querySelectorAll<HTMLElement>('[data-gds-section-panel], .gds-card')) {
      expect(el.hasAttribute('data-gds-surface-tint')).toBe(false);
    }
  });

  it('a featured warm EditorialCard and an AccentPanel carry their tint', () => {
    const { container } = renderWithGds(
      <>
        <EditorialCard title="B" variant="featured" tone="warm" media={<span />} />
        <AccentPanel tone="blue" title="C">Body</AccentPanel>
      </>,
    );
    const surfaces = container.querySelectorAll<HTMLElement>('[data-gds-surface-tint]');
    expect(surfaces).toHaveLength(2);
    for (const el of surfaces) expect(tinted(el)).toBe(true);
  });

  it('the theme rule painting the tint outranks the preset surface rules', () => {
    expect(themeCss).toContain('html[data-gds-theme-preset][data-mantine-color-scheme] :is(.gds-paper, .gds-card)[data-gds-surface-tint]:where(:not([data-gds-fixed-tone])) {\n  background: var(--gds-surface-tint) !important;');
  });
});
