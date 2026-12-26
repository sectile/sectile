import type { InteractionStateInput } from './interaction.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { createValueController, type ValueController, type ValueHost } from './value-controller.js'

export interface ToggleButtonState { readonly pressed: boolean }
export type ToggleButtonEvent = 'toggle' | { readonly type: 'set-pressed'; readonly pressed: boolean }
export type ToggleButtonCommand = { readonly type: 'pressed-changed'; readonly pressed: boolean }
export interface ToggleButtonUpdate { readonly state: ToggleButtonState; readonly commands: readonly ToggleButtonCommand[] }

export function createToggleButtonState(pressed = false): ToggleButtonState {
  return unwrap(tryCreateToggleButtonState(pressed))
}

export function tryCreateToggleButtonState(pressed = false): Result<ToggleButtonState> {
  return typeof pressed === 'boolean'
    ? ok(Object.freeze({ pressed }))
    : fail('construction', 'invalid-checked-value', 'The pressed value must be boolean.')
}

export function applyToggleButtonEvent(state: ToggleButtonState, event: ToggleButtonEvent): Result<ToggleButtonUpdate> {
  if (typeof state.pressed !== 'boolean') return fail('transition-rejection', 'invalid-checked-value', 'The pressed value must be boolean.')
  const pressed = event === 'toggle' ? !state.pressed
    : typeof event === 'object' && event?.type === 'set-pressed' ? event.pressed : undefined
  if (typeof pressed !== 'boolean') {
    return fail('transition-rejection', 'invalid-checked-event', 'A toggle button takes toggle, or set-pressed with a boolean.')
  }
  return pressed === state.pressed
    ? createMachineUpdate(state)
    : createMachineUpdate(Object.freeze({ pressed }), [{ type: 'pressed-changed', pressed }])
}

export interface ToggleButtonControllerOptions extends InteractionStateInput {
  /** The value that the owner holds. A button that is made without it keeps its own. */
  readonly pressed?: boolean
  readonly defaultPressed?: boolean
  readonly onPressedChange?: (pressed: boolean) => void
}
export type ToggleButtonHost<Input> = ValueHost<ToggleButtonState, ToggleButtonEvent, Input, ToggleButtonCommand, boolean>
export type ToggleButtonController<Input = never> =
  ValueController<ToggleButtonState, ToggleButtonEvent, Input, ToggleButtonCommand, boolean>

/** A toggle button without a screen. */
export function createToggleButtonController<Input = never>(
  { pressed: value, defaultPressed: defaultValue = false, onPressedChange, ...interaction }: ToggleButtonControllerOptions = {},
  host: ToggleButtonHost<Input> = {},
): Result<ToggleButtonController<Input>> {
  return createValueController({
    name: 'toggle button',
    create: tryCreateToggleButtonState,
    read: (state) => state.pressed,
    apply: applyToggleButtonEvent,
    toEvent: (pressed) => ({ type: 'set-pressed', pressed }),
    fits: (command, pressed) => command.pressed === pressed,
    intent: () => 'mutate',
  }, { value, defaultValue, onChange: onPressedChange, interaction }, host)
}
