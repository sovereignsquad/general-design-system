import { describe, expect, it } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { getGdsContrastRatio } from '@sovereignsquad/gds-theme';
import { GDS_AVATAR_FILL_PERCENT, GdsGeneratedAvatar } from './GdsGeneratedAvatar';
import { gdsAvatarInitials } from './GdsGeneratedAvatar.shared';
import { GdsGeneratedMark } from './GdsGeneratedMark';

describe('GdsGeneratedAvatar (#565)', () => {
  it('derives initials without guessing: first + last word, one word one initial, never empty logic', () => {
    expect(gdsAvatarInitials('Ada Lovelace')).toBe('AL');
    expect(gdsAvatarInitials('Ada Byron Lovelace')).toBe('AL');
    expect(gdsAvatarInitials('Ada')).toBe('A');
    expect(gdsAvatarInitials('  ')).toBe('');
    expect(gdsAvatarInitials('日本 花子')).toBe('日花');
  });

  it('is a named image with aria-hidden initials — the name carries the meaning once', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" />);
    const img = container.querySelector('[data-gds-generated-avatar]') as HTMLElement;
    expect(img.getAttribute('role')).toBe('img');
    expect(img.getAttribute('aria-label')).toBe('Ada Lovelace');
    expect(img.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(img.textContent).toBe('AL');
  });

  it('paints one colour with its own text colour when flat', () => {
    const paint = (element: React.ReactElement) => {
      const { container } = renderWithGds(element);
      expect(container.querySelector('linearGradient')).toBeNull();
      return [container.querySelector('rect')!.getAttribute('fill'), container.querySelector('text')!.getAttribute('fill')];
    };
    const [fill, text] = paint(<GdsGeneratedAvatar name="Ada Lovelace" fill="flat" />);
    expect(fill).toContain('var(--gds-brand-primary');
    expect(text).toBe('var(--gds-brand-primary-fg)');
    expect(paint(<GdsGeneratedAvatar name="Ada" fill="flat" paletteSource="category" category="ocean" shade="deep" />)[1]).toBe('var(--gds-accent-ocean-deep-on)');
    expect(paint(<GdsGeneratedAvatar name="Ada" fill="flat" colors={{ primary: '#ffffff', accent: '#ffffff' }} />)).toEqual([
      `color-mix(in srgb, #ffffff ${GDS_AVATAR_FILL_PERCENT}%, black)`, 'var(--mantine-color-white)',
    ]);
  });

  it('is deterministic per seed and varies geometry, not the theme hue', () => {
    const a1 = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" seed="user-1" />);
    const a2 = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" seed="user-1" />);
    const b = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" seed="user-2" />);
    const grad = (c: HTMLElement) => {
      const g = c.querySelector('linearGradient') as SVGElement;
      return `${g.getAttribute('x1')}|${g.getAttribute('y1')}|${g.getAttribute('x2')}|${g.getAttribute('y2')}`;
    };
    expect(grad(a1.container)).toBe(grad(a2.container));
    expect(grad(a1.container)).not.toBe(grad(b.container));
    // Hue belongs to the theme: both seeds paint from the same live palette refs.
    const stop = (c: HTMLElement) => (c.querySelector('linearGradient stop') as SVGElement).getAttribute('stop-color');
    expect(stop(a1.container)).toBe(stop(b.container));
    expect(stop(a1.container)).toContain('var(');
  });
});

describe('GdsGeneratedAvatar set sizes', () => {
  it.each(['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const)('takes %s from its size token', (size) => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" size={size} />);
    const box = container.querySelector('[data-gds-generated-avatar]') as HTMLElement;
    expect(box.style.width).toContain(`var(--gds-avatar-size-${size}, `);
    expect(box.style.height).toBe(box.style.width);
  });
});

describe('GdsGeneratedAvatar initials contrast, ring and frame (#1201)', () => {
  const avatar = (c: HTMLElement) => c.querySelector('[data-gds-generated-avatar]') as HTMLElement;

  it('keeps white initials at 4.5:1 on the lightest colour a palette can hold', () => {
    // Mixing with black is monotonic per channel, so white is the worst case for every colour.
    const channel = Math.round(255 * (GDS_AVATAR_FILL_PERCENT / 100));
    expect(getGdsContrastRatio('#ffffff', `rgb(${channel}, ${channel}, ${channel})`)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['theme', {}],
    ['category', { paletteSource: 'category', category: 'teal' }],
    ['custom', { colors: { primary: '#ffffff', accent: '#ffff00' } }],
  ] as const)('darkens both %s stops under white initials', (_source, props) => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" {...props} />);
    const stops = [...container.querySelectorAll('stop')].map((stop) => stop.getAttribute('stop-color'));
    expect(stops).toHaveLength(2);
    for (const stop of stops) expect(stop).toMatch(new RegExp(`^color-mix\\(in srgb, .+ ${GDS_AVATAR_FILL_PERCENT}%, black\\)$`));
    expect(container.querySelector('text')!.getAttribute('fill')).toBe('var(--mantine-color-white)');
  });

  it('draws no ring or frame unless asked', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" />);
    expect(avatar(container).style.outline).toBe('');
    expect(container.querySelector('[data-gds-avatar-frame]')).toBeNull();
  });

  it.each([
    ['brand', '--gds-brand-primary'],
    ['success', '--gds-state-success'],
    ['plum', '--gds-accent-plum-base'],
  ] as const)('rings in the %s token', (ringTone, token) => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" ringTone={ringTone} />);
    expect(avatar(container).style.outline).toContain(`var(${token})`);
    // The ring is an outline of one width at a distance of one width, so it needs twice that around it.
    expect(avatar(container).style.margin).toContain('2 * var(--gds-avatar-ring-width');
  });

  it('lays artwork over an unclipped avatar, hidden and outside the name', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" frame={<img src="/wreath.svg" alt="" />} />);
    const frame = container.querySelector<HTMLElement>('[data-gds-avatar-frame]')!;
    expect(frame.getAttribute('aria-hidden')).toBe('true');
    expect(frame.style.pointerEvents).toBe('none');
    expect(avatar(container).style.overflow).toBe('');
    expect((avatar(container).firstElementChild as HTMLElement).style.overflow).toBe('hidden');
    expect(avatar(container).getAttribute('aria-label')).toBe('Ada Lovelace');
  });
});

describe('GdsGeneratedAvatar photo and set sizes (#1155)', () => {
  const avatar = (c: HTMLElement) => c.querySelector('[data-gds-generated-avatar]') as HTMLElement;

  it("takes its corners from the theme's avatar radius role", () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" />);
    expect(avatar(container).style.borderRadius).toBe('var(--gds-radius-avatar)');
  });

  it('lays the photo over the initials and names the avatar once', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" src="/ada.jpg" />);
    const img = container.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/ada.jpg');
    expect(img.getAttribute('alt')).toBe('');
    expect(avatar(container).getAttribute('aria-label')).toBe('Ada Lovelace');
    expect(avatar(container).textContent).toBe('AL');
  });

  it('falls back to the initials when the photo fails, and tries a new src again', () => {
    const { container, rerender } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" src="/missing.jpg" />);
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();
    expect(avatar(container).textContent).toBe('AL');
    expect(avatar(container).getAttribute('role')).toBe('img');
    rerender(<GdsGeneratedAvatar name="Ada Lovelace" src="/ada.jpg" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/ada.jpg');
  });

  it('renders no image element without a src', () => {
    const { container } = renderWithGds(<GdsGeneratedAvatar name="Ada Lovelace" src="" />);
    expect(container.querySelector('img')).toBeNull();
  });

  it('maps set sizes to size tokens and passes other sizes through', () => {
    for (const size of ['xs', 'sm', 'md', 'lg', 'xl'] as const) {
      const { container, unmount } = renderWithGds(<GdsGeneratedAvatar name="Ada" size={size} />);
      expect(avatar(container).style.width).toBe(`var(--gds-avatar-size-${size}, var(--gds-control-height-${size}))`);
      expect(avatar(container).style.height).toBe(`var(--gds-avatar-size-${size}, var(--gds-control-height-${size}))`);
      unmount();
    }
    const custom = renderWithGds(<GdsGeneratedAvatar name="Ada" size={56} />);
    expect(avatar(custom.container).style.width).toBe('56px');
  });
});

describe('GdsGeneratedMark (#565)', () => {
  it('is decorative by default and a named image only when it stands alone', () => {
    const inline = renderWithGds(<GdsGeneratedMark seed="acme" icon="Habit" />);
    const mark = inline.container.querySelector('[data-gds-generated-mark]') as HTMLElement;
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    const standalone = renderWithGds(<GdsGeneratedMark seed="acme" icon="Habit" label="Acme" />);
    const named = standalone.container.querySelector('[data-gds-generated-mark]') as HTMLElement;
    expect(named.getAttribute('role')).toBe('img');
    expect(named.getAttribute('aria-label')).toBe('Acme');
  });

  it('renders the motif prominently with a bounded seeded tilt, from live theme refs', () => {
    const { container } = renderWithGds(<GdsGeneratedMark seed="acme" icon="Habit" />);
    const motifHost = [...container.querySelectorAll('[data-gds-generated-mark] span')].pop() as HTMLElement;
    const tilt = /rotate\((-?\d+)deg\)/.exec(motifHost.style.transform);
    expect(tilt).not.toBeNull();
    expect(Math.abs(Number(tilt![1]))).toBeLessThanOrEqual(20);
    expect(container.querySelector('[data-gds-icon="Habit"]')).not.toBeNull();
    const stop = container.querySelector('linearGradient stop') as SVGElement;
    expect(stop.getAttribute('stop-color')).toContain('var(');
  });
});
