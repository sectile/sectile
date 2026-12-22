import type { PopupFocusHoverBinding, PopupFocusHoverHooks } from './popup/popup.connection.js'

export interface PopoverHoverOptions {
  /** Pointer rest on the trigger before the popover opens, in milliseconds. Defaults to 0. */
  readonly openDelay?: number
  /** Grace after the pointer leaves the trigger and the popover before it closes, in milliseconds. Defaults to 0. */
  readonly closeDelay?: number
}

/** Validated hover timing for a popover; created by `createPopoverHover`. */
export interface PopoverHover {
  readonly openDelay: number
  readonly closeDelay: number
}

type PopoverHoverBinder = (root: HTMLElement, trigger: HTMLElement, hooks: PopupFocusHoverHooks) => PopupFocusHoverBinding
// The binder is reached only through a created hover, so popovers without hover do not bundle it.
const binders = new WeakMap<PopoverHover, PopoverHoverBinder>()

function delayValue(value: number | undefined): number {
  const delay = value ?? 0
  if (!Number.isFinite(delay) || delay < 0 || delay > 2_147_483_647) throw new RangeError('Popover hover delay must be finite milliseconds within the native timer range.')
  return delay
}

/**
 * Lets a click popover open from a resting pointer as well. A popover opened this way closes once
 * the pointer has left the trigger and the popover and focus is not inside it, and it neither
 * takes nor returns focus unless focus moved inside. A click or key opening keeps the click behavior.
 */
export function createPopoverHover(options: PopoverHoverOptions = {}): PopoverHover {
  const hover: PopoverHover = Object.freeze({ openDelay: delayValue(options.openDelay), closeDelay: delayValue(options.closeDelay) })
  binders.set(hover, (root, trigger, hooks) => connectPopoverHover(root, trigger, hover, hooks))
  return hover
}

export function popoverHoverBinder(hover: PopoverHover): PopoverHoverBinder {
  const binder = binders.get(hover)
  if (binder === undefined) throw new TypeError('Popover hover must be created by createPopoverHover.')
  return binder
}

/** The validated timing of a created hover, for owners that apply it themselves. */
export function popoverHoverTiming(hover: PopoverHover): PopoverHover {
  popoverHoverBinder(hover)
  return hover
}

function connectPopoverHover(root: HTMLElement, trigger: HTMLElement, { openDelay, closeDelay }: PopoverHover,
  hooks: PopupFocusHoverHooks): PopupFocusHoverBinding {
  let active = true, open = hooks.readOpen(), requesting = false, byHover = false
  let overTrigger = false, overRoot = false, focusWithin = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancelPending = (): void => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
  const schedule = (action: () => void, delay: number): void => {
    cancelPending()
    timer = setTimeout(() => { timer = undefined; if (active) action() }, delay)
  }
  const closeWhenOutside = (event?: Event): void => {
    cancelPending()
    if (hooks.readOpen() && byHover && !overTrigger && !overRoot && !focusWithin) schedule(() => { hooks.request(false, 'pointer', event) }, closeDelay)
  }
  const pointer = (event: PointerEvent): boolean => active && event.pointerType !== 'touch'
  const enterTrigger = (event: PointerEvent): void => {
    if (!pointer(event) || trigger.matches(":disabled, [aria-disabled='true']")) return
    overTrigger = true
    cancelPending()
    if (hooks.readOpen()) return
    schedule(() => {
      if (!trigger.isConnected) return
      requesting = true
      byHover = true
      focusWithin = false
      if (!hooks.request(true, 'pointer', event)) { requesting = false; byHover = false }
    }, openDelay)
  }
  const leaveTrigger = (event: PointerEvent): void => { if (pointer(event)) { overTrigger = false; closeWhenOutside(event) } }
  const enterRoot = (event: PointerEvent): void => { if (pointer(event)) { overRoot = true; cancelPending() } }
  const leaveRoot = (event: PointerEvent): void => { if (pointer(event)) { overRoot = false; closeWhenOutside(event) } }
  // A press settles the opening as a click opening; the popup handles the toggle itself.
  const press = (): void => {
    if (!active) return
    cancelPending()
    if (!hooks.readOpen()) { requesting = false; byHover = false }
  }
  const focusIn = (): void => { if (!active) return; focusWithin = true; if (byHover) cancelPending() }
  const focusOut = (event: FocusEvent): void => {
    // Avoid the global Node, which an owner document's realm may not share.
    const related = event.relatedTarget as globalThis.Node | null
    if (!active || (related !== null && root.contains(related))) return
    focusWithin = false
    closeWhenOutside(event)
  }
  trigger.addEventListener('pointerenter', enterTrigger)
  trigger.addEventListener('pointerleave', leaveTrigger)
  trigger.addEventListener('click', press, true)
  root.addEventListener('pointerenter', enterRoot)
  root.addEventListener('pointerleave', leaveRoot)
  root.addEventListener('focusin', focusIn)
  root.addEventListener('focusout', focusOut)
  return {
    cancelPending,
    hoverOpened: () => byHover,
    syncOpen(next) {
      if (next === open) return
      open = next
      if (next) {
        if (!requesting) byHover = false
        requesting = false
        // The pointer may have left before a controlled owner accepted the opening.
        if (byHover && !overTrigger) closeWhenOutside()
        return
      }
      requesting = false
      byHover = false
      overRoot = false
      focusWithin = false
      cancelPending()
    },
    disconnect() {
      active = false
      cancelPending()
      trigger.removeEventListener('pointerenter', enterTrigger)
      trigger.removeEventListener('pointerleave', leaveTrigger)
      trigger.removeEventListener('click', press, true)
      root.removeEventListener('pointerenter', enterRoot)
      root.removeEventListener('pointerleave', leaveRoot)
      root.removeEventListener('focusin', focusIn)
      root.removeEventListener('focusout', focusOut)
    },
  }
}
