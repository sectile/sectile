/** A group of items that keeps its place, as radios, tabs, toggles, the headers of an accordion and tools are. */
import type { Result, StableID } from '@sectile/core'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import type { ListboxState as ChoiceState } from '@sectile/core/listbox'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { Sequence } from '@sectile/core/sequence'
import { DOMCompositeFocusEntry } from '../composite/focus-entry.js'
import { ownsKey, usesKey, type KeyboardInput } from '../interaction/keyboard.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { focusedElementOf, holdsFocus, leavesRoot, watchFocusTurn } from '../internal/focus-loss.js'

export type ChoiceAttributes = Readonly<Record<string, string | number | boolean | undefined>>

/** What every such group holds, whatever else it does: the item where the person is. */
interface RovingState<ID extends StableID> { readonly cursor: { readonly current: ID | null } }

/** The part that Core's controllers of these groups have in common. */
export interface RovingChoiceController<ID extends StableID, Event, Values, State extends RovingState<ID> = ChoiceState<ID>> {
  readonly domain: Pick<Sequence<ID>, 'indexOf'>
  available(id: ID): boolean
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  handleKeyboardInput(input: KeyboardInput): RevisionResult<State, unknown>
  handleEvent(event: Event): RevisionResult<State, unknown>
}

export interface RovingChoiceOptions<ID extends StableID, Event, Values, State extends RovingState<ID> = ChoiceState<ID>> {
  readonly root: HTMLElement
  readonly controller: RovingChoiceController<ID, Event, Values, State>
  readonly rootAttributes: ChoiceAttributes
  /** Whether Tab stops once in the group, at the current item, or at each item. Defaults to `one`. */
  readonly tabStops?: 'one' | 'each'
  /** The event of a click on an item. */
  readonly press: (id: ID) => Event
  /** The event of the focus that landed on an item. */
  readonly enter: (id: ID) => Event
  /** The event of the focus that left the group, or null when the next visit starts where this one ended. */
  readonly leave?: (state: State) => Event | null
  readonly onUpdate?: (() => void) | undefined
}

/** How an event moves the focus: when it moves the cursor, or always when it names an item. */
interface Turn {
  readonly follows: 'never' | 'moves' | 'always'
  readonly mayFocus: () => boolean
}
const NO_TURN: Turn = { follows: 'never', mayFocus: () => false }

/**
 * Projects a choice on its items. The cursor follows the focus, and the focus follows the accepted cursor: after an
 * event that names an item or moves to one, or when the owner moves the cursor while the person is at an item. A value
 * that the owner gives never moves the focus.
 */
export class DOMRovingChoice<ID extends StableID, Event, Values extends object, State extends RovingState<ID> = ChoiceState<ID>> {
  readonly #options: RovingChoiceOptions<ID, Event, Values, State>
  readonly #entry: DOMCompositeFocusEntry<ID>
  readonly #view: ControllerView
  readonly #listeners = new ConnectionListeners()
  readonly #replaced = new Map<string, string | null>()
  #active = true
  #turn: Turn = NO_TURN

  public constructor(options: RovingChoiceOptions<ID, Event, Values, State>) {
    this.#options = options
    const { root, controller } = options
    for (const name of Object.keys(options.rootAttributes)) {
      if (typeof root.getAttribute === 'function') this.#replaced.set(name, root.getAttribute(name))
    }
    applyChoiceAttributes(root, options.rootAttributes)
    this.#entry = new DOMCompositeFocusEntry({
      mode: options.tabStops === 'each' ? 'each' : 'item', root, current: controller.getSnapshot().state.cursor.current,
      rank: (id) => controller.domain.indexOf(id),
    })
    this.#view = new ControllerView(controller, () => { this.#entry.setCurrent(this.getSnapshot().state.cursor.current) }, options.onUpdate)
    this.#listeners.add(root, 'keydown', (event) => { this.#keydown(event) })
    // Some browsers click a button as Space is released, even after the pressed key was prevented.
    this.#listeners.add(root, 'keyup', (event) => {
      if (event.key === ' ' && ownsKey(event, root, this.itemOf(event.target))) event.preventDefault()
    })
    this.#listeners.add(root, 'click', (event) => {
      const id = event.defaultPrevented ? null : this.#entry.ownerOf(event.target)
      if (id === null || !controller.available(id)) return
      this.#during({ follows: 'always', mayFocus: watchFocusTurn(root, true) }, () => controller.handleEvent(options.press(id)))
    })
    this.#listeners.add(root, 'focusin', (event) => { this.#enter(event.target) })
    this.#listeners.add(root, 'focusout', (event) => { this.#leave(event) })
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#options.controller.getSnapshot() }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    const { root, controller } = this.#options, { current } = this.getSnapshot().state.cursor
    const result = this.#view.run(() => controller.syncControlledValues({ focused: holdsFocus(root), ...values }))
    const focused = focusedElementOf(root)
    if (result.ok && result.value.state.cursor.current !== current && focused !== null && this.itemOf(focused) === focused) {
      this.#scheduleFocus(watchFocusTurn(root))
    }
    return result
  }

  public setItemAttributes(element: HTMLElement, id: ID, attributes: ChoiceAttributes): void {
    applyChoiceAttributes(element, attributes)
    this.#entry.bind(element, id, { available: this.#options.controller.available(id) })
  }

  /** The element of the own item that holds the target. An item of a group inside it is not asked. */
  public itemOf(target: EventTarget | null): HTMLElement | undefined {
    const id = this.#entry.ownerOf(target)
    return id === null ? undefined : this.#entry.elementFor(id)
  }

  public handleEvent(event: Event): boolean {
    return this.#during(this.#turnOf(typeof event === 'object' ? 'always' : 'moves'), () => this.#options.controller.handleEvent(event).ok)
  }

  /** Runs for an accepted event. `moved` says that Core moved the cursor to an item. */
  public complete(moved: boolean): void {
    if (!this.#active) return
    const { follows, mayFocus } = this.#turn
    try { this.#view.tell() }
    finally { if (follows === 'always' || (follows === 'moves' && moved)) this.#scheduleFocus(mayFocus) }
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#view.disconnect()
    this.#listeners.remove()
    this.#entry.disconnect()
    for (const [name, value] of this.#replaced) {
      if (value === null) this.#options.root.removeAttribute(name)
      else this.#options.root.setAttribute(name, value)
    }
  }

  #keydown(event: KeyboardEvent): void {
    const { root, controller } = this.#options
    if (!ownsKey(event, root, this.itemOf(event.target))) return
    attemptAll((attempt) => {
      // The page can move the focus itself, and the key starts from the item that holds it.
      attempt(() => { this.#enter(event.target) })
      // An accepted key is used also when a callback of the application fails.
      let used = true
      attempt(() => { used = usesKey(this.#during(this.#turnOf('moves'), () => controller.handleKeyboardInput(event))) })
      if (used) event.preventDefault()
    })
  }

  #turnOf(follows: 'moves' | 'always'): Turn { return { follows, mayFocus: watchFocusTurn(this.#options.root) } }

  #during<Value>(turn: Turn, run: () => Value): Value {
    const outer = this.#turn
    this.#turn = turn
    try { return run() }
    finally { this.#turn = outer }
  }

  #enter(target: EventTarget | null): void {
    const { controller, enter } = this.#options
    const id = this.#entry.ownerOf(target)
    if (id === null || id === controller.getSnapshot().state.cursor.current || !controller.available(id)) return
    this.#during(NO_TURN, () => controller.handleEvent(enter(id)))
  }

  #leave(event: FocusEvent): void {
    const { root, controller, leave } = this.#options
    if (!leavesRoot(root, event)) return
    const left = leave?.(controller.getSnapshot().state) ?? null
    if (left !== null) this.#during(NO_TURN, () => controller.handleEvent(left))
  }

  /** An owner of the cursor may accept a move after this, so the focus goes to what is accepted by then. */
  #scheduleFocus(mayFocus: () => boolean): void {
    queueMicrotask(() => {
      const { current } = this.getSnapshot().state.cursor
      if (this.#active && current !== null && mayFocus()) this.#entry.elementFor(current)?.focus()
    })
  }
}

/** Whether the cursor of a single choice stands elsewhere than on the chosen item, where a next visit enters. */
export function strayed<ID extends StableID>({ cursor, selection }: ChoiceState<ID>): boolean {
  return selection.size === 1 && !selection.has(cursor.current as ID)
}

/** Writes attributes. The tab stop is left out, because the focus entry owns it. */
export function applyChoiceAttributes(element: HTMLElement, attributes: ChoiceAttributes): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') continue
    if (name === 'hidden') { element.hidden = value === true; continue }
    if (name === 'disabled' && 'disabled' in element) { (element as HTMLButtonElement).disabled = value === true; continue }
    if (value === undefined || value === false) element.removeAttribute(name)
    else element.setAttribute(name, value === true ? '' : String(value))
  }
}
