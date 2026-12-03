import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { PillBar } from './ChoiceChip';

const options = ['All', 'Coffee', 'Ready', 'Libraries'].map((label) => ({ value: label.toLowerCase(), label }));

function setScroll(element: HTMLElement, { scrollWidth, clientWidth, scrollLeft }: { scrollWidth: number; clientWidth: number; scrollLeft: number }) {
  Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: clientWidth });
  Object.defineProperty(element, 'scrollLeft', { configurable: true, writable: true, value: scrollLeft });
}

describe('SelectionScroller', () => {
  it('fades the edge that has chips scrolled out of view, and only that edge', () => {
    renderWithGds(<PillBar ariaLabel="Filters" options={options} value="all" onChange={() => {}} />);
    const group = screen.getByRole('radiogroup', { name: 'Filters' });
    expect(group.getAttribute('data-gds-overflow-end')).toBeNull();

    setScroll(group, { scrollWidth: 500, clientWidth: 300, scrollLeft: 0 });
    act(() => { fireEvent.scroll(group); });
    expect(group.getAttribute('data-gds-overflow-end')).toBe('true');
    expect(group.getAttribute('data-gds-overflow-start')).toBeNull();
    expect(group.style.maskImage).toContain('transparent)');

    setScroll(group, { scrollWidth: 500, clientWidth: 300, scrollLeft: 200 });
    act(() => { fireEvent.scroll(group); });
    expect(group.getAttribute('data-gds-overflow-start')).toBe('true');
    expect(group.getAttribute('data-gds-overflow-end')).toBeNull();
  });
});
