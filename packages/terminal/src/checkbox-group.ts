import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  createCheckboxGroupController,
  type CheckboxGroupCommand,
  type CheckboxGroupControllerOptions,
  type CheckboxGroupControlledValues,
  type CheckboxGroupEvent,
  type CheckboxGroupState,
} from '@sectile/core/checkbox-group'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { CheckboxGroupControlledValues } from '@sectile/core/checkbox-group'

export interface CheckboxGroupOptions<ID extends StableID = StableID> extends CheckboxGroupControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly onUpdate?: () => void
}

export interface CheckboxGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<CheckboxGroupState<ID>>
  syncControlledValues(values: CheckboxGroupControlledValues<ID>): Result<RevisionSnapshot<CheckboxGroupState<ID>>>
  handleEvent(event: CheckboxGroupEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createCheckboxGroup<ID extends StableID>(options: CheckboxGroupOptions<ID>): FacadeConnection<CheckboxGroupConnection<ID>> {
  return unwrap(tryCreateCheckboxGroup(options))
}

export function tryCreateCheckboxGroup<ID extends StableID>(options: CheckboxGroupOptions<ID>): Result<FacadeConnection<CheckboxGroupConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateCheckboxGroupConnection(options))
}

function tryCreateCheckboxGroupConnection<ID extends StableID>(options: CheckboxGroupOptions<ID>): Result<CheckboxGroupConnection<ID>> {
  let choice: TerminalChoice<ID, CheckboxGroupEvent<ID>, CheckboxGroupControlledValues<ID>, CheckboxGroupCommand<ID>>
  const controller = createCheckboxGroupController<ID, TerminalKeyboardInput, CheckboxGroupCommand<ID>>(options, {
    toEvent: (input) => toCheckboxGroupEvent<ID>(input, options.orientation),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
    complete: () => { choice.publish() },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: choice }
}

/** Space is the only key that checks an item. Enter and Escape are left to what is around the group. */
function toCheckboxGroupEvent<ID extends StableID>(
  input: TerminalKeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
): CheckboxGroupEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'space') return 'toggle'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  return null
}
