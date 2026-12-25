import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createToolbarController,
  type ToolbarControlledValues,
  type ToolbarControllerOptions,
  type ToolbarEvent,
  type ToolbarState,
} from '@sectile/core/toolbar'
export type { ToolbarPolicies } from '@sectile/core/toolbar'
import { DOMRovingChoice } from './choice/roving-choice.js'
import { stableIDToken } from './identity.js'
import { horizontalArrow, ownsKey, unsupportedKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'

export interface ToolbarOptions<ID extends StableID = StableID> extends ToolbarControllerOptions<ID> {
  readonly root: HTMLElement
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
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
  /** Whether the item is unavailable, through the toolbar or its disabled items. */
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
  setItemAttributes(element: HTMLElement, id: ID): void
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

export function toToolbarEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  direction: ReadingDirection = 'ltr',
): ToolbarEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'invoke'
  if (orientation === 'horizontal') return horizontalArrow(input.key, direction)
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  return null
}

function tryCreateToolbarConnection<ID extends StableID>(
  options: ToolbarOptions<ID>,
): Result<ToolbarConnection<ID>> {
  const { root, orientation, direction } = options
  let choice: DOMRovingChoice<ID, ToolbarEvent<ID>, ToolbarControlledValues<ID>, ToolbarState<ID>>
  const created = createToolbarController<ID, KeyboardInput>(options, {
    toEvent: (input) => toToolbarEvent<ID>(input, orientation, direction),
    unsupported: unsupportedKey,
    complete: (commands) => { choice.complete(commands.some(({ type }) => type === 'focus')) },
  })
  if (!created.ok) return created
  const controller = created.value
  const listeners = new ConnectionListeners()
  // Every item answers to a click, a link and the trigger of a popup included, so the keys that press one click it.
  listeners.add(root, 'keydown', (event) => {
    const item = choice.itemOf(event.target)
    if (item === undefined || !ownsKey(event, root, item) || toToolbarEvent(event, orientation, direction) !== 'invoke') return
    event.preventDefault()
    item.click()
  })
  choice = new DOMRovingChoice({
    root,
    controller,
    rootAttributes: getToolbarRootAttributes(options),
    press: (id) => ({ type: 'invoke', id }),
    enter: (id) => ({ type: 'focus', id }),
    onUpdate: options.onUpdate,
  })
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValue: (value) => choice.syncControlledValues({ highlightedValue: value }),
    setItemAttributes: (element, id) => {
      element.dataset['toolbarId'] = stableIDToken(id)
      choice.setItemAttributes(element, id, { 'aria-disabled': controller.available(id) ? undefined : 'true' })
    },
    handleEvent: (event) => choice.handleEvent(event),
    disconnect: () => { listeners.remove(); choice.disconnect() },
  } }
}
