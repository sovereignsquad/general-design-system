'use client';

import { forwardRef, useRef } from 'react';
import { GdsButton, type GdsButtonProps } from './GdsButton';

/** Props for {@link GdsFileButton}. */
export interface GdsFileButtonProps extends Omit<GdsButtonProps, 'component' | 'href' | 'target' | 'rel' | 'type' | 'name' | 'value' | 'onClick'> {
  /** Called with the chosen files; not called when the reader cancels. */
  onFiles: (files: File[]) => void;
  /**
   * File types offered in the file dialog, such as `image/*` or `.pdf,.csv`. A reader can still
   * choose another type, so check the files you receive.
   */
  accept?: string;
  /** Lets the reader choose more than one file. Off by default. */
  multiple?: boolean;
}

/**
 * Button that opens the device's file dialog. It is a normal button for the keyboard and a screen
 * reader: Enter and Space open the dialog, its label names it, and focus returns to it. Choosing
 * the same file again reports it again. Show the chosen files, and any error, next to the button.
 * For a drop area use {@link UploadDropzone}.
 *
 * @example
 * ```tsx
 * <GdsFileButton accept="image/*" onFiles={([photo]) => upload(photo)}>Change photo</GdsFileButton>
 * ```
 */
export const GdsFileButton = forwardRef<HTMLButtonElement, GdsFileButtonProps>(function GdsFileButton(
  { onFiles, accept, multiple = false, ...props },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <GdsButton ref={ref} {...props} type="button" onClick={() => inputRef.current?.click()} />
      <input
        ref={inputRef}
        type="file"
        hidden
        aria-hidden="true"
        tabIndex={-1}
        accept={accept}
        multiple={multiple}
        // The click that opens the dialog is not a second click on whatever holds the button.
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          // An input that keeps its value reports no change when the same file is chosen again.
          event.currentTarget.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
});
