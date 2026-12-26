/**
 * The surface of a picker that opens from its field, on the overlay root that every popup uses. A picker receives it as a
 * value, so that a calendar that is part of the page carries none of it.
 */
import { watch } from 'vue'
import { okResult } from '@sectile/core/result'
import { holdsFocus } from '@sectile/dom/interaction'
import { createElementRegistry } from '../../internal/element-connection.js'
import { anchoredPopupProps } from '../../internal/position-options.js'
import {
  relayPopupLayer, useOverlayContent, useOverlayRoot,
  type OverlayRootEmit, type OverlayRootProps, type PopupConnection, type PopupFactoryOptions,
} from '../../overlay/overlay-root.js'
import { choicePopupEmits } from '../../overlay/popup-choice.js'
import { createSheet, sheetProps } from '../../overlay/sheet.js'
import type { PickerConnection, PickerPopupConnection } from '../temporal.capability.js'
import { bindCell, freeCell, type PickerCellPlace, type PickerSurface, type PickerSurfaceFamily } from './picker-surface.js'

function usePickerPopup(
  { scope, disabled, controller, connect, passOpen, takeOpen }: PickerSurfaceFamily, props: OverlayRootProps, emit: OverlayRootEmit,
): PickerSurface {
  let owner: PickerPopupConnection | undefined
  // The connection that was replaced had still to focus the cell where the person is.
  let pendingFocus = false
  // Whether the popup has shown already. The next connection takes the focus only in one that opens now, and a page that
  // starts with an open popup keeps its focus.
  let shown = props.open ?? props.defaultOpen === true
  const create = (options: PopupFactoryOptions): PopupConnection | undefined => {
    const {
      root, trigger, list: grid, open: _open, defaultOpen: _defaultOpen, disabled: _disabled, onOpenChange: _change, onOpenChangeRequest: _request,
      onAnchorPositioned: _positioned, onUpdate, ...popup
    } = options
    if (connect === undefined || trigger === undefined || grid === undefined) return undefined
    const connection = connect({
      ...popup, controller: controller(), root, trigger, grid,
      // A connection also reports its own release, which says nothing about the root.
      onUpdate: () => { if (owner !== undefined) onUpdate() },
    })
    const release = (): void => {
      owner = undefined
      pendingFocus = connection.takeFocusRequest()
      shown = context.open.value
      connection.disconnect()
    }
    owner = connection
    const focus = pendingFocus || (context.open.value && !shown)
    pendingFocus = false
    try {
      cells.refresh()
      if (focus) connection.focusCurrent()
    } catch (error) {
      // The root never sees a connection that could not be shown.
      release()
      throw error
    }
    return {
      ...relayPopupLayer(connection),
      syncPosition: (position) => { connection.syncPosition(position) },
      syncPlacement: (placement, presented) => connection.syncPlacement(placement, presented),
      syncControlledValue: () => {
        passOpen()
        return okResult(undefined)
      },
      handleEvent: (event, cause) => connection.handleEvent(event, cause),
      refresh: () => { connection.refresh() },
      holdsFocus: () => holdsFocus(root),
      focusCurrent: () => { connection.focusCurrent() },
      disconnect: release,
    }
  }
  const overlay = useOverlayRoot({ scope, triggerMode: 'click', positioned: true, disabled, sheet: createSheet, create }, props, emit)
  const { context } = overlay
  const cells = createElementRegistry<PickerConnection, PickerCellPlace>(() => owner, bindCell, freeCell)
  watch(context.open, (open) => {
    if (!open) shown = pendingFocus = false
    takeOpen(open)
  }, { flush: 'sync' })
  return {
    active: context.active, open: context.open, overlay, cells,
    connection: () => owner,
    // The Content registers through its overlay part.
    register: (part, element) => { context.registerElement(part === 'grid' ? 'list' : part, element) },
    useContent: () => {
      const { mounted, elementRef, attributes } = useOverlayContent(context)
      return {
        rendered: () => mounted.value,
        elementRef,
        attributes: () => ({ role: 'dialog', 'aria-modal': String(context.modal.value), ...attributes() }),
      }
    },
    toggle: (event) => {
      if (!context.active.value) return
      if (context.open.value) context.deactivateTrigger(event)
      else context.activateTrigger(event)
    },
    reset: (open) => {
      shown = open
      overlay.resetOpen(open)
    },
    requestClose: overlay.requestClose,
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
