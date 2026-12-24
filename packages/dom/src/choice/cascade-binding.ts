import type { StableID } from '@sectile/core'
import type { Tree } from '@sectile/core/tree'
import { findDelegatedStableID } from '../identity/delegated-event.js'
import { stableIDToken } from '../identity.js'
import { setInteractionAttributes } from '../interaction/interaction.attributes.js'
import { ConnectionListeners } from '../internal/connection-listeners.js'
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
  setItemAttributes(element: HTMLElement, id: ID, disabled?: boolean): void
  focusItem(id: ID): void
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
  /** Item-level, disabled-item, or whole-control unavailability. */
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
  readonly #idDataKey: 'cascadeListId' | 'cascadeSelectId'
  readonly #parentDataKey: 'cascadeListParent' | 'cascadeSelectParent'
  readonly #itemSelector: '[data-cascade-list-id]' | '[data-cascade-select-id]'
  readonly #listeners = new ConnectionListeners()
  readonly #keydown: (event: KeyboardEvent) => void
  readonly #click: (event: MouseEvent) => void
  #active = true
  #disconnected = false
  #focusGeneration = 0
  #pendingFocus: ID | undefined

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
    this.#keydown = (event): void => {
      if (options.popup !== undefined && !this.#takesKey(event.target)) return
      const semantic = options.toEvent(event)
      if (semantic !== null) {
        event.preventDefault()
        options.handleEvent(semantic, event)
      }
    }
    this.#click = (event): void => {
      const id = findDelegatedStableID(event.target, options.surface, this.#idDataKey) as ID | null
      if (id !== null && !options.disabledItems.has(id)) options.handleEvent({ type: 'select', id } as Event, event)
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

  public setItemAttributes(element: HTMLElement, id: ID, disabled = false): void {
    const state = this.#options.readState()
    const selected = state.value === id
    const highlighted = state.highlighted === id
    const expanded = state.path.includes(id)
    const branch = this.#options.tree.isLeaf(id) === false
    const unavailable = disabled || this.#options.disabledItems.has(id) || this.#options.disabled === true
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
    element.tabIndex = Number(attributes['tabindex'])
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

  public focusItem(id: ID): void {
    if (!this.#active) return
    this.#pendingFocus = id
    this.#scheduleFocus()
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
    const { surface, popup } = this.#options
    const readiness = popup?.focusReadiness() ?? 'ready'
    if (readiness === 'wait') return
    // An item of a popup that is not registered yet is still to come; an inline list has all of them.
    if (readiness === 'drop' || popup === undefined) this.#pendingFocus = undefined
    if (readiness === 'drop') return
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

  /** A field or button beside the columns keeps its own keys. */
  #takesKey(target: EventTarget | null): boolean {
    const { surface, popup } = this.#options
    if (target === popup!.trigger || target === surface || target === null) return true
    const column = (target as Element).closest?.('[role="listbox"]')
    return column != null && surface.contains(column)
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

  public disconnect(): void { this.#disconnected = true; this.suspend() }

  #bind(): void {
    for (const target of this.#keyTargets()) this.#listeners.add(target, 'keydown', this.#keydown)
    this.#listeners.add(this.#options.surface, 'click', this.#click)
  }
}
