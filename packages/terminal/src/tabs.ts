import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createTabsController,
  type TabsCommand,
  type TabsControllerOptions,
  type TabsControlledValues,
  type TabsEvent,
  type TabsState,
} from '@sectile/core/tabs'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { TabsControlledValues } from '@sectile/core/tabs'
export type KeyboardInput = TerminalKeyboardInput
export type TabsEffect<ID extends StableID = StableID> =
  | { readonly type: 'move-tab-highlight'; readonly id: ID }
  | { readonly type: 'activate-tab'; readonly id: ID }

export interface TabsOptions<ID extends StableID = StableID> extends TabsControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  /** Runs for a tab that a person activated, after the owner has heard of the new value. */
  readonly onActivate?: (id: ID) => void
  readonly onUpdate?: () => void
}

export type TabsValueChangeHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onValueChange']>
export type TabsHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onHighlightedValueChange']>
export type TabsActivateHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onActivate']>
export type TabsUpdateHandler<ID extends StableID = StableID> = NonNullable<TabsOptions<ID>['onUpdate']>

export interface TabsConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<TabsState<ID>>
  syncControlledValues(values: TabsControlledValues<ID>): Result<RevisionSnapshot<TabsState<ID>>>
  handleEvent(event: TabsEvent<ID>): boolean
  handleKeyboardInput(input: KeyboardInput): boolean
}

export function createTabs<ID extends StableID>(options: TabsOptions<ID>): FacadeConnection<TabsConnection<ID>> {
  return unwrap(tryCreateTabs(options))
}

export function tryCreateTabs<ID extends StableID>(options: TabsOptions<ID>): Result<FacadeConnection<TabsConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateTabsConnection(options))
}

function tryCreateTabsConnection<ID extends StableID>(options: TabsOptions<ID>): Result<TabsConnection<ID>> {
  let choice: TerminalChoice<ID, TabsEvent<ID>, TabsControlledValues<ID>, TabsEffect<ID>>
  const controller = createTabsController<ID, TerminalKeyboardInput, TabsEffect<ID>>(options, {
    toEvent: (input) => toTabsEvent<ID>(input, options.orientation),
    toEffect: toTabsEffect,
    unsupported: unsupportedKey,
    complete: (effects) => {
      try {
        for (const effect of effects) if (effect.type === 'activate-tab') options.onActivate?.(effect.id)
      } finally { choice.publish() }
    },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: choice }
}

export function toTabsEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
): TabsEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'activate'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  return null
}

export function toTabsEffect<ID extends StableID>(command: TabsCommand<ID>): TabsEffect<ID> {
  return command.type === 'focus'
    ? Object.freeze({ type: 'move-tab-highlight', id: command.id })
    : Object.freeze({ type: 'activate-tab', id: command.id })
}
