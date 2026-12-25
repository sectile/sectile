import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createTabsController as createCoreTabsController,
  type TabsCommand,
  type TabsController as CoreTabsController,
  type TabsControllerOptions as CoreTabsControllerOptions,
  type TabsControlledValues,
  type TabsEvent,
  type TabsState,
} from '@sectile/core/tabs'
import { stableIDToken } from './identity.js'
import { applyChoiceAttributes, DOMRovingChoice, strayed } from './choice/roving-choice.js'
import { horizontalArrow, unsupportedKey, type ReadingDirection, type KeyboardInput } from './interaction/keyboard.js'

export type { TabsControlledValues } from '@sectile/core/tabs'
export type { KeyboardInput } from './interaction/keyboard.js'

export type TabsEffect<ID extends StableID = StableID> =
  | { readonly type: 'focus-tab'; readonly id: ID }
  | { readonly type: 'activate-tab'; readonly id: ID }

export interface TabsControllerOptions<ID extends StableID = StableID> extends CoreTabsControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  /** Runs for a tab that a person activated, after the owner has heard of the new value. */
  readonly onActivate?: (id: ID) => void
}

/** The tabs without elements, for a host that renders them itself. */
export type TabsController<ID extends StableID = StableID> =
  CoreTabsController<ID, KeyboardInput, TabsEffect<ID>>

export interface TabsOptions<ID extends StableID = StableID> extends TabsControllerOptions<ID> {
  readonly root: HTMLElement
  readonly label?: string
  readonly onUpdate?: () => void
}

export type TabsValueChangeHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onValueChange']>
export type TabsHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onHighlightedValueChange']>
export type TabsActivateHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onActivate']>
export type TabsUpdateHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onUpdate']>

export interface TabsListAttributesOptions {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
}

export interface TabsTriggerAttributesOptions<ID extends StableID = StableID> {
  readonly id: ID
  readonly selected: boolean
  readonly highlighted: boolean
  readonly disabled?: boolean
  readonly triggerID?: string
  readonly panelID?: string
}

export interface TabsContentAttributesOptions {
  readonly selected: boolean
  readonly contentID?: string
  readonly triggerID?: string
}

export function getTabsRootAttributes(): Readonly<Record<string, string>> {
  return Object.freeze({ 'data-scope': 'tabs', 'data-part': 'root' })
}

export function getTabsListAttributes(options: TabsListAttributesOptions = {}): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'tablist',
    'aria-orientation': options.orientation ?? 'horizontal',
    dir: options.direction,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    'data-scope': 'tabs',
    'data-part': 'list',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  })
}

export function getTabsTriggerAttributes<ID extends StableID>(options: TabsTriggerAttributesOptions<ID>): Readonly<Record<string, string | number | boolean | undefined>> {
  return Object.freeze({
    id: options.triggerID,
    role: 'tab',
    type: 'button',
    tabindex: options.disabled === true ? -1 : options.highlighted ? 0 : -1,
    'aria-selected': String(options.selected),
    'aria-controls': options.panelID,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    disabled: options.disabled === true ? true : undefined,
    'data-tabs-id': stableIDToken(options.id),
    'data-scope': 'tabs',
    'data-part': 'trigger',
    'data-state': options.selected ? 'active' : 'inactive',
    'data-highlighted': options.highlighted ? '' : undefined,
    'data-disabled': options.disabled === true ? '' : undefined,
  })
}

export function getTabsContentAttributes(options: TabsContentAttributesOptions): Readonly<Record<string, string | boolean | undefined>> {
  return Object.freeze({
    id: options.contentID,
    role: 'tabpanel',
    hidden: !options.selected,
    'aria-labelledby': options.triggerID,
    'data-scope': 'tabs',
    'data-part': 'content',
    'data-state': options.selected ? 'active' : 'inactive',
  })
}

export interface TabsItemAttributes<ID extends StableID = StableID> {
  readonly id: ID
  readonly panelID?: string
}

export interface TabsConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<TabsState<ID>>
  syncControlledValues(values: TabsControlledValues<ID>): Result<RevisionSnapshot<TabsState<ID>>>
  setItemAttributes(element: HTMLElement, attributes: TabsItemAttributes<ID>): void
  setPanelAttributes(element: HTMLElement, id: ID, tabID?: string): void
  handleEvent(event: TabsEvent<ID>): boolean
  disconnect(): void
}

export function createTabsController<ID extends StableID>(
  options: TabsControllerOptions<ID>,
): Result<TabsController<ID>> {
  return createController(options)
}

export function createTabs<ID extends StableID>(
  options: TabsOptions<ID>,
): FacadeConnection<TabsConnection<ID>> {
  return unwrap(tryCreateTabs(options))
}

export function tryCreateTabs<ID extends StableID>(
  options: TabsOptions<ID>,
): Result<FacadeConnection<TabsConnection<ID>>> {
  return createFacadeConnection(options, tryCreateTabsConnection)
}

export function toTabsEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  direction: ReadingDirection = 'ltr',
): TabsEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'activate'
  if (orientation === 'horizontal') {
    const horizontal = horizontalArrow(input.key, direction)
    if (horizontal !== null) return horizontal
  }
  if (orientation === 'vertical' && input.key === 'ArrowDown') return 'next'
  if (orientation === 'vertical' && input.key === 'ArrowUp') return 'previous'
  return null
}

export function toTabsEffect<ID extends StableID>(command: TabsCommand<ID>): TabsEffect<ID> {
  return command.type === 'focus'
    ? Object.freeze({ type: 'focus-tab', id: command.id })
    : Object.freeze({ type: 'activate-tab', id: command.id })
}

function createController<ID extends StableID>(
  options: TabsControllerOptions<ID>,
  complete?: (moved: boolean) => void,
): Result<TabsController<ID>> {
  return createCoreTabsController<ID, KeyboardInput, TabsEffect<ID>>(options, {
    toEvent: (input) => toTabsEvent<ID>(input, options.orientation, options.direction),
    toEffect: toTabsEffect,
    unsupported: unsupportedKey,
    complete: (effects) => {
      try {
        for (const effect of effects) if (effect.type === 'activate-tab') options.onActivate?.(effect.id)
      } finally { complete?.(effects.some((effect) => effect.type === 'focus-tab')) }
    },
  })
}

function tryCreateTabsConnection<ID extends StableID>(
  options: TabsOptions<ID>,
): Result<TabsConnection<ID>> {
  let choice: DOMRovingChoice<ID, TabsEvent<ID>, TabsControlledValues<ID>>
  const created = createController(options, (moved) => { choice.complete(moved) })
  if (!created.ok) return created
  const controller = created.value
  choice = new DOMRovingChoice({
    root: options.root,
    controller,
    rootAttributes: getTabsListAttributes(options),
    press: (id) => ({ type: 'activate', id }),
    enter: (id) => ({ type: 'focus', id }),
    leave: (state) => strayed(state) ? 'leave' : null,
    onUpdate: options.onUpdate,
  })
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValues: (values) => choice.syncControlledValues(values),
    setItemAttributes: (element, { id, panelID }) => {
      const { selection, cursor } = choice.getSnapshot().state
      const { id: _triggerID, ...attributes } = getTabsTriggerAttributes({
        id,
        selected: selection.has(id),
        highlighted: cursor.current === id,
        disabled: !controller.available(id),
        ...(panelID === undefined ? {} : { panelID }),
      })
      choice.setItemAttributes(element, id, attributes)
    },
    setPanelAttributes: (element, id, tabID) => {
      const { id: _contentID, ...attributes } = getTabsContentAttributes({
        selected: choice.getSnapshot().state.selection.has(id),
        ...(tabID === undefined ? {} : { triggerID: tabID }),
      })
      applyChoiceAttributes(element, attributes)
    },
    handleEvent: (event) => choice.handleEvent(event),
    disconnect: () => { choice.disconnect() },
  } }
}
