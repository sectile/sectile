import type { LayerDismissReason } from '@sectile/core/layer-stack'

/** Origin of one open-state request, not a second interaction state machine. */
export type PopupInputMethod = 'keyboard' | 'pointer' | 'programmatic'
/**
 * Why an open popup closed. `select` reports a close caused by choosing a value; `programmatic` covers every other
 * request, including a trigger toggle, whose input method tells a user from a caller.
 */
export type PopupCloseReason = 'escape' | 'interact-outside' | 'close-button' | 'programmatic' | 'ancestor-closed' | 'swipe' | 'select'
/** Cause of one open-state notification. `reason` is present only when the popup closed. */
export interface PopupOpenChangeDetails { readonly inputMethod: PopupInputMethod; readonly reason?: PopupCloseReason }
/** Close cause describes a request; controlled acceptance remains the caller's decision. */
export type PopupOpenChangeHandler = (open: boolean, details: PopupOpenChangeDetails) => void

const popupCloseReasons: ReadonlySet<unknown> = new Set<PopupCloseReason>(['escape', 'interact-outside', 'close-button', 'programmatic', 'ancestor-closed', 'swipe', 'select'])
export function isPopupInputMethod(value: unknown): value is PopupInputMethod {
  return value === 'keyboard' || value === 'pointer' || value === 'programmatic'
}
export function isPopupCloseReason(value: unknown): value is PopupCloseReason { return popupCloseReasons.has(value) }

// One frozen record per method and reason, so a notification allocates nothing.
const detailRecords = new Map<string, PopupOpenChangeDetails>()
export function getPopupOpenChangeDetails(inputMethod: PopupInputMethod, reason?: PopupCloseReason): PopupOpenChangeDetails {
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
  #reason: PopupCloseReason | undefined
  run<T>(inputMethod: PopupInputMethod | undefined, reason: PopupCloseReason | undefined, action: () => T): T {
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
