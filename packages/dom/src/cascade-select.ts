import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applyCascadeSelectEvent, tryCreateCascadeSelectState, getCascadeSelectColumns,
  getCascadeSelectValuePath, type CascadeSelectCommand, type CascadeSelectEvent,
  type CascadeSelectPolicies, type CascadeSelectState,
} from '@sectile/core/cascade-select'
import {
  createDOMCascadeChoiceBinding,
  type DOMCascadeChoiceBinding,
} from './choice/cascade-binding.js'
import { ChoiceOpenState, choiceFocusTarget, readChoiceOpenIntent, revealControl, choicePopupLayer, createChoicePopupHost, type ChoiceOpenIntent, type ChoicePopupFamily, type ChoicePopupLayer } from './choice/choice-popup.js'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { switchablePlacement, type AnchoredPopupHost, type AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
export type { AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import { createDisabledOwner, isTriggerDisabled } from './interaction/interaction.attributes.js'
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js'
import type { PopupEventCause, PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'

export type { TreeNodeInput as CascadeSelectItemDefinition } from '@sectile/core/tree'
export type { CascadeSelectPolicies } from '@sectile/core/cascade-select'
export {
  getCascadeChoiceItemAttributes as getCascadeSelectItemAttributes,
  type CascadeChoiceItemAttributesOptions as CascadeSelectItemAttributesOptions,
} from './choice/cascade-binding.js'

export interface CascadeSelectTriggerAttributesOptions { readonly open: boolean; readonly label?: string }
/** Accessibility attributes the cascade select connection projects on its trigger, for server rendering and hydration. */
export function getCascadeSelectTriggerAttributes(options: CascadeSelectTriggerAttributesOptions): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    'aria-haspopup': 'listbox', 'aria-expanded': String(options.open),
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
  })
}

export type CascadeSelectOpenIntent = ChoiceOpenIntent
/** Reads whether an event on the trigger opens a cascade select whose popup is not mounted. */
export function readCascadeSelectOpenIntent(event: Event): CascadeSelectOpenIntent | null { return readChoiceOpenIntent(event, false) }

export interface CascadeSelectOptions<ID extends StableID = StableID> extends AnchoredPopupOptions {
  readonly layerHost?: import('./layer-host.js').LayerHostConnection
  readonly root: HTMLElement
  readonly direction?: ReadingDirection
  readonly trigger: HTMLButtonElement
  /** The popup surface around the columns. It takes keys from its columns only. */
  readonly popup: HTMLElement
  readonly nodes: readonly TreeNodeInput<ID>[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: CascadeSelectPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  /** Initial expanded branch path, validated by the canonical tree state owner. */
  readonly defaultPath?: readonly ID[]
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly label?: string
  readonly manageVisibility?: boolean
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  /** Asked before an input opens or closes the popup; `cancel` keeps it. A refused selection keeps its value. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export type CascadeSelectValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onValueChange']>
export type CascadeSelectHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onHighlightedValueChange']>
export type CascadeSelectOpenChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onOpenChange']>
export type CascadeSelectUpdateHandler<ID extends StableID = StableID> = NonNullable<CascadeSelectOptions<ID>['onUpdate']>

export type CascadeSelectEffect<ID extends StableID = StableID> =
  | { readonly type: 'focus-option'; readonly id: ID }
  | { readonly type: 'select-value'; readonly id: ID }
  | { readonly type: 'close-popup' }

export interface CascadeSelectControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  readonly open?: boolean
}

interface CascadeSelectOwnConnection<ID extends StableID> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<CascadeSelectState<ID>>
  getColumns(): readonly (readonly ID[])[]
  getValuePath(): readonly ID[]
  syncControlledValues(values: CascadeSelectControlledValues<ID>): Result<RevisionSnapshot<CascadeSelectState<ID>>>
  setColumnAttributes(element: HTMLElement, parentID?: ID | null, label?: string): void
  setItemAttributes(element: HTMLElement, id: ID, disabled?: boolean): void
  /** `cause` says what asked the popup to open or close; false when the change was refused. */
  handleEvent(event: CascadeSelectEvent<ID>, cause?: PopupEventCause): boolean
  /** Carries out an unmodified key as if the trigger had received it; false when it means nothing here. */
  handleKey(key: string): boolean
  refresh(): void
  /** Focuses the highlighted item of an open popup, or its first one, once it can take focus. */
  focusCurrent(): void
  /** Hands over a focus request this popup has not carried out yet, for the connection that replaces it. */
  takeFocusRequest(): boolean
  disconnect(): void
}
export interface CascadeSelectConnection<ID extends StableID = StableID> extends CascadeSelectOwnConnection<ID>, ChoicePopupLayer, PlacementSwitchable {}

export function createCascadeSelect<ID extends StableID>(options: CascadeSelectOptions<ID>): FacadeConnection<CascadeSelectConnection<ID>> {
  return unwrap(tryCreateCascadeSelect(options))
}

export function tryCreateCascadeSelect<ID extends StableID>(options: CascadeSelectOptions<ID>): Result<FacadeConnection<CascadeSelectConnection<ID>>> {
  return createFacadeConnection(options, tryCreateCascadeSelectConnection)
}

function tryCreateCascadeSelectConnection<ID extends StableID>(options: CascadeSelectOptions<ID>): Result<CascadeSelectConnection<ID>> {
  const tree = tryCreateTree(options.nodes); if (!tree.ok) return tree
  const disabled = new Set(options.disabledItems ?? [])
  for (const id of disabled) if (!tree.value.has(id)) return failResult('construction', 'disabled-item-outside-domain', 'Every disabled cascade select item must exist in the tree.', { id })
  const suppliedEligibility = options.policies?.eligible
  const policies: CascadeSelectPolicies<ID> = { ...options.policies, eligible: (id) => !disabled.has(id) && (suppliedEligibility?.(id) ?? true) }
  const controlled = { value: options.value !== undefined, highlighted: options.highlightedValue !== undefined, open: options.open !== undefined }
  const popup = new ChoiceOpenState(options.trigger, options.onOpenChangeRequest)
  const host = createChoicePopupHost({
    surface: options.popup, trigger: options.trigger, layerHost: options.layerHost, manageVisibility: options.manageVisibility !== false,
  }, options)
  // Layer capacity is checked before the state that needs the layer is accepted.
  const admit = (state: Result<CascadeSelectState<ID>>): Result<CascadeSelectState<ID>> => {
    host.clearAdmission()
    if (!state.ok) return state
    const admitted = host.admit(state.value.open)
    return admitted.ok ? state : admitted
  }
  const mutates = (event: CascadeSelectEvent<ID>): boolean => event === 'select'
    || (typeof event === 'object' && event.type === 'select' && tree.value.isLeaf(event.id) === true)
  const runtime = createSemanticController<CascadeSelectState<ID>, CascadeSelectEvent<ID>, CascadeSelectCommand<ID>, CascadeSelectEffect<ID>>({
    interaction: options,
    interactionIntent: (event) => mutates(event) ? 'mutate' : 'navigate',
    initial: admit(tryCreateCascadeSelectState(tree.value, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { highlighted: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { highlighted: options.defaultHighlightedValue } : {}),
      open: options.open ?? options.defaultOpen ?? false,
      ...(options.defaultPath === undefined ? {} : { path: options.defaultPath }),
    })),
    reducer: (state, event) => applyCascadeSelectEvent(tree.value, state, event, policies),
    reconcile: (previous, proposed) => admit(tryCreateCascadeSelectState(tree.value, {
      value: controlled.value ? previous.value : proposed.value,
      highlighted: controlled.highlighted ? previous.highlighted : proposed.highlighted,
      open: controlled.open || popup.held ? previous.open : proposed.open,
      path: proposed.path,
    })),
    notify: [
      (previous, proposed) => {
        if (previous.value !== proposed.value) options.onValueChange?.(proposed.value)
      },
      (previous, proposed) => {
        if (previous.highlighted !== proposed.highlighted) options.onHighlightedValueChange?.(proposed.highlighted)
      },
      (previous, proposed) => {
        if (previous.open !== proposed.open && !popup.held) options.onOpenChange?.(proposed.open, popup.cause.details(proposed.open))
      },
    ],
    toEffect: (command) => command.type === 'focus'
      ? { type: 'focus-option', id: command.id }
      : command,
  })
  if (!runtime.ok) return runtime
  const connection = new DOMCascadeSelectConnection({ options, tree: tree.value, runtime: runtime.value, disabled, policies, mutates, controlled, admit, popup, host })
  return okResult(Object.assign(connection, choicePopupLayer(host), switchablePlacement(() => host)))
}

interface DOMCascadeSelectContext<ID extends StableID> {
  readonly options: CascadeSelectOptions<ID>
  readonly tree: Tree<ID>
  readonly runtime: SemanticController<CascadeSelectState<ID>, CascadeSelectEvent<ID>, CascadeSelectEffect<ID>>
  readonly disabled: ReadonlySet<ID>
  readonly policies: CascadeSelectPolicies<ID>
  readonly mutates: (event: CascadeSelectEvent<ID>) => boolean
  readonly controlled: { readonly value: boolean; readonly highlighted: boolean; readonly open: boolean }
  readonly admit: (state: Result<CascadeSelectState<ID>>) => Result<CascadeSelectState<ID>>
  readonly popup: ChoiceOpenState
  readonly host: AnchoredPopupHost
}

class DOMCascadeSelectConnection<ID extends StableID> implements CascadeSelectOwnConnection<ID> {
  public readonly tree: Tree<ID>
  readonly #context: DOMCascadeSelectContext<ID>
  readonly #family: ChoicePopupFamily
  readonly #listeners = new ConnectionListeners()
  readonly #triggerClick: (event: MouseEvent) => void
  readonly #disableTrigger: (disabled: boolean) => void
  readonly #choice: DOMCascadeChoiceBinding<ID>
  #projectedOpen: boolean
  #connected = false
  #disconnected = false

  public constructor(context: DOMCascadeSelectContext<ID>) {
    this.#context = context
    this.tree = context.tree
    const { options, runtime, popup, host } = context
    this.#projectedOpen = runtime.getSnapshot().state.open
    this.#family = {
      disabled: options.disabled === true,
      readOpen: () => this.getSnapshot().state.open,
      revision: () => this.getSnapshot().revision,
      getActive: () => host.getActive(),
      close: (cause) => { this.handleEvent('close', cause) },
      forceClose: () => { this.#dispatch('close') },
    }
    this.#choice = createDOMCascadeChoiceBinding<ID, CascadeSelectEvent<ID>>({
      root: options.root,
      surface: options.popup,
      tree: context.tree,
      disabledItems: context.disabled,
      disabled: options.disabled,
      readOnly: options.readOnly,
      label: options.label,
      scope: 'cascade-select',
      readState: () => this.getSnapshot().state,
      handleEvent: (event, source) => {
        // Keyboard activation of an item reports a click without a pointer detail.
        const keyboard = 'key' in source || source.detail === 0
        let handled = false
        popup.input(source, keyboard ? 'keyboard' : 'pointer', undefined, () => {
          // Browser focus is input: an item can hold it before anything is highlighted.
          const { open, highlighted } = this.getSnapshot().state
          const id = open && highlighted === null && 'key' in source ? findDelegatedStableID(source.target, options.popup, 'cascadeSelectId') as ID | null : null
          if (id !== null) this.handleEvent({ type: 'focus', id })
          handled = this.handleEvent(event)
        })
        return handled
      },
      toEvent: (event) => {
        // The host owns Escape for the whole popup.
        if (event.key === 'Escape') return null
        // Closed native triggers activate through their click, not item selection.
        if (event.target === options.trigger && !this.getSnapshot().state.open
          && (event.key === 'Enter' || event.key === ' ' || isTriggerDisabled(options.trigger))) return null
        return toCascadeSelectEvent(event, options.direction)
      },
      popup: {
        trigger: options.trigger,
        reveal: () => { revealControl(options.popup, options.trigger) },
        focusReadiness: () => !this.getSnapshot().state.open ? 'drop' : host.acceptsFocus() ? 'ready' : 'wait',
      },
    })
    this.#disableTrigger = createDisabledOwner(options.trigger)
    this.#disableTrigger(options.disabled === true)
    this.#triggerClick = (event) => { popup.press(event, () => { this.handleEvent('toggle') }) }
    this.#listeners.add(options.trigger, 'click', this.#triggerClick)
    this.#projectTrigger()
    host.connect({
      ...popup.port(this.#family, host),
      focusTarget: () => {
        const { highlighted, value } = this.getSnapshot().state
        return choiceFocusTarget(options.popup, 'data-cascade-select-id', [highlighted, value])
      },
      positioned: () => { this.#choice.focusPending() },
      suspend: () => { this.#suspendResources(); options.onUpdate?.() },
      resume: () => {
        this.#choice.resume()
        this.#listeners.add(options.trigger, 'click', this.#triggerClick)
        this.#projectTrigger()
      },
    })
    this.#connected = true
  }

  public getSnapshot(): RevisionSnapshot<CascadeSelectState<ID>> { return this.#context.runtime.getSnapshot() }
  public getColumns(): readonly (readonly ID[])[] { return getCascadeSelectColumns(this.tree, this.getSnapshot().state) }
  public getValuePath(): readonly ID[] { return getCascadeSelectValuePath(this.tree, this.getSnapshot().state.value) }

  public syncControlledValues(values: CascadeSelectControlledValues<ID>): Result<RevisionSnapshot<CascadeSelectState<ID>>> {
    const { controlled, runtime, admit, options } = this.#context
    if (controlled.value !== (values.value !== undefined) || controlled.highlighted !== (values.highlightedValue !== undefined) || controlled.open !== (values.open !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled cascade select values must preserve their construction-time shape.' } }
    }
    const { state } = this.getSnapshot()
    const result = runtime.replace(admit(tryCreateCascadeSelectState(this.tree, {
      value: controlled.value ? values.value ?? null : state.value,
      highlighted: controlled.highlighted ? values.highlightedValue ?? null : state.highlighted,
      open: controlled.open ? values.open ?? false : state.open,
    })))
    if (result.ok) { this.#render(); options.onUpdate?.() }
    return result
  }

  public setColumnAttributes(element: HTMLElement, parentID: ID | null = null, label?: string): void { this.#choice.setColumnAttributes(element, parentID, label) }
  public setItemAttributes(element: HTMLElement, id: ID, disabled = false): void { this.#choice.setItemAttributes(element, id, disabled) }

  public handleEvent(event: CascadeSelectEvent<ID>, cause?: PopupEventCause): boolean {
    const { popup } = this.#context
    const selecting = event === 'select' || (typeof event === 'object' && event.type === 'select')
    return popup.cause.run(cause?.inputMethod, cause?.reason ?? (selecting ? 'select' : undefined), () => {
      const apply = (): boolean => this.#dispatch(event)
      const open = this.#nextOpen(event, selecting)
      return open === undefined ? apply() : popup.change(this.#family, open, { cause, apply, keepsRefused: selecting })
    })
  }

  public handleKey(key: string): boolean {
    const event = toCascadeSelectEvent<ID>({ key, altKey: false, ctrlKey: false, metaKey: false }, this.#context.options.direction)
    if (event === null || !this.handleEvent(event)) return false
    // The control kept focus while the popup opened, also when the key stays on the item that is highlighted already.
    const { open, highlighted } = this.getSnapshot().state
    if (open && highlighted !== null) this.#choice.focusItem(highlighted)
    return true
  }

  /** The open state an accepted event would change to; undefined when it changes nothing or is rejected. */
  #nextOpen(event: CascadeSelectEvent<ID>, selecting: boolean): boolean | undefined {
    const { options, policies, mutates } = this.#context
    const { state } = this.getSnapshot()
    if ((state.open && !selecting && event !== 'close' && event !== 'toggle')
      || options.disabled === true || (options.readOnly === true && mutates(event))) return undefined
    const preview = applyCascadeSelectEvent(this.tree, state, event, policies)
    return preview.ok && preview.value.state.open !== state.open ? preview.value.state.open : undefined
  }

  #dispatch(event: CascadeSelectEvent<ID>): boolean {
    const { runtime, options, host } = this.#context
    const result = runtime.handle(event); if (!result.ok) return false
    this.#render()
    // The host returns focus as it closes, so only focus requests are left to carry out.
    for (const effect of result.commands) {
      // An owner of the open state may accept it only after this; the request drops itself if it did not.
      if (effect.type === 'focus-option' && host.getActive()) this.#choice.focusItem(effect.id)
    }
    options.onUpdate?.()
    return true
  }

  public refresh(): void {
    if (this.#disconnected) return
    this.#projectTrigger()
    this.#projectedOpen = this.getSnapshot().state.open
    this.#context.host.reconcile(undefined)
    this.#choice.focusPending()
  }

  public focusCurrent(): void {
    const { open, highlighted } = this.getSnapshot().state
    if (!open || !this.#context.host.getActive()) return
    if (highlighted === null) this.handleEvent('first'); else this.#choice.focusItem(highlighted)
  }

  public takeFocusRequest(): boolean { return this.#choice.takeFocusRequest() }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    try { this.#context.host.disconnect() }
    finally { this.#suspendResources(); this.#choice.disconnect(); this.#disableTrigger(false) }
  }

  #suspendResources(): void {
    this.#choice.suspend()
    this.#listeners.remove()
  }

  #projectTrigger(): void {
    const { options } = this.#context
    const attributes = getCascadeSelectTriggerAttributes({ open: this.getSnapshot().state.open, ...(options.label === undefined ? {} : { label: options.label }) })
    for (const name in attributes) { const value = attributes[name]; if (value !== undefined) options.trigger.setAttribute(name, value) }
  }

  #render(): void {
    if (this.#disconnected) return
    const { open } = this.getSnapshot().state
    const previous = this.#projectedOpen
    this.#projectedOpen = open
    if (previous !== open) {
      this.#projectTrigger()
      if (this.#connected) this.#context.host.reconcile(previous)
    } else if (open && this.#connected && this.#context.host.getActive()) this.#context.host.update()
  }
}

export function toCascadeSelectEvent<ID extends StableID>(input: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>, direction: ReadingDirection = 'ltr'): CascadeSelectEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  const horizontal = horizontalArrow(input.key, direction)
  if (horizontal !== null) return horizontal === 'next' ? 'right' : 'left'
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'select'
  if (input.key === 'Escape') return 'close'
  return null
}
