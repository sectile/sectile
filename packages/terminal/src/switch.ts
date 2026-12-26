import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createSwitchController, type SwitchControllerOptions, type SwitchEvent, type SwitchState } from '@sectile/core/switch'
import { connectValueControl, toggleKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface SwitchOptions extends SwitchControllerOptions, TerminalUpdateOptions {}

export type SwitchCheckedChangeHandler = NonNullable<SwitchOptions['onCheckedChange']>
export type SwitchUpdateHandler = NonNullable<SwitchOptions['onUpdate']>
export type SwitchConnection = TerminalValueConnection<SwitchState, SwitchEvent, boolean>

export function createSwitch(options: SwitchOptions = {}): FacadeConnection<SwitchConnection> {
  return unwrap(tryCreateSwitch(options))
}

export function tryCreateSwitch(options: SwitchOptions = {}): Result<FacadeConnection<SwitchConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createSwitchController(options, toggleKeys), options))
}
