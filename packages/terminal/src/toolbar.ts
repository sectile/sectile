import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createToolbarController,
  type ToolbarCommand,
  type ToolbarControlledValues,
  type ToolbarControllerOptions,
  type ToolbarEvent,
  type ToolbarState,
} from '@sectile/core/toolbar'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export interface ToolbarOptions<ID extends StableID = StableID> extends ToolbarControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly onUpdate?: () => void
}

export type ToolbarHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onHighlightedValueChange']>
export type ToolbarInvokeHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onInvoke']>
export type ToolbarUpdateHandler<ID extends StableID = StableID> = NonNullable<ToolbarOptions<ID>['onUpdate']>

export interface ToolbarConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ToolbarState<ID>>
  syncControlledValue(value: ID | null): Result<RevisionSnapshot<ToolbarState<ID>>>
  handleEvent(event: ToolbarEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createToolbar<ID extends StableID>(
  options: ToolbarOptions<ID>,
): FacadeConnection<ToolbarConnection<ID>> {
  return unwrap(tryCreateToolbar(options))
}

export function tryCreateToolbar<ID extends StableID>(
  options: ToolbarOptions<ID>,
): Result<FacadeConnection<ToolbarConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateToolbarConnection(options))
}

export function toToolbarEvent<ID extends StableID = StableID>(
  input: TerminalKeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
): ToolbarEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'invoke'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  return null
}

function tryCreateToolbarConnection<ID extends StableID>(
  options: ToolbarOptions<ID>,
): Result<ToolbarConnection<ID>> {
  let choice: TerminalChoice<ID, ToolbarEvent<ID>, ToolbarControlledValues<ID>, ToolbarCommand<ID>, ToolbarState<ID>>
  const controller = createToolbarController<ID, TerminalKeyboardInput>(options, {
    toEvent: (input) => toToolbarEvent<ID>(input, options.orientation),
    unsupported: unsupportedKey,
    complete: () => { choice.publish() },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValue: (value) => choice.syncControlledValues({ highlightedValue: value }),
    handleEvent: (event) => choice.handleEvent(event),
    handleKeyboardInput: (input) => choice.handleKeyboardInput(input),
  } }
}
