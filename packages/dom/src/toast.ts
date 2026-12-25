import type { CoreErrorCode, Result, StableID } from '@sectile/core'
import { attemptAll, ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { failResult, unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createToastController as createCoreToastController,
  isToastCountdownPaused,
  isToastCountdownRunning,
  type ToastController as CoreToastController,
  type ToastControlledValues,
  type ToastControllerOptions as CoreToastControllerOptions,
  type ToastEvent,
  type ToastInput,
  type ToastItem,
  type ToastPauseReason,
  type ToastPolicies,
  type ToastState,
} from '@sectile/core/toast'
import { isEventInside } from './interact-outside.js'
import { createIntervalClock, isNativeIntervalDelay, type IntervalClock } from './interaction/clock.js'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { takesKey, unsupportedKey, type KeyboardInput } from './interaction/keyboard.js'
import { createHiddenBinding, type HiddenBinding } from './interaction/visibility.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { holdsFocus, leavesRoot, watchFocusLoss } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { attachTopLayerRegion } from './overlay/layer/regions.js'
import { createSwipeGesture, movementProperties, type SwipeGesture, type SwipeSide } from './overlay/swipe-gesture.js'

export type {
  ToastControlledValues, ToastDismissReason, ToastEvent, ToastInput, ToastItem, ToastKind, ToastPersistentOverflow, ToastPolicies, ToastState,
} from '@sectile/core/toast'
export { createToastState, isToastCountdownPaused } from '@sectile/core/toast'

export type ToastErrorCode = CoreErrorCode | 'dom.toast-interval-invalid'
export type ToastSwipeDirection = 'up' | 'right' | 'down' | 'left'

/** What an application can change while toasts are shown. What it leaves out takes its default. */
export interface ToastConfiguration extends ToastPolicies {
  /** Names the viewport. Defaults to `Notifications`. */
  readonly label?: string
  readonly closeLabel?: string
  /** Whether the time of the toasts passes by itself. Without it the application sends `tick`. Defaults to true. */
  readonly autoDismiss?: boolean
  /** The keys that move the focus to the viewport. Defaults to F8. */
  readonly hotkey?: readonly string[] | false
  /** Whether toasts wait while the window does not have the focus. Defaults to true. */
  readonly pauseOnWindowBlur?: boolean
  readonly closeOnEscape?: boolean
  readonly swipeDirection?: ToastSwipeDirection
  /** The distance in pixels that closes a toast. A quick flick closes it earlier. Default 50. */
  readonly swipeThreshold?: number
  /** Whether the connection hides the element of a toast that is gone. Read when the element is given. Defaults to true. */
  readonly manageVisibility?: boolean
}

export interface ToastControllerOptions<ID extends StableID = StableID>
  extends ToastConfiguration, Omit<CoreToastControllerOptions<ID>, keyof ToastPolicies> {
  /** How often the time is counted, in milliseconds. Defaults to 100. */
  readonly tickIntervalMs?: number
}

/** The toasts of an application, which can be there before a viewport shows them. Their time passes only in a viewport. */
export interface ToastController<ID extends StableID = StableID>
  extends Omit<CoreToastController<ID, KeyboardInput, never>, 'configure'>,
  PageConfigured<ToastConfiguration, ToastControlledValues<ID>, RevisionSnapshot<ToastState<ID>>> {
  readonly tickIntervalMs: number
}

export interface ToastConnectionOptions<ID extends StableID = StableID> {
  readonly controller: ToastController<ID>
  /**
   * The viewport, which receives the named region and its single polite live region. Use a sectioning or
   * generic element and place notification items in a list inside it; HTML does not allow `region` on `ol`/`ul`.
   */
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

export type ToastOptions<ID extends StableID = StableID> =
  & ToastControllerOptions<ID>
  & Omit<ToastConnectionOptions<ID>, 'controller'>

export type ToastItemsChangeHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onItemsChange']>
export type ToastAnnounceHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onAnnounce']>
export type ToastDismissHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onDismiss']>
export type ToastUpdateHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onUpdate']>

export interface ToastConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ToastState<ID>>
  handleEvent(event: ToastEvent<ID>): boolean
  push(toast: ToastInput<ID>): boolean
  updateToast(id: ID, toast: Partial<Omit<ToastInput<ID>, 'id'>>): boolean
  dismiss(id: ID): boolean
  dismissAll(): boolean
  syncControlledValues(values: ToastControlledValues<ID>): Result<RevisionSnapshot<ToastState<ID>>>
  /** Puts other rules and names in the place of the old ones. A toast that stays keeps the time that it has left. */
  configure(configuration: ToastConfiguration, values?: ToastControlledValues<ID>): Result<RevisionSnapshot<ToastState<ID>>>
  getToastElement(id: ID): HTMLElement | undefined
  setToastAttributes(element: HTMLElement, id: ID): void
  /** Lets go of a toast whose element leaves the page, and puts back what the application had set on it. */
  releaseToast(element: HTMLElement, id: ID): void
  setCloseButtonAttributes(element: HTMLButtonElement, id: ID): void
  releaseCloseButton(element: HTMLButtonElement, id: ID): void
  disconnect(): void
}

export function createToastController<ID extends StableID>(options: ToastControllerOptions<ID>): Result<ToastController<ID>, ToastErrorCode> {
  const { tickIntervalMs = 100 } = options
  if (!isNativeIntervalDelay(tickIntervalMs)) {
    return failResult('construction', 'dom.toast-interval-invalid', 'Toast tick interval must be finite and between 1 and 2147483647 milliseconds.')
  }
  const page: PageConfiguration<ToastConfiguration> = { current: options }
  const created = createCoreToastController<ID, KeyboardInput, never>(options, {
    toEvent: ({ key }, { items }) => {
      const last = items.at(-1)
      return key === 'Escape' && page.current.closeOnEscape !== false && last !== undefined ? { type: 'dismiss', id: last.id } : null
    },
    toEffect: (command) => command as never,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page, { tickIntervalMs }) } : created
}

/** Shows toasts in a viewport. */
export function connectToast<ID extends StableID>(options: ToastConnectionOptions<ID>): ToastConnection<ID> {
  return new DOMToast(options)
}

export function createToast<ID extends StableID>(options: ToastOptions<ID>): FacadeConnection<ToastConnection<ID>> {
  return unwrap(tryCreateToast(options))
}

export function tryCreateToast<ID extends StableID>(options: ToastOptions<ID>): Result<FacadeConnection<ToastConnection<ID>>, ToastErrorCode> {
  return createFacadeConnection(options, (connected: ToastOptions<ID>): Result<ToastConnection<ID>, ToastErrorCode> => {
    const controller = createToastController(connected)
    return controller.ok ? { ok: true, value: connectToast({ ...connected, controller: controller.value }) } : controller
  })
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const REASONS = ['focus', 'hover', 'visibility'] as const satisfies readonly ToastPauseReason[]
const SWIPE_SIDES = { up: 'top', right: 'right', down: 'bottom', left: 'left' } as const satisfies Record<ToastSwipeDirection, SwipeSide>
const MODIFIERS = ['alt', 'control', 'ctrl', 'meta', 'shift']

/** What the application had set on a toast before a swipe painted it. */
interface SwipeBaseline {
  readonly phase: string | null
  readonly properties: readonly { readonly name: string; readonly value: string; readonly priority: string }[]
}

interface ToastElement {
  readonly element: HTMLElement
  readonly visibility: HiddenBinding | undefined
  /** Undefined until it is shown once. */
  open: boolean | undefined
  /** What this connection wrote, or undefined for an element whose application decides. */
  touchAction: string | undefined
  swipe: SwipeBaseline | undefined
}

class DOMToast<ID extends StableID> implements ToastConnection<ID> {
  readonly #controller: ToastController<ID>
  readonly #root: HTMLElement
  readonly #view: ControllerView
  readonly #clock: IntervalClock
  readonly #listeners = new ConnectionListeners()
  readonly #swipe: SwipeGesture
  readonly #release: readonly (() => void)[]
  readonly #toasts = new Map<ID, ToastElement>()
  readonly #closes = new Map<ID, HTMLButtonElement>()
  readonly #present: Record<ToastPauseReason, boolean>
  /** What the toasts were last told to wait for. A person who lets them go on is not made to wait for the same twice. */
  readonly #waits: Record<ToastPauseReason, boolean> = { focus: false, hover: false, visibility: false }
  /** Each showing has its own number, so one that the page interrupts with a newer state ends there. */
  #showing = 0
  #active = true

  public constructor({ controller, root, onUpdate }: ToastConnectionOptions<ID>) {
    this.#controller = controller
    this.#root = root
    this.#clock = createIntervalClock(controller.tickIntervalMs, (elapsedMs) => { this.handleEvent({ type: 'tick', elapsedMs }) })
    this.#view = new ControllerView(controller, () => { this.#show() }, onUpdate)
    this.#swipe = this.#createSwipe()
    writeAttributes(root, { role: 'region', 'aria-live': 'polite' })
    root.tabIndex = -1
    // A finger that is lifted leaves as well, while the mouse events that a browser makes of it would not tell so.
    this.#listeners.add(root, 'pointerenter', () => { this.#notice('hover', true) })
    this.#listeners.add(root, 'pointerleave', () => { this.#notice('hover', false) })
    this.#listeners.add(root, 'focusin', () => { this.#notice('focus', true) })
    this.#listeners.add(root, 'focusout', (event) => { if (leavesRoot(root, event)) this.#notice('focus', false) })
    this.#swipe.setEnabled(true)
    const document = root.ownerDocument, window = document.defaultView
    const blur = (): void => { this.#notice('visibility', true) }, focus = (): void => { this.#notice('visibility', false) }
    document.addEventListener('keydown', this.#keydown, true)
    window?.addEventListener('blur', blur)
    window?.addEventListener('focus', focus)
    this.#release = [
      () => { document.removeEventListener('keydown', this.#keydown, true) },
      () => { window?.removeEventListener('blur', blur) },
      () => { window?.removeEventListener('focus', focus) },
      // Firefox sends no `focusout` for a focused element that is removed.
      watchFocusLoss(root, { place: () => undefined, lost: () => { this.#notice('focus', false) } }),
      // Keeps the viewport above top-layer hosted layers while any are painted.
      attachTopLayerRegion(root),
    ]
    this.#present = { focus: holdsFocus(root), hover: root.matches(':hover'), visibility: !document.hasFocus() }
    this.#show()
    this.#wait()
  }

  public getSnapshot(): RevisionSnapshot<ToastState<ID>> { return this.#controller.getSnapshot() }

  public handleEvent(event: ToastEvent<ID>): boolean {
    if (!this.#active) return false
    // The time until now belongs to the toasts and the pause that were there.
    if (typeof event !== 'object' || event.type !== 'tick') this.#clock.flush()
    return this.#active && this.#view.run(() => this.#controller.handleEvent(event)).ok
  }

  public push(toast: ToastInput<ID>): boolean { return this.handleEvent({ type: 'push', toast }) }
  public updateToast(id: ID, toast: Partial<Omit<ToastInput<ID>, 'id'>>): boolean { return this.handleEvent({ type: 'update', id, toast }) }
  public dismiss(id: ID): boolean { return this.handleEvent({ type: 'dismiss', id }) }
  public dismissAll(): boolean { return this.handleEvent('dismiss-all') }

  public syncControlledValues(values: ToastControlledValues<ID>): Result<RevisionSnapshot<ToastState<ID>>> {
    return this.#view.run(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: ToastConfiguration, values?: ToastControlledValues<ID>,
  ): Result<RevisionSnapshot<ToastState<ID>>> {
    const result = this.#view.run(() => this.#controller.configure(configuration, values))
    this.#wait()
    return result
  }

  public getToastElement(id: ID): HTMLElement | undefined { return this.#toasts.get(id)?.element }

  public setToastAttributes(element: HTMLElement, id: ID): void {
    if (!this.#active) return
    if (this.#toasts.get(id)?.element !== element) {
      for (const [held, toast] of this.#toasts) if (held === id || toast.element === element) this.releaseToast(toast.element, held)
      this.#toasts.set(id, {
        element, open: undefined, swipe: undefined,
        visibility: this.#controller.configuration.manageVisibility === false ? undefined : createHiddenBinding(element),
        touchAction: element.style.touchAction === '' ? '' : undefined,
      })
    }
    this.#show()
  }

  public releaseToast(element: HTMLElement, id: ID): void {
    const toast = this.#toasts.get(id)
    if (toast?.element !== element) return
    this.#toasts.delete(id)
    attemptAll((attempt) => {
      attempt(() => { toast.visibility?.disconnect() })
      attempt(() => { this.#releaseSwipe(toast) })
      attempt(() => { if (element.style.touchAction === toast.touchAction) element.style.touchAction = '' })
    })
  }

  public setCloseButtonAttributes(element: HTMLButtonElement, id: ID): void {
    if (!this.#active) return
    if (this.#closes.get(id) !== element) {
      for (const [held, button] of this.#closes) if (held === id || button === element) this.releaseCloseButton(button, held)
      this.#closes.set(id, element)
      this.#listeners.add(element, 'click', () => { this.dismiss(id) })
    }
    this.#show()
  }

  public releaseCloseButton(element: HTMLButtonElement, id: ID): void {
    if (this.#closes.get(id) !== element) return
    this.#closes.delete(id)
    this.#listeners.remove(element)
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#showing += 1
    this.#clock.sync(false)
    this.#view.disconnect()
    attemptAll((attempt) => {
      for (const release of this.#release) attempt(release)
      for (const [id, { element }] of this.#toasts) attempt(() => { this.releaseToast(element, id) })
      attempt(() => { this.#swipe.setEnabled(false) })
      attempt(() => { this.#listeners.remove() })
      this.#closes.clear()
      // Nobody can be told here that the person left, so the next connection looks for itself.
      for (const reason of REASONS) if (this.#waits[reason]) attempt(() => { this.#controller.handleEvent({ type: 'resume-for', reason }) })
    })
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (!takesKey(event)) return
    const { hotkey = ['F8'], closeOnEscape } = this.#controller.configuration
    if (matchesHotkey(event, hotkey)) {
      event.preventDefault()
      this.#root.focus()
      return
    }
    if (event.key !== 'Escape' || closeOnEscape === false || !isEventInside(event, this.#root)) return
    const id = this.#toastOf(event)?.id ?? (event.target === this.#root ? this.getSnapshot().state.items.at(-1)?.id : undefined)
    if (id === undefined) return
    event.preventDefault()
    this.dismiss(id)
  }

  #notice(reason: ToastPauseReason, present: boolean): void {
    this.#present[reason] = present
    this.#wait()
  }

  #wait(): void {
    for (const reason of REASONS) {
      if (!this.#active) return
      const waits = this.#present[reason] && (reason !== 'visibility' || this.#controller.configuration.pauseOnWindowBlur !== false)
      if (waits === this.#waits[reason]) continue
      this.#waits[reason] = waits
      this.handleEvent({ type: waits ? 'pause-for' : 'resume-for', reason })
    }
  }

  #show(): void {
    if (!this.#active) return
    const showing = this.#showing += 1
    const current = (): boolean => this.#showing === showing
    const { state } = this.getSnapshot(), { label, closeLabel, autoDismiss, swipeDirection = 'right' } = this.#controller.configuration
    this.#clock.sync(autoDismiss !== false && isToastCountdownRunning(state))
    projectAccessibleLabel(this.#root, LABELS, () => label ?? 'Notifications')
    writeAttributes(this.#root, { 'data-paused': String(isToastCountdownPaused(state)) })
    const items = new Map(state.items.map((item) => [item.id, item] as const))
    for (const [id, toast] of this.#toasts) {
      if (!current()) return
      const { element } = toast, item = items.get(id), open = item !== undefined
      if (!open && toast.open !== false && holdsFocus(element)) {
        // A person who closed a toast stays among the others.
        this.#root.focus({ preventScroll: true })
        if (!current()) return
      }
      if (toast.open !== open) {
        toast.open = open
        toast.visibility?.setHidden(!open, current)
        if (!open && this.#swipe.pressed === element) this.#swipe.cancel()
      }
      if (current()) writeAttributes(element, { 'data-state': open ? 'open' : 'closed' })
      // The persistent viewport is the one live region that announces additions, so a toast has no live role.
      if (current() && open) writeAttributes(element, { 'data-kind': item.kind })
      this.#steer(toast, swipeDirection)
    }
    for (const [id, button] of this.#closes) {
      if (!current()) return
      button.type = 'button'
      projectAccessibleLabel(button, LABELS, () => closeLabel ?? 'Dismiss notification')
      button.disabled = !items.has(id)
    }
  }

  /** Leaves the browser only the scrolling across the way of a swipe. */
  #steer(toast: ToastElement, direction: ToastSwipeDirection): void {
    const { style } = toast.element
    // The application took it over.
    if (toast.touchAction === undefined || style.touchAction !== toast.touchAction) return
    const next = direction === 'left' || direction === 'right' ? 'pan-y' : 'pan-x'
    if (next !== toast.touchAction) toast.touchAction = style.touchAction = next
  }

  #toastOf(event: Event): { readonly id: ID; readonly toast: ToastElement } | undefined {
    for (const [id, toast] of this.#toasts) if (toast.open && isEventInside(event, toast.element)) return { id, toast }
    return undefined
  }

  #createSwipe(): SwipeGesture {
    const heldBy = (surface: HTMLElement): ID | undefined => {
      for (const [id, { element, open }] of this.#toasts) if (element === surface && open) return id
      return undefined
    }
    return createSwipeGesture({
      targets: [this.#root],
      find: (event) => {
        const toast = this.#toastOf(event)?.toast
        if (toast === undefined) return undefined
        const { element } = toast
        keepSwipeBaseline(toast)
        return { surface: element, handle: undefined, painted: [element], side: SWIPE_SIDES[this.#controller.configuration.swipeDirection ?? 'right'] }
      },
      thresholds: () => ({ distance: this.#controller.configuration.swipeThreshold ?? 50, velocity: 0.5 }),
      dismiss: ({ surface }) => { const id = heldBy(surface); return id !== undefined && this.dismiss(id) },
      open: ({ surface }) => heldBy(surface) !== undefined,
    })
  }

  #releaseSwipe({ element, swipe: baseline }: ToastElement): void {
    if (baseline === undefined) return
    if (element.getAttribute('data-swipe') === baseline.phase) {
      if (this.#swipe.pressed === element) this.#swipe.cancel()
      return
    }
    this.#swipe.reset([element])
    if (baseline.phase !== null) element.setAttribute('data-swipe', baseline.phase)
    for (const { name, value, priority } of baseline.properties) if (value !== '') element.style.setProperty(name, value, priority)
  }
}

function keepSwipeBaseline(toast: ToastElement): void {
  const { element, swipe } = toast, phase = element.getAttribute('data-swipe')
  // A phase of its own means that a swipe has painted this toast since.
  if (swipe !== undefined && swipe.phase !== phase) return
  toast.swipe = {
    phase,
    properties: movementProperties.map((name) => ({
      name, value: element.style.getPropertyValue(name), priority: element.style.getPropertyPriority(name),
    })),
  }
}

function matchesHotkey(event: KeyboardEvent, hotkey: readonly string[] | false): boolean {
  if (typeof event.key !== 'string' || hotkey === false) return false
  const names = hotkey.map((name) => name.toLowerCase()), key = names.find((name) => !MODIFIERS.includes(name))
  return event.key.toLowerCase() === key
    && event.altKey === names.includes('alt') && event.metaKey === names.includes('meta') && event.shiftKey === names.includes('shift')
    && event.ctrlKey === (names.includes('control') || names.includes('ctrl'))
}
