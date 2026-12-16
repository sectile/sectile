import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { applySelectEvent, tryCreateSelectState, type SelectCommand, type SelectEvent, type SelectPolicies, type SelectState } from '@sectile/core/select'
export type { SelectPolicies } from '@sectile/core/select'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { stableIDToken } from './identity.js'
import { createDisabledItems } from './choice/disabled-items.js'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { OpenChangeCause, type PopupOpenChangeHandler } from './overlay/open-change.js'
import { focusPopupItem } from './overlay/focus.js'
export type { PopupCloseReason, PopupInputMethod, PopupOpenChangeDetails } from './overlay/open-change.js'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { createDOMLayerBinding, type DOMLayerBinding, type DOMLayerReparentErrorCode, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription } from './overlay/layer/binding.js'
import {
  createPosition,
  manualPositionConnection,
  type PositionConnection,
} from './overlay/position/position.connection.js'
import type { PositionOptions } from './position.js'
import type { LayerHostConnection } from './layer-host.js'
import { createHiddenBinding, type HiddenBinding } from './interaction/visibility.js'

export interface SelectOptions<ID extends StableID = StableID> extends PositionOptions { readonly layerHost?: LayerHostConnection | null; readonly root: HTMLElement; readonly trigger: HTMLButtonElement; readonly popup: HTMLElement; readonly items: readonly ID[]; readonly disabledItems?: readonly ID[]; readonly policies?: SelectPolicies<ID>; readonly disabled?: boolean; readonly readOnly?: boolean; readonly value?: ID | null; readonly defaultValue?: ID | null; readonly highlightedValue?: ID | null; readonly defaultHighlightedValue?: ID | null; readonly open?: boolean; readonly defaultOpen?: boolean; readonly label?: string; readonly textValue?: (id: ID) => string; readonly typeaheadTimeoutMs?: number; readonly position?: boolean; readonly manageVisibility?: boolean; readonly onValueChange?: (value: ID | null) => void; readonly onHighlightedValueChange?: (value: ID | null) => void; readonly onOpenChange?: PopupOpenChangeHandler; readonly onUpdate?: () => void }

export interface SelectContentAttributesOptions { readonly label?: string; readonly readOnly?: boolean }
export interface SelectItemAttributesOptions { readonly selected: boolean; readonly highlighted: boolean; readonly disabled: boolean }
/** Accessibility attributes the select connection projects on its popup, for server rendering and hydration. */
export function getSelectContentAttributes(options: SelectContentAttributesOptions): Readonly<Record<string, string | undefined>> {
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
export interface SelectConnection<ID extends StableID = StableID> { getActive(): boolean; getLayerOrder(): number | null; subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription; syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>; suspend(): void; resume(): void; getSnapshot(): RevisionSnapshot<SelectState<ID>>; syncControlledValues(values: { readonly value?: ID | null; readonly highlightedValue?: ID | null; readonly open?: boolean }): Result<RevisionSnapshot<SelectState<ID>>>; setItemAttributes(element: HTMLElement, id: ID, disabled?: boolean): void; handleEvent(event: SelectEvent<ID>): boolean; refresh(): void; disconnect(): void }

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
  let connection: DOMSelectConnection<ID> | undefined
  const cause = new OpenChangeCause()
  const runtime = createSemanticController<SelectState<ID>, SelectEvent<ID>, SelectCommand<ID>, SelectEffect<ID>>({
    interaction: options, interactionIntent: (event) => event === 'select' || (typeof event === 'object' && event.type === 'select') ? 'mutate' : 'navigate',
    initial: tryCreateSelectState(domain.value, { value: options.value === undefined ? options.defaultValue ?? null : options.value, ...(options.highlightedValue !== undefined ? { current: options.highlightedValue } : options.defaultHighlightedValue !== undefined ? { current: options.defaultHighlightedValue } : {}), open: options.open ?? options.defaultOpen ?? false }),
    reducer: (state, event) => applySelectEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => tryCreateSelectState(domain.value, { value: controlled.value ? previous.choice.selection.selected[0] ?? null : proposed.choice.selection.selected[0] ?? null, current: controlled.highlighted ? previous.choice.cursor.current : proposed.choice.cursor.current, open: controlled.open ? previous.open : proposed.open }),
    notify: [
      (previous, proposed) => { const before = previous.choice.selection.selected[0] ?? null; const after = proposed.choice.selection.selected[0] ?? null; if (before !== after) options.onValueChange?.(after) },
      (previous, proposed) => { if (previous.choice.cursor.current !== proposed.choice.cursor.current) options.onHighlightedValueChange?.(proposed.choice.cursor.current) },
      (previous, proposed) => { if (previous.open !== proposed.open) options.onOpenChange?.(proposed.open, cause.details(proposed.open)) },
    ],
    toEffect: (command) => command.type === 'focus' ? { type: 'focus-option', id: command.id } : { type: 'close-popup' },
    complete: (effects) => connection?.complete(effects),
  })
  if (!runtime.ok) return runtime
  connection = new DOMSelectConnection(options, domain.value, runtime.value, disabled.value, controlled, cause)
  return { ok: true, value: connection }
}

class DOMSelectConnection<ID extends StableID> implements SelectConnection<ID> {
  #focusGeneration = 0
  #pendingFocus: ID | null = null
  #focusQueued = false
  #restoreFocusOnClose = false
  readonly #cause: OpenChangeCause
  readonly #visibility: HiddenBinding | undefined
  readonly #options: SelectOptions<ID>; readonly #domain: Sequence<ID>; readonly #runtime: SemanticController<SelectState<ID>, SelectEvent<ID>, SelectEffect<ID>>; readonly #disabled: ReadonlySet<ID>; readonly #controlled: { value: boolean; highlighted: boolean; open: boolean }; readonly #triggerClick: (event: MouseEvent) => void; readonly #keydown: (event: KeyboardEvent) => void; readonly #click: (event: MouseEvent) => void; readonly #layer: DOMLayerBinding; readonly #position: PositionConnection; #typeahead = ''; #typeaheadTimer: ReturnType<typeof setTimeout> | undefined; #active = true; #publishedRevision: number
  constructor(options: SelectOptions<ID>, domain: Sequence<ID>, runtime: SemanticController<SelectState<ID>, SelectEvent<ID>, SelectEffect<ID>>, disabled: ReadonlySet<ID>, controlled: { value: boolean; highlighted: boolean; open: boolean }, cause: OpenChangeCause) {
    this.#publishedRevision = runtime.getSnapshot().revision; this.#options = options
    this.#visibility = options.manageVisibility === false ? undefined : createHiddenBinding(options.popup)
    this.#domain = domain; this.#runtime = runtime; this.#disabled = disabled; this.#controlled = controlled; this.#cause = cause
    this.#layer = createDOMLayerBinding({ surface: options.popup, owner: options.trigger, dismissOnInteractOutside: true,
      ...(options.layerHost === undefined ? {} : { layerHost: options.layerHost }),
      dismissOnTabAway: true,
      readOpen: () => this.#runtime.getSnapshot().state.open, close: (reason, inputMethod) => { this.#cause.runLayerClose(reason, () => { this.#close(reason === 'escape') }, inputMethod) },
      presentation: { suspend: () => { this.#suspendResources() }, resume: () => { this.#bindNative(); this.#render() } },
    })
    this.#position = options.position === false ? manualPositionConnection : createPosition({ root: options.popup, reference: options.trigger,
      side: options.side, align: options.align, sideOffset: options.sideOffset, collisionPadding: options.collisionPadding,
      collisionBoundary: options.collisionBoundary, avoidCollisions: options.avoidCollisions, flip: options.flip, shift: options.shift, arrowPadding: options.arrowPadding,
      hideWhenDetached: options.hideWhenDetached, strategy: options.strategy, tracking: options.tracking })
    setInteractionAttributes(options.root, options); options.trigger.disabled = options.disabled === true
    options.trigger.setAttribute('aria-haspopup', 'listbox')
    const contentAttributes = getSelectContentAttributes(options)
    for (const name in contentAttributes) { const value = contentAttributes[name]; if (value !== undefined) options.popup.setAttribute(name, value) }
    if (options.label !== undefined) options.trigger.setAttribute('aria-label', options.label)
    // Keyboard activation of the trigger button reports a click without a pointer detail.
    this.#triggerClick = (event) => { this.#cause.run(event.detail > 0 ? 'pointer' : 'keyboard', undefined, () => this.handleEvent('toggle')) }
    this.#keydown = (event) => { this.#cause.run('keyboard', undefined, () => { this.#handleKeydown(event) }) }
    this.#click = (event) => { const id = findDelegatedStableID(event.target, options.popup, 'selectId') as ID | null; if (id !== null && !this.#disabled.has(id)) this.#cause.run('pointer', undefined, () => this.handleEvent({ type: 'select', id })) }
    this.#bindNative(); this.#render()
  }
  #handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing) return
    const open = this.#runtime.getSnapshot().state.open
    if (event.key === 'Escape') {
      if (!open || this.#layer.hasEscapeInput(event) || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      this.#cause.run(undefined, 'escape', () => { this.#close(true) })
      return
    }
    const isClosedTriggerActivation = event.target === this.#options.trigger && !open && (event.key === 'Enter' || event.key === ' ')
    const semantic = isClosedTriggerActivation ? 'open' : toSelectEvent<ID>(event)
    if (semantic !== null) { event.preventDefault(); this.handleEvent(semantic); return }
    if (isTypeaheadKey(event)) { const target = this.#typeaheadTarget(event.key); if (target !== null) { event.preventDefault(); this.handleEvent({ type: 'focus', id: target }) } }
  }
  getActive(): boolean { return this.#active && this.#layer.getActive() }
  getLayerOrder(): number | null { return this.#layer.getLayerOrder() }
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription { return this.#layer.subscribeLayerPresentation(listener) }
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.#layer.syncLayerParent(parent) }
  suspend(): void { this.#layer.suspend() }
  resume(): void { this.#layer.resume() }
  getSnapshot() { return this.#runtime.getSnapshot() }
  syncControlledValues(values: { readonly value?: ID | null; readonly highlightedValue?: ID | null; readonly open?: boolean }) { if (this.#controlled.value !== (values.value !== undefined) || this.#controlled.highlighted !== (values.highlightedValue !== undefined) || this.#controlled.open !== (values.open !== undefined)) return { ok: false as const, error: { class: 'construction' as const, code: 'controlled-shape-mismatch' as const, message: 'Controlled select values must preserve their construction-time shape.' } }; const state = this.#runtime.getSnapshot().state; const result = this.#runtime.replace(tryCreateSelectState(this.#domain, { value: this.#controlled.value ? values.value ?? null : state.choice.selection.selected[0] ?? null, current: this.#controlled.highlighted ? values.highlightedValue ?? null : state.choice.cursor.current, open: this.#controlled.open ? values.open ?? false : state.open })); if (result.ok) { this.#render(); this.#publishUpdate() } return result }
  setItemAttributes(element: HTMLElement, id: ID, disabled = false): void {
    const state = this.#runtime.getSnapshot().state
    element.dataset['selectId'] = stableIDToken(id)
    const attributes = getSelectItemAttributes({ selected: state.choice.selection.has(id), highlighted: state.choice.cursor.current === id, disabled: disabled || this.#disabled.has(id) })
    for (const name of ['role', 'aria-selected', 'aria-disabled'] as const) {
      const value = attributes[name]
      if (value === undefined) element.removeAttribute(name); else element.setAttribute(name, String(value))
    }
    element.tabIndex = Number(attributes['tabindex'])
    if (this.#pendingFocus === id) this.#scheduleFocus()
  }
  handleEvent(event: SelectEvent<ID>): boolean {
    const select = event === 'select' || (typeof event === 'object' && event.type === 'select')
    return this.#cause.run(undefined, select ? 'select' : undefined, () => this.#runtime.handle(event).ok)
  }
  #close(restoreFocus: boolean): void {
    this.#restoreFocusOnClose = restoreFocus
    this.handleEvent('close')
  }
  complete(effects: readonly SelectEffect<ID>[]): void {
    let firstError: unknown; let hasError = false
    try { this.#render() } catch (error) { hasError = true; firstError = error }
    for (const effect of effects) {
      try {
        if (!this.getActive()) continue
        if (effect.type === 'focus-option') {
          this.#pendingFocus = effect.id
          this.#scheduleFocus()
        } else if (!this.#runtime.getSnapshot().state.open) this.#options.trigger.focus()
        // A controlled owner applies the close later; #render returns focus once it does.
        else this.#restoreFocusOnClose = true
      } catch (error) { if (!hasError) { hasError = true; firstError = error } }
    }
    try { this.#publishUpdate() } catch (error) { if (!hasError) { hasError = true; firstError = error } }
    if (hasError) throw firstError
  }
  refresh(): void { this.#render() }
  disconnect(): void {
    this.#focusGeneration++
    this.#pendingFocus = null
    this.#focusQueued = false
    this.#restoreFocusOnClose = false
    this.#active = false; let failed = false, failure: unknown
    try { this.#layer.disconnect() } catch (error) { failed = true; failure = error }
    try { this.#visibility?.disconnect() } catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }
  #bindNative(): void {
    this.#options.trigger.addEventListener('click', this.#triggerClick); this.#options.trigger.addEventListener('keydown', this.#keydown)
    this.#options.popup.addEventListener('keydown', this.#keydown); this.#options.popup.addEventListener('click', this.#click)
  }
  #suspendResources(): void {
    this.#focusGeneration++
    this.#pendingFocus = null
    this.#focusQueued = false
    this.#restoreFocusOnClose = false
    if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer)
    this.#typeaheadTimer = undefined; this.#typeahead = ''
    this.#options.trigger.removeEventListener('click', this.#triggerClick); this.#options.trigger.removeEventListener('keydown', this.#keydown)
    this.#options.popup.removeEventListener('keydown', this.#keydown); this.#options.popup.removeEventListener('click', this.#click)
    let failed = false, failure: unknown
    try { this.#position.disconnect() } catch (error) { failed = true; failure = error }
    try { if (this.#active) this.#visibility?.setHidden(true) } catch (error) { if (!failed) { failed = true; failure = error } }
    try { this.#options.onUpdate?.() } catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }
  #render(): void {
    if (!this.#active) return
    const state = this.#runtime.getSnapshot().state
    const open = state.open
    const { popup, trigger } = this.#options
    const document = popup.ownerDocument
    const restoreFocus = !open && this.#restoreFocusOnClose && document?.activeElement != null
      && popup.contains(document.activeElement)
    if (!open) this.#restoreFocusOnClose = false
    if (!open || state.choice.cursor.current !== this.#pendingFocus) this.#pendingFocus = null
    trigger.setAttribute('aria-expanded', String(open)); this.#visibility?.setHidden(!this.getActive() || !open)
    this.#layer.sync(); if (this.getActive()) this.#position.update()
    if (restoreFocus && this.getActive() && !this.#runtime.getSnapshot().state.open) {
      const focused = document.activeElement
      if (focused === null || focused === document.body || popup.contains(focused)) trigger.focus({ preventScroll: true })
    }
  }
  #scheduleFocus(): void {
    if (this.#focusQueued || this.#pendingFocus === null || !this.getActive()) return
    this.#focusQueued = true
    const generation = this.#focusGeneration
    queueMicrotask(() => {
      if (generation !== this.#focusGeneration) return
      this.#focusQueued = false
      const id = this.#pendingFocus
      if (id === null) return
      const state = this.#runtime.getSnapshot().state
      if (!this.getActive() || !state.open || state.choice.cursor.current !== id) { this.#pendingFocus = null; return }
      const token = stableIDToken(id)
      for (const element of this.#options.popup.querySelectorAll<HTMLElement>('[data-select-id]')) {
        if (element.dataset['selectId'] !== token) continue
        this.#pendingFocus = null
        focusPopupItem(element, this.#options.popup)
        break
      }
    })
  }
  #publishUpdate(): void { const revision = this.#runtime.getSnapshot().revision; if (revision === this.#publishedRevision) return; this.#publishedRevision = revision; this.#options.onUpdate?.() }
  #typeaheadTarget(key: string): ID | null { if (this.#options.textValue === undefined) return null; if (this.#typeaheadTimer !== undefined) clearTimeout(this.#typeaheadTimer); this.#typeahead += normalizeTypeahead(key); const repeated = [...this.#typeahead].every((character) => character === this.#typeahead[0]); const query = repeated ? this.#typeahead[0] ?? '' : this.#typeahead; this.#typeaheadTimer = setTimeout(() => { this.#typeahead = ''; this.#typeaheadTimer = undefined }, this.#options.typeaheadTimeoutMs ?? 700); const current = this.#runtime.getSnapshot().state.choice.cursor.current; const start = current === null ? 0 : (this.#domain.indexOf(current) ?? -1) + 1; for (let offset = 0; offset < this.#domain.size; offset += 1) { const id = this.#domain.at((start + offset) % this.#domain.size); if (id === null || this.#disabled.has(id) || this.#options.policies?.eligible?.(id) === false) continue; if (normalizeTypeahead(this.#options.textValue(id)).startsWith(query)) return id } return null }
}
function toSelectEvent<ID extends StableID>(input: KeyboardEvent): SelectEvent<ID> | null { if (input.altKey || input.ctrlKey || input.metaKey) return null; if (input.key === 'ArrowDown') return 'next'; if (input.key === 'ArrowUp') return 'previous'; if (input.key === 'Home') return 'first'; if (input.key === 'End') return 'last'; if (input.key === 'Enter' || input.key === ' ') return 'select'; return null }
function isTypeaheadKey(input: KeyboardEvent): boolean { return !input.altKey && !input.ctrlKey && !input.metaKey && input.key.length === 1 && input.key !== ' ' }
function normalizeTypeahead(value: string): string { return value.normalize('NFKD').toLowerCase() }
