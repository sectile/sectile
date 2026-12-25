import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createRadioGroupController,
  type RadioGroupControllerOptions,
  type RadioGroupControlledValues,
  type RadioGroupEvent,
  type RadioGroupState,
} from '@sectile/core/radio-group'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { RadioGroupControlledValues } from '@sectile/core/radio-group'

export type RadioGroupEffect<ID extends StableID = StableID> =
  { readonly type: 'move-radio-highlight'; readonly id: ID }

export interface RadioGroupOptions<ID extends StableID = StableID> extends RadioGroupControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly onUpdate?: () => void
}

export type RadioGroupValueChangeHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onValueChange']>
export type RadioGroupHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onHighlightedValueChange']>
export type RadioGroupUpdateHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onUpdate']>

export interface RadioGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<RadioGroupState<ID>>
  syncControlledValues(values: RadioGroupControlledValues<ID>): Result<RevisionSnapshot<RadioGroupState<ID>>>
  handleEvent(event: RadioGroupEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createRadioGroup<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): FacadeConnection<RadioGroupConnection<ID>> {
  return unwrap(tryCreateRadioGroup(options))
}

export function tryCreateRadioGroup<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): Result<FacadeConnection<RadioGroupConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateRadioGroupConnection(options))
}

function tryCreateRadioGroupConnection<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): Result<RadioGroupConnection<ID>> {
  let choice: TerminalChoice<ID, RadioGroupEvent<ID>, RadioGroupControlledValues<ID>, RadioGroupEffect<ID>>
  const controller = createRadioGroupController<ID, TerminalKeyboardInput, RadioGroupEffect<ID>>(options, {
    toEvent: (input) => toRadioGroupEvent<ID>(input, options.orientation),
    toEffect: (command) => Object.freeze({ type: 'move-radio-highlight', id: command.id }),
    unsupported: unsupportedKey,
    complete: () => { choice.publish() },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: choice }
}

export function toRadioGroupEvent<ID extends StableID = StableID>(
  input: TerminalKeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
): RadioGroupEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'check'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  return null
}
