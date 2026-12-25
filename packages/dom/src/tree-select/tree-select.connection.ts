import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import type { TreeSelectEvent, TreeSelectSearchRequest, TreeSelectState } from '@sectile/core/tree-select'
import { attachedPopupLayer, ChoiceOpenState, EditableChoicePopup, revealControl, type ChoiceControllerLink, type ChoicePopupLayer, type ChoicePopupOptions, type ChoiceSurfaceLink } from '../choice/choice-popup.js'
import type { PopupEventCause } from '../overlay/open-change.js'
import { createTreeSelectController, getTreeSelectLink, toTreeSelectEvent, type TreeSelectConfiguration, type TreeSelectController, type TreeSelectControllerOptions, type TreeSelectControlledValues } from './tree-select.controller.js'
import { writeAttributes } from '../composite/composite-host.js'
import { stableIDElementToken, stableIDToken } from '../identity.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { writeFieldText } from '../text/controlled-input.js'
import { findDelegatedElement } from '../identity/delegated-event.js'
import { CONTROLS } from '../interaction/gesture.js'
import { setDisclosureAccessibility, setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { ownsKey } from '../interaction/keyboard.js'

export interface TreeSelectConnectionOptions<ID extends StableID = StableID> extends ChoicePopupOptions {
  readonly controller: TreeSelectController<ID>
  readonly input: HTMLInputElement
  readonly popup?: HTMLElement
  readonly getItemElementID?: (id: NoInfer<ID>) => string
  readonly onInputEditingChange?: (editing: boolean) => void
  readonly onUpdate?: () => void
}
export type TreeSelectOptions<ID extends StableID = StableID> = Omit<TreeSelectControllerOptions<ID>, 'tree'>
  & Omit<TreeSelectConnectionOptions<ID>, 'controller'> & { readonly nodes: readonly TreeNodeInput<ID>[] }
export interface TreeSelectConnection<ID extends StableID = StableID> extends ChoicePopupLayer {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<TreeSelectState<ID>>
  /**
   * Replaces the popup, or lets it go when undefined. The input keeps its text, listeners and composition, and the open
   * state stays. `options` replace the popup options given at construction.
   */
  syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void
  syncControlledValues(values: TreeSelectControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<TreeSelectState<ID>>>
  /** Puts other rows and rules in the place of the old ones, together with the values that belong to them. */
  configure(configuration: TreeSelectConfiguration<ID>, values?: TreeSelectControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<TreeSelectState<ID>>>
  resolveSearch(request: TreeSelectSearchRequest, matches: readonly NoInfer<ID>[]): boolean
  setInputAttributes(label?: string): void
  setPopupAttributes(label?: string): void
  /** Gives a row its element. The tree writes the element again whenever the row changes. */
  setItemAttributes(element: HTMLElement, attributes: { readonly id: NoInfer<ID> }): void
  /** Lets go of a row whose element leaves the page. */
  releaseItem(element: HTMLElement, id: NoInfer<ID>): void
  setDisclosureAttributes(element: HTMLElement, id: NoInfer<ID>): void
  releaseDisclosure(element: HTMLElement, id: NoInfer<ID>): void
  /** `cause` names what is behind a change of the open state; without one it is programmatic. */
  handleEvent(event: TreeSelectEvent<NoInfer<ID>>, cause?: PopupEventCause): boolean
  /** Whether the control used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  /** Writes every element again, after something changed the controller without this connection. */
  render(): void
  disconnect(): void
}
export function createTreeSelect<ID extends StableID>(options: Omit<TreeSelectOptions<NoInfer<ID>>, 'nodes'> & { readonly nodes: readonly TreeNodeInput<ID>[] }): FacadeConnection<TreeSelectConnection<ID>> {
  return unwrap(tryCreateTreeSelect(options))
}
export function tryCreateTreeSelect<ID extends StableID>(options: Omit<TreeSelectOptions<NoInfer<ID>>, 'nodes'> & { readonly nodes: readonly TreeNodeInput<ID>[] }): Result<FacadeConnection<TreeSelectConnection<ID>>> {
  return createFacadeConnection(options, createOwnedConnection)
}
function createOwnedConnection<ID extends StableID>(options: TreeSelectOptions<ID>): Result<TreeSelectConnection<ID>> {
  const tree = tryCreateTree(options.nodes); if (!tree.ok) return tree
  // The relay captures only its retireable slot and hook, never the options/DOM.
  const relay = updateRelay(options.onUpdate)
  const controller = createTreeSelectController({ ...options, tree: tree.value, onUpdate: relay.update })
  if (!controller.ok) return controller
  let connection: DOMTreeSelectConnection<ID> | undefined
  try {
    const { onUpdate: _onUpdate, ...presentation } = options
    connection = new DOMTreeSelectConnection({ ...presentation, controller: controller.value }, controller.value)
    relay.attach(connection)
    controller.value.activateSearch()
    connection.render()
  } catch (error) {
    relay.clear()
    try { if (connection) connection.disconnect(); else controller.value.dispose() } catch { /* Preserve construction/activation failure. */ }
    throw error
  }
  return { ok: true, value: connection }
}
function updateRelay(onUpdate: (() => void) | undefined): {
  update(): void; attach(connection: { refresh(): void }): void; clear(): void
} {
  let target: { refresh(): void } | undefined
  return { update: () => { completeAll([() => target?.refresh(), () => onUpdate?.()]) }, attach: connection => { target = connection }, clear: () => { target = undefined; onUpdate = undefined } }
}
/** Cleanup/publication phases drain even when an earlier application hook fails. */
function completeAll(operations: readonly (() => void)[]): void {
  let failed = false, first: unknown
  for (const operation of operations) { try { operation() } catch (error) { if (!failed) { failed = true; first = error } } }
  if (failed) throw first
}
/** The rows that were chosen, given up, opened or closed between two states of one tree. */
function changedRows<ID extends StableID>(before: TreeSelectState<ID>, after: TreeSelectState<ID>): ReadonlySet<ID> {
  const changed = new Set<ID>()
  const compare = (left: { has(id: ID): boolean }, right: { has(id: ID): boolean }, ids: readonly ID[]): void => {
    for (const id of ids) if (left.has(id) !== right.has(id)) changed.add(id)
  }
  if (before.selection !== after.selection) { compare(before.selection, after.selection, before.selection.selected); compare(before.selection, after.selection, after.selection.selected) }
  const opened = before.view.expansion, open = after.view.expansion
  if (opened !== open) { compare(opened, open, opened.ids); compare(opened, open, open.ids) }
  return changed
}
/** Borrow an SSR-created controller; detach never retires the portable owner. */
export function connectTreeSelect<ID extends StableID>(options: TreeSelectConnectionOptions<ID>): TreeSelectConnection<ID> {
  const connection = new DOMTreeSelectConnection(options)
  try { options.controller.activateSearch(); connection.render(); return connection }
  catch (error) { try { connection.disconnect() } catch { /* Preserve activation error. */ } throw error }
}
interface Shown<ID extends StableID> { readonly state: TreeSelectState<ID>; readonly tree: Tree<ID>; readonly disabled: boolean }
/** What a press or a key in the popup meets first on its way to the root of the popup. */
interface Hit<ID extends StableID> { readonly type: 'row' | 'disclosure'; readonly id: ID }
interface Presentation<ID extends StableID> {
  readonly controller: TreeSelectController<ID>; readonly owned: TreeSelectController<ID> | undefined
  readonly input: HTMLInputElement; readonly link: ChoiceControllerLink; readonly surface: ChoiceSurfaceLink
  /** The tree inside or equal to the layer; undefined while its content is not mounted. */
  element: HTMLElement | undefined; readonly popup: EditableChoicePopup; popupOptions: ChoicePopupOptions
  readonly rows: Map<ID, HTMLElement>; readonly owners: WeakMap<HTMLElement, ID>; readonly disclosures: Map<HTMLElement, ID>
  readonly elementID: (id: ID) => string
  readonly onUpdate: (() => void) | undefined
  /** What the rows show. */
  shown: Shown<ID> | undefined
  generatedPopupID: string | undefined
  readonly editing?: { readonly publish: (value: boolean) => void; interaction: boolean; published: boolean; open: boolean }
  active: boolean; composing: boolean; nativeQuery: string | undefined
}
let nextPopupID = 0
class DOMTreeSelectConnection<ID extends StableID> implements TreeSelectConnection<ID> {
  #scope: Presentation<ID> | undefined
  #tree: Tree<ID>
  #snapshot: RevisionSnapshot<TreeSelectState<ID>>
  #nativeGeneration = 0
  readonly getLayerOrder: ChoicePopupLayer['getLayerOrder']
  readonly subscribeLayerPresentation: ChoicePopupLayer['subscribeLayerPresentation']
  readonly syncLayerParent: ChoicePopupLayer['syncLayerParent']
  readonly syncLayerHost: ChoicePopupLayer['syncLayerHost']
  readonly syncDismissal: ChoicePopupLayer['syncDismissal']
  readonly completeLayerExit: ChoicePopupLayer['completeLayerExit']
  readonly syncPosition: ChoicePopupLayer['syncPosition']
  readonly prepareMove: ChoicePopupLayer['prepareMove']
  readonly completeMove: ChoicePopupLayer['completeMove']
  readonly #listeners = new ConnectionListeners()
  readonly #keydown = (event: Event): void => {
    let used = true
    // A key counts as used also when a callback of the application fails.
    try { used = this.handleKeyboardEvent(event as KeyboardEvent) } finally { if (used) event.preventDefault() }
  }
  readonly #beginInputEditing = (): void => { if (this.#scope) this.#setInputEditing(this.#scope, true) }
  readonly #endInputEditing = (): void => { if (this.#scope) this.#setInputEditing(this.#scope, false) }
  readonly #input = (event: Event): void => {
    const scope = this.#scope; if (!scope || !this.getActive() || scope.composing) return
    if (scope.editing !== undefined && scope.input.matches(':focus')) this.#setInputEditing(scope, true)
    const query = scope.input.value
    if (scope.nativeQuery === query) return
    const pending = scope.nativeQuery !== undefined; scope.nativeQuery = query
    try { scope.link.popup.input(event, 'keyboard', undefined, () => this.handleEvent({ type: 'query', query })) }
    finally {
      if (!pending && this.#scope === scope && scope.nativeQuery !== undefined) {
        const generation = ++this.#nativeGeneration
        queueMicrotask(() => {
          if (generation !== this.#nativeGeneration || !this.#scope) return
          const current = this.#scope; current.nativeQuery = undefined
          this.#projectQuery(current, current.controller.getSnapshot().state.request.query)
        })
      }
    }
  }
  readonly #compositionStart = (): void => {
    const scope = this.#scope; if (scope === undefined) return
    scope.composing = true
    this.#publishInputEditing(scope)
  }
  readonly #compositionEnd = (event: Event): void => {
    const scope = this.#scope; if (scope === undefined) return
    scope.composing = false
    this.#input(event)
    this.#publishInputEditing(scope)
  }
  // Keyboard activation of a row reports a click without a pointer detail.
  readonly #click = (event: Event): void => {
    this.#scope?.link.popup.input(event, (event as MouseEvent).detail > 0 ? 'pointer' : 'keyboard', undefined, () => { this.#activateRow(event) })
  }
  #activateRow(event: Event): void {
    const scope = this.#scope; if (scope === undefined || !this.getActive() || event.defaultPrevented) return
    const hit = this.#hit(scope, event.target)
    if (hit?.type === 'disclosure') this.handleEvent({ type: 'set-expanded', id: hit.id, open: !scope.controller.getSnapshot().state.view.expansion.has(hit.id) })
    else if (hit !== null) this.handleEvent({ type: 'select', id: hit.id })
  }
  readonly #pointerdown = (event: Event): void => {
    const scope = this.#scope
    if (scope !== undefined && this.getActive() && this.#hit(scope, event.target) !== null) event.preventDefault()
  }
  /** A control of its own inside a row acts for itself, so it is no hit. */
  #hit(scope: Presentation<ID>, target: EventTarget | null): Hit<ID> | null {
    for (let element = target as HTMLElement | null; element != null && element !== scope.element; element = element.parentElement) {
      const disclosure = scope.disclosures.get(element); if (disclosure !== undefined) return { type: 'disclosure', id: disclosure }
      const row = scope.owners.get(element); if (row !== undefined) return { type: 'row', id: row }
      if (element.matches?.(`${CONTROLS},label`) === true) return null
    }
    return null
  }
  public constructor(options: TreeSelectConnectionOptions<ID>, owned?: TreeSelectController<ID>) {
    const { controller, input, popup, getItemElementID, onInputEditingChange, onUpdate, ...popupOptions } = options
    this.#tree = controller.tree; this.#snapshot = controller.getSnapshot()
    const layer = attachedPopupLayer(() => this.#scope?.popup.host)
    this.getLayerOrder = layer.getLayerOrder; this.subscribeLayerPresentation = layer.subscribeLayerPresentation
    this.syncLayerParent = layer.syncLayerParent; this.syncLayerHost = layer.syncLayerHost; this.syncDismissal = layer.syncDismissal
    this.completeLayerExit = layer.completeLayerExit; this.syncPosition = layer.syncPosition
    this.prepareMove = layer.prepareMove; this.completeMove = layer.completeMove
    // A caller-supplied controller asks and reports by itself; this connection only names the input it translates.
    const link = getTreeSelectLink(controller) ?? { popup: new ChoiceOpenState(undefined, undefined), surface: undefined }
    const prefix = popup?.id || `sectile-tree-select-${++nextPopupID}`
    this.#scope = { controller, owned, input, link, element: undefined, popupOptions,
      surface: { getActive: () => this.getActive(), admit: open => this.#scope?.popup.host?.admit(open) ?? { ok: true, value: undefined } },
      popup: this.#createPopup(input, controller, link.popup), rows: new Map(), owners: new WeakMap(), disclosures: new Map(), shown: undefined,
      elementID: getItemElementID ?? (id => `${this.#scope?.element?.id || prefix}-${stableIDElementToken(id)}`),
      onUpdate, generatedPopupID: undefined, active: true, composing: false, nativeQuery: undefined,
      ...(onInputEditingChange === undefined ? {} : { editing: { publish: onInputEditingChange,
        interaction: input.matches(':focus'), published: false, open: this.#snapshot.state.open } }) }
    link.popup.trigger = input; link.surface = this.#scope.surface
    try { this.#attachPopup(this.#scope, popup, prefix); this.#bind(); this.render() }
    catch (error) { try { this.disconnect() } catch { /* Preserve construction error. */ } throw error }
  }
  #createPopup(input: HTMLInputElement, controller: TreeSelectController<ID>, state: ChoiceOpenState): EditableChoicePopup {
    return new EditableChoicePopup({ input, state,
      readOpen: () => controller.getSnapshot().state.open, revision: () => controller.getSnapshot().revision,
      getActive: () => this.getActive(), isComposing: () => this.#scope?.composing === true,
      close: (cause) => { this.handleEvent('close', cause) },
      forceClose: () => { this.handleEvent('close') },
      suspend: () => { this.#suspend() }, resume: () => { this.#resume() } })
  }
  public syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void {
    const scope = this.#scope; if (!scope || (popup === scope.element && options === undefined)) return
    if (options !== undefined) scope.popupOptions = options
    this.#releasePopup(scope); this.#attachPopup(scope, popup, `sectile-tree-select-${++nextPopupID}`)
    if (popup !== undefined && scope.active) this.#bindPopup(popup)
    this.render()
  }
  #attachPopup(scope: Presentation<ID>, popup: HTMLElement | undefined, id: string): void {
    scope.element = popup
    if (popup === undefined) return
    if (!popup.id) { popup.id = id; scope.generatedPopupID = id }
    scope.popup.attach(popup, scope.popupOptions)
  }
  #releasePopup(scope: Presentation<ID>): void {
    const popup = scope.element, generated = scope.generatedPopupID
    scope.element = undefined; scope.generatedPopupID = undefined
    if (popup === undefined) return
    completeAll([() => { this.#listeners.remove(popup) }, () => { scope.popup.release() }, () => { if (generated !== undefined && popup.id === generated) popup.id = '' }])
  }
  /** Other controls in the popup keep their keys. */
  #takesKey(scope: Presentation<ID>, event: KeyboardEvent): boolean {
    if (event.target === scope.input || scope.element === undefined) return true
    return ownsKey(event, scope.element, findDelegatedElement(event.target, scope.element, scope.owners))
  }
  public get tree(): Tree<ID> { return this.#scope?.controller.tree ?? this.#tree }
  public getSnapshot(): RevisionSnapshot<TreeSelectState<ID>> { return this.#scope?.controller.getSnapshot() ?? this.#snapshot }
  public getActive(): boolean { const scope = this.#scope; return !!scope && scope.active && scope.controller.getActive() }
  public syncControlledValues(values: TreeSelectControlledValues<ID>): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    return this.#take(controller => controller.syncControlledValues(values))
  }
  public configure(configuration: TreeSelectConfiguration<ID>, values?: TreeSelectControlledValues<ID>): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    return this.#take(controller => controller.configure(configuration, values), true)
  }
  #take(step: (controller: TreeSelectController<ID>) => Result<RevisionSnapshot<TreeSelectState<ID>>>, configured = false): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    const scope = this.#scope; if (!scope) return { ok: false, error: { class: 'resource-rejection', code: 'connection-destroyed', message: 'TreeSelect is disconnected.' } }
    return this.#publish(scope, () => {
      const result = step(scope.controller)
      // The rules can disable a row that shows nothing else in another way.
      if (configured && result.ok) scope.shown = undefined
      return result
    })
  }
  public resolveSearch(request: TreeSelectSearchRequest, matches: readonly ID[]): boolean { return this.handleEvent({ type: 'results', request, results: matches }) }
  public handleEvent(event: TreeSelectEvent<ID>, cause?: PopupEventCause): boolean {
    const scope = this.#scope; if (!scope || !this.getActive()) return false
    const handle = (): boolean => scope.controller.handleEvent(event).ok
    return this.#publish(scope, cause === undefined ? handle : () => scope.link.popup.input(cause.event, cause.inputMethod, cause.reason, handle))
  }
  #publish<T>(scope: Presentation<ID>, action: () => T): T {
    let result!: T
    completeAll([() => { result = action() }, () => { if (this.#scope === scope) this.refresh() }, () => { if (this.#scope === scope) scope.onUpdate?.() }])
    return result
  }
  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    const scope = this.#scope; if (!scope || !this.getActive() || event.defaultPrevented || scope.composing || !this.#takesKey(scope, event)) return false
    const state = scope.controller.getSnapshot().state
    if (scope.editing !== undefined && event.target === scope.input
      && (event.key.length === 1 || ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace', 'Delete'].includes(event.key))) {
      this.#setInputEditing(scope, true)
    }
    // Native caret movement and form submission stay native in an editable input.
    if (event.target === scope.input && [' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return false
    // The host of a popup owns Escape.
    if ((event.key === 'Escape' && (!state.open || scope.popup.host !== undefined)) || (event.key === 'Enter' && (!state.open || state.pending || state.view.cursor.current === null))) return false
    const semantic = toTreeSelectEvent<ID>(event); if (semantic === null || scope.controller.getInteraction().disabled) return false
    if (scope.element !== undefined && semantic !== 'close' && semantic !== 'select') revealControl(scope.element, scope.input)
    scope.link.popup.input(event, 'keyboard', event.key === 'Escape' ? 'escape' : undefined, () => this.handleEvent(semantic))
    // A key that means something here is used also when it changes nothing, or Enter on a row that cannot be chosen would send the form.
    return true
  }
  public setInputAttributes(label?: string): void {
    const scope = this.#scope; if (!scope) return
    const state = scope.controller.getSnapshot().state
    setInteractionAttributes(scope.input, scope.controller.getInteraction(), true, true)
    writeAttributes(scope.input, { role: 'combobox', 'aria-haspopup': 'tree', 'aria-autocomplete': 'list',
      'aria-expanded': String(this.getActive() && state.open), 'aria-controls': scope.element?.id || undefined,
      ...(label === undefined ? {} : { 'aria-label': label }) })
    this.#projectActiveRow(scope)
  }
  #projectActiveRow(scope: Presentation<ID>): void {
    const { open, pending, view: { cursor: { current } } } = scope.controller.getSnapshot().state
    writeAttributes(scope.input, { 'aria-activedescendant': this.getActive() && open && !pending && current !== null && scope.rows.has(current) ? scope.elementID(current) : undefined })
  }
  public setPopupAttributes(label?: string): void {
    const popup = this.#scope?.element; if (!popup) return
    const state = this.getSnapshot().state
    if (popup.getAttribute('tabindex') !== '-1') popup.tabIndex = -1
    writeAttributes(popup, { role: 'tree', 'aria-busy': String(state.pending), 'aria-multiselectable': state.selectionMode === 'multiple' ? 'true' : undefined,
      ...(label === undefined ? {} : { 'aria-label': label }) })
  }
  public setItemAttributes(element: HTMLElement, { id }: { readonly id: ID }): void {
    const scope = this.#scope; if (!scope || !this.tree.has(id)) return
    const previous = scope.owners.get(element), displaced = scope.rows.get(id), { current } = scope.controller.getSnapshot().state.view.cursor
    if (previous !== undefined && previous !== id) scope.rows.delete(previous)
    if (displaced && displaced !== element) scope.owners.delete(displaced)
    scope.rows.set(id, element); scope.owners.set(element, id)
    if (element.getAttribute('tabindex') !== '-1') element.tabIndex = -1
    this.#projectRow(scope, element, id)
    if (current !== null && (current === id || current === previous)) this.#projectActiveRow(scope)
  }
  public releaseItem(element: HTMLElement, id: ID): void {
    const scope = this.#scope; if (!scope || scope.rows.get(id) !== element) return
    scope.rows.delete(id); scope.owners.delete(element)
    if (scope.controller.getSnapshot().state.view.cursor.current === id) this.#projectActiveRow(scope)
  }
  public setDisclosureAttributes(element: HTMLElement, id: ID): void {
    const scope = this.#scope; if (!scope || !this.tree.has(id)) return
    scope.disclosures.set(element, id)
    this.#projectDisclosure(scope, element, id)
  }
  public releaseDisclosure(element: HTMLElement, id: ID): void {
    const scope = this.#scope; if (scope?.disclosures.get(element) === id) scope.disclosures.delete(element)
  }
  #projectDisclosure(scope: Presentation<ID>, element: HTMLElement, id: ID): void {
    const { state } = scope.controller.getSnapshot()
    setDisclosureAccessibility(element, state.view.expansion.has(id), scope.controller.isDisabled(id) !== false || state.pending)
  }
  #projectRow(scope: Presentation<ID>, element: HTMLElement, id: ID): void {
    const { controller } = scope, { tree } = controller, { state } = controller.getSnapshot(), elementID = scope.elementID(id), token = stableIDToken(id)
    if (element.id !== elementID) element.id = elementID
    if (element.dataset['treeSelectId'] !== token) element.dataset['treeSelectId'] = token
    writeAttributes(element, { role: 'treeitem', 'aria-level': (tree.depthOf(id) ?? 0) + 1, 'aria-selected': String(state.selection.has(id)),
      'aria-expanded': tree.isLeaf(id) === false ? String(state.view.expansion.has(id)) : undefined,
      'aria-disabled': controller.isDisabled(id) !== false || state.pending ? 'true' : undefined })
  }
  /** Writes the rows that `changed` names, or every one. A row that the tree lost is let go. */
  #projectRows(scope: Presentation<ID>, changed: ReadonlySet<ID> | null): void {
    const { tree } = scope.controller
    for (const id of changed ?? scope.rows.keys()) {
      const element = scope.rows.get(id); if (element === undefined) continue
      if (tree.has(id)) this.#projectRow(scope, element, id)
      else { scope.rows.delete(id); scope.owners.delete(element) }
      if (this.#scope !== scope) return
    }
    if (changed?.size !== 0) for (const [element, id] of scope.disclosures) {
      if (!tree.has(id)) scope.disclosures.delete(element)
      else if (changed?.has(id) !== false) this.#projectDisclosure(scope, element, id)
      if (this.#scope !== scope) return
    }
  }
  #projectQuery(scope: Presentation<ID>, query: string): void {
    if (!scope.composing && scope.nativeQuery === undefined) writeFieldText(scope.input, query)
  }
  #setInputEditing(scope: Presentation<ID>, interaction: boolean): void {
    if (scope.editing === undefined) return
    scope.editing.interaction = interaction
    this.#publishInputEditing(scope)
  }
  #publishInputEditing(scope: Presentation<ID>): void {
    const editing = scope.editing
    if (editing === undefined) return
    const value = scope.active && (editing.interaction || scope.composing)
    if (editing.published !== value) { editing.published = value; editing.publish(value) }
  }
  public render(): void { if (this.#scope) this.#scope.shown = undefined; this.refresh() }
  /** Writes what the accepted state shows in another way than the one before. */
  public refresh(): void {
    const scope = this.#scope; if (!scope) return
    const { controller } = scope, { state } = controller.getSnapshot()
    if (scope.editing !== undefined) {
      if (scope.editing.open && !state.open) scope.editing.interaction = false
      scope.editing.open = state.open
      this.#publishInputEditing(scope)
      if (this.#scope !== scope) return
    }
    const { shown } = scope, { tree } = controller, { disabled } = controller.getInteraction()
    scope.shown = { state, tree, disabled }
    this.#projectQuery(scope, state.request.query)
    this.#projectRows(scope, shown === undefined || shown.tree !== tree || shown.disabled !== disabled || shown.state.pending !== state.pending
      ? null : changedRows(shown.state, state))
    if (this.#scope !== scope) return
    this.setInputAttributes(); this.setPopupAttributes()
    if (this.#scope !== scope) return
    scope.popup.project()
  }
  public suspend(): void { if (this.#scope?.active) this.#scope.popup.suspend() }
  public resume(): void { if (this.#scope?.active === false) this.#scope.popup.resume() }
  #bind(): void {
    const scope = this.#scope; if (!scope) return
    const listeners = this.#listeners, { input } = scope
    if (scope.editing !== undefined) {
      listeners.add(input, 'focus', this.#beginInputEditing)
      listeners.add(input, 'pointerdown', this.#beginInputEditing)
      listeners.add(input, 'blur', this.#endInputEditing)
    }
    listeners.add(input, 'keydown', this.#keydown); listeners.add(input, 'input', this.#input)
    listeners.add(input, 'compositionstart', this.#compositionStart); listeners.add(input, 'compositionend', this.#compositionEnd)
    if (scope.element) this.#bindPopup(scope.element)
  }
  #bindPopup(popup: HTMLElement): void {
    this.#listeners.add(popup, 'keydown', this.#keydown)
    this.#listeners.add(popup, 'click', this.#click)
    this.#listeners.add(popup, 'pointerdown', this.#pointerdown)
  }
  #suspend(): void {
    const scope = this.#scope; if (!scope) return
    scope.active = false
    completeAll([() => this.#unbind(scope),
      () => { scope.input.removeAttribute('aria-activedescendant'); scope.input.setAttribute('aria-expanded', 'false') },
      () => { scope.onUpdate?.() }])
  }
  #resume(): void { const scope = this.#scope; if (!scope) return; scope.active = true; this.#bind(); this.render(); scope.controller.activateSearch() }
  #unbind(scope: Presentation<ID>): void {
    this.#nativeGeneration++; scope.nativeQuery = undefined
    this.#listeners.remove()
    // Nothing tells of the end of a composition from here on.
    scope.composing = false
    this.#setInputEditing(scope, false)
  }
  public disconnect(): void {
    const scope = this.#scope; if (!scope) return
    this.#snapshot = scope.controller.getSnapshot(); this.#tree = scope.controller.tree; this.#scope = undefined
    if (scope.link.surface === scope.surface) { scope.link.surface = undefined; scope.link.popup.trigger = undefined }
    completeAll([() => this.#unbind(scope), () => { this.#releasePopup(scope) },
      () => { scope.input.removeAttribute('aria-activedescendant'); scope.input.setAttribute('aria-expanded', 'false') }, () => { scope.rows.clear(); scope.disclosures.clear(); scope.owned?.dispose() }])
  }
}
