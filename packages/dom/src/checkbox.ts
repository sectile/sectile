import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import {
  createCheckboxController, type CheckboxControllerOptions, type CheckboxEvent, type CheckboxState, type CheckboxValue,
} from '@sectile/core/checkbox'
import {
  connectCheckedControl, getCheckedControlAttributes, type CheckedControlAttributes, type DOMCheckedControl,
} from './scalar/checked-control.js'
export type { CheckboxPolicies, CheckboxState, CheckboxValue } from '@sectile/core/checkbox'

export interface CheckboxOptions extends CheckboxControllerOptions {
  readonly element: HTMLElement
  /** Runs once after each new state, when everything else has heard of it. */
  readonly onUpdate?: () => void
}

export type CheckboxValueChangeHandler = NonNullable<CheckboxOptions['onValueChange']>
export type CheckboxUpdateHandler = NonNullable<CheckboxOptions['onUpdate']>
export type CheckboxConnection = DOMCheckedControl<CheckboxState, CheckboxEvent, CheckboxValue>
export interface CheckboxAttributeOptions { readonly disabled?: boolean; readonly readOnly?: boolean; readonly required?: boolean; readonly native?: boolean }
export type CheckboxAttributes = CheckedControlAttributes & { readonly 'aria-required': 'true' | undefined; readonly 'data-scope': 'checkbox'; readonly 'data-part': 'root' }
export interface CheckboxInputOptions {
  readonly name?: string
  readonly value?: string
  readonly form?: string
  readonly required?: boolean
  readonly disabled?: boolean
}
export interface CheckboxInputAttributes {
  readonly type: 'checkbox'
  readonly name: string | undefined
  readonly value: string
  readonly form: string | undefined
  readonly checked: boolean
  readonly indeterminate: boolean
  readonly required: boolean
  readonly disabled: boolean
  readonly tabIndex: -1
  readonly 'aria-hidden': 'true'
}

export function getCheckboxAttributes(
  state: CheckboxState,
  { disabled, readOnly, required, native }: CheckboxAttributeOptions = {},
): CheckboxAttributes {
  return Object.freeze({
    ...getCheckedControlAttributes({
      role: 'checkbox', attribute: 'aria-checked', value: state.checked, supportsReadOnly: true, disabled, readOnly, native,
    }),
    'aria-required': required === true ? 'true' : undefined,
    'data-scope': 'checkbox',
    'data-part': 'root',
  })
}

export function getCheckboxInputAttributes(
  state: CheckboxState,
  options: CheckboxInputOptions = {},
): CheckboxInputAttributes {
  return Object.freeze({
    type: 'checkbox',
    name: options.name,
    value: options.value ?? 'on',
    form: options.form,
    checked: state.checked === true,
    indeterminate: state.checked === 'mixed',
    required: options.required ?? false,
    disabled: options.disabled ?? false,
    tabIndex: -1,
    'aria-hidden': 'true',
  })
}

export function createCheckbox(options: CheckboxOptions): FacadeConnection<CheckboxConnection> {
  return unwrap(tryCreateCheckbox(options))
}

export function tryCreateCheckbox(options: CheckboxOptions): Result<FacadeConnection<CheckboxConnection>> {
  return createFacadeConnection(options, (options) => connectCheckedControl(createCheckboxController(options), {
    element: options.element,
    role: 'checkbox',
    attribute: 'aria-checked',
    read: (state) => state.checked,
    supportsReadOnly: true,
    onUpdate: options.onUpdate,
  }))
}
