import { attemptAll, ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  createListboxController as createCoreListboxController,
  type ListboxCommand,
  type ListboxController as CoreListboxController,
  type ListboxControllerOptions as CoreListboxControllerOptions,
  type ListboxControlledValues,
  type ListboxEvent,
  type ListboxSelectionMode,
  type ListboxState,
} from '@sectile/core/listbox'
import { tryCreateSequence } from '@sectile/core/sequence'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { strayed } from './choice/roving-choice.js'
import { findDelegatedElement, findDelegatedIdentity } from './identity/delegated-event.js'
import { stableIDElementToken, stableIDToken } from './identity.js'
import {
  horizontalArrow, ownsKey, printableKey, unsupportedKey, usesKey, type KeyboardInput, type ReadingDirection,
} from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { holdsFocus, leavesRoot, watchFocusTurn } from './internal/focus-loss.js'

export { DEFAULT_LISTBOX_SELECTION_MODE, type ListboxControlledValues } from '@sectile/core/listbox'
export type { TypeaheadOptions } from '@sectile/core/typeahead'
export type { KeyboardInput } from './interaction/keyboard.js'

export type ListboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'set-active-descendant'; readonly id: ID }
  | { readonly type: 'dispatch-activation'; readonly id: ID }

export interface ListboxControllerOptions<ID extends StableID = StableID> extends CoreListboxControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
}

export type ListboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onValueChange']>
export type ListboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onHighlightedValueChange']>
export type ListboxControllerActivateHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onActivate']>
export type ListboxValueChangeDetails<ID extends StableID = StableID> = Parameters<ListboxControllerValueChangeHandler<ID>>[0]
export type ListboxHighlightChangeDetails<ID extends StableID = StableID> = Parameters<ListboxControllerHighlightedValueChangeHandler<ID>>[0]

export type ListboxItemsControllerOptions<ID extends StableID = StableID> =
  Omit<ListboxControllerOptions<ID>, 'domain'> & { readonly items: readonly ID[] }

/** The listbox without elements, for a host that renders the items itself. */
export type ListboxController<ID extends StableID = StableID> =
  CoreListboxController<ID, KeyboardInput, ListboxEffect<ID>>

export interface ListboxTransitionDetails<ID extends StableID = StableID> {
  /** What happened. A name that a person types shows as the focus that goes to the item found. */
  readonly event: ListboxEvent<ID>
  readonly result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>
}

export interface ListboxConnectionOptions<ID extends StableID = StableID> {
  readonly controller: ListboxController<ID>
  readonly root: HTMLElement
  readonly selectionMode?: ListboxSelectionMode
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly activationMode?: 'activate' | 'toggle'
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly label?: string
  readonly onTransition?: (details: ListboxTransitionDetails<ID>) => void
  readonly onUpdate?: () => void
}

export type ListboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onTransition']>
export type ListboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onUpdate']>

export interface ListboxItemAttributes<ID extends StableID = StableID> {
  readonly id: ID
}

export interface ListboxRootAttributesOptions {
  readonly selectionMode?: ListboxSelectionMode
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly activeDescendantID?: string
}

export interface ListboxItemAttributesOptions {
  readonly disabled?: boolean
  readonly elementID?: string
}

export interface ListboxAttributeState<ID extends StableID = StableID> {
  readonly cursor: { readonly current: ID | null }
  readonly selection: { has(id: ID): boolean }
}

export interface ListboxConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ListboxState<ID>>
  /** Takes the values that the owner holds now. This does not move the focus. */
  syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>>
  setListboxAttributes(label?: string): void
  setItemAttributes(element: HTMLElement, attributes: ListboxItemAttributes<ID>): void
  handleEvent(event: ListboxEvent<ID>): boolean
  /** Returns whether the list used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(): void
  disconnect(): void
}

export type ListboxOptions<ID extends StableID = StableID> =
  Omit<ListboxControllerOptions<ID>, 'domain'>
  & Omit<ListboxConnectionOptions<ID>, 'controller'>
  & { readonly items: readonly ID[] }

export function createListboxController<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
): Result<ListboxController<ID>> {
  return createCoreListboxController<ID, KeyboardInput, ListboxEffect<ID>>(options, {
    toEvent: (input) => toListboxEvent<ID>(input, options.orientation, options.direction),
    toEffect: toListboxEffect,
    toText: printableKey,
    unsupported: unsupportedKey,
  })
}

export function createListboxControllerFromItems<ID extends StableID>(
  options: ListboxItemsControllerOptions<ID>,
): Result<ListboxController<ID>> {
  const domain = tryCreateSequence(options.items)
  return domain.ok ? createListboxController({ ...options, domain: domain.value }) : domain
}

export function getListboxRootAttributes(
  options: ListboxRootAttributesOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  return Object.freeze({
    role: 'listbox',
    tabindex: options.disabled === true ? -1 : 0,
    'aria-activedescendant': options.activeDescendantID,
    'aria-orientation': options.orientation ?? 'vertical',
    dir: options.direction,
    'aria-multiselectable': options.selectionMode === 'multiple' ? 'true' : undefined,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'data-scope': 'listbox',
    'data-part': 'root',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  })
}

export function getListboxItemAttributes<ID extends StableID>(
  state: ListboxAttributeState<ID>,
  attributes: ListboxItemAttributes<ID>,
  options: ListboxItemAttributesOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  const disabled = options.disabled === true
  const selected = state.selection.has(attributes.id)
  return Object.freeze({
    id: options.elementID,
    role: 'option',
    tabindex: -1,
    'aria-selected': String(selected),
    'aria-disabled': disabled ? 'true' : undefined,
    'data-listbox-id': stableIDToken(attributes.id),
    'data-scope': 'listbox',
    'data-part': 'item',
    'data-state': selected ? 'checked' : 'unchecked',
    'data-highlighted': state.cursor.current === attributes.id ? '' : undefined,
    'data-disabled': disabled ? '' : undefined,
  })
}

export function createListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): FacadeConnection<ListboxConnection<ID>> {
  return unwrap(tryCreateListbox(options))
}

export function tryCreateListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<FacadeConnection<ListboxConnection<ID>>> {
  return createFacadeConnection(options, tryCreateListboxConnection)
}

function tryCreateListboxConnection<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<ListboxConnection<ID>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const controller = createListboxController({ ...options, domain: domain.value })
  if (!controller.ok) return controller
  return { ok: true, value: new DOMListboxConnection({
    ...options,
    selectionMode: options.selectionMode ?? options.policies?.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE,
    controller: controller.value,
  }) }
}

export function connectListbox<ID extends StableID>(
  options: ListboxConnectionOptions<ID>,
): ListboxConnection<ID> {
  return new DOMListboxConnection(options)
}

export function toListboxEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
  direction: ReadingDirection = 'ltr',
): ListboxEvent<ID> | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (orientation === 'vertical' && input.key === 'ArrowDown') return 'next'
  if (orientation === 'vertical' && input.key === 'ArrowUp') return 'previous'
  if (orientation === 'horizontal') {
    const horizontal = horizontalArrow(input.key, direction)
    if (horizontal !== null) return horizontal
  }
  if (input.key === ' ') return 'toggle'
  if (input.key === 'Enter') return 'activate'
  if (input.key === 'Escape') return 'clear'
  return null
}

export function toListboxEffect<ID extends StableID>(
  command: ListboxCommand<ID>,
): ListboxEffect<ID> {
  return Object.freeze(command.type === 'focus'
    ? { type: 'set-active-descendant', id: command.id }
    : { type: 'dispatch-activation', id: command.id })
}

class DOMListboxConnection<ID extends StableID> implements ListboxConnection<ID> {
  readonly #options: ListboxConnectionOptions<ID>
  readonly #controller: ListboxController<ID>
  readonly #root: HTMLElement
  readonly #baseID: string
  readonly #itemIDs = new Map<ID, string>()
  readonly #owners = new WeakMap<HTMLElement, ID>()
  readonly #listeners = new ConnectionListeners()
  readonly #view: ControllerView
  #label: string | undefined
  #originalLabel: string | null = null
  #active = true

  public constructor(options: ListboxConnectionOptions<ID>) {
    this.#options = options
    this.#controller = options.controller
    this.#root = options.root
    this.#baseID = options.root.id || `sectile-listbox-${nextListboxID++}`
    if (!options.root.id) options.root.id = this.#baseID
    this.#view = new ControllerView(this.#controller, () => { this.#projectCurrent() }, options.onUpdate)
    this.#listeners.add(this.#root, 'keydown', (event) => {
      let used = true
      // An accepted key is used also when a callback of the application fails.
      try { used = this.handleKeyboardEvent(event) }
      finally { if (used) event.preventDefault() }
    })
    this.#listeners.add(this.#root, 'click', (event) => {
      const id = event.defaultPrevented ? null : findDelegatedIdentity(event.target, this.#root, this.#owners)
      if (id === null || !this.#controller.available(id)) return
      const press: ListboxEvent<ID> = { type: options.selectionMode === 'multiple' || options.activationMode === 'toggle' ? 'toggle' : 'activate', id }
      this.#dispatch(press, () => this.#controller.handleEvent(press), watchFocusTurn(this.#root, true))
    })
    this.#listeners.add(this.#root, 'focusout', (event) => {
      if (strayed(this.getSnapshot().state) && leavesRoot(this.#root, event)) this.handleEvent('leave')
    })
    this.setListboxAttributes(options.label)
  }

  public getSnapshot(): RevisionSnapshot<ListboxState<ID>> {
    return this.#controller.getSnapshot()
  }

  public syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>> {
    return this.#view.run(() => this.#controller.syncControlledValues({ focused: holdsFocus(this.#root), ...values }))
  }

  public setListboxAttributes(label?: string): void {
    const { orientation, direction, disabled, readOnly, selectionMode } = this.#options
    const activeDescendantID = this.#activeDescendantID()
    applyAttributes(this.#root, getListboxRootAttributes({
      selectionMode: selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE,
      orientation: orientation ?? 'vertical',
      direction: direction ?? 'ltr',
      disabled: disabled ?? false,
      readOnly: readOnly ?? false,
      ...(activeDescendantID === undefined ? {} : { activeDescendantID }),
    }))
    this.#setLabel(label)
  }

  public setItemAttributes(
    element: HTMLElement,
    attributes: ListboxItemAttributes<ID>,
  ): void {
    const { state } = this.#controller.getSnapshot()
    const { id } = attributes
    const elementID = element.id || `${this.#baseID}-option-${stableIDElementToken(id)}`
    element.id = elementID
    this.#itemIDs.set(id, elementID)
    this.#owners.set(element, id)
    element.dataset['listboxId'] = stableIDToken(id)
    const disabled = !this.#controller.available(id)
    applyAttributes(element, getListboxItemAttributes(state, attributes, { disabled, elementID }))
    if (state.cursor.current === id) this.#projectCurrent()
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    if (!ownsKey(event, this.#root, findDelegatedElement(event.target, this.#root, this.#owners))) return false
    const found = this.#controller.search(event)
    if (found !== null) {
      return usesKey(found.ok ? this.#dispatch(found.value, () => this.#controller.handleEvent(found.value)) : found, event)
    }
    const semantic = toListboxEvent<ID>(event, this.#options.orientation, this.#options.direction)
    return semantic !== null && usesKey(this.#dispatch(semantic, () => this.#controller.handleKeyboardInput(event)))
  }

  public handleEvent(event: ListboxEvent<ID>): boolean {
    return this.#dispatch(event, () => this.#controller.handleEvent(event)).ok
  }

  public focusCurrent(): void { this.#scheduleFocus() }

  #scheduleFocus(mayFocus?: () => boolean): void {
    queueMicrotask((): void => {
      if (this.#active && mayFocus?.() !== false) this.#root.focus()
    })
  }

  public disconnect(): void {
    this.#active = false
    this.#view.disconnect()
    this.#listeners.remove()
    this.#itemIDs.clear()
    this.#setLabel(undefined)
  }

  #setLabel(label: string | undefined): void {
    const previous = this.#label
    if (label === undefined && previous === undefined) return
    const current = this.#root.getAttribute('aria-label')
    this.#label = label
    if (label === undefined && current !== previous) return
    if (current !== previous) this.#originalLabel = current
    const next = label ?? this.#originalLabel
    if (next === current) return
    if (next === null) this.#root.removeAttribute('aria-label')
    else this.#root.setAttribute('aria-label', next)
  }

  /** Every step runs also when a callback of the application failed. What failed is thrown at the end. */
  #dispatch(
    event: ListboxTransitionDetails<ID>['event'],
    run: () => RevisionResult<ListboxState<ID>, ListboxEffect<ID>>,
    mayFocus = watchFocusTurn(this.#root),
  ): RevisionResult<ListboxState<ID>, ListboxEffect<ID>> {
    const { onTransition } = this.#options
    const { revision } = this.#controller.getSnapshot()
    let outcome!: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>
    attemptAll((attempt) => {
      let result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>> | undefined
      attempt(() => { result = outcome = run() })
      const settled = result
      // A key that means nothing here, such as an Escape with nothing to clear, is no transition.
      if (settled !== undefined && (settled.ok || settled.error.code !== 'unsupported-dom-key')) {
        attempt(() => { onTransition?.(Object.freeze({ event, result: settled })) })
      }
      attempt(() => { this.#view.tell() })
      const accepted = settled === undefined ? this.#controller.getSnapshot().revision !== revision : settled.ok
      if (accepted && event !== 'leave') this.#scheduleFocus(mayFocus)
    })
    return outcome
  }

  #projectCurrent(): void {
    applyAttributes(this.#root, { 'aria-activedescendant': this.#activeDescendantID() })
  }

  #activeDescendantID(): string | undefined {
    const { current } = this.#controller.getSnapshot().state.cursor
    return current === null ? undefined : this.#itemIDs.get(current)
  }
}

let nextListboxID = 0

function applyAttributes(
  element: HTMLElement,
  attributes: Readonly<Record<string, string | number | undefined>>,
): void {
  for (const [name, value] of Object.entries(attributes)) {
    if (name === 'tabindex') {
      element.tabIndex = Number(value ?? -1)
      continue
    }
    if (value === undefined) element.removeAttribute(name)
    else element.setAttribute(name, String(value))
  }
}
