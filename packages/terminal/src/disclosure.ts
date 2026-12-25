import type { Result } from '@sectile/core'
import {
  ControllerView, createControlledComponentController, createFacadeConnection, type FacadeConnection,
} from '@sectile/core/adapter-runtime'
import {
  applyDisclosureEvent, tryCreateDisclosureState,
  type DisclosureCommand, type DisclosureEvent, type DisclosureState,
} from '@sectile/core/disclosure'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from './keyboard.js'

export interface DisclosureOptions {
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly onOpenChange?: (open: boolean) => void
  readonly onUpdate?: () => void
}

export type DisclosureOpenChangeHandler = NonNullable<DisclosureOptions['onOpenChange']>
export type DisclosureUpdateHandler = NonNullable<DisclosureOptions['onUpdate']>
export interface DisclosureConnection {
  getSnapshot(): RevisionSnapshot<DisclosureState>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<DisclosureState>>
  handleEvent(event: DisclosureEvent): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}
export function createDisclosure(options: DisclosureOptions = {}): FacadeConnection<DisclosureConnection> {
  return unwrap(tryCreateDisclosure(options))
}

export function tryCreateDisclosure(options: DisclosureOptions = {}): Result<FacadeConnection<DisclosureConnection>> {
  return createFacadeConnection(options, (options) => tryCreateDisclosureConnection(options))
}

function tryCreateDisclosureConnection(options: DisclosureOptions): Result<DisclosureConnection> {
  const created = createControlledComponentController<DisclosureState, DisclosureEvent, DisclosureCommand, boolean>({
    controlled: options.open !== undefined,
    initial: tryCreateDisclosureState(options.open ?? options.defaultOpen ?? false),
    reducer: applyDisclosureEvent,
    create: (open) => tryCreateDisclosureState(open),
    read: (state) => state.open,
    onChange: (open) => { options.onOpenChange?.(open) },
    interaction: options,
  })
  if (!created.ok) return created
  const controller = created.value
  const view = new ControllerView(controller, undefined, options.onUpdate)
  const handleEvent = (event: DisclosureEvent): boolean => view.run(() => controller.handle(event).ok)
  return { ok: true, value: Object.freeze({
    getSnapshot: () => controller.getSnapshot(),
    syncControlledValue: (open: boolean) => view.run(() => controller.syncControlledValue(open)),
    handleEvent,
    handleKeyboardInput: (input: TerminalKeyboardInput) => {
      const event = toDisclosureEvent(input)
      return event !== null && handleEvent(event)
    },
  }) }
}

export function toDisclosureEvent(input: TerminalKeyboardInput): DisclosureEvent | null {
  return input.key === 'enter' || input.key === 'space' ? 'toggle' : null
}
