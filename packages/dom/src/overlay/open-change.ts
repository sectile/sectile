import type { LayerCloseReason, LayerDismissReason } from '@sectile/core/layer-stack'
export type { LayerCloseReason } from '@sectile/core/layer-stack'

/** Origin of one open-state request, not a second interaction state machine. */
export type PopupInputMethod = 'keyboard' | 'pointer' | 'programmatic'
/** Cause of one open-state notification. `reason` is present only when the popup closed. */
export interface PopupOpenChangeDetails { readonly inputMethod: PopupInputMethod; readonly reason?: LayerCloseReason }
/** Close cause describes a request; controlled acceptance remains the caller's decision. */
export type PopupOpenChangeHandler = (open: boolean, details: PopupOpenChangeDetails) => void

/** One request to change the open state, made before it is applied. */
export interface PopupOpenChangeRequestDetails {
  readonly open: boolean
  /** Why it asks to close; absent for an opening. */
  readonly reason?: LayerCloseReason
  readonly inputMethod: PopupInputMethod
  /** The native event behind the request, if an event caused it. */
  readonly event: Event | undefined
  /** The trigger that caused the request. */
  readonly trigger: HTMLElement | undefined
  /** False for `programmatic` and `ancestor-closed` closing, which already happened or were asked by the owner. */
  readonly cancelable: boolean
  /** Refuses the change; only during the request and only when cancelable. */
  cancel(): void
}
export type PopupOpenChangeRequestHandler = (details: PopupOpenChangeRequestDetails) => void

/** What a caller knows about one open-state event. */
export interface PopupEventCause {
  readonly inputMethod?: PopupInputMethod | undefined
  /** Applies to closing; omit for `programmatic`. */
  readonly reason?: LayerCloseReason | undefined
  readonly event?: Event | undefined
  readonly trigger?: HTMLElement | undefined
}

/** Dispatch one request; false when the handler refused it. */
export function requestOpenChange(handler: PopupOpenChangeRequestHandler | undefined, open: boolean, cause: PopupEventCause = {}): boolean {
  if (handler === undefined) return true
  const reason = open ? undefined : cause.reason ?? 'programmatic'
  const cancelable = reason !== 'programmatic' && reason !== 'ancestor-closed'
  let canceled = false, dispatching = true
  try {
    handler(Object.freeze({
      open, ...(reason === undefined ? {} : { reason }),
      inputMethod: cause.inputMethod ?? 'programmatic', event: cause.event, trigger: cause.trigger, cancelable,
      cancel(): void { if (dispatching && cancelable) canceled = true },
    }))
  } finally { dispatching = false }
  return !canceled
}

export function isPopupInputMethod(value: unknown): value is PopupInputMethod {
  return value === 'keyboard' || value === 'pointer' || value === 'programmatic'
}

// One frozen record per method and reason, so a notification allocates nothing.
const detailRecords = new Map<string, PopupOpenChangeDetails>()
export function getPopupOpenChangeDetails(inputMethod: PopupInputMethod, reason?: LayerCloseReason): PopupOpenChangeDetails {
  const key = reason === undefined ? inputMethod : `${inputMethod}:${reason}`
  let details = detailRecords.get(key)
  if (details === undefined) {
    details = Object.freeze(reason === undefined ? { inputMethod } : { inputMethod, reason })
    detailRecords.set(key, details)
  }
  return details
}

/**
 * Cause of the input a connection is dispatching, read by its open-change notification. An omitted method or reason
 * keeps the enclosing one, so a listener names its input method and the event or dismissal names the reason.
 */
export class OpenChangeCause {
  #inputMethod: PopupInputMethod | undefined
  #reason: LayerCloseReason | undefined
  run<T>(inputMethod: PopupInputMethod | undefined, reason: LayerCloseReason | undefined, action: () => T): T {
    const previousMethod = this.#inputMethod, previousReason = this.#reason
    if (inputMethod !== undefined) this.#inputMethod = inputMethod
    if (reason !== undefined) this.#reason = reason
    try { return action() }
    finally { this.#inputMethod = previousMethod; this.#reason = previousReason }
  }
  /** Runs a close a layer requested; Escape is keyboard input and an outside interaction is pointer input unless the layer says otherwise. */
  runLayerClose<T>(reason: LayerDismissReason | 'ancestor-closed', action: () => T, inputMethod?: 'keyboard'): T {
    return this.run(inputMethod ?? (reason === 'escape' ? 'keyboard' : reason === 'interact-outside' ? 'pointer' : 'programmatic'), reason, action)
  }
  details(open: boolean): PopupOpenChangeDetails {
    return getPopupOpenChangeDetails(this.#inputMethod ?? 'programmatic', open ? undefined : this.#reason ?? 'programmatic')
  }
}
