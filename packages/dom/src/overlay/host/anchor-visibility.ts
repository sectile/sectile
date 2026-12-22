/** What an overlay does about its anchor being seen or not. Pure: DOM owners measure and carry out the answer. */
import type { AnchorVisibility } from '../position/anchor-measurement.js'

export type AnchorHiddenPolicy = 'keep' | 'hide' | 'close'

export interface AnchorVisibilityState {
  readonly anchor: object
  /** The rule arms once this anchor has been seen. */
  readonly seen: boolean
  readonly hidden: boolean
  /** A close was asked for this disappearance. */
  readonly requested: boolean
}

export interface AnchorVisibilityInput {
  readonly anchor: object
  readonly visibility: AnchorVisibility
  readonly policy: AnchorHiddenPolicy
  readonly blockers: {
    /** Visible keyboard focus or text focus inside the overlay. */
    readonly focus: boolean
    readonly modal: boolean
    readonly modalDescendant: boolean
  }
}

export type AnchorVisibilityAction = 'show' | 'hide' | 'request-close' | 'none'

export interface AnchorVisibilityDecision {
  /** The given state itself when nothing about it changed. */
  readonly state: AnchorVisibilityState
  readonly action: AnchorVisibilityAction
}

export function resolveAnchorVisibility(state: AnchorVisibilityState | undefined, input: AnchorVisibilityInput): AnchorVisibilityDecision {
  const { anchor, visibility, policy, blockers } = input
  const current: AnchorVisibilityState = state !== undefined && state.anchor === anchor
    ? state : { anchor, seen: false, hidden: false, requested: false }
  const seen = current.seen || visibility === 'visible'
  const blocked = policy === 'keep' || blockers.focus || blockers.modal || blockers.modalDescendant
  let hidden = false
  let requested = current.requested && visibility !== 'visible'
  let action: AnchorVisibilityAction = state?.hidden === true ? 'show' : 'none'
  // A removed anchor cannot come into view, so it need not have been seen.
  if (visibility !== 'visible' && !blocked && (visibility === 'removed' || seen)) {
    if (visibility === 'hidden' && policy === 'hide') {
      hidden = true
      action = state?.hidden === true && state.anchor === anchor ? 'none' : 'hide'
    } else if (!requested) {
      requested = true
      action = 'request-close'
    }
  }
  const unchanged = current === state && state.seen === seen && state.hidden === hidden && state.requested === requested
  return { state: unchanged ? state : { anchor, seen, hidden, requested }, action }
}
