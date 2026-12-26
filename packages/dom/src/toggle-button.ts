import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import {
  createToggleButtonController, type ToggleButtonControllerOptions, type ToggleButtonEvent, type ToggleButtonState,
} from '@sectile/core/toggle-button'
import {
  connectCheckedControl, getCheckedControlAttributes, type CheckedControlAttributes, type DOMCheckedControl,
} from './scalar/checked-control.js'

export interface ToggleButtonOptions extends ToggleButtonControllerOptions {
  readonly element: HTMLElement
  /** Runs once after each new state, when everything else has heard of it. */
  readonly onUpdate?: () => void
}

export type ToggleButtonPressedChangeHandler = NonNullable<ToggleButtonOptions['onPressedChange']>
export type ToggleButtonUpdateHandler = NonNullable<ToggleButtonOptions['onUpdate']>
export type ToggleButtonConnection = DOMCheckedControl<ToggleButtonState, ToggleButtonEvent, boolean>
export interface ToggleButtonAttributeOptions { readonly disabled?: boolean; readonly readOnly?: boolean; readonly native?: boolean }
export type ToggleButtonAttributes = CheckedControlAttributes & { readonly 'data-scope': 'toggle-button'; readonly 'data-part': 'root' }

export function getToggleButtonAttributes(
  state: ToggleButtonState,
  { disabled, readOnly, native }: ToggleButtonAttributeOptions = {},
): ToggleButtonAttributes {
  return Object.freeze({
    ...getCheckedControlAttributes({ attribute: 'aria-pressed', value: state.pressed, disabled, readOnly, native }),
    'data-scope': 'toggle-button',
    'data-part': 'root',
  })
}

export function createToggleButton(options: ToggleButtonOptions): FacadeConnection<ToggleButtonConnection> {
  return unwrap(tryCreateToggleButton(options))
}

export function tryCreateToggleButton(options: ToggleButtonOptions): Result<FacadeConnection<ToggleButtonConnection>> {
  return createFacadeConnection(options, (options) => connectCheckedControl(createToggleButtonController(options), {
    element: options.element,
    attribute: 'aria-pressed',
    read: (state) => state.pressed,
    onUpdate: options.onUpdate,
  }))
}
