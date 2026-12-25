import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  createToggleGroupController,
  type ToggleGroupCommand,
  type ToggleGroupControllerOptions,
  type ToggleGroupControlledValues,
  type ToggleGroupEvent,
  type ToggleGroupState,
} from '@sectile/core/toggle-group'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { ToggleGroupControlledValues } from '@sectile/core/toggle-group'

export interface ToggleGroupOptions<ID extends StableID = StableID> extends ToggleGroupControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly onUpdate?: () => void
}

export interface ToggleGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ToggleGroupState<ID>>
  syncControlledValues(values: ToggleGroupControlledValues<ID>): Result<RevisionSnapshot<ToggleGroupState<ID>>>
  handleEvent(event: ToggleGroupEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createToggleGroup<ID extends StableID>(options: ToggleGroupOptions<ID>): FacadeConnection<ToggleGroupConnection<ID>> {
  return unwrap(tryCreateToggleGroup(options))
}

export function tryCreateToggleGroup<ID extends StableID>(options: ToggleGroupOptions<ID>): Result<FacadeConnection<ToggleGroupConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateToggleGroupConnection(options))
}

function tryCreateToggleGroupConnection<ID extends StableID>(options: ToggleGroupOptions<ID>): Result<ToggleGroupConnection<ID>> {
  let choice: TerminalChoice<ID, ToggleGroupEvent<ID>, ToggleGroupControlledValues<ID>, ToggleGroupCommand<ID>>
  const controller = createToggleGroupController<ID, TerminalKeyboardInput, ToggleGroupCommand<ID>>(options, {
    toEvent: (input) => toToggleGroupEvent<ID>(input, options.orientation),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
    complete: () => { choice.publish() },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: choice }
}

function toToggleGroupEvent<ID extends StableID>(
  input: TerminalKeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
): ToggleGroupEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'press'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  return null
}
