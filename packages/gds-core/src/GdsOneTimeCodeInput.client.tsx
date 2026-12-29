'use client';

import { forwardRef, useState } from 'react';
import type { ClipboardEvent, ReactNode } from 'react';
import { TextInput } from '@mantine/core';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';

/** First digit of each decimal digit block a phone keyboard in a supported locale can type. */
const DIGIT_BLOCKS = [0x0660, 0x06f0, 0xff10];

/** Keeps the digits of `value` as 0-9; spaces, dashes and letters are dropped. */
function toDigits(value: string) {
  return Array.from(value, (character) => {
    if (character >= '0' && character <= '9') return character;
    const code = character.charCodeAt(0);
    const block = DIGIT_BLOCKS.find((first) => code >= first && code <= first + 9);
    return block === undefined ? '' : String(code - block);
  }).join('');
}

/** Props for {@link GdsOneTimeCodeInput}. */
export interface GdsOneTimeCodeInputProps {
  /** Number of digits in the code. Defaults to 6. */
  length?: number;
  /** Controlled value, digits only. */
  value?: string;
  /** Initial value when the field keeps its own state. */
  defaultValue?: string;
  /** Called with the digits typed, pasted or autofilled so far. */
  onChange?: (value: string) => void;
  /** Called with the code each time an edit completes it. */
  onComplete?: (value: string) => void;
  /** Visible label. Defaults to the translated "One-time code". */
  label?: ReactNode;
  /** Help text under the label. Defaults to the translated number of digits; `null` removes it. */
  description?: ReactNode;
  /** Message under the field; its presence marks the field invalid. */
  error?: ReactNode;
  /** Blocks typing and focus. */
  disabled?: boolean;
  /** Marks the label and makes the field required in a form. */
  required?: boolean;
  /** Takes focus when the page or the dialog around it opens. */
  autoFocus?: boolean;
  /** Id of the input; generated when omitted. */
  id?: string;
  /** Field name in submitted form data. */
  name?: string;
}

/**
 * One field for a numeric code sent by e-mail, text message or an authenticator app. It opens the
 * numeric keyboard, offers the received code through `one-time-code` autofill, and accepts a pasted
 * code with spaces or dashes. It is a single input, so assistive technology reads one field.
 */
export const GdsOneTimeCodeInput = forwardRef<HTMLInputElement, GdsOneTimeCodeInputProps>(function GdsOneTimeCodeInput({
  length = 6,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  label,
  description,
  error,
  disabled,
  required,
  autoFocus,
  id,
  name,
}, ref) {
  const { t } = useGdsTranslation();
  const size = Math.max(1, Math.floor(length));
  const [ownValue, setOwnValue] = useState(defaultValue);
  const current = toDigits(value ?? ownValue).slice(0, size);

  const commit = (next: string) => {
    const digits = toDigits(next).slice(0, size);
    if (value === undefined) setOwnValue(digits);
    if (digits === current) return;
    onChange?.(digits);
    if (digits.length === size) onComplete?.(digits);
  };

  // A whole code replaces the field, wherever the caret is.
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const digits = toDigits(event.clipboardData.getData('text'));
    if (digits.length < size) return;
    event.preventDefault();
    commit(digits);
  };

  return (
    <TextInput
      ref={ref}
      data-gds-one-time-code=""
      data-autofocus={autoFocus || undefined}
      autoFocus={autoFocus}
      id={id}
      name={name}
      size="md"
      label={label ?? t('gds.oneTimeCode.label', 'One-time code')}
      description={description === undefined ? t('gds.oneTimeCode.digits', '{count} digits').replace('{count}', String(size)) : description}
      error={error}
      disabled={disabled}
      required={required}
      value={current}
      onChange={(event) => commit(event.currentTarget.value)}
      onPaste={handlePaste}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern={`[0-9]{${size}}`}
      dir="ltr"
      styles={{
        input: {
          textAlign: 'center',
          fontFamily: 'var(--gds-font-family-mono)',
          fontSize: 'max(1rem, var(--gds-font-size-lg))',
          letterSpacing: 'var(--gds-tracking-code)',
          // Letter spacing also follows the last digit; the same indent keeps the code centred.
          textIndent: 'var(--gds-tracking-code)',
        },
      }}
    />
  );
});
