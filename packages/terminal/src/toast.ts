import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createToastController,
  type ToastCommand,
  type ToastController,
  type ToastControlledValues,
  type ToastControllerOptions,
  type ToastEvent,
  type ToastInput,
  type ToastPolicies,
  type ToastState,
} from '@sectile/core/toast'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type {
  ToastControlledValues, ToastDismissReason, ToastEvent, ToastInput, ToastItem, ToastKind, ToastPersistentOverflow, ToastPolicies, ToastState,
} from '@sectile/core/toast'

/** The callbacks of a terminal write what is announced: a terminal has no region that reads new text by itself. */
export interface ToastOptions<ID extends StableID = StableID> extends ToastControllerOptions<ID> {
  readonly onUpdate?: () => void
}

export type ToastItemsChangeHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onItemsChange']>
export type ToastAnnounceHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onAnnounce']>
export type ToastDismissHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onDismiss']>
export type ToastUpdateHandler<ID extends StableID = StableID> = NonNullable<ToastOptions<ID>['onUpdate']>

/** Toasts whose time the application counts: it calls `tick` with the time that passed. */
export interface ToastConnection<ID extends StableID = StableID>
  extends TerminalConfiguredConnection<ToastEvent<ID>, ToastState<ID>, ToastPolicies, ToastControlledValues<ID>> {
  push(toast: ToastInput<ID>): boolean
  updateToast(id: ID, toast: Partial<Omit<ToastInput<ID>, 'id'>>): boolean
  dismiss(id: ID): boolean
  dismissAll(): boolean
  tick(elapsedMs: number): boolean
}

export function createToast<ID extends StableID>(options: ToastOptions<ID> = {}): FacadeConnection<ToastConnection<ID>> {
  return unwrap(tryCreateToast(options))
}

export function tryCreateToast<ID extends StableID>(options: ToastOptions<ID> = {}): Result<FacadeConnection<ToastConnection<ID>>> {
  return createFacadeConnection(options, (connected: ToastOptions<ID>): Result<ToastConnection<ID>> => {
    const controller = createToastController<ID, TerminalKeyboardInput, ToastCommand<ID>>(connected, {
      toEvent: toToastEvent,
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalToast({ ...connected, controller: controller.value }, toToastEvent) }
      : controller
  })
}

function toToastEvent<ID extends StableID>(
  { key, altKey, ctrlKey }: TerminalKeyboardInput,
  { items }: ToastState<ID>,
): ToastEvent<ID> | null {
  if (altKey === true || ctrlKey === true) return null
  const last = items.at(-1)
  if (key === 'escape') return last === undefined ? null : { type: 'dismiss', id: last.id }
  return key === 'pause' || key === 'resume' ? key : null
}

class TerminalToast<ID extends StableID> extends TerminalConfiguredControl<
  ToastEvent<ID>, ToastState<ID>, ToastCommand<ID>, ToastPolicies, ToastControlledValues<ID>,
  ToastController<ID, TerminalKeyboardInput, ToastCommand<ID>>
> implements ToastConnection<ID> {
  public push(toast: ToastInput<ID>): boolean { return this.handleEvent({ type: 'push', toast }) }
  public updateToast(id: ID, toast: Partial<Omit<ToastInput<ID>, 'id'>>): boolean { return this.handleEvent({ type: 'update', id, toast }) }
  public dismiss(id: ID): boolean { return this.handleEvent({ type: 'dismiss', id }) }
  public dismissAll(): boolean { return this.handleEvent('dismiss-all') }
  public tick(elapsedMs: number): boolean { return this.handleEvent({ type: 'tick', elapsedMs }) }
}
