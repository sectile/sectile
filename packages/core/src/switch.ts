import type { InteractionStateInput } from './interaction.js'
import { applyCheckedEvent, tryCreateCheckedState } from './internal/state/checked.state.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { createValueController, type ValueController, type ValueHost } from './value-controller.js'

export interface SwitchState { readonly checked: boolean }
export type SwitchEvent = 'toggle' | { readonly type: 'set-checked'; readonly checked: boolean }
export type SwitchCommand = { readonly type: 'checked-changed'; readonly checked: boolean }
export interface SwitchUpdate { readonly state: SwitchState; readonly commands: readonly SwitchCommand[] }

export function createSwitchState(checked = false): SwitchState {
  return unwrap(tryCreateSwitchState(checked))
}

export function tryCreateSwitchState(checked = false): Result<SwitchState> {
  return tryCreateCheckedState(checked, { allowMixed: false }) as Result<SwitchState>
}

export function applySwitchEvent(state: SwitchState, event: SwitchEvent): Result<SwitchUpdate> {
  return applyCheckedEvent(state, event, { allowMixed: false }) as Result<SwitchUpdate>
}

export interface SwitchControllerOptions extends InteractionStateInput {
  /** The value that the owner holds. A switch that is made without it keeps its own. */
  readonly checked?: boolean
  readonly defaultChecked?: boolean
  readonly onCheckedChange?: (checked: boolean) => void
}
export type SwitchHost<Input> = ValueHost<SwitchState, SwitchEvent, Input, SwitchCommand, boolean>
export type SwitchController<Input = never> = ValueController<SwitchState, SwitchEvent, Input, SwitchCommand, boolean>

/** A switch without a screen. */
export function createSwitchController<Input = never>(
  { checked: value, defaultChecked: defaultValue = false, onCheckedChange, ...interaction }: SwitchControllerOptions = {},
  host: SwitchHost<Input> = {},
): Result<SwitchController<Input>> {
  return createValueController({
    name: 'switch',
    create: tryCreateSwitchState,
    read: (state) => state.checked,
    apply: applySwitchEvent,
    toEvent: (checked) => ({ type: 'set-checked', checked }),
    fits: (command, checked) => command.checked === checked,
    intent: () => 'mutate',
  }, { value, defaultValue, onChange: onCheckedChange, interaction }, host)
}
