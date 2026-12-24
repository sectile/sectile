import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applyToolbarEvent,
  tryCreateToolbarState,
  type ToolbarCommand,
  type ToolbarEvent,
  type ToolbarPolicies,
  type ToolbarState,
} from '@sectile/core/toolbar'
export type { ToolbarPolicies } from '@sectile/core/toolbar'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { stableIDToken } from './identity.js'
import { createDisabledItems } from './choice/disabled-items.js'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import type { KeyboardInput } from './interaction/keyboard.js'
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js'
import { DOMCompositeFocusEntry } from './composite/focus-entry.js'
import { ConnectionListeners } from './internal/connection-listeners.js'

export type ToolbarEffect<ID extends StableID = StableID> =
  | { readonly type: 'focus-control'; readonly id: ID }
  | { readonly type: 'invoke-control'; readonly id: ID }

export interface ToolbarOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement
  readonly disabled?: boolean
  readonly items: readonly ID[]
  readonly policies?: ToolbarPolicies<ID>
  readonly disabledItems?: readonly ID[]
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onInvoke?: (id: ID) => void
  readonly onUpdate?: () => void
}

export type ToolbarHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onHighlightedValueChange']>
export type ToolbarInvokeHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onInvoke']>
export type ToolbarUpdateHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onUpdate']>

export interface ToolbarRootAttributesOptions {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly disabled?: boolean
}

export interface ToolbarItemAttributesOptions {
  /** Whether the item is unavailable through the toolbar, its disabled items, or its own flag. */
  readonly disabled?: boolean
  /** Whether the item is the current highlighted item. */
  readonly current: boolean
  /** Whether the current item exists and is available; otherwise the first available item is the Tab entry. */
  readonly currentAvailable: boolean
  /** Whether the item is the first available item in toolbar order. */
  readonly first: boolean
  /** Toggle state of a toggle-button item; omit it for an ordinary button. */
  readonly pressed?: boolean | undefined
}

type ToolbarAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the toolbar connection projects on its root, for server rendering and hydration. */
export function getToolbarRootAttributes(options: ToolbarRootAttributesOptions = {}): ToolbarAttributeRecord {
  return Object.freeze({
    role: 'toolbar', 'aria-orientation': options.orientation ?? 'horizontal', dir: options.direction ?? 'ltr',
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    // Items own the Tab entry, so the root is never a Tab stop.
    tabindex: -1,
  })
}

/** Accessibility attributes the toolbar connection projects on one item, for server rendering and hydration. */
export function getToolbarItemAttributes(options: ToolbarItemAttributesOptions): ToolbarAttributeRecord {
  const available = options.disabled !== true
  return Object.freeze({
    'aria-disabled': available ? undefined : 'true',
    'aria-pressed': options.pressed === undefined ? undefined : String(options.pressed),
    tabindex: available && (options.current || (!options.currentAvailable && options.first)) ? 0 : -1,
  })
}

export interface ToolbarConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ToolbarState<ID>>
  syncControlledValue(value: ID | null): Result<RevisionSnapshot<ToolbarState<ID>>>
  setItemAttributes(element: HTMLElement, id: ID, disabled?: boolean): void
  handleEvent(event: ToolbarEvent<ID>): boolean
  disconnect(): void
}

export function createToolbar<ID extends StableID>(
  options: ToolbarOptions<ID>,
): FacadeConnection<ToolbarConnection<ID>> {
  return unwrap(tryCreateToolbar(options))
}

export function tryCreateToolbar<ID extends StableID>(
  options: ToolbarOptions<ID>,
): Result<FacadeConnection<ToolbarConnection<ID>>> {
  return createFacadeConnection(options, tryCreateToolbarConnection)
}

function tryCreateToolbarConnection<ID extends StableID>(
  options: ToolbarOptions<ID>,
): Result<ToolbarConnection<ID>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const disabled = createDisabledItems(domain.value, options.disabledItems)
  if (!disabled.ok) return disabled
  const suppliedEligibility = options.policies?.eligible
  const policies: ToolbarPolicies<ID> = Object.freeze({
    ...options.policies,
    eligible: (id: ID) => !disabled.value.has(id) && (suppliedEligibility?.(id) ?? true),
  })
  const controlled = options.highlightedValue !== undefined
  const runtime = createSemanticController<
    ToolbarState<ID>, ToolbarEvent<ID>, ToolbarCommand<ID>, ToolbarEffect<ID>
  >({
    interaction: options,
    initial: tryCreateToolbarState(domain.value, {
      current: options.highlightedValue !== undefined
        ? options.highlightedValue
        : options.defaultHighlightedValue ?? null,
    }),
    reducer: (state, event) => applyToolbarEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => tryCreateToolbarState(domain.value, {
      current: controlled ? previous.cursor.current : proposed.cursor.current,
    }),
    notify: (previous, proposed) => {
      if (previous.cursor.current !== proposed.cursor.current) {
        options.onHighlightedValueChange?.(proposed.cursor.current)
      }
    },
    toEffect: (command) => command.type === 'focus'
      ? Object.freeze({ type: 'focus-control', id: command.id })
      : Object.freeze({ type: 'invoke-control', id: command.id }),
  })
  if (!runtime.ok) return runtime
  return { ok: true, value: new DOMToolbarConnection(options, domain.value, runtime.value, controlled, disabled.value, policies) }
}

export function toToolbarEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  direction: ReadingDirection = 'ltr',
): ToolbarEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'invoke'
  if (orientation === 'horizontal') {
    const horizontal = horizontalArrow(input.key, direction)
    if (horizontal !== null) return horizontal
  }
  if (orientation === 'vertical' && input.key === 'ArrowDown') return 'next'
  if (orientation === 'vertical' && input.key === 'ArrowUp') return 'previous'
  return null
}

class DOMToolbarConnection<ID extends StableID> implements ToolbarConnection<ID> {
  readonly #options: ToolbarOptions<ID>
  readonly #domain: Sequence<ID>
  readonly #runtime: SemanticController<ToolbarState<ID>, ToolbarEvent<ID>, ToolbarEffect<ID>>
  readonly #controlled: boolean
  readonly #disabledItems: ReadonlySet<ID>
  readonly #focusEntry: DOMCompositeFocusEntry<ID>
  readonly #listeners = new ConnectionListeners()
  readonly #keydown: (event: KeyboardEvent) => void
  readonly #click: (event: MouseEvent) => void
  #active = true

  public constructor(
    options: ToolbarOptions<ID>, domain: Sequence<ID>,
    runtime: SemanticController<ToolbarState<ID>, ToolbarEvent<ID>, ToolbarEffect<ID>>,
    controlled: boolean,
    disabledItems: ReadonlySet<ID>,
    policies: ToolbarPolicies<ID>,
  ) {
    this.#options = options
    this.#domain = domain
    this.#runtime = runtime
    this.#controlled = controlled
    this.#disabledItems = disabledItems
    this.#focusEntry = new DOMCompositeFocusEntry({
      mode: 'item', root: options.root, current: runtime.getSnapshot().state.cursor.current,
      rank: (id) => domain.indexOf(id),
    })
    const rootAttributes = getToolbarRootAttributes({
      ...(options.orientation === undefined ? {} : { orientation: options.orientation }),
      ...(options.direction === undefined ? {} : { direction: options.direction }),
      ...(options.label === undefined ? {} : { label: options.label }),
    })
    for (const name of ['role', 'aria-orientation', 'dir', 'aria-label'] as const) {
      const value = rootAttributes[name]; if (value !== undefined) options.root.setAttribute(name, String(value))
    }
    setInteractionAttributes(options.root, options)
    this.#keydown = (event): void => {
      // An item that is also the trigger of a menu or a dialog answers some keys itself.
      if (event.defaultPrevented) return
      const semantic = toToolbarEvent<ID>(event, options.orientation, options.direction)
      if (semantic === null) return
      event.preventDefault()
      // Browser focus is input: an item can hold it before anything is highlighted.
      const focused = findDelegatedStableID(event.target, options.root, 'toolbarId') as ID | null
      const element = focused === null ? undefined : this.#focusEntry.elementFor(focused)
      // The click is what every item answers to, a link and the trigger of a popup included.
      if (semantic === 'invoke' && element !== undefined) { element.click(); return }
      if (focused !== null && focused !== this.getSnapshot().state.cursor.current) {
        const from = tryCreateToolbarState(domain, { current: focused })
        const moved = from.ok ? applyToolbarEvent(domain, from.value, semantic, policies) : from
        const id = moved.ok ? moved.value.state.cursor.current : null
        if (id !== null) { this.handleEvent({ type: 'focus', id }); return }
      }
      this.handleEvent(semantic)
    }
    this.#click = (event): void => {
      const id = findDelegatedStableID(event.target, options.root, 'toolbarId')
      if (id !== null) this.handleEvent({ type: 'invoke', id: id as ID })
    }
    this.#listeners.add(options.root, 'keydown', this.#keydown)
    this.#listeners.add(options.root, 'click', this.#click)
  }

  public getSnapshot(): RevisionSnapshot<ToolbarState<ID>> { return this.#runtime.getSnapshot() }

  public syncControlledValue(value: ID | null): Result<RevisionSnapshot<ToolbarState<ID>>> {
    if (!this.#controlled) return { ok: false, error: {
      class: 'construction', code: 'uncontrolled-controller-sync',
      message: 'An uncontrolled toolbar cannot be synchronized externally.',
    } }
    const result = this.#runtime.replace(tryCreateToolbarState(this.#domain, { current: value }))
    if (result.ok) {
      this.#focusEntry.setCurrent(result.value.state.cursor.current)
      this.#options.onUpdate?.()
    }
    return result
  }

  public setItemAttributes(element: HTMLElement, id: ID, disabled = false): void {
    const unavailable = this.#options.disabled === true || disabled || this.#disabledItems.has(id)
    element.dataset['toolbarId'] = stableIDToken(id)
    // The focus entry owns tabindex after connection; the helper's tabindex encodes the same initial entry.
    const ariaDisabled = getToolbarItemAttributes({ disabled: unavailable, current: false, currentAvailable: false, first: false })['aria-disabled']
    if (ariaDisabled === undefined) element.removeAttribute('aria-disabled')
    else element.setAttribute('aria-disabled', String(ariaDisabled))
    this.#focusEntry.bind(element, id, { available: !unavailable })
  }

  public handleEvent(event: ToolbarEvent<ID>): boolean {
    const result = this.#runtime.handle(event)
    if (result.ok) {
      this.#focusEntry.setCurrent(result.snapshot.state.cursor.current)
      for (const effect of result.commands) {
        if (effect.type === 'invoke-control') this.#options.onInvoke?.(effect.id)
      }
      queueMicrotask(() => {
        if (!this.#active) return
        const current = this.#runtime.getSnapshot().state.cursor.current
        if (current !== null) this.#focusEntry.elementFor(current)?.focus()
      })
      this.#options.onUpdate?.()
    }
    return result.ok
  }

  public disconnect(): void {
    this.#active = false
    this.#listeners.remove()
    this.#focusEntry.disconnect()
  }
}
