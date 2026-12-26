// A library may export what these functions return, so its declarations must be able to name every inferred type.
import { createAlertDialogController, createAlertDialogState, tryCreateAlertDialogState } from '@sectile/core/alert-dialog'
import { createCheckboxController, createCheckboxState, type CheckboxController } from '@sectile/core/checkbox'
import { createDialogController, createDialogState, tryCreateDialogState, type DialogController } from '@sectile/core/dialog'
import { createDisclosureController, createDisclosureState } from '@sectile/core/disclosure'
import { createDrawerController, createDrawerState } from '@sectile/core/drawer'
import { createPopoverController, createPopoverState, tryCreatePopoverState } from '@sectile/core/popover'
import { createSwitchController, createSwitchState } from '@sectile/core/switch'
import { createToggleButtonController, createToggleButtonState } from '@sectile/core/toggle-button'
import { createTooltipController, createTooltipState } from '@sectile/core/tooltip'

export const states = {
  dialog: createDialogState(), triedDialog: tryCreateDialogState(),
  popover: createPopoverState(), triedPopover: tryCreatePopoverState(),
  alert: createAlertDialogState(), triedAlert: tryCreateAlertDialogState(),
  drawer: createDrawerState(), tooltip: createTooltipState(), disclosure: createDisclosureState(),
  checkbox: createCheckboxState(), toggle: createSwitchState(), button: createToggleButtonState(),
}
type Key = { readonly key: string }
const host = { toEvent: ({ key }: Key) => key === 'Escape' ? 'close' as const : null }
export const controllers = {
  dialog: createDialogController({}, host), popover: createPopoverController({}, host), alert: createAlertDialogController({}, host),
  drawer: createDrawerController({}, host), tooltip: createTooltipController({}, host), disclosure: createDisclosureController(),
  checkbox: createCheckboxController(), toggle: createSwitchController(), button: createToggleButtonController(),
}

const { dialog, checkbox } = controllers
if (dialog.ok) {
  const typed: DialogController<Key> = dialog.value
  typed.handleKeyboardInput({ key: 'Escape' })
  // @ts-expect-error The keys are those that the host translates.
  typed.handleKeyboardInput({ code: 27 })
  // @ts-expect-error A dialog is open or closed.
  typed.syncControlledValue('open')
}
if (checkbox.ok) {
  const typed: CheckboxController = checkbox.value
  typed.syncControlledValue('mixed')
  // @ts-expect-error A checkbox without keys of its own takes none.
  typed.handleKeyboardInput({ key: ' ' })
}
