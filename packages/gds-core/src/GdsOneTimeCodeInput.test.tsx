import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithGds } from '../../../test-utils/render';
import { expectNoAxeViolations } from '../../../test-utils/axe';
import { GdsOneTimeCodeInput } from './GdsOneTimeCodeInput.client';
import { de } from './locales/de';

const field = () => screen.getByRole('textbox') as HTMLInputElement;
const paste = (text: string) => fireEvent.paste(field(), { clipboardData: { getData: () => text } });

describe('GdsOneTimeCodeInput', () => {
  it('is one labelled numeric field that offers the received code', async () => {
    const { container } = renderWithGds(<GdsOneTimeCodeInput name="code" required />);
    expect(screen.getByRole('textbox', { name: /One-time code/ })).toBe(field());
    expect(field()).toHaveAttribute('inputmode', 'numeric');
    expect(field()).toHaveAttribute('autocomplete', 'one-time-code');
    expect(field()).toHaveAttribute('name', 'code');
    expect(field()).toBeRequired();
    expect(field()).toHaveAccessibleDescription('6 digits');
    expect(field().style.letterSpacing).toBe('var(--gds-tracking-code)');
    await expectNoAxeViolations(container);
  });

  it('keeps digits only, up to the length, and reports completion once per completed code', () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    renderWithGds(<GdsOneTimeCodeInput length={4} onChange={onChange} onComplete={onComplete} />);
    fireEvent.change(field(), { target: { value: '12a' } });
    expect(field().value).toBe('12');
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: '1234' } });
    fireEvent.change(field(), { target: { value: '12345' } });
    expect(field().value).toBe('1234');
    expect(onChange.mock.calls).toEqual([['12'], ['1234']]);
    expect(onComplete.mock.calls).toEqual([['1234']]);
  });

  it('replaces the field with a pasted code that has separators', () => {
    const onComplete = vi.fn();
    renderWithGds(<GdsOneTimeCodeInput defaultValue="99" onComplete={onComplete} />);
    paste('123-456');
    expect(field().value).toBe('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
    paste('Your code: 654 321');
    expect(field().value).toBe('654321');
  });

  it('reads Arabic, Persian and full-width digits', () => {
    renderWithGds(<GdsOneTimeCodeInput />);
    fireEvent.change(field(), { target: { value: '١٢۳۴５６' } });
    expect(field().value).toBe('123456');
  });

  it('works controlled', () => {
    function Controlled() {
      const [code, setCode] = useState('');
      return <><GdsOneTimeCodeInput value={code} onChange={setCode} /><output>{code}</output></>;
    }
    renderWithGds(<Controlled />);
    fireEvent.change(field(), { target: { value: '42' } });
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('shows the error, disables and focuses', async () => {
    const { container, unmount } = renderWithGds(<GdsOneTimeCodeInput error="The code is wrong." autoFocus />);
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription(/The code is wrong\./);
    expect(field()).toHaveFocus();
    await expectNoAxeViolations(container);
    unmount();
    renderWithGds(<GdsOneTimeCodeInput disabled description={null} />);
    expect(field()).toBeDisabled();
    expect(field()).not.toHaveAccessibleDescription();
  });

  it('translates its label and hint', () => {
    renderWithGds(<GdsOneTimeCodeInput length={8} />, { locale: 'de', messages: de });
    expect(screen.getByRole('textbox', { name: 'Einmalcode' })).toHaveAccessibleDescription('8 Ziffern');
  });

  it('stays left to right on a right-to-left page', () => {
    renderWithGds(<div dir="rtl"><GdsOneTimeCodeInput /></div>);

    // Mantine 9 sets `dir` on the box around the input, which the input inherits.
    expect(field().closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });
});
