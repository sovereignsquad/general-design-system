import { describe, expect, it } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { GdsGeneratedAvatar } from './GdsGeneratedAvatar';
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

  it('maps set sizes to control-height tokens and passes other sizes through', () => {
    for (const size of ['xs', 'sm', 'md', 'lg', 'xl'] as const) {
      const { container, unmount } = renderWithGds(<GdsGeneratedAvatar name="Ada" size={size} />);
      expect(avatar(container).style.width).toBe(`var(--gds-control-height-${size})`);
      expect(avatar(container).style.height).toBe(`var(--gds-control-height-${size})`);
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
