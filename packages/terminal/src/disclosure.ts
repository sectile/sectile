import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createDisclosureController, type DisclosureControllerOptions, type DisclosureEvent, type DisclosureState,
} from '@sectile/core/disclosure'
import { unwrap } from '@sectile/core/result'
import type { TerminalKeyboardInput } from './keyboard.js'
import { connectValueControl, toggleKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface DisclosureOptions extends DisclosureControllerOptions, TerminalUpdateOptions {}

export type DisclosureOpenChangeHandler = NonNullable<DisclosureOptions['onOpenChange']>
export type DisclosureUpdateHandler = NonNullable<DisclosureOptions['onUpdate']>
export type DisclosureConnection = TerminalValueConnection<DisclosureState, DisclosureEvent, boolean>

export function createDisclosure(options: DisclosureOptions = {}): FacadeConnection<DisclosureConnection> {
  return unwrap(tryCreateDisclosure(options))
}

export function tryCreateDisclosure(options: DisclosureOptions = {}): Result<FacadeConnection<DisclosureConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createDisclosureController(options, toggleKeys), options))
}

export function toDisclosureEvent(input: TerminalKeyboardInput): DisclosureEvent | null {
  return toggleKeys.toEvent(input)
}
