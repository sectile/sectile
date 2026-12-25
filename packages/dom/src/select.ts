import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import { okResult, unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { applySelectEvent, tryCreateSelectState, type SelectCommand, type SelectEvent, type SelectPolicies, type SelectState } from '@sectile/core/select'
export type { SelectPolicies } from '@sectile/core/select'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { stableIDToken } from './identity.js'
import { createDisabledItems } from './choice/disabled-items.js'
import { ChoiceOpenState, choiceFocusTarget, readChoiceOpenIntent, revealControl, choicePopupLayer, createChoicePopupHost, type ChoiceOpenIntent, type ChoicePopupFamily, type ChoicePopupLayer } from './choice/choice-popup.js'
import { createDisabledOwner, isTriggerDisabled, setInteractionAttributes } from './interaction/interaction.attributes.js'
import { repeatedTypeahead } from './interaction/keyboard.js'
import { switchablePlacement, type AnchoredPopupHost, type AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
export type { AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PopupEventCause, PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusPopupItem } from './overlay/focus.js'
import type { LayerHostConnection } from './layer-host.js'

export interface SelectOptions<ID extends StableID = StableID> extends AnchoredPopupOptions {
  readonly layerHost?: LayerHostConnection
  readonly root: HTMLElement
  readonly trigger: HTMLButtonElement
  /** The popup surface: it is shown, layered and positioned. */
  readonly popup: HTMLElement
  /** The listbox inside `popup`, or `popup` itself: it takes the role, name, items and keys. */
  readonly list: HTMLElement
  readonly items: readonly ID[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: SelectPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly label?: string
  readonly textValue?: (id: ID) => string
  readonly typeaheadTimeoutMs?: number
  readonly manageVisibility?: boolean
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  /** Asked before an input opens or closes the popup; `cancel` keeps it. A refused selection keeps its value. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export type SelectOpenIntent = ChoiceOpenIntent
/** Reads whether an event on the trigger opens a select whose popup is not mounted. */
export function readSelectOpenIntent(event: Event): SelectOpenIntent | null { return readChoiceOpenIntent(event, true) }

export interface SelectListAttributesOptions { readonly label?: string; readonly readOnly?: boolean }
export interface SelectItemAttributesOptions { readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
/** Accessibility attributes the select connection projects on its list, for server rendering and hydration. */
export function getSelectListAttributes(options: SelectListAttributesOptions): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'listbox',
    ...(options.readOnly === undefined ? {} : { 'aria-readonly': String(options.readOnly) }),
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
  })
}
/** Accessibility attributes the select connection projects on one item, for server rendering and hydration. */
export function getSelectItemAttributes(options: SelectItemAttributesOptions): Readonly<Record<string, string | number | undefined>> {
  return Object.freeze({
    role: 'option', 'aria-selected': String(options.selected),
    tabindex: options.highlighted ? 0 : -1, 'aria-disabled': options.disabled ? 'true' : undefined,
  })
}

export type SelectValueChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onValueChange']>
export type SelectHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onHighlightedValueChange']>
export type SelectOpenChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onOpenChange']>
export type SelectUpdateHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onUpdate']>
export type SelectEffect<ID extends StableID = StableID> = { readonly type: 'focus-option'; readonly id: ID } | { readonly type: 'close-popup' }
export interface SelectControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  readonly open?: boolean
}
interface SelectOwnConnection<ID extends StableID> {
  getSnapshot(): RevisionSnapshot<SelectState<ID>>
  syncControlledValues(values: SelectControlledValues<ID>): Result<RevisionSnapshot<SelectState<ID>>>
  setItemAttributes(element: HTMLElement, id: ID, disabled?: boolean): void
  /** `cause` says what asked the popup to open or close; false when the change was refused. */
  handleEvent(event: SelectEvent<ID>, cause?: PopupEventCause): boolean
  /** Carries out an unmodified key as if the trigger had received it; false when it means nothing here. */
  handleKey(key: string): boolean
  refresh(): void
  /** Focuses the highlighted option of an open list, or its first one, once it can take focus. */
  focusCurrent(): void
  /** Hands over a focus request this list has not carried out yet, for the connection that replaces it. */
  takeFocusRequest(): boolean
  disconnect(): void
}
export interface SelectConnection<ID extends StableID = StableID> extends SelectOwnConnection<ID>, ChoicePopupLayer, PlacementSwitchable {}

export function createSelect<ID extends StableID>(options: SelectOptions<ID>): FacadeConnection<SelectConnection<ID>> {
  return unwrap(tryCreateSelect(options))
}

export function tryCreateSelect<ID extends StableID>(options: SelectOptions<ID>): Result<FacadeConnection<SelectConnection<ID>>> {
  return createFacadeConnection(options, tryCreateSelectConnection)
}

function tryCreateSelectConnection<ID extends StableID>(options: SelectOptions<ID>): Result<SelectConnection<ID>> {
  const domain = tryCreateSequence(options.items); if (!domain.ok) return domain
  const disabled = createDisabledItems(domain.value, options.disabledItems); if (!disabled.ok) return disabled
  const suppliedEligibility = options.policies?.eligible
  const policies: SelectPolicies<ID> = { ...options.policies, eligible: (id) => !disabled.value.has(id) && (suppliedEligibility?.(id) ?? true) }
  const controlled = { value: options.value !== undefined, highlighted: options.highlightedValue !== undefined, open: options.open !== undefined }
  const popup = new ChoiceOpenState(options.trigger, options.onOpenChangeRequest)
  const host = createChoicePopupHost({
    surface: options.popup, trigger: options.trigger, layerHost: options.layerHost, manageVisibility: options.manageVisibility !== false,
  }, options)
  // Layer capacity is checked before the state that needs the layer is accepted.
  const admit = (state: Result<SelectState<ID>>): Result<SelectState<ID>> => {
    host.clearAdmission()
    if (!state.ok) return state
    const admitted = host.admit(state.value.open)
    return admitted.ok ? state : admitted
  }
  let connection: DOMSelectConnection<ID> | undefined
  const runtime = createSemanticController<SelectState<ID>, SelectEvent<ID>, SelectCommand<ID>, SelectEffect<ID>>({
    interaction: options, interactionIntent: (event) => isSelecting(event) ? 'mutate' : 'navigate',
    initial: admit(tryCreateSelectState(domain.value, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { current: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { current: options.defaultHighlightedValue } : {}),
      open: options.open ?? options.defaultOpen ?? false,
    })),
    reducer: (state, event) => applySelectEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => admit(tryCreateSelectState(domain.value, {
      value: selectedValue(controlled.value ? previous : proposed),
      current: (controlled.highlighted ? previous : proposed).choice.cursor.current,
      open: (controlled.open || popup.held ? previous : proposed).open,
    })),
    notify: [
      (previous, proposed) => { const value = selectedValue(proposed); if (selectedValue(previous) !== value) options.onValueChange?.(value) },
      (previous, proposed) => { if (previous.choice.cursor.current !== proposed.choice.cursor.current) options.onHighlightedValueChange?.(proposed.choice.cursor.current) },
      (previous, proposed) => { if (previous.open !== proposed.open && !popup.held) options.onOpenChange?.(proposed.open, popup.cause.details(proposed.open)) },
    ],
    toEffect: (command) => command.type === 'focus' ? { type: 'focus-option', id: command.id } : { type: 'close-popup' },
    complete: (effects) => connection?.complete(effects),
  })
  if (!runtime.ok) return runtime
  connection = new DOMSelectConnection({ options, domain: domain.value, runtime: runtime.value, disabled: disabled.value, policies, controlled, admit, popup, host })
  return okResult(Object.assign(connection, choicePopupLayer(host), switchablePlacement(() => host)))
}

function selectedValue<ID extends StableID>(state: SelectState<ID>): ID | null { return state.choice.selection.selected[0] ?? null }
function isSelecting<ID extends StableID>(event: SelectEvent<ID>): boolean { return event === 'select' || (typeof event === 'object' && event.type === 'select') }

interface DOMSelectContext<ID extends StableID> {
  readonly options: SelectOptions<ID>
  readonly domain: Sequence<ID>
  readonly runtime: SemanticController<SelectState<ID>, SelectEvent<ID>, SelectEffect<ID>>
  readonly disabled: ReadonlySet<ID>
  readonly policies: SelectPolicies<ID>
  readonly controlled: { readonly value: boolean; readonly highlighted: boolean; readonly open: boolean }
  readonly admit: (state: Result<SelectState<ID>>) => Result<SelectState<ID>>
  readonly popup: ChoiceOpenState
  readonly host: AnchoredPopupHost
}

class DOMSelectConnection<ID extends StableID> implements SelectOwnConnection<ID> {
  readonly #context: DOMSelectContext<ID>
  readonly #family: ChoicePopupFamily
  readonly #listeners = new ConnectionListeners()
  readonly #triggerClick: (event: MouseEvent) => void
  readonly #disableTrigger: (disabled: boolean) => void
  readonly #keydown: (event: KeyboardEvent) => void
  readonly #click: (event: MouseEvent) => void
  #bound = false
  #connected = false
  #disconnected = false
  #projectedOpen: boolean
  #publishedRevision: number
  #focusGeneration = 0
  #pendingFocus: ID | null = null
  #focusQueued = false
  #typeahead = ''
  #typeaheadTimer: ReturnType<typeof setTimeout> | undefined

  public constructor(context: DOMSelectContext<ID>) {
    this.#context = context
    const { options, runtime, popup, host } = context
    const snapshot = runtime.getSnapshot()
    this.#publishedRevision = snapshot.revision
    this.#projectedOpen = snapshot.state.open
    this.#family = {
      disabled: options.disabled === true,
      readOpen: () => this.getSnapshot().state.open,
      revision: () => this.getSnapshot().revision,
      getActive: () => host.getActive(),
      close: (cause) => { this.handleEvent('close', cause) },
      forceClose: () => { runtime.handle('close') },
    }
    setInteractionAttributes(options.root, options)
    this.#disableTrigger = createDisabledOwner(options.trigger)
    this.#disableTrigger(options.disabled === true)
    options.trigger.setAttribute('aria-haspopup', 'listbox')
    if (options.label !== undefined) options.trigger.setAttribute('aria-label', options.label)
    const listAttributes = getSelectListAttributes(options)
    for (const name in listAttributes) { const value = listAttributes[name]; if (value !== undefined) options.list.setAttribute(name, value) }
    this.#triggerClick = (event) => { popup.press(event, () => { this.handleEvent('toggle') }) }
    this.#keydown = (event) => { popup.input(event, 'keyboard', undefined, () => { this.#handleKeydown(event) }) }
    this.#click = (event) => {
      const id = findDelegatedStableID(event.target, options.list, 'selectId') as ID | null
      if (id !== null && !context.disabled.has(id)) popup.input(event, 'pointer', undefined, () => { this.handleEvent({ type: 'select', id }) })
    }
    this.#bindNative()
    this.#projectTrigger()
    host.connect({
      ...popup.port(this.#family, host),
      focusTarget: () => {
        const { state } = this.getSnapshot()
        return choiceFocusTarget(options.list, 'data-select-id', [state.choice.cursor.current, selectedValue(state)])
      },
      positioned: () => { this.#focusPending() },
      suspend: () => { this.#suspendResources(); options.onUpdate?.() },
      resume: () => { this.#bindNative(); this.#projectTrigger() },
    })
    this.#connected = true
  }

  // The host owns Escape for the whole popup.
  #handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing) return
    const closedTrigger = event.target === this.#context.options.trigger && !this.getSnapshot().state.open
    if (closedTrigger && isTriggerDisabled(event.target)) return
    const semantic = closedTrigger && (event.key === 'Enter' || event.key === ' ') ? 'open' : this.#keyEvent(event)
    if (semantic === null) return
    event.preventDefault()
    // Browser focus is input: an item can hold it before anything is highlighted.
    const { open, choice } = this.getSnapshot().state
    if (open && choice.cursor.current === null) {
      const id = findDelegatedStableID(event.target, this.#context.options.list, 'selectId') as ID | null
      if (id !== null) this.handleEvent({ type: 'focus', id })
    }
    this.handleEvent(semantic)
  }

  #keyEvent(input: KeyInput): SelectEvent<ID> | null {
    const semantic = toSelectEvent<ID>(input)
    if (semantic !== null || !isTypeaheadKey(input)) return semantic
    const id = this.#typeaheadTarget(input.key)
    return id === null ? null : { type: 'focus', id }
  }

  public handleKey(key: string): boolean {
    const event = this.#keyEvent({ key, altKey: false, ctrlKey: false, metaKey: false })
    return event !== null && this.handleEvent(event)
  }

  public getSnapshot(): RevisionSnapshot<SelectState<ID>> { return this.#context.runtime.getSnapshot() }

  public syncControlledValues(values: SelectControlledValues<ID>): Result<RevisionSnapshot<SelectState<ID>>> {
    const { controlled, runtime, domain, admit } = this.#context
    if (controlled.value !== (values.value !== undefined) || controlled.highlighted !== (values.highlightedValue !== undefined) || controlled.open !== (values.open !== undefined)) {
      return { ok: false, error: { class: 'construction', code: 'controlled-shape-mismatch', message: 'Controlled select values must preserve their construction-time shape.' } }
    }
    const { state } = runtime.getSnapshot()
    const result = runtime.replace(admit(tryCreateSelectState(domain, {
      value: controlled.value ? values.value ?? null : selectedValue(state),
      current: controlled.highlighted ? values.highlightedValue ?? null : state.choice.cursor.current,
      open: controlled.open ? values.open ?? false : state.open,
    })))
    if (result.ok) { this.#render(); this.#publishUpdate() }
    return result
  }

  public setItemAttributes(element: HTMLElement, id: ID, disabled = false): void {
    const { state } = this.getSnapshot()
    element.dataset['selectId'] = stableIDToken(id)
    const attributes = getSelectItemAttributes({ selected: state.choice.selection.has(id), highlighted: state.choice.cursor.current === id, disabled: disabled || this.#context.disabled.has(id) })
    for (const name of ['role', 'aria-selected', 'aria-disabled'] as const) {
      const value = attributes[name]
      if (value === undefined) element.removeAttribute(name); else element.setAttribute(name, String(value))
    }
    element.tabIndex = Number(attributes['tabindex'])
    if (this.#pendingFocus === id) this.#scheduleFocus()
  }

  public handleEvent(event: SelectEvent<ID>, cause?: PopupEventCause): boolean {
    const { popup, runtime } = this.#context
    const selecting = isSelecting(event)
    return popup.cause.run(cause?.inputMethod, cause?.reason ?? (selecting ? 'select' : undefined), () => {
      const apply = (): boolean => runtime.handle(event).ok
      const open = this.#nextOpen(event, selecting)
      return open === undefined ? apply() : popup.change(this.#family, open, { cause, apply, keepsRefused: selecting })
    })
  }

  /** The open state an accepted event would change to; undefined when it changes nothing or is rejected. */
  #nextOpen(event: SelectEvent<ID>, selecting: boolean): boolean | undefined {
    const { options, domain, policies } = this.#context
    const { state } = this.getSnapshot()
    if ((state.open && !selecting && event !== 'close' && event !== 'toggle')
      || options.disabled === true || (selecting && options.readOnly === true)) return undefined
    const preview = applySelectEvent(domain, state, event, policies)
    return preview.ok && preview.value.state.open !== state.open ? preview.value.state.open : undefined
  }

  // The host returns focus as it closes, so only focus requests are left to carry out.
  public complete(effects: readonly SelectEffect<ID>[]): void {
    let failed = false, failure: unknown
    const attempt = (action: () => void): void => { try { action() } catch (error) { if (!failed) { failed = true; failure = error } } }
    attempt(() => { this.#render() })
    for (const effect of effects) {
      // An owner of the open state may accept it only after this; the request drops itself if it did not.
      if (effect.type === 'focus-option') attempt(() => { this.#pendingFocus = effect.id; this.#scheduleFocus() })
    }
    attempt(() => { this.#publishUpdate() })
    if (failed) throw failure
  }

  public refresh(): void {
    if (this.#disconnected) return
    this.#projectTrigger()
    this.#projectedOpen = this.getSnapshot().state.open
    this.#context.host.reconcile(undefined)
    this.#focusPending()
  }

  public focusCurrent(): void {
    const { open, choice } = this.getSnapshot().state
    if (!open || !this.#context.host.getActive()) return
    if (choice.cursor.current === null) { this.handleEvent('first'); return }
    this.#pendingFocus = choice.cursor.current
    this.#scheduleFocus()
  }

  public takeFocusRequest(): boolean {
    const pending = this.#pendingFocus !== null
    this.#pendingFocus = null
    return pending
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    try { this.#context.host.disconnect() }
    finally { this.#suspendResources(); this.#disableTrigger(false) }
  }

  #bindNative(): void {
    if (this.#bound) return
    this.#bound = true
    const { trigger, list } = this.#context.options
    this.#listeners.add(trigger, 'click', this.#triggerClick); this.#listeners.add(trigger, 'keydown', this.#keydown)
    this.#listeners.add(list, 'keydown', this.#keydown); this.#listeners.add(list, 'click', this.#click)
  }

  #suspendResources(): void {
    this.#focusGeneration++
    this.#pendingFocus = null
    this.#focusQueued = false
    this.#clearTypeahead()
    this.#bound = false
    this.#listeners.remove()
  }

  #projectTrigger(): void { this.#context.options.trigger.setAttribute('aria-expanded', String(this.getSnapshot().state.open)) }

  #render(): void {
    if (this.#disconnected) return
    const { open, choice } = this.getSnapshot().state
    if (!open || choice.cursor.current !== this.#pendingFocus) this.#pendingFocus = null
    const previous = this.#projectedOpen
    this.#projectedOpen = open
    if (previous === open) return
    if (!open) this.#clearTypeahead()
    this.#projectTrigger()
    if (this.#connected) this.#context.host.reconcile(previous)
  }

  #scheduleFocus(): void {
    if (this.#focusQueued || this.#pendingFocus === null || !this.#context.host.getActive()) return
    this.#focusQueued = true
    const generation = this.#focusGeneration
    // Renderers register the items of a new opening within the same task.
    queueMicrotask(() => {
      if (generation !== this.#focusGeneration) return
      this.#focusQueued = false
      revealControl(this.#context.options.popup, this.#context.options.trigger)
      this.#focusPending()
    })
  }

  /** Focuses the requested option, or waits while the popup is not placed or its option is not registered yet. */
  #focusPending(): void {
    const id = this.#pendingFocus
    if (id === null) return
    const { options, host } = this.#context
    const { state } = this.getSnapshot()
    if (!host.getActive() || !state.open || state.choice.cursor.current !== id) { this.#pendingFocus = null; return }
    if (!host.acceptsFocus()) return
    const token = stableIDToken(id)
    for (const element of options.list.querySelectorAll<HTMLElement>('[data-select-id]')) {
      if (element.dataset['selectId'] !== token) continue
      this.#pendingFocus = null
      focusPopupItem(element, options.popup)
      break
    }
  }

  #publishUpdate(): void {
    const { revision } = this.getSnapshot()
    if (revision === this.#publishedRevision) return
    this.#publishedRevision = revision
    this.#context.options.onUpdate?.()
  }

  #clearTypeahead(): void {
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer)
    this.#typeaheadTimer = undefined
    this.#typeahead = ''
  }

  #typeaheadTarget(key: string): ID | null {
    const { options, domain, policies } = this.#context
    if (options.textValue === undefined) return null
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer)
    const typed = normalizeTypeahead(key), query = this.#typeahead = repeatedTypeahead(this.#typeahead, typed)
    this.#typeaheadTimer = setTimeout(() => { this.#clearTypeahead() }, options.typeaheadTimeoutMs ?? 700)
    const { current } = this.getSnapshot().state.choice.cursor
    // One letter moves on to the next match; a longer query keeps the current item while it still matches.
    const start = current === null ? 0 : (domain.indexOf(current) ?? -1) + (query === typed ? 1 : 0)
    for (let offset = 0; offset < domain.size; offset += 1) {
      const id = domain.at((start + offset) % domain.size)
      if (id !== null && policies.eligible?.(id) !== false && normalizeTypeahead(options.textValue(id)).startsWith(query)) return id
    }
    return null
  }
}

type KeyInput = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>
function toSelectEvent<ID extends StableID>(input: KeyInput): SelectEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  switch (input.key) {
    case 'ArrowDown': return 'next'
    case 'ArrowUp': return 'previous'
    case 'Home': return 'first'
    case 'End': return 'last'
    case 'Enter': case ' ': return 'select'
    default: return null
  }
}
function isTypeaheadKey(input: KeyInput): boolean { return !input.altKey && !input.ctrlKey && !input.metaKey && input.key.length === 1 && input.key !== ' ' }
function normalizeTypeahead(value: string): string { return value.normalize('NFKD').toLowerCase() }
