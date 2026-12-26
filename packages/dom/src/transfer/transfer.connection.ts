/** The page side of a transfer: two lists that keep the focus on themselves and name their current item. */
import type { Result, StableID } from '@sectile/core'
import { attemptAll, ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { ListboxState } from '@sectile/core/listbox'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import {
  getTransferItems,
  type TransferControlledValues,
  type TransferEvent,
  type TransferSide,
  type TransferState,
} from '@sectile/core/transfer'
import type { TreeNodeInput } from '@sectile/core/tree'
import { directionOf } from '../composite/reading-direction.js'
import { stableIDElementToken } from '../identity.js'
import { findDelegatedElement } from '../identity/delegated-event.js'
import {
  createDOMAttributeBinding,
  projectAccessibleLabel,
  writeAttributes,
  type DOMAttributeBinding,
} from '../interaction/interaction.attributes.js'
import { CONTROLS } from '../interaction/gesture.js'
import { ownsKey, usesKey } from '../interaction/keyboard.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { focusedElementOf, holdsFocus, watchFocusTurn } from '../internal/focus-loss.js'
import { getListboxItemAttributes, getListboxRootAttributes } from '../listbox.js'
import {
  createTransferController,
  type TransferConfiguration,
  type TransferController,
  type TransferControllerOptions,
  type TransferEffect,
} from './transfer.controller.js'

export interface TransferConnectionOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly controller: TransferController<ID, Node>
  readonly sourceRoot: HTMLElement
  readonly targetRoot: HTMLElement
  readonly sourceLabel?: string
  readonly targetLabel?: string
  readonly onUpdate?: () => void
}

export type TransferOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> =
  TransferControllerOptions<ID, Node> & Omit<TransferConnectionOptions<ID, Node>, 'controller'>

export interface TransferItemAttributes<ID extends StableID = StableID> {
  readonly side: TransferSide
  readonly id: ID
}

export interface TransferConnection<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  getSnapshot(): RevisionSnapshot<TransferState<ID, Node>>
  /** Takes the values that the owner holds now. This does not move the focus. */
  syncControlledValues(values: TransferControlledValues<ID, Node>): Result<RevisionSnapshot<TransferState<ID, Node>>>
  /** Puts other lists and rules in the place of the old ones, together with the values that belong to them. */
  configure(
    configuration: TransferConfiguration<ID>,
    values?: TransferControlledValues<ID, Node>,
  ): Result<RevisionSnapshot<TransferState<ID, Node>>>
  /** Names a list, unless its author did. */
  setPaneAttributes(side: TransferSide, label?: string): void
  /** Gives an item its element in a list. The element may be there before or after the item is. */
  setItemAttributes(element: HTMLElement, attributes: TransferItemAttributes<ID>): void
  /** Lets go of an item whose element leaves its list. */
  releaseItem(element: HTMLElement, id: ID): void
  handleEvent(event: TransferEvent<ID>): boolean
  /** Whether the list used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(side: TransferSide, event: KeyboardEvent): boolean
  /** Moves the chosen items that may go, or all of `ids`. */
  move(from: TransferSide, ids?: readonly ID[]): boolean
  /** Moves every item that may go. */
  moveAll(from: TransferSide): boolean
  focus(side: TransferSide, options?: FocusOptions): void
  /** Writes what the elements show again, after a rule has changed its mind without a new configuration. */
  render(): void
  disconnect(): void
}

interface Pane<ID extends StableID> {
  readonly side: TransferSide
  readonly root: HTMLElement
  readonly attributes: DOMAttributeBinding
  readonly rows: Map<ID, HTMLElement>
  /** Whether a direction was ever given. Until then the one that the author wrote on the root stands. */
  directed: boolean
}

interface Live<ID extends StableID> {
  readonly panes: Readonly<Record<TransferSide, Pane<ID>>>
  readonly owners: WeakMap<HTMLElement, TransferItemAttributes<ID>>
  readonly prefix: string
  shown: TransferState<ID>
  /** Whether new rules come with the state, so that every row can show something else. */
  configured: boolean
}

type Outcome<ID extends StableID, Node extends TreeNodeInput<ID>> = RevisionResult<TransferState<ID, Node>, TransferEffect<ID, Node>>

const SIDES: readonly TransferSide[] = ['source', 'target']
const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
let nextTransferID = 0

/** Connects a transfer to its two lists. */
export function connectTransfer<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TransferConnectionOptions<ID, Node>,
): TransferConnection<ID, Node> {
  const roots = checkRoots(options.sourceRoot, options.targetRoot)
  if (!roots.ok) throw new TypeError(roots.error.message)
  return new DOMTransfer(options)
}

export function createTransfer<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TransferOptions<ID, Node>,
): FacadeConnection<TransferConnection<ID, Node>> {
  return unwrap(tryCreateTransfer(options))
}

export function tryCreateTransfer<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TransferOptions<ID, Node>,
): Result<FacadeConnection<TransferConnection<ID, Node>>> {
  return createFacadeConnection(options, (connected: TransferOptions<ID, Node>): Result<TransferConnection<ID, Node>> => {
    const roots = checkRoots(connected.sourceRoot, connected.targetRoot)
    if (!roots.ok) return roots
    // The controller keeps what it was created with, and the page is no part of that.
    const { sourceRoot: _source, targetRoot: _target, ...rules } = connected
    const controller = createTransferController<ID, Node>(rules)
    return controller.ok ? { ok: true, value: new DOMTransfer({ ...connected, controller: controller.value }) } : controller
  })
}

function checkRoots(source: HTMLElement, target: HTMLElement): Result<void> {
  return source.contains(target) || target.contains(source)
    ? { ok: false, error: { class: 'construction', code: 'invalid-boundary', message: 'A transfer needs two lists, neither inside the other.' } }
    : { ok: true, value: undefined }
}

class DOMTransfer<ID extends StableID, Node extends TreeNodeInput<ID>> implements TransferConnection<ID, Node> {
  readonly #controller: TransferController<ID, Node>
  readonly #view: ControllerView
  readonly #listeners = new ConnectionListeners()
  /** Dropped with the connection, so whoever still holds the connection does not hold the page. */
  #live: Live<ID> | undefined
  /** How the focus comes to a list now, unless the person brings it. */
  #comes: 'invited' | 'pressed' | undefined

  public constructor({ controller, sourceRoot, targetRoot, sourceLabel, targetLabel, onUpdate }: TransferConnectionOptions<ID, Node>) {
    this.#controller = controller
    this.#view = new ControllerView(controller, () => { this.#show() }, onUpdate)
    const pane = (side: TransferSide, root: HTMLElement): Pane<ID> =>
      ({ side, root, attributes: createDOMAttributeBinding(root), rows: new Map(), directed: false })
    this.#live = {
      panes: { source: pane('source', sourceRoot), target: pane('target', targetRoot) },
      owners: new WeakMap(), prefix: `sectile-transfer-${nextTransferID += 1}`,
      shown: controller.getSnapshot().state, configured: false,
    }
    try {
      for (const side of SIDES) this.#listen(this.#live.panes[side])
      this.setPaneAttributes('source', sourceLabel)
      this.setPaneAttributes('target', targetLabel)
    } catch (error) {
      this.disconnect()
      throw error
    }
  }

  #listen(pane: Pane<ID>): void {
    const { side, root } = pane
    this.#listeners.add(root, 'keydown', (event) => {
      let used = true
      // An accepted key is used also when a callback of the application fails.
      try { used = this.handleKeyboardEvent(side, event) }
      finally { if (used) event.preventDefault() }
    })
    this.#listeners.add(root, 'click', (event) => { this.#click(pane, event) })
    this.#listeners.add(root, 'focus', () => { this.#enter(pane) })
  }

  public getSnapshot(): RevisionSnapshot<TransferState<ID, Node>> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: TransferControlledValues<ID, Node>): Result<RevisionSnapshot<TransferState<ID, Node>>> {
    return this.#view.run(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: TransferConfiguration<ID>,
    values?: TransferControlledValues<ID, Node>,
  ): Result<RevisionSnapshot<TransferState<ID, Node>>> {
    if (this.#live !== undefined) this.#live.configured = true
    return this.#view.run(() => this.#controller.configure(configuration, values))
  }

  public setPaneAttributes(side: TransferSide, label?: string): void {
    const pane = this.#live?.panes[side]
    if (pane === undefined) return
    projectAccessibleLabel(pane.root, LABELS, () => label)
    this.#projectPane(pane)
  }

  public setItemAttributes(element: HTMLElement, { side, id }: TransferItemAttributes<ID>): void {
    const live = this.#live
    if (live === undefined) return
    const owner = live.owners.get(element), pane = live.panes[side]
    if (owner !== undefined && (owner.id !== id || owner.side !== side)) this.releaseItem(element, owner.id)
    const former = pane.rows.get(id)
    if (former !== undefined && former !== element) live.owners.delete(former)
    if (!element.id) element.id = `${live.prefix}-${side}-${stableIDElementToken(id)}`
    live.owners.set(element, { side, id })
    pane.rows.set(id, element)
    this.#projectRow(pane, id, element)
    if (this.getSnapshot().state[side].cursor.current === id) this.#projectPane(pane)
  }

  public releaseItem(element: HTMLElement, id: ID): void {
    const live = this.#live, owner = live?.owners.get(element)
    if (live === undefined || owner === undefined || owner.id !== id) return
    const pane = live.panes[owner.side], { root } = pane
    const focused = focusedElementOf(root), { state } = this.getSnapshot()
    live.owners.delete(element)
    pane.rows.delete(id)
    if (state[pane.side].cursor.current === id) this.#projectPane(pane)
    // A control inside an item that has gone to the other list leaves the person where they were.
    if (focused !== null && element.contains(focused) && !getTransferItems(state, pane.side).contains(id)) this.#focus(pane, 'pressed')
  }

  public handleEvent(event: TransferEvent<ID>): boolean {
    return this.#live !== undefined && this.#view.run(() => this.#controller.handleEvent(event)).ok
  }

  public handleKeyboardEvent(side: TransferSide, event: KeyboardEvent): boolean {
    const pane = this.#live?.panes[side]
    if (pane === undefined || !ownsKey(event, pane.root, this.#rowOf(pane, event.target))) return false
    return this.#act(pane, () => this.#controller.handleKeyboardInput(side, event), (result) => usesKey(result, event))
  }

  public move(from: TransferSide, ids?: readonly ID[]): boolean {
    return this.handleEvent({ type: 'move', from, ...(ids === undefined ? {} : { ids }) })
  }

  public moveAll(from: TransferSide): boolean { return this.handleEvent({ type: 'move-all', from }) }

  public focus(side: TransferSide, options?: FocusOptions): void {
    const pane = this.#live?.panes[side]
    if (pane !== undefined) this.#focus(pane, 'invited', options)
  }

  public render(): void {
    if (this.#live === undefined) return
    this.#live.configured = true
    this.#show()
  }

  public disconnect(): void {
    const live = this.#live
    if (live === undefined) return
    this.#live = undefined
    attemptAll((attempt) => {
      this.#view.disconnect()
      attempt(() => { this.#listeners.remove() })
      for (const side of SIDES) {
        const { root, attributes, rows } = live.panes[side]
        rows.clear()
        attempt(() => { projectAccessibleLabel(root, LABELS, () => undefined) })
        attempt(() => { attributes.disconnect() })
      }
    })
  }

  #rowOf({ root }: Pane<ID>, target: EventTarget | null): HTMLElement | null {
    return this.#live === undefined ? null : findDelegatedElement(target, root, this.#live.owners)
  }

  #click(pane: Pane<ID>, event: MouseEvent): void {
    const row = event.defaultPrevented ? null : this.#rowOf(pane, event.target)
    const id = row === null ? undefined : this.#live?.owners.get(row)?.id
    // A control inside an item acts for itself.
    if (id === undefined || !this.#controller.available(id) || pressesControl(event.target, row)) return
    this.#act(pane, () => this.#controller.handleEvent({ type: 'listbox', side: pane.side, event: { type: 'toggle', id } }), () => true)
  }

  /** Runs what a person did in a list, and brings the focus to that list unless the application took it elsewhere. */
  #act(pane: Pane<ID>, run: () => Outcome<ID, Node>, used: (result: Outcome<ID, Node>) => boolean): boolean {
    const mayFocus = watchFocusTurn(pane.root, true)
    let taken = true
    try { taken = used(this.#view.run(run)) }
    finally { if (taken && this.#live !== undefined && mayFocus()) this.#focus(pane, 'pressed') }
    return taken
  }

  #focus({ root }: Pane<ID>, comes: 'invited' | 'pressed', options?: FocusOptions): void {
    if (focusedElementOf(root) === root) return
    const outer = this.#comes
    this.#comes = comes
    try { root.focus(options) } finally { this.#comes = outer }
  }

  /** The focus that came by a key, or that the application brought, enters the list at an item. */
  #enter({ side, root }: Pane<ID>): void {
    const { state } = this.getSnapshot()
    if (this.#comes === 'pressed' || state[side].cursor.current !== null || getTransferItems(state, side).size === 0) return
    if (this.#comes === 'invited' || root.matches(':focus-visible')) this.handleEvent({ type: 'listbox', side, event: 'next' })
  }

  #show(): void {
    const live = this.#live
    if (live === undefined) return
    const { state } = this.getSnapshot(), { shown, configured } = live
    live.shown = state
    live.configured = false
    for (const side of SIDES) {
      const pane = live.panes[side], { rows } = pane
      if (configured || getTransferItems(shown, side) !== getTransferItems(state, side)) {
        for (const [id, element] of rows) this.#projectRow(pane, id, element)
      } else {
        for (const id of changedItems(shown[side], state[side])) {
          const element = rows.get(id)
          if (element !== undefined) this.#projectRow(pane, id, element)
        }
      }
      this.#projectPane(pane)
      const { current } = state[side].cursor
      // The browser scrolls to what holds the focus, and that is the list.
      if (current !== null && current !== shown[side].cursor.current && holdsFocus(pane.root)) {
        rows.get(current)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      }
    }
  }

  #projectRow({ side }: Pane<ID>, id: ID, element: HTMLElement): void {
    const { state } = this.getSnapshot()
    writeAttributes(element, {
      ...getListboxItemAttributes(state[side], { id }, {
        elementID: element.id,
        disabled: !this.#controller.available(id) && (this.#controller.getInteraction().disabled || getTransferItems(state, side).contains(id)),
      }),
      'data-scope': 'transfer', 'data-transfer-side': side,
    })
    if (element.getAttribute('tabindex') !== '-1') element.setAttribute('tabindex', '-1')
  }

  #projectPane(pane: Pane<ID>): void {
    const { side, attributes, rows } = pane, { direction } = directionOf(this.#controller)
    const { current } = this.getSnapshot().state[side].cursor, row = current === null ? undefined : rows.get(current)
    const { dir, ...shown } = getListboxRootAttributes({
      selectionMode: 'multiple', ...this.#controller.getInteraction(), ...(direction === undefined ? {} : { direction }),
      ...(row === undefined ? {} : { activeDescendantID: row.id }),
    })
    pane.directed ||= dir !== undefined
    attributes.apply({ ...shown, ...(pane.directed ? { dir } : {}), 'data-scope': 'transfer', 'data-part': side })
  }
}

/** The items that a new state of a list shows in another way. */
function changedItems<ID extends StableID>(previous: ListboxState<ID>, state: ListboxState<ID>): ReadonlySet<ID> {
  const ids = new Set<ID>()
  if (previous.cursor.current !== state.cursor.current) {
    for (const { cursor: { current } } of [previous, state]) if (current !== null) ids.add(current)
  }
  if (previous.selection !== state.selection) {
    for (const id of previous.selection.selected) if (!state.selection.has(id)) ids.add(id)
    for (const id of state.selection.selected) if (!previous.selection.has(id)) ids.add(id)
  }
  return ids
}

function pressesControl(target: EventTarget | null, row: HTMLElement | null): boolean {
  for (let element = target as Element | null; element !== null && element !== row; element = element.parentElement) {
    if (element.matches(CONTROLS)) return true
  }
  return false
}
