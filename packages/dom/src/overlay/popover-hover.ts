import { createHoverIntent, createHoverOrigin, hoverDelay, joinTriggerInput, publishTriggerInput, type TriggerInput } from './hover-intent.js'
import { pointerRests } from '../interaction/gesture.js'
import type { AnchorElement } from '../position.js'
import type { PopupFocusHoverBinding, PopupFocusHoverHooks, PopupTriggerConnection, PopupTriggerOptions } from './popup/popup.connection.js'

export interface PopoverHoverOptions {
  /** Pointer rest on the trigger before the popover opens, in milliseconds. Defaults to 0. */
  readonly openDelay?: number
  /** Grace after the pointer leaves the trigger, the popover and the path between them before it closes, in milliseconds. Defaults to 0. */
  readonly closeDelay?: number
}

/** Validated hover timing for a popover; created by `createPopoverHover`. */
export interface PopoverHover {
  readonly openDelay: number
  readonly closeDelay: number
}

export interface PopoverTriggerOptions extends PopupTriggerOptions {
  readonly hover: PopoverHover
}

interface PopoverHoverBinder {
  /** The connection of a trigger whose popover may not exist yet. */
  publish(trigger: AnchorElement, owner: PopupFocusHoverHooks): PopupTriggerConnection
  /** Lets a popover follow its trigger, through the connection of that trigger when it has one. */
  join(connection: PopupTriggerConnection | undefined, trigger: AnchorElement, popup: { readonly root: HTMLElement; readonly hooks: PopupFocusHoverHooks }): PopupFocusHoverBinding
}
// The binder is reached only through a created hover, so popovers without hover do not bundle it.
const binders = new WeakMap<PopoverHover, PopoverHoverBinder>()

/**
 * Lets a click popover open from a resting pointer as well. A popover opened this way closes once
 * the pointer has left the trigger and the popover and focus is not inside it, and it neither
 * takes nor returns focus unless focus moved inside. A click or key opening keeps the click behavior.
 */
export function createPopoverHover(options: PopoverHoverOptions = {}): PopoverHover {
  const hover: PopoverHover = Object.freeze({ openDelay: hoverDelay(options.openDelay), closeDelay: hoverDelay(options.closeDelay) })
  binders.set(hover, {
    publish: (trigger, owner) => publishTriggerInput(createPopoverInput(trigger, hover, owner)),
    join: (connection, trigger, popup) => joinTriggerInput(connection, () => createPopoverInput(trigger, hover, popup.hooks), popup),
  })
  return hover
}

/**
 * Follows the pointer over a popover's trigger while the popover itself may not exist yet. Pass it as
 * `triggerConnection` to each popover made for that trigger; clicks and keys stay with the popover or its owner.
 */
export function createPopoverTrigger({ trigger, hover, readOpen, request }: PopoverTriggerOptions): PopupTriggerConnection {
  return popoverHoverBinder(hover).publish(trigger, { readOpen, request })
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

function createPopoverInput(trigger: AnchorElement, { openDelay, closeDelay }: PopoverHover, owner: PopupFocusHoverHooks): TriggerInput {
  let active = false, open = false
  let overTrigger = false, overRoot = false, focusWithin = false
  // A connected popover answers for the owner, and only it has a surface.
  let hooks = owner, root: HTMLElement | undefined
  const intent = createHoverIntent(), cancelPending = intent.cancel, origin = createHoverOrigin(intent)
  const outside = (): boolean => hooks.readOpen() && origin.opened && !overTrigger && !overRoot && !focusWithin
  const closeWhenOutside = (event?: Event): void => {
    if (intent.onPath) return
    cancelPending()
    if (outside()) intent.after(() => { hooks.request(false, 'pointer', event) }, closeDelay)
  }
  const leave = (event: PointerEvent, destination: Element | undefined): void => {
    if (outside()) { intent.leave(event, destination, closeWhenOutside); return }
    cancelPending()
    origin.left(closeDelay)
  }
  const pointer = (event: PointerEvent): boolean => active && pointerRests(event)
  const enterTrigger = (event: PointerEvent): void => {
    if (!pointer(event) || trigger.matches(":disabled, [aria-disabled='true']")) return
    overTrigger = true
    cancelPending()
    if (hooks.readOpen()) return
    intent.after(() => {
      if (!trigger.isConnected) return
      origin.ask(true)
      focusWithin = false
      if (!hooks.request(true, 'pointer', event)) origin.settle()
    }, openDelay)
  }
  const leaveTrigger = (event: PointerEvent): void => { if (pointer(event)) { overTrigger = false; leave(event, root) } }
  const enterRoot = (event: PointerEvent): void => { if (pointer(event)) { overRoot = true; cancelPending() } }
  const leaveRoot = (event: PointerEvent): void => { if (pointer(event)) { overRoot = false; leave(event, trigger) } }
  // A press settles the opening as a click opening; the popup handles the toggle itself.
  const press = (): void => {
    if (!active) return
    cancelPending()
    origin.settle()
  }
  const focusIn = (): void => { if (!active) return; focusWithin = true; if (origin.opened) cancelPending() }
  const focusOut = (event: FocusEvent): void => {
    // Avoid the global Node, which an owner document's realm may not share.
    const related = event.relatedTarget as globalThis.Node | null
    if (!active || (related !== null && root?.contains(related) === true)) return
    focusWithin = false
    closeWhenOutside(event)
  }
  const syncOpen = (next: boolean): void => {
    if (next === open) return
    open = next
    origin.accept(next)
    if (next) {
      // The pointer may have left before a controlled owner accepted the opening.
      if (origin.opened && !overTrigger) closeWhenOutside()
      return
    }
    overRoot = false
    focusWithin = false
    cancelPending()
  }
  const sync = (): void => { if (active) { syncOpen(hooks.readOpen()); origin.settle() } }
  return {
    connect() {
      if (active) return
      active = true
      trigger.addEventListener('pointerenter', enterTrigger)
      trigger.addEventListener('pointerleave', leaveTrigger)
      trigger.addEventListener('click', press, true)
      sync()
    },
    sync,
    disconnect() {
      if (!active) return
      active = false
      overTrigger = false
      syncOpen(false)
      origin.settle()
      cancelPending()
      trigger.removeEventListener('pointerenter', enterTrigger)
      trigger.removeEventListener('pointerleave', leaveTrigger)
      trigger.removeEventListener('click', press, true)
    },
    attach(surface, popup) {
      root = surface
      hooks = popup
      surface.addEventListener('pointerenter', enterRoot)
      surface.addEventListener('pointerleave', leaveRoot)
      surface.addEventListener('focusin', focusIn)
      surface.addEventListener('focusout', focusOut)
      if (active) syncOpen(hooks.readOpen())
      return {
        cancelPending,
        hoverOpened: () => origin.opened,
        syncOpen,
        settled: origin.settle,
        disconnect() {
          surface.removeEventListener('pointerenter', enterRoot)
          surface.removeEventListener('pointerleave', leaveRoot)
          surface.removeEventListener('focusin', focusIn)
          surface.removeEventListener('focusout', focusOut)
          if (root !== surface) return
          root = undefined
          hooks = owner
        },
      }
    },
  }
}
