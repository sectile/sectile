import { applyPopupEvent, type PopupEvent } from './internal/composites/popup.composite.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { openAfter } from './internal/state/open.state.js'
import {
  createPopupController, setOpen, type OpenController, type OpenHost, type PopupControllerOptions,
} from './popup-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export type DrawerSide = 'top' | 'right' | 'bottom' | 'left'

export interface DrawerState {
  readonly open: boolean
  readonly side: DrawerSide
}

export type DrawerEvent = PopupEvent | { readonly type: 'set-side'; readonly side: DrawerSide }
export type DrawerCommand = { readonly type: 'request-initial-focus' } | { readonly type: 'request-focus-restore' }
export interface DrawerUpdate { readonly state: DrawerState; readonly commands: readonly DrawerCommand[] }

export function createDrawerState(open = false, side: DrawerSide = 'bottom'): DrawerState {
  return unwrap(tryCreateDrawerState(open, side))
}

export function tryCreateDrawerState(open = false, side: DrawerSide = 'bottom'): Result<DrawerState> {
  if (typeof open !== 'boolean') return fail('construction', 'invalid-drawer-open', 'Drawer open state must be boolean.')
  if (!isDrawerSide(side)) return fail('construction', 'invalid-drawer-side', 'Drawer side must be top, right, bottom, or left.')
  return ok(Object.freeze({ open, side }))
}

export function applyDrawerEvent(state: DrawerState, event: DrawerEvent): Result<DrawerUpdate> {
  const valid = tryCreateDrawerState(state.open, state.side)
  if (!valid.ok) return fail('transition-rejection', valid.error.code, valid.error.message)

  if (typeof event === 'object' && event.type === 'set-side') {
    if (!isDrawerSide(event.side)) return fail('transition-rejection', 'invalid-drawer-side', 'Drawer side must be top, right, bottom, or left.')
    if (event.side === state.side) return createMachineUpdate(state)
    return createMachineUpdate(Object.freeze({ open: state.open, side: event.side }))
  }

  const update = applyPopupEvent(state, event)
  if (!update.ok) return update
  const { state: { open }, commands } = update.value
  return open === state.open ? createMachineUpdate(state) : createMachineUpdate(Object.freeze({ open, side: state.side }), commands)
}

function isDrawerSide(value: unknown): value is DrawerSide {
  return value === 'top' || value === 'right' || value === 'bottom' || value === 'left'
}

export interface DrawerControllerOptions extends PopupControllerOptions {
  /** The side that the drawer starts at. `set-side` moves it. */
  readonly side?: DrawerSide
}
export type DrawerHost<Input> = OpenHost<DrawerState, DrawerEvent, Input, DrawerCommand>
export type DrawerController<Input> = OpenController<DrawerState, DrawerEvent, Input, DrawerCommand>

/** A drawer without a screen. It can be closed, and moved to another side, even while it is disabled. */
export function createDrawerController<Input>(
  options: DrawerControllerOptions,
  host: DrawerHost<Input>,
): Result<DrawerController<Input>> {
  return createPopupController<DrawerState, DrawerEvent, DrawerCommand, Input>({
    name: 'drawer',
    create: (open) => tryCreateDrawerState(open, options.side),
    apply: applyDrawerEvent,
    toEvent: setOpen,
    intent: (event, { open }) =>
      (typeof event === 'object' && event.type === 'set-side') || openAfter(open, event) === false ? 'configure' : 'navigate',
  }, options, host)
}
