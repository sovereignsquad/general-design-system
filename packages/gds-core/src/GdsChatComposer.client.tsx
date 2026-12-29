'use client';

import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type ClipboardEvent, type ComponentPropsWithoutRef, type KeyboardEvent, type ReactNode, type Ref,
} from 'react';
import { ActionIcon, Box, Group, Paper, Stack, Text, Textarea, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';
import { useGdsTranslation } from '@sovereignsquad/gds-theme';
import { GDS_ERROR_TEXT_COLOR } from './error-text';
import { GdsIcons } from './icons';
import { useCoarsePointer } from './useCoarsePointer.client';

/** A person or thing that can be mentioned. */
export interface GdsChatMention {
  id: string;
  /** Name inserted after `@`. */
  label: string;
  /** Second line in the suggestion list. */
  description?: string;
}

/** What {@link GdsChatComposer} hands to `onSend`. */
export interface GdsChatComposerMessage {
  text: string;
  attachments: File[];
}

/** Attributes and handlers for the text field of {@link GdsChatComposer}. */
export interface GdsChatComposerInputProps extends Omit<
  ComponentPropsWithoutRef<'textarea'>,
  'value' | 'defaultValue' | 'onChange' | 'disabled' | 'maxLength' | 'placeholder' | 'aria-label' | 'children' | 'className' | 'style' | 'rows' | 'cols' | 'color' | 'size'
> {
  /** The field itself, for example to focus it. */
  ref?: Ref<HTMLTextAreaElement>;
  [attribute: `data-${string}`]: unknown;
}

/** Props for {@link GdsChatComposer}. */
export interface GdsChatComposerProps {
  /** Text of the field. The composer is controlled: clear it after sending. */
  value: string;
  /** Called with the text on every edit. */
  onChange: (value: string) => void;
  /** Called on the send button, and on Enter where the pointer is fine. */
  onSend: (message: GdsChatComposerMessage) => void;
  /** Attached files. Attaching is offered when `onAttachmentsChange` is set. */
  attachments?: File[];
  /** Called when files are attached or removed. */
  onAttachmentsChange?: (files: File[]) => void;
  /** File types offered and accepted, as an `accept` attribute. Defaults to `image/*`. */
  accept?: string;
  /** Most files attached at once. Defaults to 4. */
  maxAttachments?: number;
  /** Largest file in bytes. */
  maxAttachmentBytes?: number;
  /** Who can be mentioned with `@`. */
  mentions?: GdsChatMention[];
  /** Called with the text after `@`, or `null` when no mention is being typed, to load `mentions`. */
  onMentionQuery?: (query: string | null) => void;
  /** Called after a suggestion is inserted. */
  onMentionSelect?: (mention: GdsChatMention) => void;
  /**
   * Most suggestion rows shown at once; further rows scroll. A cap in CSS length is set with
   * `--gds-chat-mention-list-max-height`, which also shows whole rows.
   */
  mentionListMaxRows?: number;
  /** Longest message, in UTF-16 code units; shows a counter. */
  maxLength?: number;
  /** Disables the whole composer. */
  disabled?: boolean;
  /** A message is being sent: the field stays usable and sending is off. */
  sending?: boolean;
  /** Accessible name of the field. */
  label?: string;
  /** Replaces the translated placeholder. */
  placeholder?: string;
  /** Replaces the translated name of the send button. */
  sendLabel?: string;
  /** Content above the field, such as the message being replied to. */
  header?: ReactNode;
  /** Height of the field and its buttons: `lg` or the smaller touch-target size `md`. Defaults to `lg`. */
  controlSize?: 'md' | 'lg';
  /**
   * Attributes and handlers for the field, such as `id`, `ref`, `onFocus` or `autoCapitalize`.
   * Handlers run before the composer's own; `preventDefault()` in `onKeyDown` or `onPaste` skips
   * the composer's. Text, limit, name and state are set with the composer's props.
   */
  inputProps?: GdsChatComposerInputProps;
}

const MENTION = /(?:^|\s)@([^\s@]{0,50})$/;
const MAX_SUGGESTIONS = 8;

function matchesAccept(file: File, accept: string) {
  return accept.split(',').map((rule) => rule.trim().toLowerCase()).some((rule) => {
    if (!rule) return false;
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith('/*')) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
    return file.type.toLowerCase() === rule;
  });
}

function AttachmentPreview({ file, removeLabel, onRemove, disabled }: { file: File; removeLabel: string; onRemove: () => void; disabled?: boolean }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') return undefined;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  return (
    <Paper component="li" withBorder p="card-padding-xtight" radius="var(--gds-radius-thumbnail)">
      <Group gap="inline-gap-xtight" wrap="nowrap">
        {url ? (
          <Box component="img" src={url} alt="" style={{ inlineSize: 'var(--gds-control-height-lg)', blockSize: 'var(--gds-control-height-lg)', objectFit: 'cover', borderRadius: 'var(--gds-radius-sm)' }} />
        ) : null}
        <Text size="xs" truncate maw="12ch">{file.name}</Text>
        <ActionIcon variant="subtle" aria-label={removeLabel} onClick={onRemove} disabled={disabled} style={{ minInlineSize: 'var(--gds-control-height-md)', minBlockSize: 'var(--gds-control-height-md)' }}>
          <GdsIcons.Close size="1rem" />
        </ActionIcon>
      </Group>
    </Paper>
  );
}

/**
 * Message composer: a controlled field with `@` mention suggestions and image attachments by
 * button or paste. With a mouse or trackpad Enter sends and Shift+Enter breaks the line; on a
 * touch screen (coarse pointer) Return breaks the line and the send button sends. Nothing sends
 * while an input method is composing. It needs no form element, keeps focus in the field after sending, and
 * stays in view when the on-screen keyboard opens.
 */
export function GdsChatComposer({
  value,
  onChange,
  onSend,
  attachments = [],
  onAttachmentsChange,
  accept = 'image/*',
  maxAttachments = 4,
  maxAttachmentBytes,
  mentions,
  onMentionQuery,
  onMentionSelect,
  mentionListMaxRows,
  maxLength,
  disabled = false,
  sending = false,
  label,
  placeholder,
  sendLabel,
  header,
  controlSize = 'lg',
  inputProps = {},
}: GdsChatComposerProps) {
  const { t } = useGdsTranslation();
  const coarse = useCoarsePointer();
  const listId = useId();
  const countId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const { ref: inputRef, ...fieldProps } = inputProps;
  const mergedFieldRef = useMergedRef(fieldRef, inputRef);
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState<number>();
  const caretAfterInsert = useRef<number | null>(null);
  const [caret, setCaret] = useState(value.length);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [error, setError] = useState('');

  const before = value.slice(0, caret);
  const match = mentions || onMentionQuery ? MENTION.exec(before) : null;
  const query = match ? match[1] : null;
  const start = match ? caret - match[1].length - 1 : -1;
  const lowered = query?.toLocaleLowerCase() ?? '';
  const suggestions = query === null || dismissed === start
    ? []
    : (mentions ?? []).filter((mention) => mention.label.toLocaleLowerCase().includes(lowered)).slice(0, MAX_SUGGESTIONS);
  const open = !disabled && suggestions.length > 0;
  const current = Math.min(active, suggestions.length - 1);
  const optionId = (index: number) => `${listId}-option-${index}`;

  const notifyQuery = useRef(onMentionQuery);
  notifyQuery.current = onMentionQuery;
  useEffect(() => {
    notifyQuery.current?.(query);
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (query === null) setDismissed(null);
  }, [query]);

  useEffect(() => {
    const position = caretAfterInsert.current;
    if (position === null) return;
    caretAfterInsert.current = null;
    fieldRef.current?.setSelectionRange(position, position);
    setCaret(position);
  }, [value]);

  // The keyboard shrinks the visual viewport without moving the layout; bring the field back.
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? null : window.visualViewport;
    if (!viewport) return undefined;
    const reveal = () => {
      if (rootRef.current?.contains(document.activeElement)) rootRef.current.scrollIntoView?.({ block: 'nearest' });
    };
    viewport.addEventListener('resize', reveal);
    return () => viewport.removeEventListener('resize', reveal);
  }, []);

  // The list is as tall as the whole rows that fit beside the rest of the composer on screen,
  // within the app's height and row limits.
  const fitList = useCallback(() => {
    const root = rootRef.current;
    const list = listRef.current;
    if (!root || !list) return;
    const visible = window.visualViewport?.height ?? window.innerHeight;
    let room = visible - (root.offsetHeight - list.offsetHeight);
    // The browser resolves the token's length: apply it alone, then read the list's height.
    const applied = list.style.maxBlockSize;
    list.style.maxBlockSize = 'var(--gds-chat-mention-list-max-height, none)';
    const capped = list.getBoundingClientRect().height;
    list.style.maxBlockSize = applied;
    if (capped > 0) room = Math.min(room, capped);
    const rows = Array.from(list.children) as HTMLElement[];
    const limit = mentionListMaxRows === undefined ? rows.length : Math.max(1, Math.floor(mentionListMaxRows));
    let height = 0;
    for (const row of rows.slice(0, limit)) {
      const rowHeight = row.getBoundingClientRect().height;
      // Half a pixel absorbs the rounding of fractional row heights.
      if (height > 0 && height + rowHeight > room + 0.5) break;
      height += rowHeight;
    }
    setListHeight(height || undefined);
  }, [mentionListMaxRows]);

  useLayoutEffect(() => {
    if (open) fitList();
  });

  useEffect(() => {
    if (!open) return undefined;
    const target: EventTarget = window.visualViewport ?? window;
    target.addEventListener('resize', fitList);
    return () => target.removeEventListener('resize', fitList);
  }, [open, fitList]);

  useEffect(() => {
    if (open) listRef.current?.children[current]?.scrollIntoView?.({ block: 'nearest' });
  }, [open, current, listHeight]);

  const canAttach = Boolean(onAttachmentsChange);
  const overLimit = maxLength !== undefined && value.length > maxLength;
  const canSend = !disabled && !sending && !overLimit && (value.trim() !== '' || attachments.length > 0);

  const send = () => {
    if (!canSend) return;
    setError('');
    onSend({ text: value.trim(), attachments });
    fieldRef.current?.focus();
  };

  const insert = (mention: GdsChatMention) => {
    const inserted = `@${mention.label} `;
    const next = value.slice(0, start) + inserted + value.slice(caret);
    if (maxLength !== undefined && next.length > maxLength) return;
    caretAfterInsert.current = start + inserted.length;
    onChange(next);
    onMentionSelect?.(mention);
    fieldRef.current?.focus();
  };

  const attach = useCallback((files: File[]) => {
    if (!onAttachmentsChange || disabled || files.length === 0) return;
    let problem = '';
    const added = files.filter((file) => {
      if (!matchesAccept(file, accept)) {
        problem = t('gds.chatComposer.unsupported', '{name} is not a supported file type').replace('{name}', file.name);
        return false;
      }
      if (maxAttachmentBytes !== undefined && file.size > maxAttachmentBytes) {
        problem = t('gds.chatComposer.tooLarge', '{name} is too large').replace('{name}', file.name);
        return false;
      }
      return true;
    });
    const room = Math.max(0, maxAttachments - attachments.length);
    if (added.length > room) problem = t('gds.chatComposer.tooMany', 'Attachment limit: {max}').replace('{max}', String(maxAttachments));
    setError(problem);
    if (room > 0 && added.length > 0) onAttachmentsChange([...attachments, ...added.slice(0, room)]);
  }, [onAttachmentsChange, disabled, accept, maxAttachmentBytes, maxAttachments, attachments, t]);

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    fieldProps.onPaste?.(event);
    if (event.defaultPrevented) return;
    const files = Array.from(event.clipboardData?.files ?? []);
    if (!canAttach || files.length === 0) return;
    event.preventDefault();
    attach(files);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    fieldProps.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    // 229 is what some browsers report for the Enter that ends a composition.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive((current + step + suggestions.length) % suggestions.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        if (event.shiftKey) return;
        event.preventDefault();
        insert(suggestions[current]);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setDismissed(start);
        return;
      }
    }
    if (event.key === 'Enter' && !event.shiftKey && !coarse) {
      event.preventDefault();
      send();
    }
  };

  const fieldLabel = label ?? t('gds.chatComposer.label', 'Message');
  const counter = maxLength === undefined ? null : t('gds.chatComposer.count', '{count} of {max} characters')
    .replace('{count}', String(value.length))
    .replace('{max}', String(maxLength));
  const describedBy = [fieldProps['aria-describedby'], counter ? countId : null].filter(Boolean).join(' ');
  const invalid = overLimit || (fieldProps['aria-invalid'] ?? false);
  // Mantine's input drops both attributes when they are passed as props.
  useLayoutEffect(() => {
    if (describedBy) fieldRef.current?.setAttribute('aria-describedby', describedBy);
    else fieldRef.current?.removeAttribute('aria-describedby');
    fieldRef.current?.setAttribute('aria-invalid', String(invalid));
  });
  const controlHeight = `var(--gds-control-height-${controlSize})`;
  const touchTarget = { minInlineSize: controlHeight, minBlockSize: controlHeight };

  return (
    <Stack ref={rootRef} gap="stack-gap-xtight" data-gds-chat-composer="" data-gds-pull-ignore="">
      {header}
      {attachments.length > 0 ? (
        <Group component="ul" gap="inline-gap-xtight" m={0} p={0} style={{ listStyle: 'none' }} aria-label={t('gds.chatComposer.attachments', 'Attachments')}>
          {attachments.map((file, index) => (
            <AttachmentPreview
              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
              file={file}
              disabled={disabled}
              removeLabel={t('gds.chatComposer.remove', 'Remove {name}').replace('{name}', file.name)}
              onRemove={() => {
                onAttachmentsChange?.(attachments.filter((_, at) => at !== index));
                fieldRef.current?.focus();
              }}
            />
          ))}
        </Group>
      ) : null}
      {open ? (
        <Paper withBorder p="card-padding-2xtight" radius="var(--gds-radius-surface)">
          <Box ref={listRef} id={listId} role="listbox" aria-label={t('gds.chatComposer.suggestions', 'Mention suggestions')} style={{ maxBlockSize: listHeight, overflowY: 'auto', overscrollBehavior: 'contain', scrollSnapType: 'y mandatory' }}>
            {suggestions.map((mention, index) => (
              <UnstyledButton
                key={mention.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === current}
                tabIndex={-1}
                // Keeps focus, and the on-screen keyboard, in the field.
                onMouseDown={(event: React.MouseEvent) => event.preventDefault()}
                onClick={() => insert(mention)}
                onMouseEnter={() => setActive(index)}
                style={{
                  display: 'block',
                  scrollSnapAlign: 'start',
                  inlineSize: '100%',
                  minBlockSize: 'var(--gds-control-height-lg)',
                  padding: 'var(--gds-space-list-item-padding) var(--gds-space-panel-padding-tight)',
                  borderRadius: 'var(--gds-radius-sm)',
                  background: index === current ? 'var(--gds-nav-active-bg)' : undefined,
                  color: index === current ? 'var(--gds-nav-active-fg)' : undefined,
                }}
              >
                <Text size="sm" fw={500}>{mention.label}</Text>
                {mention.description ? <Text size="xs">{mention.description}</Text> : null}
              </UnstyledButton>
            ))}
          </Box>
        </Paper>
      ) : null}
      <Group gap="inline-gap-xtight" align="flex-end" wrap="nowrap">
        {canAttach ? (
          <>
            <ActionIcon variant="subtle" size="lg" style={touchTarget} aria-label={t('gds.chatComposer.attach', 'Attach a file')} disabled={disabled} onClick={() => fileRef.current?.click()}>
              <GdsIcons.Attach size="1.1rem" />
            </ActionIcon>
            <input
              ref={fileRef}
              type="file"
              hidden
              multiple={maxAttachments > 1}
              accept={accept}
              data-gds-chat-composer-file=""
              onChange={(event) => {
                attach(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = '';
              }}
            />
          </>
        ) : null}
        <Textarea
          // Phones otherwise offer to fill in a contact.
          autoComplete="off"
          enterKeyHint={coarse ? 'enter' : 'send'}
          {...fieldProps}
          ref={mergedFieldRef}
          value={value}
          onChange={(event) => {
            setCaret(event.currentTarget.selectionStart);
            onChange(event.currentTarget.value);
          }}
          onSelect={(event) => {
            fieldProps.onSelect?.(event);
            setCaret(event.currentTarget.selectionStart);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder={placeholder ?? t('gds.chatComposer.placeholder', 'Write a message')}
          aria-label={fieldLabel}
          aria-autocomplete={mentions || onMentionQuery ? 'list' : undefined}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open ? optionId(current) : undefined}
          maxLength={maxLength}
          disabled={disabled}
          autosize
          minRows={1}
          // An empty field measures its placeholder, which would wrap it to a second line.
          maxRows={value ? 5 : 1}
          styles={controlSize === 'md' ? { input: { minBlockSize: controlHeight, paddingBlock: `calc((${controlHeight} - 1lh - 2 * var(--gds-stroke-width, 0.0625rem)) / 2)` } } : undefined}
          style={{ flex: 1, minWidth: 0 }}
        />
        <ActionIcon
          size="lg"
          style={touchTarget}
          aria-label={sendLabel ?? t('gds.chatComposer.send', 'Send')}
          disabled={!canSend}
          loading={sending}
          onMouseDown={(event) => event.preventDefault()}
          onClick={send}
        >
          <GdsIcons.Send size="1.1rem" />
        </ActionIcon>
      </Group>
      {counter ? <Text id={countId} size="xs" c="dimmed" ta="end">{counter}</Text> : null}
      {/* The alert region stays mounted so it is announced; empty, it takes no space. */}
      <Text role="alert" size="xs" c={GDS_ERROR_TEXT_COLOR} data-gds-chat-composer-error="">{error}</Text>
      <VisuallyHidden role="status">
        {open ? t('gds.chatComposer.suggestionCount', 'Suggestions: {count}').replace('{count}', String(suggestions.length)) : ''}
      </VisuallyHidden>
    </Stack>
  );
}
