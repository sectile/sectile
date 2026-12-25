import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  createAccordionController,
  type AccordionCommand,
  type AccordionControllerOptions,
  type AccordionControlledValues,
  type AccordionEvent,
  type AccordionState,
} from '@sectile/core/accordion'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { TerminalChoice, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { AccordionControlledValues } from '@sectile/core/accordion'

export interface AccordionOptions<ID extends StableID = StableID> extends AccordionControllerOptions<ID> {
  readonly onUpdate?: () => void
}

export type AccordionValueChangeHandler<ID extends StableID = StableID> = NonNullable<AccordionOptions<ID>['onValueChange']>
export type AccordionHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<AccordionOptions<ID>['onHighlightedValueChange']>
export type AccordionUpdateHandler = NonNullable<AccordionOptions['onUpdate']>

export interface AccordionConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<AccordionState<ID>>
  syncControlledValues(values: AccordionControlledValues<ID>): Result<RevisionSnapshot<AccordionState<ID>>>
  handleEvent(event: AccordionEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createAccordion<ID extends StableID>(options: AccordionOptions<ID>): FacadeConnection<AccordionConnection<ID>> {
  return unwrap(tryCreateAccordion(options))
}

export function tryCreateAccordion<ID extends StableID>(options: AccordionOptions<ID>): Result<FacadeConnection<AccordionConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateAccordionConnection(options))
}

export function toAccordionEvent<ID extends StableID = StableID>(input: TerminalKeyboardInput): AccordionEvent<ID> | null {
  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'toggle'
  return null
}

function tryCreateAccordionConnection<ID extends StableID>(options: AccordionOptions<ID>): Result<AccordionConnection<ID>> {
  let choice: TerminalChoice<ID, AccordionEvent<ID>, AccordionControlledValues<ID>, AccordionCommand<ID>>
  const controller = createAccordionController<ID, TerminalKeyboardInput, AccordionCommand<ID>>(options, {
    toEvent: (input) => toAccordionEvent<ID>(input),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
    complete: () => { choice.publish() },
  })
  if (!controller.ok) return controller
  choice = new TerminalChoice(controller.value, options.onUpdate)
  return { ok: true, value: choice }
}
