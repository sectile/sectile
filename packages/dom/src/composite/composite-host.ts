/** The page side that a feed, a tree, a tree with checkboxes, a grid and a tree grid share. */
import type { Result, StableID } from '@sectile/core'
import type { InteractionState } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { CONTROLS } from '../interaction/gesture.js'
import {
  createDOMAttributeBinding,
  projectAccessibleLabel,
  type DOMAttributeBinding,
} from '../interaction/interaction.attributes.js'
import { EDITED, endsEdit, ownsKey, usesKey } from '../interaction/keyboard.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { focusedElementOf, focusIsNowhere, holdsFocus, leavesRoot, watchFocusTurn } from '../internal/focus-loss.js'
import { availableFocusTarget } from '../overlay/focus.js'
import { InvalidFields, showCells } from './cell-edit.js'
import { DOMCompositeFocusEntry } from './focus-entry.js'

export type HostAttributes = Readonly<Record<string, string | number | undefined>>

/** What each of these controls keeps, whatever else it does: where the person is, and whether an edit is open there. */
interface HostedState<ID extends StableID> {
  readonly cursor: { readonly current: ID | null }
  readonly editMode?: 'navigation' | 'editing'
}

/** The part that Core's controllers of these controls have in common. */
export interface HostedController<ID extends StableID, State extends HostedState<ID>, Event, Effect, Configuration, Values> {
  available(id: ID): boolean
  getInteraction(): InteractionState
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): RevisionResult<State, Effect>
}

/** An element that shows something of a row without being an item, such as the button that opens it. */
export interface HostPart<Row extends StableID, Event> {
  /** Writes what the element shows. False says that the row is gone. */
  readonly project: (element: HTMLElement, row: Row) => boolean
  readonly press?: (row: Row) => Event
}

export interface CompositeHostOptions<
  ID extends StableID, State extends HostedState<ID>, Event, Effect, Configuration, Values, Row extends StableID, Part extends string,
> {
  readonly root: HTMLElement
  readonly controller: HostedController<ID, State, Event, Effect, Configuration, Values>
  readonly rootAttributes: () => HostAttributes
  /** What an item shows, or null for an item that is gone. */
  readonly itemAttributes: (id: ID, state: State) => HostAttributes | null
  /** The items that a new state shows in another way, or null for every one and for the parts. */
  readonly changed: (previous: State, state: State) => readonly ID[] | null
  readonly parts?: Readonly<Record<Part, HostPart<Row, Event>>>
  readonly toEvent: (input: KeyboardEvent, state: State) => Event | null
  /** The event of a press on an item. */
  readonly press: (id: ID, input: MouseEvent) => Event
  readonly doublePress?: (id: ID, state: State) => Event | null
  /** The event of the focus that came to an item, or to a control inside it. */
  readonly enter: (id: ID) => Event
  /** The event of the focus that came to the control before the person was at any item. */
  readonly start: Event
  /** The event of the focus that left the control while an edit was open. */
  readonly leave?: Event
  /** Whether the focus goes along with an effect. Left out, it goes along with every one. */
  readonly moves?: (effect: Effect) => boolean
  readonly onTransition?: ((details: { readonly event: Event; readonly result: RevisionResult<State, Effect> }) => void) | undefined
  readonly onUpdate?: (() => void) | undefined
}

/** Whether an event may move the focus, and when: if the control has something to do for it, or in any case. */
interface Turn {
  readonly follows: 'never' | 'effects' | 'always'
  readonly mayFocus: () => boolean
}
const NO_TURN: Turn = { follows: 'never', mayFocus: () => false }
const LABELS = /* @__PURE__ */ new WeakMap<HTMLElement, string>()

interface Live<
  ID extends StableID, State extends HostedState<ID>, Event, Effect, Configuration, Values, Row extends StableID, Part extends string,
> {
  readonly options: CompositeHostOptions<ID, State, Event, Effect, Configuration, Values, Row, Part>
  readonly entry: DOMCompositeFocusEntry<ID>
  readonly attributes: DOMAttributeBinding
  /** The row of each element. A row can have several, such as a button and an arrow beside its name. */
  readonly parts: Map<Part, Map<HTMLElement, Row>>
  projected: State
  publishedRevision: number
  /** Whether a direction was ever given. Until then the one that the author wrote on the root stands. */
  directed: boolean
  /** The element inside the root that has the focus, or had it until it was removed. */
  held: Element | undefined
  /** Whether the application is sending the person to the control right now. */
  invited: boolean
}

/**
 * Projects a control on its items, and turns keys, presses and the focus into events of the control.
 *
 * The cursor follows the focus, whichever way it came to an item. The focus follows the cursor only after an event of
 * a person, or when the owner took the place away that held the focus: a new value never takes the focus from another
 * control. While an edit is open the focus belongs to the editor inside the current item.
 */
export class DOMCompositeHost<
  ID extends StableID, State extends HostedState<ID>, Event, Effect, Configuration, Values extends object,
  Row extends StableID = ID, Part extends string = never,
> {
  readonly #controller: HostedController<ID, State, Event, Effect, Configuration, Values>
  readonly #listeners = new ConnectionListeners()
  readonly #invalid = new InvalidFields()
  /** Dropped with the connection, so whoever still holds the connection does not hold the page. */
  #live: Live<ID, State, Event, Effect, Configuration, Values, Row, Part> | undefined

  public constructor(options: CompositeHostOptions<ID, State, Event, Effect, Configuration, Values, Row, Part>) {
    const { root, controller } = options
    this.#controller = controller
    const { revision, state } = controller.getSnapshot()
    this.#live = {
      options,
      entry: new DOMCompositeFocusEntry({
        mode: 'root', root, current: state.cursor.current, rootEnabled: !controller.getInteraction().disabled,
      }),
      attributes: createDOMAttributeBinding(root),
      parts: new Map(),
      projected: state,
      publishedRevision: revision,
      directed: false,
      held: undefined,
      invited: false,
    }
    this.#projectRoot(this.#live)
    this.#listeners.add(root, 'keydown', (event) => {
      let used = true
      // An accepted key is used also when a callback of the application fails.
      try { used = this.handleKeyboardEvent(event) }
      finally { if (used) event.preventDefault() }
    })
    // Some browsers click a button as Space is released, even after the pressed key was prevented.
    this.#listeners.add(root, 'keyup', (event) => {
      if (event.key === ' ' && ownsKey(event, root, this.#itemOf(event.target))) event.preventDefault()
    })
    this.#listeners.add(root, 'click', (event) => { this.#click(event) })
    if (options.doublePress !== undefined) this.#listeners.add(root, 'dblclick', (event) => { this.#doubleClick(event) })
    this.#listeners.add(root, 'focusin', (event) => { this.#focusin(event) })
    this.#listeners.add(root, 'focusout', (event) => { this.#focusout(event) })
    if (options.leave === undefined) return
    showCells<ID>(controller, (id) => this.#live?.entry.elementFor(id))
    this.#listeners.add(root, 'input', () => { this.#invalid.clear(true) })
  }

  public get active(): boolean { return this.#live !== undefined }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    return this.#take((focused) => this.#controller.syncControlledValues({ focused, ...values }), false)
  }

  public configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>> {
    return this.#take((focused) => this.#controller.configure(configuration, { focused, ...values } as Values), true)
  }

  /** Writes what the elements show again, after something other than the state of the control has changed it. */
  public project(): void { if (this.#live !== undefined) this.#projectAll(this.#live, this.getSnapshot().state) }

  #projectRoot(live: Live<ID, State, Event, Effect, Configuration, Values, Row, Part>): void {
    const attributes = live.options.rootAttributes()
    live.directed ||= attributes['dir'] !== undefined
    // The focus entry owns the tab stop, and the author may have named the root.
    live.attributes.apply(Object.fromEntries(Object.entries(attributes).filter(([name]) =>
      name !== 'tabindex' && name !== 'aria-label' && (name !== 'dir' || live.directed))))
    live.entry.setRootEnabled(!this.#controller.getInteraction().disabled)
  }

  /** Names the root, unless its author did. */
  public setLabel(label: string | undefined): void {
    if (this.#live !== undefined) projectAccessibleLabel(this.#live.options.root, LABELS, () => label)
  }

  public setItem(element: HTMLElement, id: ID): void {
    const live = this.#live
    const attributes = live?.options.itemAttributes(id, this.getSnapshot().state) ?? null
    if (live === undefined || attributes === null) return
    writeAttributes(element, attributes)
    live.entry.bind(element, id, { available: this.#controller.available(id) })
  }

  /** Lets go of an item whose element leaves the page, or stays there for something else. */
  public releaseItem(id: ID, element: HTMLElement): void { this.#live?.entry.release(id, element) }

  public itemElement(id: ID): HTMLElement | undefined { return this.#live?.entry.elementFor(id) }

  public setPart(name: Part, element: HTMLElement, row: Row): void {
    const live = this.#live
    const part = live?.options.parts?.[name]
    if (live === undefined || part === undefined) return
    const elements = live.parts.get(name) ?? new Map<HTMLElement, Row>()
    if (part.project(element, row)) live.parts.set(name, elements.set(element, row))
    else elements.delete(element)
  }

  /** Lets go of an element, unless it shows something of another row by now. */
  public releasePart(name: Part, element: HTMLElement, row: Row): void {
    const elements = this.#live?.parts.get(name)
    if (elements?.get(element) === row) elements.delete(element)
  }

  public handleEvent(event: Event): boolean {
    return this.#live !== undefined && this.#dispatch(event, this.#turn('effects')).ok
  }

  /** Whether the control used the key, so the browser must not act on it as well. */
  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    const live = this.#live
    if (live === undefined) return false
    const { state } = this.getSnapshot()
    const item = this.#itemOf(event.target)
    const inEditor = isEditing(state) && item !== undefined && event.target !== item && item === live.entry.elementFor(state.cursor.current)
    if (inEditor ? !endsEdit(event) : !ownsKey(event, live.options.root, item)) return false
    const named = live.options.toEvent(event, state)
    if (named === null) return false
    // The page can move the focus itself, and the key starts from the item that holds it.
    this.#enter(event.target)
    return usesKey(this.#dispatch(named, this.#turn('effects')))
  }

  /** Moves the focus to where the person is in the control, or to its first item before the first visit. */
  public focusCurrent(options?: FocusOptions): void {
    queueMicrotask(() => {
      const live = this.#live
      if (live === undefined) return
      live.invited = true
      try { this.#focus(live, options) } finally { live.invited = false }
    })
  }

  public disconnect(): void {
    const live = this.#live
    if (live === undefined) return
    this.#listeners.remove()
    this.#invalid.clear()
    if (live.options.leave !== undefined) showCells(this.#controller, undefined)
    live.entry.disconnect()
    this.setLabel(undefined)
    this.#live = undefined
    live.attributes.disconnect()
  }

  #turn(follows: 'effects' | 'always', click = false): Turn {
    return { follows, mayFocus: this.#live === undefined ? NO_TURN.mayFocus : watchFocusTurn(this.#live.options.root, click) }
  }

  /** Every step runs also when a callback of the application failed. The first failure is thrown at the end. */
  #dispatch(event: Event, { follows, mayFocus }: Turn): RevisionResult<State, Effect> {
    const before = this.getSnapshot()
    let result: RevisionResult<State, Effect> | undefined
    const failures: unknown[] = []
    const attempt = (step: () => void): void => {
      try { step() } catch (error) { failures.push(error) }
    }
    attempt(() => { result = this.#controller.handleEvent(event) })
    const settled = result, after = this.getSnapshot()
    if (settled !== undefined) attempt(() => { this.#live?.options.onTransition?.(Object.freeze({ event, result: settled })) })
    if (settled === undefined ? after.revision !== before.revision : settled.ok) {
      attempt(() => { this.#publish() })
      // A callback that failed took the effects along, so what they are for tells whether there were any.
      const asked = settled?.ok === true
        ? settled.commands.some((effect) => this.#live?.options.moves?.(effect) !== false)
        : before.state.cursor.current !== after.state.cursor.current || before.state.editMode !== after.state.editMode
      if (follows === 'always' || (follows === 'effects' && asked)) this.#scheduleFocus(mayFocus)
    } else if (isEditing(after.state)) {
      // The fields that keep the edit open are why nothing happened.
      const cell = this.#live?.entry.elementFor(after.state.cursor.current)
      if (cell !== undefined) this.#invalid.mark(cell)
      // A refused press leads back to them, also from a button of the control, which had nothing else to do.
      if (follows === 'always') this.#scheduleFocus(mayFocus)
    }
    if (failures.length > 0) throw failures[0]
    return settled as RevisionResult<State, Effect>
  }

  #take(
    step: (focused: boolean) => Result<RevisionSnapshot<State>>,
    configured: boolean,
  ): Result<RevisionSnapshot<State>> {
    const live = this.#live
    if (live === undefined) return { ok: false, error: { class: 'resource-rejection', code: 'connection-destroyed', message: 'A disconnected control cannot be updated.' } }
    const { root } = live.options
    // An application may remove the element of a row before it tells the control that the row is gone.
    const focused = holdsFocus(root) || (live.held?.isConnected === false && focusIsNowhere(root.ownerDocument))
    live.held = focused ? live.held : undefined
    const { revision, state: before } = this.getSnapshot()
    let accepted = false
    try {
      const result = step(focused)
      accepted = result.ok
      return result
    } finally {
      // The new state is in place also when a callback of the application failed.
      if (accepted || this.getSnapshot().revision !== revision) {
        if (focused) this.#keepFocus(!isEditing(before) && isEditing(this.getSnapshot().state))
        this.#publish(configured)
      }
    }
  }

  #click(event: MouseEvent): void {
    const hit = event.defaultPrevented ? null : this.#hit(event.target)
    if (hit === null || this.#live === undefined) return
    const turn = this.#turn('always', true)
    if (hit.press !== null) {
      this.#enter(event.target)
      this.#dispatch(hit.press, turn)
      return
    }
    if (hit.id === null || !this.#controller.available(hit.id)) return
    // A control inside an item acts for itself. The person is at that item all the same, as in one that cannot change.
    if (hit.inside || !this.#dispatch(this.#live.options.press(hit.id, event), turn).ok) this.#enter(event.target)
  }

  #doubleClick(event: MouseEvent): void {
    const hit = event.defaultPrevented ? null : this.#hit(event.target)
    if (hit === null || hit.id === null || hit.inside || hit.press !== null || !this.#controller.available(hit.id)) return
    const named = this.#live?.options.doublePress?.(hit.id, this.getSnapshot().state) ?? null
    if (named !== null) this.#dispatch(named, this.#turn('always', true))
  }

  /** What a press meets first on its way from the target to the root: a part, a control of its own, or an item. */
  #hit(target: EventTarget | null): { readonly id: ID | null; readonly inside: boolean; readonly press: Event | null } | null {
    const live = this.#live
    if (live === undefined) return null
    const id = live.entry.ownerOf(target), item = id === null ? undefined : live.entry.elementFor(id)
    let inside = false
    for (let element = target as HTMLElement | null; element != null && element !== live.options.root && element !== item; element = element.parentElement) {
      for (const [name, elements] of live.parts) {
        const row = elements.get(element)
        const press = row === undefined ? undefined : live.options.parts?.[name].press?.(row)
        if (press !== undefined) return { id, inside, press }
      }
      inside ||= element.matches?.(`${CONTROLS},label`) === true
    }
    return id === null ? null : { id, inside, press: null }
  }

  #focusin(event: FocusEvent): void {
    const live = this.#live
    if (live === undefined) return
    const { entry, options: { root, start } } = live, { state } = this.getSnapshot()
    const target = event.target as Element
    live.held = target
    entry.setEdited(isEditing(state) && target !== root && target !== entry.elementFor(state.cursor.current)
      && entry.ownerOf(target) === state.cursor.current)
    if (target !== root) { this.#enter(target); return }
    // A press on empty space does not lead to the first item, which can be far away.
    const visits = event.relatedTarget === null || !root.contains(event.relatedTarget as Node)
    if (state.cursor.current === null && visits && (live.invited || root.matches?.(':focus-visible') !== false)) {
      this.#dispatch(start, this.#turn('effects'))
    }
  }

  #enter(target: EventTarget | null): void {
    const live = this.#live
    const id = live?.entry.ownerOf(target) ?? null
    if (live === undefined || id === null || id === this.getSnapshot().state.cursor.current || !this.#controller.available(id)) return
    const { ok } = this.#dispatch(live.options.enter(id), NO_TURN)
    // An edit that cannot be left keeps the person in its item. A control of another item still has the focus.
    if (!ok && isEditing(this.getSnapshot().state)) this.#keepFocus()
  }

  /** An edit is left once the focus is elsewhere for good: not with an editor that is replaced, nor for its popup. */
  #focusout(event: FocusEvent): void {
    const live = this.#live
    if (live === undefined) return
    live.entry.setEdited(false)
    if (!leavesRoot(live.options.root, event)) return
    const { root, leave } = live.options, { state } = this.getSnapshot()
    const from = event.target as Element, edited = isEditing(state) ? state.cursor.current : null
    // Only a removed element is still connected here and gone a moment later.
    if (event.relatedTarget !== null) live.held = undefined
    if (event.relatedTarget !== null && controlsNode(from, root, event.relatedTarget as Node)) return
    queueMicrotask(() => {
      if (this.#live === undefined || !from.isConnected || holdsFocus(root)) return
      live.held = undefined
      const now = this.getSnapshot().state
      if (leave !== undefined && edited !== null && isEditing(now) && now.cursor.current === edited) this.#dispatch(leave, NO_TURN)
    })
  }

  /** The element of the own item that holds the target. An item of a control inside it is not asked. */
  #itemOf(target: EventTarget | null): HTMLElement | undefined {
    const id = this.#live?.entry.ownerOf(target) ?? null
    return id === null ? undefined : this.#live?.entry.elementFor(id)
  }

  /** The owner may accept a move after this, or render the item only then, so both are read when the focus moves. */
  #scheduleFocus(mayFocus: () => boolean, options?: FocusOptions): void {
    queueMicrotask(() => { if (this.#live !== undefined && mayFocus()) this.#focus(this.#live, options) })
  }

  /**
   * The place of the focus is not the accepted one, or is gone: the person stays in the control, at the accepted one.
   * An edit that the owner `opened`, as with a button in the cell, takes the focus from that button.
   */
  #keepFocus(opened = false): void {
    queueMicrotask(() => {
      const live = this.#live
      if (live === undefined) return
      const { root } = live.options, focused = focusedElementOf(root), { state } = this.getSnapshot()
      const { current } = state.cursor, editing = isEditing(state) ? live.entry.elementFor(state.cursor.current) : undefined
      const own = focused === root || (focused !== null && focused === this.#itemOf(focused))
      const usable = current === null ? !this.#controller.getInteraction().disabled : this.#controller.available(current)
      if (!usable) return
      if (opened && editing !== undefined && focused?.matches(EDITED) === false) focusEditor(editing)
      else if (own || focusIsNowhere(root.ownerDocument)) this.#focus(live)
    })
  }

  #focus({ entry, options: { root } }: Live<ID, State, Event, Effect, Configuration, Values, Row, Part>, options?: FocusOptions): void {
    const { state } = this.getSnapshot(), { current } = state.cursor
    const item = current === null ? root : entry.elementFor(current)
    if (item === undefined) return
    if (current === null || !isEditing(state)) { item.focus(options); return }
    const focused = focusedElementOf(item)
    // The person may have clicked into the editor, whose caret then stays.
    if (focused === null || focused === item || !item.contains(focused)) focusEditor(item, options)
  }

  #publish(configured = false): void {
    const live = this.#live
    if (live === undefined) return
    const { revision, state } = this.getSnapshot()
    const changed = configured ? null : live.options.changed(live.projected, state)
    live.projected = state
    live.entry.setCurrent(state.cursor.current)
    if (!isEditing(state)) { this.#invalid.clear(); live.entry.setEdited(false) }
    if (changed === null) this.#projectAll(live, state)
    else for (const id of changed) this.#projectItem(live, id, state)
    // The owner may have answered inside the event and published this state already.
    if (revision === live.publishedRevision) return
    live.publishedRevision = revision
    live.options.onUpdate?.()
  }

  #projectItem(
    { entry, options }: Live<ID, State, Event, Effect, Configuration, Values, Row, Part>, id: ID, state: State,
  ): void {
    const element = entry.elementFor(id)
    if (element === undefined) return
    const attributes = options.itemAttributes(id, state)
    if (attributes === null) { entry.release(id); return }
    writeAttributes(element, attributes)
    entry.setAvailable(id, this.#controller.available(id))
  }

  #projectAll(live: Live<ID, State, Event, Effect, Configuration, Values, Row, Part>, state: State): void {
    this.#projectRoot(live)
    for (const id of live.entry.ids()) this.#projectItem(live, id, state)
    for (const [name, elements] of live.parts) {
      const part = live.options.parts?.[name]
      for (const [element, row] of elements) if (part?.project(element, row) !== true) elements.delete(element)
    }
  }
}

function isEditing<ID extends StableID, State extends HostedState<ID>>(
  state: State,
): state is State & { readonly cursor: { readonly current: ID } } {
  return state.editMode === 'editing' && state.cursor.current !== null
}

/** The first control of a cell that takes text, or else the first field of any kind. */
function editorIn(cell: HTMLElement): HTMLElement | undefined {
  const first = (selector: string): HTMLElement | undefined =>
    [...cell.querySelectorAll<HTMLElement>(selector)].find(availableFocusTarget)
  return first(`${EDITED},[role="combobox"]`) ?? first('input')
}

function focusEditor(cell: HTMLElement, options?: FocusOptions): void {
  const editor = editorIn(cell)
  if (editor === undefined) { cell.focus(options); return }
  editor.focus(options)
  if ('select' in editor && typeof editor.select === 'function') editor.select()
}

/** Whether `node` is in something that an element around `from` opened, such as the list of its combobox. */
function controlsNode(from: Element, root: HTMLElement, node: Node): boolean {
  const scope = root.getRootNode() as Document | ShadowRoot
  for (let element: Element | null = from; element !== null && element !== root; element = element.parentElement) {
    const ids = `${element.getAttribute('aria-controls') ?? ''} ${element.getAttribute('aria-owns') ?? ''}`
    for (const id of ids.split(/\s+/u)) if (id !== '' && scope.getElementById(id)?.contains(node) === true) return true
  }
  return false
}

/** Writes what differs. The tab stop is left out, because the focus entry owns it. */
export function writeAttributes(element: HTMLElement, attributes: HostAttributes): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') continue
    const next = value === undefined ? null : String(value)
    if ((element.getAttribute?.(name) ?? null) === next) continue
    if (next === null) element.removeAttribute(name)
    else element.setAttribute(name, next)
  }
}
