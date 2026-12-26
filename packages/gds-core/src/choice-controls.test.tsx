import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithGds } from '../../../test-utils/render';
import { GdsChipMultiSelect, GdsColorSwatchGroup } from './GdsChoiceControls';
import { GdsSegmentedControl } from './GdsFormControls';

const days = [{ value: 'mon', label: 'Monday' }, { value: 'tue', label: 'Tuesday' }, { value: 'wed', label: 'Wednesday', disabled: true }];
const colours = [
  { value: 'sea', label: 'Sea', color: 'var(--mantine-color-blue-6)' },
  { value: 'moss', label: 'Moss', color: 'var(--mantine-color-green-6)', disabled: true },
  { value: 'clay', label: 'Clay', color: 'var(--mantine-color-orange-6)' },
];

describe('GdsChipMultiSelect', () => {
  function Chips({ onChange }: { onChange: (value: string[]) => void }) {
    const [value, setValue] = useState<string[]>([]);
    return <GdsChipMultiSelect label="Days" options={days} value={value} onChange={(next) => { setValue(next); onChange(next); }} />;
  }

  it('selects several chips from the keyboard and reports them in option order', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithGds(<Chips onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Days' })).toBeTruthy();

    screen.getByRole('checkbox', { name: 'Tuesday' }).focus();
    await user.keyboard(' ');
    await user.click(screen.getByRole('checkbox', { name: 'Monday' }));
    expect(onChange).toHaveBeenLastCalledWith(['mon', 'tue']);

    await user.click(screen.getByRole('checkbox', { name: 'Tuesday' }));
    expect(onChange).toHaveBeenLastCalledWith(['mon']);
    expect((screen.getByRole('checkbox', { name: 'Wednesday' }) as HTMLInputElement).disabled).toBe(true);
  });
});

describe('GdsColorSwatchGroup', () => {
  function Swatches() {
    const [value, setValue] = useState<string | null>(null);
    return <GdsColorSwatchGroup label="Cover colour" options={colours} value={value} onChange={setValue} />;
  }

  it('is a radio group of named swatches with one tab stop', () => {
    renderWithGds(<Swatches />);
    expect(screen.getByRole('radiogroup', { name: 'Cover colour' })).toBeTruthy();
    expect(screen.getAllByRole('radio').map((radio) => [radio.textContent, radio.tabIndex])).toEqual([['Sea', 0], ['Moss', -1], ['Clay', -1]]);
  });

  it('moves and selects with the arrow keys, Home and End, skipping disabled swatches', async () => {
    const user = userEvent.setup();
    renderWithGds(<Swatches />);
    const radio = (name: string) => screen.getByRole('radio', { name });
    radio('Sea').focus();

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(radio('Clay'));
    expect(radio('Clay').getAttribute('aria-checked')).toBe('true');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(radio('Sea'));
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(radio('Clay'));
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(radio('Sea'));
  });

  it('marks the selected swatch with a check, not colour alone', async () => {
    const user = userEvent.setup();
    const { container } = renderWithGds(<Swatches />);
    await user.click(screen.getByRole('radio', { name: 'Clay' }));
    expect(container.querySelectorAll('[data-gds-swatch-check]')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Clay' }).querySelector('[data-gds-swatch-check]')).toBeTruthy();
  });
});

describe('GdsSegmentedControl as a status choice', () => {
  it('is one choice with targets at the control height', async () => {
    const onChange = vi.fn();
    const { container } = renderWithGds(
      <GdsSegmentedControl ariaLabel="Status" value="open" onChange={onChange} options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }]} />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Done' }));
    expect(onChange).toHaveBeenCalledWith('done');
    const label = container.querySelector<HTMLElement>('.mantine-SegmentedControl-label')!;
    expect(label.style.minHeight).toBe('var(--gds-control-height-md)');
  });
});
