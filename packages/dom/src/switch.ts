import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { createSwitchController, type SwitchControllerOptions, type SwitchEvent, type SwitchState } from '@sectile/core/switch'
import {
  connectCheckedControl, getCheckedControlAttributes, type CheckedControlAttributes, type DOMCheckedControl,
} from './scalar/checked-control.js'
import { getCheckboxInputAttributes, type CheckboxInputAttributes, type CheckboxInputOptions } from './checkbox.js'

export interface SwitchOptions extends SwitchControllerOptions {
  readonly element: HTMLElement
  /** Runs once after each new state, when everything else has heard of it. */
  readonly onUpdate?: () => void
}

export type SwitchCheckedChangeHandler = NonNullable<SwitchOptions['onCheckedChange']>
export type SwitchUpdateHandler = NonNullable<SwitchOptions['onUpdate']>
export type SwitchConnection = DOMCheckedControl<SwitchState, SwitchEvent, boolean>
export interface SwitchAttributeOptions { readonly disabled?: boolean; readonly readOnly?: boolean; readonly required?: boolean; readonly native?: boolean }
export type SwitchAttributes = CheckedControlAttributes & { readonly 'aria-required': 'true' | undefined; readonly 'data-scope': 'switch'; readonly 'data-part': 'root' }
export type SwitchInputOptions = CheckboxInputOptions
export type SwitchInputAttributes = CheckboxInputAttributes

export function getSwitchAttributes(
  state: SwitchState,
  { disabled, readOnly, required, native }: SwitchAttributeOptions = {},
): SwitchAttributes {
  return Object.freeze({
    ...getCheckedControlAttributes({
      role: 'switch', attribute: 'aria-checked', value: state.checked, supportsReadOnly: true, disabled, readOnly, native,
    }),
    'aria-required': required === true ? 'true' : undefined,
    'data-scope': 'switch',
    'data-part': 'root',
  })
}

export function getSwitchInputAttributes(
  state: SwitchState,
  options: SwitchInputOptions = {},
): SwitchInputAttributes {
  return getCheckboxInputAttributes({ checked: state.checked }, options)
}

export function createSwitch(options: SwitchOptions): FacadeConnection<SwitchConnection> {
  return unwrap(tryCreateSwitch(options))
}

export function tryCreateSwitch(options: SwitchOptions): Result<FacadeConnection<SwitchConnection>> {
  return createFacadeConnection(options, (options) => connectCheckedControl(createSwitchController(options), {
    element: options.element,
    role: 'switch',
    attribute: 'aria-checked',
    read: (state) => state.checked,
    supportsReadOnly: true,
    onUpdate: options.onUpdate,
  }))
}
