import type { InteractionStateInput } from './interaction.js'
import {
  applyCheckedEvent, tryCreateCheckedState,
  type CheckedCommand, type CheckedEvent, type CheckedPolicies, type CheckedState, type CheckedValue,
} from './internal/state/checked.state.js'
import type { Result } from './shared.js'
import { createValueController, type ValueController, type ValueHost } from './value-controller.js'

export {
  applyCheckedEvent as applyCheckboxEvent,
  createCheckedState as createCheckboxState,
  tryCreateCheckedState as tryCreateCheckboxState,
  type CheckedCommand as CheckboxCommand,
  type CheckedEvent as CheckboxEvent,
  type CheckedPolicies as CheckboxPolicies,
  type CheckedState as CheckboxState,
  type CheckedValue as CheckboxValue,
} from './internal/state/checked.state.js'

export interface CheckboxControllerOptions extends InteractionStateInput {
  /** The value that the owner holds. A checkbox that is made without it keeps its own. */
  readonly value?: CheckedValue
  readonly defaultValue?: CheckedValue
  readonly policies?: CheckedPolicies
  readonly onValueChange?: (value: CheckedValue) => void
}
export type CheckboxHost<Input> = ValueHost<CheckedState, CheckedEvent, Input, CheckedCommand, CheckedValue>
export type CheckboxController<Input = never> = ValueController<CheckedState, CheckedEvent, Input, CheckedCommand, CheckedValue>

/** A checkbox without a screen. */
export function createCheckboxController<Input = never>(
  { value, defaultValue = false, policies, onValueChange, ...interaction }: CheckboxControllerOptions = {},
  host: CheckboxHost<Input> = {},
): Result<CheckboxController<Input>> {
  return createValueController({
    name: 'checkbox',
    create: (checked) => tryCreateCheckedState(checked, policies),
    read: (state) => state.checked,
    apply: (state, event) => applyCheckedEvent(state, event, policies),
    toEvent: (checked) => ({ type: 'set-checked', checked }),
    fits: (command, checked) => command.checked === checked,
    intent: () => 'mutate',
  }, { value, defaultValue, onChange: onValueChange, interaction }, host)
}
