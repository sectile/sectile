import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import type { TreeSelectEvent, TreeSelectSearchRequest, TreeSelectState } from '@sectile/core/tree-select'
import { attachedPopupLayer, ChoiceOpenState, EditableChoicePopup, revealControl, type ChoiceControllerLink, type ChoicePopupLayer, type ChoicePopupOptions, type ChoiceSurfaceLink } from '../choice/choice-popup.js'
import type { PopupEventCause } from '../overlay/open-change.js'
import { createTreeSelectController, getTreeSelectLink, toTreeSelectEvent, type TreeSelectController, type TreeSelectControllerOptions, type TreeSelectControlledValues } from './tree-select.controller.js'
import { stableIDElementToken, stableIDToken } from '../identity.js'
import { findDelegatedStableID } from '../identity/delegated-event.js'
import { setDisclosureAccessibility, setInteractionAttributes } from '../interaction/interaction.attributes.js'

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
  resolveSearch(request: TreeSelectSearchRequest, matches: readonly NoInfer<ID>[]): boolean
  setInputAttributes(label?: string): void
  setPopupAttributes(label?: string): void
  setItemAttributes(element: HTMLElement, attributes: { readonly id: NoInfer<ID> }): void
  releaseItem(element: HTMLElement, id: NoInfer<ID>): void
  setDisclosureAttributes(element: HTMLElement, id: NoInfer<ID>): void
  /** `cause` names what is behind a change of the open state; without one it is programmatic. */
  handleEvent(event: TreeSelectEvent<NoInfer<ID>>, cause?: PopupEventCause): boolean
  handleKeyboardEvent(event: KeyboardEvent): boolean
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
  update(): void; attach(connection: { render(): void }): void; clear(): void
} {
  let target: { render(): void } | undefined
  return { update: () => { completeAll([() => target?.render(), () => onUpdate?.()]) }, attach: connection => { target = connection }, clear: () => { target = undefined; onUpdate = undefined } }
}
/** Cleanup/publication phases drain even when an earlier application hook fails. */
function completeAll(operations: readonly (() => void)[]): void {
  let failed = false, first: unknown
  for (const operation of operations) { try { operation() } catch (error) { if (!failed) { failed = true; first = error } } }
  if (failed) throw first
}
/** Borrow an SSR-created controller; detach never retires the portable owner. */
export function connectTreeSelect<ID extends StableID>(options: TreeSelectConnectionOptions<ID>): TreeSelectConnection<ID> {
  const connection = new DOMTreeSelectConnection(options)
  try { options.controller.activateSearch(); connection.render(); return connection }
  catch (error) { try { connection.disconnect() } catch { /* Preserve activation error. */ } throw error }
}
interface Presentation<ID extends StableID> {
  readonly controller: TreeSelectController<ID>; readonly owned: TreeSelectController<ID> | undefined
  readonly input: HTMLInputElement; readonly link: ChoiceControllerLink; readonly surface: ChoiceSurfaceLink
  /** The tree inside or equal to the layer; undefined while its content is not mounted. */
  element: HTMLElement | undefined; readonly popup: EditableChoicePopup; popupOptions: ChoicePopupOptions
  readonly rows: Map<ID, HTMLElement>; readonly owners: WeakMap<HTMLElement, ID>
  readonly elementID: (id: ID) => string
  readonly onUpdate: (() => void) | undefined
  generatedPopupID: string | undefined
  readonly editing?: { readonly publish: (value: boolean) => void; interaction: boolean; published: boolean; open: boolean }
  active: boolean; composing: boolean; nativeQuery: string | undefined
}
let nextPopupID = 0
class DOMTreeSelectConnection<ID extends StableID> implements TreeSelectConnection<ID> {
  public readonly tree: Tree<ID>
  #scope: Presentation<ID> | undefined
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
  readonly #keydown = (event: Event): void => {
    // Other controls in the popup keep their keys.
    if (this.#scope && this.#actsOn(this.#scope, event.target) && this.handleKeyboardEvent(event as KeyboardEvent)) event.preventDefault()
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
    const scope = this.#scope; if (!scope?.element || !this.getActive() || event.defaultPrevented) return
    const disclosure = findDelegatedStableID(event.target, scope.element, 'treeSelectDisclosureId') as ID | null
    if (disclosure !== null) this.handleEvent({ type: 'set-expanded', id: disclosure, open: !scope.controller.getSnapshot().state.view.expansion.has(disclosure) })
    else { const id = findDelegatedStableID(event.target, scope.element, 'treeSelectId') as ID | null; if (id !== null) this.handleEvent({ type: 'select', id }) }
  }
  readonly #pointerdown = (event: Event): void => {
    const scope = this.#scope
    if (scope?.element && this.getActive() && findDelegatedStableID(event.target, scope.element, 'treeSelectId') !== null) event.preventDefault()
  }
  public constructor(options: TreeSelectConnectionOptions<ID>, owned?: TreeSelectController<ID>) {
    const { controller, input, popup, getItemElementID, onInputEditingChange, onUpdate, ...popupOptions } = options
    this.tree = controller.tree; this.#snapshot = controller.getSnapshot()
    const layer = attachedPopupLayer(() => this.#scope?.popup.host)
    this.getLayerOrder = layer.getLayerOrder; this.subscribeLayerPresentation = layer.subscribeLayerPresentation
    this.syncLayerParent = layer.syncLayerParent; this.syncLayerHost = layer.syncLayerHost; this.syncDismissal = layer.syncDismissal
    this.completeLayerExit = layer.completeLayerExit; this.syncPosition = layer.syncPosition
    this.prepareMove = layer.prepareMove; this.completeMove = layer.completeMove
    // A caller-supplied controller asks and reports by itself; this connection only names the input it translates.
    const link = getTreeSelectLink(controller as TreeSelectController<StableID>) ?? { popup: new ChoiceOpenState(undefined, undefined), surface: undefined }
    const prefix = popup?.id || `sectile-tree-select-${++nextPopupID}`
    this.#scope = { controller, owned, input, link, element: undefined, popupOptions,
      surface: { getActive: () => this.getActive(), admit: open => this.#scope?.popup.host?.admit(open) ?? { ok: true, value: undefined } },
      popup: this.#createPopup(input, controller, link.popup), rows: new Map(), owners: new WeakMap(),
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
      get disabled() { return controller.getInteraction().disabled },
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
    completeAll([() => { this.#unbindPopup(popup) }, () => { scope.popup.release() }, () => { if (generated !== undefined && popup.id === generated) popup.id = '' }])
  }
  #actsOn(scope: Presentation<ID>, target: EventTarget | null): boolean {
    return target === scope.input || (scope.element !== undefined && (target === scope.element || findDelegatedStableID(target, scope.element, 'treeSelectId') !== null))
  }
  public getSnapshot(): RevisionSnapshot<TreeSelectState<ID>> { return this.#scope?.controller.getSnapshot() ?? this.#snapshot }
  public getActive(): boolean { const scope = this.#scope; return !!scope && scope.active && scope.controller.getActive() }
  public syncControlledValues(values: TreeSelectControlledValues<ID>): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    const scope = this.#scope; if (!scope) return { ok: false, error: { class: 'resource-rejection', code: 'connection-destroyed', message: 'TreeSelect is disconnected.' } }
    return this.#publish(scope, () => scope.controller.syncControlledValues(values))
  }
  public resolveSearch(request: TreeSelectSearchRequest, matches: readonly ID[]): boolean { return this.handleEvent({ type: 'results', request, results: matches }) }
  public handleEvent(event: TreeSelectEvent<ID>, cause?: PopupEventCause): boolean {
    const scope = this.#scope; if (!scope || !this.getActive()) return false
    const handle = (): boolean => scope.controller.handleEvent(event).ok
    return this.#publish(scope, cause === undefined ? handle : () => scope.link.popup.input(cause.event, cause.inputMethod, cause.reason, handle))
  }
  #publish<T>(scope: Presentation<ID>, action: () => T): T {
    let result!: T
    completeAll([() => { result = action() }, () => { if (this.#scope === scope) this.render() }, () => { if (this.#scope === scope) scope.onUpdate?.() }])
    return result
  }
  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    const scope = this.#scope; if (!scope || !this.getActive() || event.defaultPrevented || scope.composing) return false
    const state = scope.controller.getSnapshot().state
    if (scope.editing !== undefined && event.target === scope.input
      && (event.key.length === 1 || ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace', 'Delete'].includes(event.key))) {
      this.#setInputEditing(scope, true)
    }
    // Native caret movement and form submission stay native in an editable input.
    if (event.target === scope.input && [' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return false
    // The host of a popup owns Escape.
    if ((event.key === 'Escape' && (!state.open || scope.popup.host !== undefined)) || (event.key === 'Enter' && (!state.open || state.pending || state.view.cursor.current === null))) return false
    const semantic = toTreeSelectEvent<ID>(event); if (semantic === null) return false
    if (scope.element !== undefined && semantic !== 'close' && semantic !== 'select') revealControl(scope.element, scope.input)
    return scope.link.popup.input(event, 'keyboard', event.key === 'Escape' ? 'escape' : undefined, () => this.handleEvent(semantic))
  }
  public setInputAttributes(label?: string): void {
    const scope = this.#scope; if (!scope) return
    const state = scope.controller.getSnapshot().state
    setInteractionAttributes(scope.input, scope.controller.getInteraction(), true, true)
    scope.input.setAttribute('role', 'combobox'); scope.input.setAttribute('aria-haspopup', 'tree'); scope.input.setAttribute('aria-autocomplete', 'list')
    scope.input.setAttribute('aria-expanded', String(this.getActive() && state.open))
    if (scope.element?.id) scope.input.setAttribute('aria-controls', scope.element.id); else scope.input.removeAttribute('aria-controls')
    const current = state.view.cursor.current
    if (this.getActive() && state.open && !state.pending && current !== null && scope.rows.has(current)) scope.input.setAttribute('aria-activedescendant', scope.elementID(current))
    else scope.input.removeAttribute('aria-activedescendant')
    if (label !== undefined) scope.input.setAttribute('aria-label', label)
  }
  public setPopupAttributes(label?: string): void {
    const popup = this.#scope?.element; if (!popup) return
    const state = this.getSnapshot().state
    popup.setAttribute('role', 'tree'); popup.tabIndex = -1
    popup.setAttribute('aria-busy', String(state.pending))
    if (state.selectionMode === 'multiple') popup.setAttribute('aria-multiselectable', 'true'); else popup.removeAttribute('aria-multiselectable')
    if (label !== undefined) popup.setAttribute('aria-label', label)
  }
  public setItemAttributes(element: HTMLElement, { id }: { readonly id: ID }): void {
    const scope = this.#scope; if (!scope || !this.tree.has(id)) return
    const previous = scope.owners.get(element); if (previous !== undefined && previous !== id) scope.rows.delete(previous)
    const displaced = scope.rows.get(id); if (displaced && displaced !== element) scope.owners.delete(displaced)
    scope.rows.set(id, element); scope.owners.set(element, id); this.#projectRow(scope, element, id); this.setInputAttributes()
  }
  public releaseItem(element: HTMLElement, id: ID): void {
    const scope = this.#scope; if (!scope || scope.rows.get(id) !== element) return
    scope.rows.delete(id); scope.owners.delete(element); this.setInputAttributes()
  }
  public setDisclosureAttributes(element: HTMLElement, id: ID): void {
    const scope = this.#scope; if (!scope || !this.tree.has(id)) return
    element.dataset['treeSelectDisclosureId'] = stableIDToken(id)
    setDisclosureAccessibility(element, scope.controller.getSnapshot().state.view.expansion.has(id), scope.controller.isDisabled(id) !== false)
  }
  #projectRow(scope: Presentation<ID>, element: HTMLElement, id: ID): void {
    const state = scope.controller.getSnapshot().state
    element.id = scope.elementID(id); element.dataset['treeSelectId'] = stableIDToken(id); element.tabIndex = -1
    element.setAttribute('role', 'treeitem'); element.setAttribute('aria-level', String((this.tree.depthOf(id) ?? 0) + 1))
    element.setAttribute('aria-selected', String(state.selection.has(id)))
    if (this.tree.isLeaf(id) === false) element.setAttribute('aria-expanded', String(state.view.expansion.has(id))); else element.removeAttribute('aria-expanded')
    setInteractionAttributes(element, { disabled: scope.controller.isDisabled(id) !== false || state.pending })
  }
  #projectQuery(scope: Presentation<ID>, query: string): void {
    if (!scope.composing && scope.nativeQuery === undefined && scope.input.value !== query) scope.input.value = query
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
  public render(): void {
    const scope = this.#scope; if (!scope) return
    const state = scope.controller.getSnapshot().state
    if (scope.editing !== undefined) {
      if (scope.editing.open && !state.open) scope.editing.interaction = false
      scope.editing.open = state.open
      this.#publishInputEditing(scope)
      if (this.#scope !== scope) return
    }
    this.#projectQuery(scope, state.request.query)
    this.setInputAttributes(); this.setPopupAttributes()
    for (const [id, element] of scope.rows) { if (this.#scope !== scope) return; this.#projectRow(scope, element, id) }
    if (this.#scope !== scope) return
    scope.popup.project()
  }
  public suspend(): void { if (this.#scope?.active) this.#scope.popup.suspend() }
  public resume(): void { if (this.#scope?.active === false) this.#scope.popup.resume() }
  #bind(): void {
    const scope = this.#scope; if (!scope) return
    if (scope.editing !== undefined) {
      scope.input.addEventListener('focus', this.#beginInputEditing)
      scope.input.addEventListener('pointerdown', this.#beginInputEditing)
      scope.input.addEventListener('blur', this.#endInputEditing)
    }
    scope.input.addEventListener('keydown', this.#keydown); scope.input.addEventListener('input', this.#input)
    scope.input.addEventListener('compositionstart', this.#compositionStart); scope.input.addEventListener('compositionend', this.#compositionEnd)
    if (scope.element) this.#bindPopup(scope.element)
  }
  #bindPopup(popup: HTMLElement): void {
    popup.addEventListener('keydown', this.#keydown); popup.addEventListener('click', this.#click); popup.addEventListener('pointerdown', this.#pointerdown)
  }
  #unbindPopup(popup: HTMLElement): void {
    popup.removeEventListener('keydown', this.#keydown); popup.removeEventListener('click', this.#click); popup.removeEventListener('pointerdown', this.#pointerdown)
  }
  #suspend(): void {
    const scope = this.#scope; if (!scope) return
    scope.active = false
    completeAll([() => this.#unbind(scope),
      () => { scope.input.removeAttribute('aria-activedescendant'); scope.input.setAttribute('aria-expanded', 'false') }])
  }
  #resume(): void { const scope = this.#scope; if (!scope) return; scope.active = true; this.#bind(); this.render(); scope.controller.activateSearch() }
  #unbind(scope: Presentation<ID>): void {
    this.#nativeGeneration++; scope.nativeQuery = undefined
    scope.input.removeEventListener('keydown', this.#keydown); scope.input.removeEventListener('input', this.#input)
    scope.input.removeEventListener('compositionstart', this.#compositionStart); scope.input.removeEventListener('compositionend', this.#compositionEnd)
    if (scope.element) this.#unbindPopup(scope.element)
    if (scope.editing !== undefined) {
      scope.input.removeEventListener('focus', this.#beginInputEditing)
      scope.input.removeEventListener('pointerdown', this.#beginInputEditing)
      scope.input.removeEventListener('blur', this.#endInputEditing)
      scope.composing = false
      this.#setInputEditing(scope, false)
    }
  }
  public disconnect(): void {
    const scope = this.#scope; if (!scope) return
    this.#snapshot = scope.controller.getSnapshot(); this.#scope = undefined
    if (scope.link.surface === scope.surface) { scope.link.surface = undefined; scope.link.popup.trigger = undefined }
    completeAll([() => this.#unbind(scope), () => { this.#releasePopup(scope) },
      () => { scope.input.removeAttribute('aria-activedescendant'); scope.input.setAttribute('aria-expanded', 'false') }, () => { scope.rows.clear(); scope.owned?.dispose() }])
  }
}
