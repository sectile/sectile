import type { StableID } from '@sectile/core'
import type { Tree } from '@sectile/core/tree'
import { DOMCompositeFocusEntry } from '../composite/focus-entry.js'
import { findDelegatedIdentity } from '../identity/delegated-event.js'
import { stableIDToken } from '../identity.js'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { ownsKey, takesKey } from '../interaction/keyboard.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
import { holdsItemFocus, watchFocusTurn } from '../internal/focus-loss.js'
import { focusPopupItem } from '../overlay/focus.js'

export type DOMCascadeChoiceEvent<ID extends StableID = StableID> =
  | 'next' | 'previous' | 'first' | 'last'
  | 'right' | 'left' | 'select'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select'; readonly id: ID }

export interface DOMCascadeChoiceState<ID extends StableID = StableID> {
  readonly value: ID | null
  readonly highlighted: ID | null
  readonly path: readonly ID[]
}

export interface DOMCascadeChoiceBindingOptions<
  ID extends StableID,
  Event,
> {
  readonly root: HTMLElement
  readonly surface: HTMLElement
  readonly tree: Tree<ID>
  readonly disabledItems: ReadonlySet<ID>
  /** Whether a person may use an item, by the disabled items and the policy of the application. */
  readonly eligible: (id: ID) => boolean
  readonly disabled: boolean | undefined
  readonly readOnly: boolean | undefined
  readonly label: string | undefined
  readonly scope: 'cascade-list' | 'cascade-select'
  readonly readState: () => DOMCascadeChoiceState<ID>
  /** `source` is the native input the semantic event was translated from. */
  readonly handleEvent: (event: Event, source: KeyboardEvent | MouseEvent) => boolean
  readonly toEvent: (event: KeyboardEvent) => Event | null
  /** Given by a popup: its surface may live outside `root`, and only the control and the columns take keys. */
  readonly popup?: DOMCascadeChoicePopup
}

export interface DOMCascadeChoicePopup {
  readonly trigger: HTMLElement
  /** Brings a popup that is hidden with its control back into view. */
  readonly reveal: () => void
  /** `drop` forgets the request, and `wait` keeps it until `focusPending`. */
  readonly focusReadiness: () => 'ready' | 'wait' | 'drop'
}

export interface DOMCascadeChoiceBinding<ID extends StableID = StableID> {
  suspend(): void
  resume(): void
  setColumnAttributes(element: HTMLElement, parentID?: ID | null, label?: string): void
  setItemAttributes(element: HTMLElement, id: ID): void
  /** Follows an accepted state: the tab stop of an inline list, and the items whose column closed. */
  update(): void
  focusItem(id: ID): void
  /** Takes a person who is at an item, or waits to come in, along once the owner has moved the highlight from `before`. */
  followHighlight(before: ID | null): void
  /** Carries out a request that waited for the popup to be placed or for its item. */
  focusPending(): void
  /** Forgets a request that was not carried out and says whether there was one. */
  takeFocusRequest(): boolean
  disconnect(): void
}

export interface CascadeChoiceItemAttributesOptions {
  readonly selected: boolean
  readonly highlighted: boolean
  /** Whether the item has children and opens the next column. */
  readonly branch: boolean
  /** Whether the item or the whole control is disabled. */
  readonly disabled: boolean
}

/** Accessibility attributes the cascade connection projects on one item, for server rendering and hydration. */
export function getCascadeChoiceItemAttributes(options: CascadeChoiceItemAttributesOptions): Readonly<Record<string, string | number | undefined>> {
  return Object.freeze({
    role: 'option',
    'aria-selected': String(options.selected),
    'aria-haspopup': options.branch ? 'listbox' : 'false',
    'aria-disabled': options.disabled ? 'true' : undefined,
    tabindex: !options.disabled && options.highlighted ? 0 : -1,
  })
}

export function createDOMCascadeChoiceBinding<
  ID extends StableID,
  Event,
>(options: DOMCascadeChoiceBindingOptions<ID, Event>): DOMCascadeChoiceBinding<ID> {
  return new DOMCascadeChoiceBindingImplementation(options)
}

class DOMCascadeChoiceBindingImplementation<
  ID extends StableID,
  Event,
> implements DOMCascadeChoiceBinding<ID> {
  readonly #options: DOMCascadeChoiceBindingOptions<ID, Event>
  readonly #items = new WeakMap<HTMLElement, ID>()
  readonly #idDataKey: 'cascadeListId' | 'cascadeSelectId'
  readonly #parentDataKey: 'cascadeListParent' | 'cascadeSelectParent'
  readonly #itemSelector: '[data-cascade-list-id]' | '[data-cascade-select-id]'
  readonly #listeners = new ConnectionListeners()
  readonly #keydown: (event: KeyboardEvent) => void
  readonly #click: (event: MouseEvent) => void
  /** The tab stop of an inline list. A popup is entered through its control instead. */
  readonly #entry: DOMCompositeFocusEntry<ID> | undefined
  readonly #bound = new Set<ID>()
  #path: readonly ID[]
  #active = true
  #disconnected = false
  #focusGeneration = 0
  #pendingFocus: ID | undefined
  #mayFocus = (): boolean => true

  public constructor(options: DOMCascadeChoiceBindingOptions<ID, Event>) {
    this.#options = options
    const list = options.scope === 'cascade-list'
    this.#idDataKey = list ? 'cascadeListId' : 'cascadeSelectId'
    this.#parentDataKey = list ? 'cascadeListParent' : 'cascadeSelectParent'
    this.#itemSelector = list ? '[data-cascade-list-id]' : '[data-cascade-select-id]'
    setInteractionAttributes(options.root, {
      disabled: options.disabled ?? false,
      readOnly: options.readOnly ?? false,
    }, false, true)
    options.surface.setAttribute('role', 'group')
    options.surface.dataset['scope'] = options.scope
    options.surface.dataset['part'] = list ? 'root' : 'content'
    if (options.label !== undefined) options.surface.setAttribute('aria-label', options.label)
    const { highlighted, path } = options.readState()
    this.#path = path
    this.#entry = options.popup === undefined
      ? new DOMCompositeFocusEntry<ID>({ mode: 'item', root: options.root, current: highlighted, rank: (id) => this.#rank(id) })
      : undefined
    this.#keydown = (event): void => {
      if (!this.#owns(event)) return
      const semantic = options.toEvent(event)
      if (semantic === null) return
      // A key that means something here is used, also when nothing can move, unless the control is disabled.
      if (options.disabled !== true) event.preventDefault()
      this.#followFocus(event)
      options.handleEvent(semantic, event)
    }
    this.#click = (event): void => {
      const id = findDelegatedIdentity(event.target, options.surface, this.#items)
      if (id !== null && options.eligible(id)) options.handleEvent({ type: 'select', id } as Event, event)
    }
    this.#bind()
  }

  public setColumnAttributes(element: HTMLElement, parentID: ID | null = null, label?: string): void {
    element.setAttribute('role', 'listbox')
    element.setAttribute('aria-orientation', 'vertical')
    element.dataset['scope'] = this.#options.scope
    element.dataset['part'] = 'column'
    element.dataset[this.#parentDataKey] = parentID === null ? '' : stableIDToken(parentID)
    const accessibleName = label ?? this.#options.label
    if (accessibleName !== undefined) element.setAttribute('aria-label', accessibleName)
    else element.removeAttribute('aria-label')
  }

  public setItemAttributes(element: HTMLElement, id: ID): void {
    const state = this.#options.readState()
    const selected = state.value === id
    const highlighted = state.highlighted === id
    const expanded = state.path.includes(id)
    const branch = this.#options.tree.isLeaf(id) === false
    const unavailable = this.#options.disabledItems.has(id) || this.#options.disabled === true
    this.#items.set(element, id)
    element.dataset[this.#idDataKey] = stableIDToken(id)
    element.dataset['scope'] = this.#options.scope
    element.dataset['part'] = 'item'
    element.dataset['state'] = selected ? 'checked' : 'unchecked'
    const attributes = getCascadeChoiceItemAttributes({ selected, highlighted, branch, disabled: unavailable })
    for (const name of ['role', 'aria-selected', 'aria-haspopup', 'aria-disabled'] as const) {
      const value = attributes[name]
      if (value === undefined) element.removeAttribute(name)
      else element.setAttribute(name, String(value))
    }
    if (this.#entry === undefined) element.tabIndex = Number(attributes['tabindex'])
    else if (this.#active) {
      this.update()
      this.#bound.add(id)
      this.#entry.bind(element, id, { available: !unavailable && this.#options.eligible(id) })
    }
    element.removeAttribute('aria-expanded')
    if (unavailable) element.dataset['disabled'] = ''
    else delete element.dataset['disabled']
    if (selected) element.dataset['selected'] = ''
    else delete element.dataset['selected']
    if (highlighted) element.dataset['highlighted'] = ''
    else delete element.dataset['highlighted']
    if (expanded) element.dataset['expanded'] = ''
    else delete element.dataset['expanded']
    if (this.#pendingFocus === id) this.#scheduleFocus()
  }

  public update(): void {
    if (this.#entry === undefined) return
    const { highlighted, path } = this.#options.readState()
    if (path !== this.#path) {
      this.#path = path
      const open = new Set<ID | null>([null, ...path])
      for (const id of this.#bound) {
        if (open.has(this.#options.tree.parentOf(id) ?? null)) continue
        this.#bound.delete(id)
        this.#entry.release(id)
      }
    }
    this.#entry.setCurrent(highlighted)
  }

  public focusItem(id: ID): void {
    if (!this.#active) return
    this.#pendingFocus = id
    // A popup asks its layer whether the focus may enter.
    if (this.#options.popup === undefined) this.#mayFocus = watchFocusTurn(this.#options.root)
    this.#scheduleFocus()
  }

  public followHighlight(before: ID | null): void {
    const { surface, readState } = this.#options, { highlighted } = readState()
    if (highlighted === before) return
    if (highlighted !== null && highlighted === this.#pendingFocus) { this.#scheduleFocus(); return }
    this.#pendingFocus = undefined
    if (highlighted !== null && holdsItemFocus(surface, this.#itemSelector)) this.focusItem(highlighted)
  }

  #scheduleFocus(): void {
    const generation = ++this.#focusGeneration
    // Renderers register the items of a new column within the same task.
    queueMicrotask(() => {
      if (generation !== this.#focusGeneration) return
      this.#options.popup?.reveal()
      this.focusPending()
    })
  }

  public focusPending(): void {
    const id = this.#pendingFocus
    if (!this.#active || id === undefined) return
    const { surface, popup, readState } = this.#options
    const readiness = popup?.focusReadiness() ?? 'ready'
    if (readiness === 'wait') return
    // An item of a popup that is not registered or accepted yet is still to come; an inline list has all of them.
    if (readiness === 'drop' || popup === undefined) this.#pendingFocus = undefined
    // An owner that keeps the highlight elsewhere keeps the person there.
    if (readiness === 'drop' || readState().highlighted !== id || !this.#mayFocus()) return
    const token = stableIDToken(id)
    for (const element of surface.querySelectorAll<HTMLElement>(this.#itemSelector)) {
      if (element.dataset[this.#idDataKey] !== token) continue
      this.#pendingFocus = undefined
      // An inline list scrolls the page like any focus; a popup reveals the item only inside itself.
      if (popup === undefined) element.focus()
      else focusPopupItem(element, surface)
      break
    }
  }

  public takeFocusRequest(): boolean {
    const pending = this.#pendingFocus !== undefined
    this.#pendingFocus = undefined
    return pending
  }

  /** Browser focus is input: a key starts from the item that holds it, which the page may have chosen itself. */
  #followFocus(event: KeyboardEvent): void {
    const { eligible, handleEvent, readState, surface } = this.#options
    const id = findDelegatedIdentity(event.target, surface, this.#items)
    if (id !== null && id !== readState().highlighted && eligible(id)) handleEvent({ type: 'focus', id } as Event, event)
  }

  /** Tab enters at the highest item that can be used, and at the first one of its column. */
  #rank(id: ID): number | null {
    const { tree } = this.#options
    const depth = tree.depthOf(id)
    const index = tree.preorder().indexOf(id)
    return depth === null || index === null ? null : depth * tree.size + index
  }

  /** A field or a button beside the columns keeps its own keys. The control of a popup and a column answer for the items. */
  #owns(event: KeyboardEvent): boolean {
    const { root, surface, popup } = this.#options
    const target = event.target as Element | null | undefined
    const item = target?.closest?.(this.#itemSelector)
    if (item != null && surface.contains(item)) return ownsKey(event, root, item)
    const own = target == null || target === root || target === surface || target === popup?.trigger
      || (target.matches?.('[role="listbox"]') === true && surface.contains(target))
    return own && takesKey(event)
  }

  public suspend(): void {
    if (!this.#active) return
    this.#active = false
    this.#focusGeneration++
    this.#pendingFocus = undefined
    this.#listeners.remove()
  }

  #keyTargets(): readonly HTMLElement[] {
    const { root, surface, popup } = this.#options
    return popup === undefined ? [root] : [popup.trigger, surface]
  }

  public resume(): void {
    if (this.#active || this.#disconnected) return
    this.#active = true; this.#bind()
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    this.suspend()
    this.#entry?.disconnect()
    this.#bound.clear()
  }

  #bind(): void {
    for (const target of this.#keyTargets()) this.#listeners.add(target, 'keydown', this.#keydown)
    this.#listeners.add(this.#options.surface, 'click', this.#click)
  }
}
