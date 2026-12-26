import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import type { AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
import {
  createMenuControl,
  type ContextMenuControl,
  type ContextMenuOpenOptions,
  type MenuConstructionErrorCode,
  type MenuControlConfiguration,
  type PopupMenuControlOptions,
} from './overlay/menu/control.js'
import { createMenuPopup } from './overlay/menu/menu-popup.js'
import { snapshotPositionRect } from './overlay/position/position.connection.js'
import type { PositionRect } from './position.js'

export type {
  AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions,
} from './overlay/host/anchored-popup.js'
export type {
  ContextMenuOpenOptions, LayerCloseReason, MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration, PopupInputMethod,
  PopupOpenChangeDetails, PopupOpenChangeHandler,
} from './overlay/menu/control.js'

/** What `configure` takes: the items of the menu and the rules for them. */
export type ContextMenuConfiguration<ID extends StableID = StableID> = MenuControlConfiguration<ID>
/** A context-triggered Menu; the trigger owns keyboard access and focus return. */
export type ContextMenuOptions<ID extends StableID = StableID> = PopupMenuControlOptions<ID> & AnchoredPopupOptions & {
  /** The menu element inside `root`, the popup surface: it takes the menu role, name, items and menu keys. */
  readonly list: HTMLElement
  /** Initial viewport snapshot, also usable when restoring a native connection. */
  readonly anchorRect?: PositionRect
  /** Active or pending invocation restored across a connection replacement. */
  readonly opening?: ContextMenuOpenOptions
}
export type ContextMenuConnection<ID extends StableID = StableID> = ContextMenuControl<ID> & AnchoredPopupLayer & PlacementSwitchable
export type ContextMenuConstructionErrorCode = MenuConstructionErrorCode | 'dom.context-menu-trigger'

export function createContextMenu<ID extends StableID>(options: ContextMenuOptions<ID>): FacadeConnection<ContextMenuConnection<ID>> {
  return unwrap(tryCreateContextMenu(options))
}

export function tryCreateContextMenu<ID extends StableID>(
  options: ContextMenuOptions<ID>,
): Result<FacadeConnection<ContextMenuConnection<ID>>, ContextMenuConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateContextMenuConnection)
}

function tryCreateContextMenuConnection<ID extends StableID>(
  { list, anchorRect, ...options }: ContextMenuOptions<ID>,
): Result<ContextMenuConnection<ID>, ContextMenuConstructionErrorCode> {
  const { root, trigger, direction, align } = options
  if (root === trigger || list === trigger) {
    return failResult('construction', 'dom.context-menu-trigger', 'ContextMenu trigger must be distinct from its root and list elements.')
  }
  const alignOf = (reading: typeof direction) => reading === 'rtl' ? 'end' as const : 'start' as const
  const popup = createMenuPopup({
    ...options, strategy: options.strategy ?? 'fixed', side: options.side ?? 'bottom', sideOffset: options.sideOffset ?? 0,
    align: align ?? alignOf(direction),
  }, align === undefined ? alignOf : undefined)
  const control = createMenuControl({
    ...options, root: list, surface: root, anchorRect: snapshotPositionRect(anchorRect), kind: 'menu-button', triggerMode: 'context-menu',
    popup: popup.create,
  })
  return control.ok ? okResult(Object.assign(control.value, popup.layer)) : control
}
