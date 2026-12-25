import type { CoreErrorCode, Result } from '@sectile/core'
import { ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { failResult, unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  canApplyTimerAction,
  createTimerController,
  type TimerAction,
  type TimerController,
  type TimerControllerOptions,
  type TimerEvent,
  type TimerParts,
  type TimerPolicies,
  type TimerState,
} from '@sectile/core/timer'
import { createIntervalClock, isNativeIntervalDelay, type IntervalClock } from './interaction/clock.js'
import { writeAttributes } from './interaction/interaction.attributes.js'
import { ConnectionListeners } from './internal/connection-listeners.js'

export type { TimerAction, TimerRunningChangeCause } from '@sectile/core/timer'

export type TimerItemType = keyof TimerParts
export type TimerErrorCode = CoreErrorCode | 'dom.timer-interval-invalid'

export interface TimerRootAttributesOptions {
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  readonly scope?: string
  readonly part?: string
}
export type TimerAttributeRecord = Readonly<Record<string, string | undefined>>

export interface TimerOptions extends TimerControllerOptions, TimerRootAttributesOptions {
  readonly root: HTMLElement
  /** How often the time is counted, in milliseconds. Defaults to 100. */
  readonly intervalMs?: number
  readonly onUpdate?: () => void
}

export type TimerTickHandler = NonNullable<TimerOptions['onTick']>
export type TimerCompleteHandler = NonNullable<TimerOptions['onComplete']>
export type TimerRunningChangeHandler = NonNullable<TimerOptions['onRunningChange']>
export type TimerUpdateHandler = NonNullable<TimerOptions['onUpdate']>

export interface TimerConnection {
  getSnapshot(): RevisionSnapshot<TimerState>
  handleEvent(event: TimerEvent): boolean
  start(): boolean
  pause(): boolean
  resume(): boolean
  reset(): boolean
  restart(): boolean
  /** Shows a part of the time in the element. Returns the way to let go of it. */
  registerItem(element: HTMLElement, type: TimerItemType): () => void
  registerAction(element: HTMLButtonElement, action: TimerAction): () => void
  setItemAttributes(element: HTMLElement, type: TimerItemType): void
  setActionAttributes(element: HTMLButtonElement, action: TimerAction): void
  disconnect(): void
}

export function getTimerRootAttributes(
  state: TimerState, policies: TimerPolicies = {}, options: TimerRootAttributesOptions = {},
): TimerAttributeRecord {
  return Object.freeze({
    role: 'timer', 'aria-live': 'off', 'aria-valuenow': undefined,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    ...(options.labelledBy === undefined ? {} : { 'aria-labelledby': options.labelledBy }),
    ...(options.describedBy === undefined ? {} : { 'aria-describedby': options.describedBy }),
    'data-scope': options.scope ?? 'timer', 'data-part': options.part ?? 'root',
    'data-state': state.completed ? 'complete' : state.running ? 'running' : 'idle',
    'data-countdown': String(policies.countdown === true),
  })
}

/** Attributes the timer connection projects on one action button, for server rendering and hydration. */
export function getTimerActionAttributes(state: Pick<TimerState, 'running' | 'completed'>, action: TimerAction): TimerAttributeRecord {
  return Object.freeze({ 'data-timer-action': action, disabled: canApplyTimerAction(state, action) ? undefined : '' })
}

export function tryResolveTimerInterval(intervalMs = 100): Result<number, TimerErrorCode> {
  return isNativeIntervalDelay(intervalMs)
    ? { ok: true, value: intervalMs }
    : failResult('construction', 'dom.timer-interval-invalid', 'Timer interval must be finite and between 1 and 2147483647 milliseconds.')
}

export function createTimer(options: TimerOptions): FacadeConnection<TimerConnection> {
  return unwrap(tryCreateTimer(options))
}

export function tryCreateTimer(options: TimerOptions): Result<FacadeConnection<TimerConnection>, TimerErrorCode> {
  return createFacadeConnection(options, (connected: TimerOptions): Result<TimerConnection, TimerErrorCode> => {
    const interval = tryResolveTimerInterval(connected.intervalMs)
    if (!interval.ok) return interval
    const controller = createTimerController(connected)
    return controller.ok ? { ok: true, value: new DOMTimer(connected, controller.value, interval.value) } : controller
  })
}

/** Holds an element until it is let go, so that whoever keeps the way to do so does not keep the element. */
interface Part<Element> { element: Element | undefined }

class DOMTimer implements TimerConnection {
  readonly #options: TimerOptions
  readonly #controller: TimerController
  readonly #view: ControllerView
  readonly #clock: IntervalClock
  readonly #listeners = new ConnectionListeners()
  readonly #items = new Map<TimerItemType, Part<HTMLElement>>()
  readonly #actions = new Map<TimerAction, Part<HTMLButtonElement>>()
  #active = true

  public constructor(options: TimerOptions, controller: TimerController, intervalMs: number) {
    this.#options = options
    this.#controller = controller
    this.#clock = createIntervalClock(intervalMs, (elapsedMs) => { this.handleEvent({ type: 'tick', elapsedMs }) })
    this.#view = new ControllerView(controller, () => { this.#show() }, options.onUpdate)
    this.#show()
  }

  public getSnapshot(): RevisionSnapshot<TimerState> { return this.#controller.getSnapshot() }

  public handleEvent(event: TimerEvent): boolean {
    if (!this.#active) return false
    // A person stops the time where they stop it, and not where it was last counted.
    if (typeof event === 'string') this.#clock.flush()
    return this.#active && this.#view.run(() => this.#controller.handleEvent(event)).ok
  }

  public start(): boolean { return this.handleEvent('start') }
  public pause(): boolean { return this.handleEvent('pause') }
  public resume(): boolean { return this.handleEvent('resume') }
  public reset(): boolean { return this.handleEvent('reset') }
  public restart(): boolean { return this.handleEvent('restart') }

  public setItemAttributes(element: HTMLElement, type: TimerItemType): void { this.registerItem(element, type) }
  public setActionAttributes(element: HTMLButtonElement, action: TimerAction): void { this.registerAction(element, action) }

  public registerItem(element: HTMLElement, type: TimerItemType): () => void {
    return this.#register(this.#items, type, element, () => { element.dataset['timerItem'] = type })
  }

  public registerAction(element: HTMLButtonElement, action: TimerAction): () => void {
    return this.#register(this.#actions, action, element, () => {
      element.type = 'button'
      element.dataset['timerAction'] = action
      this.#listeners.add(element, 'click', () => { this.handleEvent(action) })
    })
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#clock.sync(false)
    this.#view.disconnect()
    this.#listeners.remove()
    for (const parts of [this.#items, this.#actions]) {
      for (const part of parts.values()) part.element = undefined
      parts.clear()
    }
  }

  #register<Name, Element extends HTMLElement>(
    parts: Map<Name, Part<Element>>, name: Name, element: Element, prepare: () => void,
  ): () => void {
    if (!this.#active) return () => {}
    // An element does one thing, and one element does it.
    for (const [held, part] of parts) if (held === name || part.element === element) this.#release(parts, held, part)
    const part: Part<Element> = { element }
    parts.set(name, part)
    prepare()
    this.#show()
    return () => { this.#release(parts, name, part) }
  }

  #release<Name, Element extends HTMLElement>(parts: Map<Name, Part<Element>>, name: Name, part: Part<Element>): void {
    if (part.element === undefined) return
    this.#listeners.remove(part.element)
    part.element = undefined
    parts.delete(name)
  }

  #show(): void {
    const { state } = this.getSnapshot(), time = this.#controller.getParts()
    this.#clock.sync(state.running)
    writeAttributes(this.#options.root, getTimerRootAttributes(state, this.#options, this.#options))
    for (const [type, { element }] of this.#items) if (element !== undefined) writeText(element, formatPart(type, time[type]))
    for (const [action, { element }] of this.#actions) if (element !== undefined) element.disabled = !canApplyTimerAction(state, action)
  }
}

function writeText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text
}

function formatPart(type: TimerItemType, value: number): string {
  return String(value).padStart(type === 'milliseconds' ? 3 : type === 'days' ? 1 : 2, '0')
}
