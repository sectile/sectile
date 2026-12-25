/**
 * The surface of a picker that opens from its field, on the overlay root the other fields with a popup use. A picker
 * receives it as a value, so that a calendar that is part of the page carries none of it.
 */
import { readPopupOpenIntent } from '@sectile/dom/dialog'
import type { PickerPopupLayer } from '@sectile/dom/temporal/date-picker'
import { anchoredPopupProps } from '../../internal/position-options.js'
import { overlayTriggerCause, useOverlayContent, type OverlayRootEmit, type OverlayRootProps } from '../../overlay/overlay-root.js'
import { choicePopupEmits } from '../../overlay/popup-choice.js'
import { createSheet, sheetProps } from '../../overlay/sheet.js'
import { useEditableChoicePopup, type EditableChoicePopup } from '../../overlay/popup-editable.js'
import type { PickerCapabilityConnection } from '../temporal.capability.js'
import type { PickerSurface, PickerSurfaceFamily } from './picker-surface.js'

type PickerPopupConnection = PickerCapabilityConnection & PickerPopupLayer

function usePickerPopup(family: PickerSurfaceFamily, props: OverlayRootProps, emit: OverlayRootEmit): PickerSurface {
  // Options can change in the render that opens the popup; the connection made for them focuses the grid instead.
  // The connection it replaces no longer learns that a controlled popup opened, so it hands the request over at once.
  let focusGrid = false
  const takeFocusRequest = (connection: PickerPopupConnection | undefined): void => {
    if (connection?.takeFocusRequest() === true) focusGrid = true
  }
  const popup: EditableChoicePopup<PickerPopupConnection> = useEditableChoicePopup<PickerPopupConnection>({
    scope: family.scope, disabled: family.disabled, sheet: createSheet,
    prepare: () => {
      takeFocusRequest(popup.connection())
      family.prepare()
    },
    retire: (connection) => {
      takeFocusRequest(connection)
      family.retire(connection)
    },
    connect: () => family.connect({
      manageVisibility: false,
      ...(props.open === undefined ? { defaultOpen: popup.context.open.value } : { open: props.open }),
      onOpenChangeRequest: popup.overlay.openChange.request,
      onOpenChange: popup.overlay.openChange.change,
      onUpdate: popup.update,
    }) as PickerPopupConnection | undefined,
    attach: (connection, { trigger, list: grid, ...parts }, options) => {
      if (trigger === undefined || grid === undefined) return false
      connection.setPopup({ ...parts, trigger, grid }, { ...options, focusGrid })
      focusGrid = false
      return true
    },
    detach: (connection) => { connection.setPopup(null) },
    render: (connection) => { connection.refresh() },
    syncOpen: (connection, open) => family.syncOpen(connection, open),
    publish: (connection) => { family.publish(connection) },
  }, props, emit)
  const { context } = popup
  return {
    active: context.active, open: context.open, overlay: context,
    connection: popup.connection, attached: popup.attached, stale: popup.stale,
    rebuild: popup.rebuild, rebindInputs: popup.rebuild, setEditing: popup.setEditing, reset: popup.reset,
    register: (part, element) => {
      // The Content registers through its overlay part.
      if (part !== 'content') context.registerElement(part === 'grid' ? 'list' : part, element)
    },
    useContent: () => {
      const { mounted, elementRef, attributes } = useOverlayContent(context)
      return {
        rendered: () => mounted.value,
        elementRef,
        attributes: () => ({ role: 'dialog', 'aria-modal': String(context.modal.value), ...attributes() }),
      }
    },
    toggle: (event) => {
      if (readPopupOpenIntent(event, 'popup') === null || popup.attached() || !context.active.value) return
      popup.connection()?.handleEvent('toggle', { ...overlayTriggerCause(event), reason: 'trigger' })
    },
    requestClose: popup.requestClose,
  }
}

export interface PickerPopupBinding {
  readonly use: typeof usePickerPopup
  readonly props: typeof pickerPopupProps
  readonly emits: typeof choicePopupEmits
}
const pickerPopupProps = /* @__PURE__ */ (() => ({
  ...anchoredPopupProps, ...sheetProps,
  unmountOnExit: { type: Boolean, default: false },
} as const))()
export const pickerPopup: PickerPopupBinding = { use: usePickerPopup, props: pickerPopupProps, emits: choicePopupEmits }
