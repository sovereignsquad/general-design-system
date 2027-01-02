'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { ReactNode } from 'react';
import { gdsDevWarnOnce, useGdsTranslation } from '@sovereignsquad/gds-theme';
import { Alert, Button, Group, Paper, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { ConfirmDialog, type GdsTypedTextMatch } from './ConfirmDialog';
import { holdComposingEnter } from './composingEnter';
import { GdsNotificationProvider, GdsToastViewport, useGdsNotifications, type GdsToastViewportProps } from './Notifications.client';
import type { GdsNotificationMessage } from './Notifications.shared';
import type { SemanticAction } from './vocabulary';

/** Description of a confirmation prompt shown by `useGdsConfirm().confirm`. */
export interface ConfirmRequest {
  id?: string;
  title: string;
  message: ReactNode;
  /** Name of the target being acted on, shown in bold above the message. */
  targetName?: string;
  /** Requires the user to type `targetName` before the confirm button is enabled. */
  requireTypedTarget?: boolean;
  /** How the typed text is compared with `targetName`; defaults to `exact`. */
  typedTargetMatch?: GdsTypedTextMatch;
  /** Visible label of the confirm button; defaults to the `confirmAction` vocabulary label. */
  confirmLabel?: ReactNode;
  /** Visible label of the cancel button; defaults to the `cancelAction` vocabulary label. */
  cancelLabel?: ReactNode;
  /** Consequence text rendered beneath the message. */
  consequence?: ReactNode;
  /** Semantic action id for the confirm button; defaults to `confirm` (or `delete` when `danger`). */
  confirmAction?: SemanticAction;
  /** Semantic action id for the cancel button; defaults to `cancel`. */
  cancelAction?: SemanticAction;
  /** Styles the dialog as destructive (red confirm button). */
  danger?: boolean;
}

/**
 * Makes `requireTypedTarget: true` without `targetName` a type error. `TTyped` is inferred from the
 * request; a value only known as `boolean` is accepted and checked in development instead.
 */
export type GdsTypedTargetGuard<TTyped extends boolean> =
  { requireTypedTarget?: TTyped } & ([TTyped] extends [true] ? { targetName: string } : unknown);

/** A request for text, shown by `useGdsConfirm().prompt`. */
export interface GdsPromptRequest {
  /** Identifies the dialog in confirmation events. */
  id?: string;
  title: string;
  /** Label and accessible name of the text field. */
  label: string;
  /** Help text under the label. */
  description?: ReactNode;
  /** Initial value. It is selected when the dialog opens; in a `multiline` field the cursor goes to its end. */
  defaultValue?: string;
  placeholder?: string;
  /**
   * Shows a field for several lines that grows with the text. Enter starts a new line, and Ctrl or
   * Command with Enter submits.
   */
  multiline?: boolean;
  /** Called with the text as it is typed, for example to keep a draft for the next `defaultValue`. */
  onChange?: (value: string) => void;
  /** Semantic action id for the confirm button; defaults to `save`. */
  confirmAction?: SemanticAction;
  /** Semantic action id for the cancel button; defaults to `cancel`. */
  cancelAction?: SemanticAction;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  /** An empty value cannot be submitted; defaults to true. */
  required?: boolean;
  /** Removes surrounding spaces from the value; defaults to true. */
  trim?: boolean;
  /** Longest value the field accepts. The remaining count is shown. */
  maxLength?: number;
  /** Return `true` to accept the value, or the message to show under the field. */
  validate?: (value: string) => true | string | Promise<true | string>;
}

/** Imperative confirmation API provided by `GdsConfirmProvider` and read via `useGdsConfirm`. */
export interface GdsConfirmApi {
  /** Opens a yes/no confirmation and resolves to whether the user confirmed. */
  confirm: <TTyped extends boolean = false>(request: Omit<ConfirmRequest, 'requireTypedTarget'> & GdsTypedTargetGuard<TTyped>) => Promise<boolean>;
  /** Opens a pre-marked destructive confirmation that requires a target name. */
  confirmDestructive: (request: ConfirmRequest & { targetName: string }) => Promise<boolean>;
  /** Runs a full destructive-action flow (validate, execute, optional undo) and resolves with the result. */
  confirmAction: <TPayload = unknown, TTyped extends boolean = false>(request: Omit<GdsConfirmationRequest<TPayload>, 'requireTypedTarget'> & GdsTypedTargetGuard<TTyped>) => Promise<GdsDestructiveActionResult<TPayload>>;
  /** Asks for text, one line or `multiline`, and resolves to it, or to `null` when the user cancels. */
  prompt: (request: GdsPromptRequest) => Promise<string | null>;
}

/** Relative risk of a confirmed action, used to derive default danger styling and event metadata. */
export type GdsRiskLevel = 'low' | 'medium' | 'high' | 'critical';
/** Lifecycle status of a destructive-action confirmation. */
export type GdsConfirmationStatus = 'idle' | 'open' | 'validating' | 'executing' | 'succeeded' | 'failed' | 'undoable' | 'cancelled';
/** Telemetry event types emitted over a confirmation's lifecycle. */
export type GdsConfirmationEventType = 'opened' | 'cancelled' | 'confirmed' | 'failed' | 'retry' | 'undo_started' | 'undo_completed';

/** Undo policy for a confirmed action, exposing a time-boxed undo affordance. */
export interface GdsUndoPolicy<TPayload = unknown> {
  /** How long, in milliseconds, undo stays available after the action succeeds. */
  windowMs: number;
  /** Label for the undo button; defaults to "Undo". */
  label?: string;
  /** Invoked when the user triggers undo within the window. */
  onUndo: (payload: TPayload) => void | Promise<void>;
}

/** A destructive-action request carrying a payload plus optional validation, execution, timeout, retry, and undo behavior. */
export interface GdsConfirmationRequest<TPayload = unknown> extends ConfirmRequest {
  payload: TPayload;
  riskLevel?: GdsRiskLevel;
  /** Preview node rendered inside the dialog body. */
  preview?: ReactNode;
  /** Pre-execution check; return `true` to proceed, or a string/false to abort with a message. */
  validateTarget?: (payload: TPayload) => boolean | string | Promise<boolean | string>;
  /** Performs the action once confirmed and validated. */
  execute?: (payload: TPayload) => void | Promise<void>;
  /** Milliseconds before `execute` is treated as timed out; defaults to the provider's timeout. */
  timeoutMs?: number;
  /** Allows re-running the action from the failed state. */
  retryable?: boolean;
  undo?: GdsUndoPolicy<TPayload>;
}

/** Result returned by `confirmAction`, reporting the final status and any undo window. */
export interface GdsDestructiveActionResult<TPayload = unknown> {
  status: GdsConfirmationStatus;
  payload?: TPayload;
  error?: string;
  /** Epoch-ms deadline until which undo remains available, when the action is undoable. */
  undoUntil?: number;
}

/** Metadata-only telemetry event describing a confirmation lifecycle transition. */
export interface GdsConfirmationEvent {
  type: GdsConfirmationEventType;
  id: string;
  riskLevel: GdsRiskLevel;
  status: GdsConfirmationStatus;
  timestamp: number;
  privacy: 'metadata-only';
}

/** Props for `GdsConfirmProvider`. */
export interface GdsConfirmProviderProps {
  children: ReactNode;
  /** Default execute timeout in ms applied when a request omits `timeoutMs`. Defaults to 10000. */
  defaultTimeoutMs?: number;
  onConfirmationEvent?: (event: GdsConfirmationEvent) => void;
}

type ActiveConfirmRequest =
  | (ConfirmRequest & {
    mode: 'boolean';
    status: GdsConfirmationStatus;
    resolve: (confirmed: boolean) => void;
  })
  | (GdsConfirmationRequest<any> & {
    mode: 'action';
    status: GdsConfirmationStatus;
    error?: string;
    resolve: (result: GdsDestructiveActionResult<any>) => void;
  });

interface UndoState {
  id: string;
  /** Caller label; the translated default is resolved at render. */
  label?: string;
  expiresAt: number;
  onUndo: () => Promise<void>;
}

const GdsConfirmContext = createContext<GdsConfirmApi | null>(null);

function createConfirmationEvent(type: GdsConfirmationEventType, request: Pick<ConfirmRequest, 'id' | 'danger'> & { riskLevel?: GdsRiskLevel }, status: GdsConfirmationStatus): GdsConfirmationEvent {
  return {
    type,
    id: request.id ?? 'confirmation',
    riskLevel: request.riskLevel ?? (request.danger ? 'high' : 'medium'),
    status,
    timestamp: Date.now(),
    privacy: 'metadata-only',
  };
}

function timeoutPromise(timeoutMs: number, message: string) {
  return new Promise<never>((_, reject) => {
    window.setTimeout(() => reject(new Error(message)), timeoutMs);
  });
}

function PromptDialog({ request, onDone }: { request: GdsPromptRequest; onDone: (value: string | null) => void }) {
  const { t } = useGdsTranslation();
  const { required = true, trim = true, maxLength, validate } = request;
  const [value, setValue] = useState(request.defaultValue ?? '');
  const [error, setError] = useState<string>();
  const [validating, setValidating] = useState(false);
  const selected = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const result = trim ? value.trim() : value;

  const submit = async () => {
    if (!validate) {
      onDone(result);
      return;
    }
    setValidating(true);
    let outcome: true | string;
    try {
      outcome = await validate(result);
    } catch {
      outcome = t('gds.confirm.failedDescription', 'The action did not complete.');
    }
    // Cancelled or replaced while validating: the promise is already settled.
    if (!open.current) return;
    setValidating(false);
    if (outcome === true) onDone(result);
    else setError(outcome);
  };

  const remaining = maxLength === undefined
    ? undefined
    : t('gds.confirm.charactersLeft', '{count} characters left').replace('{count}', String(Math.max(0, maxLength - value.length)));

  const change = (next: string) => {
    setValue(next);
    setError(undefined);
    request.onChange?.(next);
  };
  const fieldProps = {
    label: request.label,
    description: request.description || remaining ? (
      <>
        {request.description}
        {request.description && remaining ? ' ' : null}
        {remaining}
      </>
    ) : undefined,
    error,
    value,
    placeholder: request.placeholder,
    maxLength,
    readOnly: validating,
    'data-autofocus': true,
  };
  const onMultilineKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <ConfirmDialog
      opened
      onClose={() => onDone(null)}
      onConfirm={() => void submit()}
      title={request.title}
      confirmAction={request.confirmAction ?? 'save'}
      cancelAction={request.cancelAction ?? 'cancel'}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      isDanger={false}
      loading={validating}
      confirmDisabled={required && !result.trim()}
      field={request.multiline ? (
        <Textarea
          {...fieldProps}
          autosize
          minRows={3}
          maxRows={8}
          onChange={(event) => change(event.currentTarget.value)}
          onKeyDown={onMultilineKeyDown}
          onFocus={(event) => {
            if (!selected.current) event.currentTarget.setSelectionRange(value.length, value.length);
            selected.current = true;
          }}
        />
      ) : (
        <TextInput
          {...fieldProps}
          onChange={(event) => change(event.currentTarget.value)}
          onKeyDown={holdComposingEnter}
          onFocus={(event) => {
            if (!selected.current) event.currentTarget.select();
            selected.current = true;
          }}
        />
      )}
    >
      {null}
    </ConfirmDialog>
  );
}

/**
 * Provides the imperative confirmation API and renders the shared `ConfirmDialog`
 * plus an undo banner. Handles boolean confirms and full destructive-action flows
 * (validate, then execute with a timeout, then an optional time-boxed undo),
 * restoring focus on close and emitting metadata-only lifecycle events.
 */
export function GdsConfirmProvider({
  children,
  defaultTimeoutMs = 10000,
  onConfirmationEvent,
}: GdsConfirmProviderProps) {
  const { t } = useGdsTranslation();
  const [activeRequest, setActiveRequest] = useState<ActiveConfirmRequest | null>(null);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const activeResolver = useRef<((confirmed: boolean) => void) | null>(null);
  const actionResolver = useRef<((result: GdsDestructiveActionResult<unknown>) => void) | null>(null);
  const focusReturnTarget = useRef<HTMLElement | null>(null);
  const [promptState, setPromptState] = useState<{ request: GdsPromptRequest; key: number } | null>(null);
  const promptResolver = useRef<((value: string | null) => void) | null>(null);
  const promptCount = useRef(0);
  /** The validate-and-execute run that owns the open dialog, if one is in progress. */
  const runningAction = useRef<object | null>(null);

  const emit = useCallback((type: GdsConfirmationEventType, request: Pick<ConfirmRequest, 'id' | 'danger'> & { riskLevel?: GdsRiskLevel }, status: GdsConfirmationStatus) => {
    onConfirmationEvent?.(createConfirmationEvent(type, request, status));
  }, [onConfirmationEvent]);

  const restoreFocus = useCallback(() => {
    const target = focusReturnTarget.current;
    focusReturnTarget.current = null;
    if (target) window.setTimeout(() => target.focus(), 0);
  }, []);

  /**
   * Settles whatever is open as cancelled, and keeps the element focus goes back to. A running action
   * cannot be cancelled: it is detached from the dialog and resolves with its own result.
   */
  const supersede = useCallback(() => {
    if (!activeResolver.current && !actionResolver.current && !promptResolver.current) {
      focusReturnTarget.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    activeResolver.current?.(false);
    if (!runningAction.current) actionResolver.current?.({ status: 'cancelled' });
    runningAction.current = null;
    promptResolver.current?.(null);
    activeResolver.current = null;
    actionResolver.current = null;
    promptResolver.current = null;
    setActiveRequest(null);
    setPromptState(null);
  }, []);

  const openConfirm = useCallback((request: ConfirmRequest) => new Promise<boolean>((resolve) => {
    if (request.requireTypedTarget && !request.targetName) {
      gdsDevWarnOnce('GdsConfirm:typed-target', 'useGdsConfirm: requireTypedTarget needs targetName; without it nothing has to be typed.');
    }
    supersede();
    activeResolver.current = resolve;
    emit('opened', request, 'open');
    setActiveRequest({ ...request, mode: 'boolean', status: 'open', resolve });
  }), [emit, supersede]);

  const openActionConfirm = useCallback(<TPayload,>(request: GdsConfirmationRequest<TPayload>) => new Promise<GdsDestructiveActionResult<TPayload>>((resolve) => {
    if (request.requireTypedTarget && !request.targetName) {
      gdsDevWarnOnce('GdsConfirm:typed-target', 'useGdsConfirm: requireTypedTarget needs targetName; without it nothing has to be typed.');
    }
    supersede();
    const resolver = resolve as (result: GdsDestructiveActionResult<any>) => void;
    actionResolver.current = resolver;
    emit('opened', request, 'open');
    const isDanger = request.danger ?? (request.riskLevel === 'high' || request.riskLevel === 'critical');
    setActiveRequest({
      ...request,
      mode: 'action',
      status: 'open',
      danger: isDanger,
      confirmAction: request.confirmAction ?? (isDanger ? 'delete' : 'confirm'),
      resolve: resolver,
    });
  }), [emit, supersede]);

  const openPrompt = useCallback((request: GdsPromptRequest) => new Promise<string | null>((resolve) => {
    supersede();
    promptResolver.current = resolve;
    emit('opened', { id: request.id }, 'open');
    promptCount.current += 1;
    setPromptState({ request, key: promptCount.current });
  }), [emit, supersede]);

  const resolvePrompt = useCallback((value: string | null) => {
    if (promptState) {
      emit(value === null ? 'cancelled' : 'confirmed', { id: promptState.request.id }, value === null ? 'cancelled' : 'succeeded');
    }
    promptResolver.current?.(value);
    promptResolver.current = null;
    setPromptState(null);
    restoreFocus();
  }, [promptState, emit, restoreFocus]);

  const resolveActive = useCallback((confirmed: boolean) => {
    if (activeRequest?.mode === 'boolean') {
      emit(confirmed ? 'confirmed' : 'cancelled', activeRequest, confirmed ? 'succeeded' : 'cancelled');
    }
    activeResolver.current?.(confirmed);
    activeResolver.current = null;
    setActiveRequest(null);
    restoreFocus();
  }, [activeRequest, emit, restoreFocus]);

  const cancelAction = useCallback(() => {
    if (runningAction.current) return;
    if (activeRequest?.mode === 'action') {
      emit('cancelled', activeRequest, 'cancelled');
      actionResolver.current?.({ status: 'cancelled', payload: activeRequest.payload });
      actionResolver.current = null;
    }
    setActiveRequest(null);
    restoreFocus();
  }, [activeRequest, emit, restoreFocus]);

  const runAction = useCallback(async (retry = false) => {
    if (!activeRequest || activeRequest.mode !== 'action') return;
    const request = activeRequest;
    const resolve = actionResolver.current;
    if (!resolve || runningAction.current) return;
    const run = {};
    runningAction.current = run;
    // False once another request has taken over the dialog.
    const ownsDialog = () => runningAction.current === run;
    if (retry) emit('retry', request, 'executing');
    setActiveRequest({ ...request, status: request.validateTarget ? 'validating' : 'executing', error: undefined });

    try {
      if (request.validateTarget) {
        const validation = await request.validateTarget(request.payload);
        if (validation !== true) {
          throw new Error(typeof validation === 'string' ? validation : t('gds.confirm.validationFailed', 'The target could not be validated.'));
        }
      }

      if (ownsDialog()) setActiveRequest({ ...request, status: 'executing', error: undefined });
      if (request.execute) {
        await Promise.race([
          request.execute(request.payload),
          timeoutPromise(request.timeoutMs ?? defaultTimeoutMs, t('gds.confirm.timedOut', 'The action took too long.')),
        ]);
      }

      emit('confirmed', request, request.undo ? 'undoable' : 'succeeded');
      if (request.undo) {
        const expiresAt = Date.now() + request.undo.windowMs;
        const undoPolicy = request.undo;
        setUndoState({
          id: request.id ?? 'confirmation-undo',
          label: undoPolicy.label,
          expiresAt,
          onUndo: async () => {
            emit('undo_started', request, 'undoable');
            await undoPolicy.onUndo(request.payload);
            emit('undo_completed', request, 'succeeded');
            setUndoState(null);
          },
        });
        window.setTimeout(() => {
          setUndoState((current) => (current?.expiresAt === expiresAt ? null : current));
        }, request.undo.windowMs);
        resolve({ status: 'undoable', payload: request.payload, undoUntil: expiresAt });
      } else {
        resolve({ status: 'succeeded', payload: request.payload });
      }
      if (ownsDialog()) {
        runningAction.current = null;
        actionResolver.current = null;
        setActiveRequest(null);
        restoreFocus();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : undefined;
      emit('failed', request, 'failed');
      if (ownsDialog()) {
        runningAction.current = null;
        setActiveRequest({ ...request, status: 'failed', error: message });
      } else {
        resolve({ status: 'failed', payload: request.payload, error: message });
      }
    }
  }, [activeRequest, defaultTimeoutMs, emit, restoreFocus, t]);

  const value = useMemo<GdsConfirmApi>(() => ({
    confirm: openConfirm,
    confirmDestructive: (request) => openConfirm({ ...request, danger: true, confirmAction: request.confirmAction ?? 'delete' }),
    confirmAction: openActionConfirm,
    prompt: openPrompt,
  }), [openActionConfirm, openConfirm, openPrompt]);

  return (
    <GdsConfirmContext.Provider value={value}>
      {children}
      {undoState ? (
        <Paper withBorder radius="var(--gds-radius-surface)" p="card-padding-tight" mb="section-gap-tight" role="status" aria-live="polite" aria-label={t('gds.confirm.undoTitle', 'Action can be undone')}>
          <Group justify="space-between">
            <Stack gap="text-gap-xtight">
              <Text fw={700} size="sm">{t('gds.confirm.undoTitle', 'Action can be undone')}</Text>
              <Text size="sm">{t('gds.confirm.undoDescription', 'Undo is available until the recovery window expires.')}</Text>
            </Stack>
            <Button size="xs" variant="default" onClick={() => { void undoState.onUndo(); }}>
              {undoState.label ?? t('gds.confirm.undo', 'Undo')}
            </Button>
          </Group>
        </Paper>
      ) : null}
      <ConfirmDialog
        opened={Boolean(activeRequest)}
        onClose={() => (activeRequest?.mode === 'action' ? cancelAction() : resolveActive(false))}
        onConfirm={() => (activeRequest?.mode === 'action' ? void runAction(activeRequest.status === 'failed') : resolveActive(true))}
        title={activeRequest?.title ?? ''}
        confirmAction={activeRequest?.confirmAction ?? (activeRequest?.danger ? 'delete' : 'confirm')}
        cancelAction={activeRequest?.cancelAction ?? 'cancel'}
        isDanger={activeRequest?.danger ?? false}
        loading={activeRequest?.status === 'executing' || activeRequest?.status === 'validating'}
        requireText={activeRequest?.requireTypedTarget ? activeRequest.targetName : undefined}
        requireTextMatch={activeRequest?.typedTargetMatch}
        confirmLabel={activeRequest?.confirmLabel}
        cancelLabel={activeRequest?.cancelLabel}
      >
        <Stack gap="stack-gap-xtight">
          {activeRequest?.targetName ? <strong translate="no">{activeRequest.targetName}</strong> : null}
          {activeRequest?.targetName ? <br /> : null}
          {activeRequest?.message}
          {activeRequest?.consequence ? (
            <>
              <br />
              {activeRequest.consequence}
            </>
          ) : null}
          {activeRequest?.mode === 'action' && activeRequest.preview ? <div>{activeRequest.preview}</div> : null}
          {activeRequest?.mode === 'action' && activeRequest.status === 'failed' ? (
            <Alert color="red" title={t('gds.confirm.failedTitle', 'Action failed')} role="alert">
              <Text size="sm">{activeRequest.error ?? t('gds.confirm.failedDescription', 'The action did not complete.')}</Text>
              {activeRequest.retryable ? <Text size="xs">{t('gds.confirm.retryHint', 'Use the primary action to retry.')}</Text> : null}
            </Alert>
          ) : null}
        </Stack>
      </ConfirmDialog>
      {promptState ? <PromptDialog key={promptState.key} request={promptState.request} onDone={resolvePrompt} /> : null}
    </GdsConfirmContext.Provider>
  );
}

/** Returns the confirmation API; throws if used outside a `GdsConfirmProvider`. */
export function useGdsConfirm() {
  const context = useContext(GdsConfirmContext);
  if (!context) {
    throw new Error('useGdsConfirm must be used within GdsConfirmProvider.');
  }
  return context;
}

/** Toast payload accepted by the toast API: a notification message without a preset id or severity. */
export interface GdsToastMessage extends Omit<GdsNotificationMessage, 'id' | 'severity'> {
  id?: string;
}

/** Imperative toast API provided by `GdsToastProvider` and read via `useGdsToasts`. */
export interface GdsToastApi {
  /** Shows a success toast (auto-closes after 4s by default). */
  notifySuccess: (message: GdsToastMessage) => void;
  /** Shows an error toast (persistent by default) with an optional retry action. */
  notifyError: (message: GdsToastMessage & { retry?: () => void | Promise<void> }) => void;
  /** Shows a short action-complete success toast (auto-closes after 3s by default). */
  notifyActionComplete: (message: GdsToastMessage) => void;
  /** Closes every toast, including the ones only counted, for example when a session ends. */
  dismissAll: () => void;
}

const GdsToastContext = createContext<GdsToastApi | null>(null);

function createToastId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Props for {@link GdsToastProvider}. */
export interface GdsToastProviderProps {
  children: ReactNode;
  /**
   * Renders a {@link GdsToastViewport} so toasts are visible. Pass viewport props to place it, or
   * `false` when the app shows notifications only in its own `NotificationCenter`. Defaults to true.
   */
  viewport?: boolean | GdsToastViewportProps;
}

/** Wraps children in the notification provider, exposes the governed toast API via `useGdsToasts`, and renders the visible toast stack. */
export function GdsToastProvider({ children, viewport = true }: GdsToastProviderProps) {
  return (
    <GdsNotificationProvider>
      <GdsToastProviderInner>{children}</GdsToastProviderInner>
      {viewport ? <GdsToastViewport {...(viewport === true ? {} : viewport)} /> : null}
    </GdsNotificationProvider>
  );
}

function GdsToastProviderInner({ children }: { children: ReactNode }) {
  const { notify, clear } = useGdsNotifications();
  const clearLatest = useRef(clear);
  useEffect(() => {
    clearLatest.current = clear;
  }, [clear]);
  const value = useMemo<GdsToastApi>(() => ({
    notifySuccess: (message) => notify({
      ...message,
      id: message.id ?? createToastId('success'),
      severity: 'success',
      autoCloseMs: message.autoCloseMs ?? 4000,
    }),
    notifyError: (message) => notify({
      ...message,
      id: message.id ?? createToastId('error'),
      severity: 'error',
      autoCloseMs: message.autoCloseMs ?? false,
      retry: message.retry ? { onRetry: message.retry, maxAttempts: 3 } : undefined,
    }),
    notifyActionComplete: (message) => notify({
      ...message,
      id: message.id ?? createToastId('complete'),
      severity: 'success',
      autoCloseMs: message.autoCloseMs ?? 3000,
    }),
    dismissAll: () => clearLatest.current(),
  }), [notify]);

  return <GdsToastContext.Provider value={value}>{children}</GdsToastContext.Provider>;
}

/** Returns the toast API; throws if used outside a `GdsToastProvider`. */
export function useGdsToasts() {
  const context = useContext(GdsToastContext);
  if (!context) {
    throw new Error('useGdsToasts must be used within GdsToastProvider.');
  }
  return context;
}
