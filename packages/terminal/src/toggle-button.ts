import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createToggleButtonController, type ToggleButtonControllerOptions, type ToggleButtonEvent, type ToggleButtonState,
} from '@sectile/core/toggle-button'
import { connectValueControl, toggleKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface ToggleButtonOptions extends ToggleButtonControllerOptions, TerminalUpdateOptions {}

export type ToggleButtonPressedChangeHandler = NonNullable<ToggleButtonOptions['onPressedChange']>
export type ToggleButtonUpdateHandler = NonNullable<ToggleButtonOptions['onUpdate']>
export type ToggleButtonConnection = TerminalValueConnection<ToggleButtonState, ToggleButtonEvent, boolean>

export function createToggleButton(options: ToggleButtonOptions = {}): FacadeConnection<ToggleButtonConnection> {
  return unwrap(tryCreateToggleButton(options))
}

export function tryCreateToggleButton(options: ToggleButtonOptions = {}): Result<FacadeConnection<ToggleButtonConnection>> {
  return createFacadeConnection(options, (options) =>
    connectValueControl(createToggleButtonController(options, toggleKeys), options))
}
