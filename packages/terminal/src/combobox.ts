import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createComboboxController as createCoreComboboxController,
  type ComboboxChange,
  type ComboboxCommand,
  type ComboboxConfiguration,
  type ComboboxControlledValues,
  type ComboboxController as CoreComboboxController,
  type ComboboxControllerOptions,
  type ComboboxEvent,
  type ComboboxState,
} from '@sectile/core/combobox'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState } from '@sectile/core/text'
import { unsupportedKey } from './choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalControlOptions,
  type TerminalTransitionDetails,
} from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'
import { toTextEvent } from './text/text.input.js'

export type KeyboardInput = TerminalKeyboardInput
export type {
  ComboboxConfiguration,
  ComboboxControlledValues,
  ComboboxControllerOptions,
  ComboboxItem,
  ComboboxPolicies,
} from '@sectile/core/combobox'

export type ComboboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'highlight-candidate'; readonly id: ID }
  | { readonly type: 'submit-candidate'; readonly id: ID }
  | { readonly type: 'close-popup' }

export type ComboboxValueChangeDetails<ID extends StableID = StableID> = ComboboxChange<ID | null>
export type ComboboxInputStateChangeDetails = ComboboxChange<TextEditingState>
export type ComboboxOpenChangeDetails = ComboboxChange<boolean>
export type ComboboxHighlightChangeDetails<ID extends StableID = StableID> = ComboboxChange<ID | null>

export type ComboboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onValueChange']>
export type ComboboxControllerInputStateChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onInputStateChange']>
export type ComboboxControllerSearchHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onSearch']>
export type ComboboxControllerOpenChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onOpenChange']>
export type ComboboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onHighlightedValueChange']>
export type ComboboxControllerAcceptHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onAccept']>

/** The combobox without a screen, for an application that shows the text and the candidates itself. */
export type ComboboxController<ID extends StableID = StableID> = CoreComboboxController<ID, KeyboardInput, ComboboxEffect<ID>>

export interface ComboboxTransitionDetails<ID extends StableID = StableID>
  extends TerminalTransitionDetails<ComboboxEvent<ID>, ComboboxState<ID>, ComboboxEffect<ID>> {}

export interface ComboboxConnectionOptions<ID extends StableID = StableID>
  extends TerminalControlOptions<ComboboxEvent<ID>, ComboboxState<ID>, ComboboxEffect<ID>, ComboboxController<ID>> {}

export type ComboboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onTransition']>
export type ComboboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onUpdate']>

export interface ComboboxConnection<ID extends StableID = StableID>
  extends TerminalConfiguredConnection<ComboboxEvent<ID>, ComboboxState<ID>, ComboboxConfiguration<ID>, ComboboxControlledValues<ID>> {
  getInputValue(): string
  /** Whether a candidate itself cannot be chosen, also in a combobox that is not disabled. Null for one that is not there. */
  isDisabled(id: ID): boolean | null
}

export type ComboboxOptions<ID extends StableID = StableID> =
  ComboboxControllerOptions<ID> & Omit<ComboboxConnectionOptions<ID>, 'controller'>

export function createComboboxController<ID extends StableID>(
  options: ComboboxControllerOptions<ID>,
): Result<ComboboxController<ID>> {
  return createCoreComboboxController<ID, KeyboardInput, ComboboxEffect<ID>>(options, {
    toEvent: readKey<ID>,
    toEffect: toComboboxEffect<ID>,
    unsupported: unsupportedKey,
  })
}

export function createCombobox<ID extends StableID>(
  options: ComboboxOptions<ID>,
): FacadeConnection<ComboboxConnection<ID>> {
  return unwrap(tryCreateCombobox(options))
}

export function tryCreateCombobox<ID extends StableID>(
  options: ComboboxOptions<ID>,
): Result<FacadeConnection<ComboboxConnection<ID>>> {
  return createFacadeConnection(options, (connected: ComboboxOptions<ID>): Result<ComboboxConnection<ID>> => {
    const controller = createComboboxController<ID>(connected)
    return controller.ok ? { ok: true, value: connectCombobox({ ...connected, controller: controller.value }) } : controller
  })
}

/** Connects a combobox to the keys of a terminal. */
export function connectCombobox<ID extends StableID>(
  options: ComboboxConnectionOptions<ID>,
): ComboboxConnection<ID> {
  return new TerminalCombobox(options, readKey)
}

export function toComboboxEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
): ComboboxEvent<ID> | null {
  if (input.altKey === true || input.ctrlKey === true) return null
  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'escape') return 'close'
  if (input.key === 'enter') return 'accept'
  return null
}

export function toComboboxEffect<ID extends StableID>(
  command: ComboboxCommand<ID>,
): ComboboxEffect<ID> {
  switch (command.type) {
    case 'focus': return Object.freeze({ type: 'highlight-candidate', id: command.id })
    case 'accept': return Object.freeze({ type: 'submit-candidate', id: command.id })
    case 'close-popup': return command
  }
}

/** A key works in the list, or else in the text. Without an open list Escape belongs to what surrounds the combobox. */
function readKey<ID extends StableID>(input: KeyboardInput, { popupOpen, text }: ComboboxState<ID>): ComboboxEvent<ID> | null {
  const listed = toComboboxEvent<ID>(input)
  if (listed !== null) return listed === 'close' && !popupOpen ? null : listed
  const event = toTextEvent(input, text)
  return event === null ? null : { type: 'text', event }
}

class TerminalCombobox<ID extends StableID> extends TerminalConfiguredControl<
  ComboboxEvent<ID>, ComboboxState<ID>, ComboboxEffect<ID>, ComboboxConfiguration<ID>, ComboboxControlledValues<ID>, ComboboxController<ID>
> implements ComboboxConnection<ID> {
  public getInputValue(): string { return this.getSnapshot().state.text.snapshot.text }
  public isDisabled(id: ID): boolean | null { return this.controller.isDisabled(id) }
}
