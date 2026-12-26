import type { KeyboardEvent } from 'react';

/** Keeps the Enter that accepts an input-method composition from submitting a form. */
export function holdComposingEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
}
