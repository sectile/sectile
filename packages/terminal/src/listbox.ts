import { ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  createListboxController as createCoreListboxController,
  type ListboxCommand,
  type ListboxController as CoreListboxController,
  type ListboxControllerOptions as CoreListboxControllerOptions,
  type ListboxControlledValues,
  type ListboxEvent,
  type ListboxState,
} from '@sectile/core/listbox'
import { tryCreateSequence } from '@sectile/core/sequence'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { printableText, unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { ListboxControlledValues } from '@sectile/core/listbox'
export type { TypeaheadOptions } from '@sectile/core/typeahead'
export type KeyboardInput = TerminalKeyboardInput

export type ListboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'move-highlight'; readonly id: ID }
  | { readonly type: 'submit-item'; readonly id: ID }

export interface ListboxControllerOptions<ID extends StableID = StableID> extends CoreListboxControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
}

export type ListboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onValueChange']>
export type ListboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onHighlightedValueChange']>
export type ListboxControllerActivateHandler<ID extends StableID = StableID> = NonNullable<ListboxControllerOptions<ID>['onActivate']>
export type ListboxValueChangeDetails<ID extends StableID = StableID> = Parameters<ListboxControllerValueChangeHandler<ID>>[0]
export type ListboxHighlightChangeDetails<ID extends StableID = StableID> = Parameters<ListboxControllerHighlightedValueChangeHandler<ID>>[0]

/** The listbox without a screen, for an application that shows the items itself. */
export type ListboxController<ID extends StableID = StableID> =
  CoreListboxController<ID, KeyboardInput, ListboxEffect<ID>>

export interface ListboxTransitionDetails<ID extends StableID = StableID> {
  readonly event: ListboxEvent<ID>
  readonly result: RevisionResult<ListboxState<ID>, ListboxEffect<ID>>
}

export interface ListboxConnectionOptions<ID extends StableID = StableID> {
  readonly controller: ListboxController<ID>
  readonly orientation?: 'horizontal' | 'vertical'
  readonly onTransition?: (details: ListboxTransitionDetails<ID>) => void
  readonly onUpdate?: () => void
}

export type ListboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onTransition']>
export type ListboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ListboxConnectionOptions<ID>['onUpdate']>

export interface ListboxConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ListboxState<ID>>
  syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>>
  handleKeyboardInput(input: KeyboardInput): boolean
  handleEvent(event: ListboxEvent<ID>): boolean
}

export type ListboxOptions<ID extends StableID = StableID> =
  Omit<ListboxControllerOptions<ID>, 'domain'>
  & Omit<ListboxConnectionOptions<ID>, 'controller'>
  & { readonly items: readonly ID[] }

export function createListboxController<ID extends StableID>(
  options: ListboxControllerOptions<ID>,
): Result<ListboxController<ID>> {
  return createCoreListboxController<ID, KeyboardInput, ListboxEffect<ID>>(options, {
    toEvent: (input) => toListboxEvent<ID>(input, options.orientation),
    toEffect: toListboxEffect,
    toText: printableText,
    unsupported: unsupportedKey,
  })
}

export function createListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): FacadeConnection<ListboxConnection<ID>> {
  return unwrap(tryCreateListbox(options))
}

export function tryCreateListbox<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<FacadeConnection<ListboxConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateListboxConnection(options))
}

function tryCreateListboxConnection<ID extends StableID>(
  options: ListboxOptions<ID>,
): Result<ListboxConnection<ID>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const controller = createListboxController({ ...options, domain: domain.value })
  return controller.ok
    ? { ok: true, value: new TerminalListboxConnection({ ...options, controller: controller.value }) }
    : controller
}

export function connectListbox<ID extends StableID>(
  options: ListboxConnectionOptions<ID>,
): ListboxConnection<ID> {
  return new TerminalListboxConnection(options)
}

export function toListboxEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
): ListboxEvent<ID> | null {
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (orientation === 'vertical' && input.key === 'down') return 'next'
  if (orientation === 'vertical' && input.key === 'up') return 'previous'
  if (orientation === 'horizontal' && input.key === 'right') return 'next'
  if (orientation === 'horizontal' && input.key === 'left') return 'previous'
  if (input.key === 'space') return 'toggle'
  if (input.key === 'enter') return 'activate'
  if (input.key === 'escape') return 'clear'
  return null
}

export function toListboxEffect<ID extends StableID>(
  command: ListboxCommand<ID>,
): ListboxEffect<ID> {
  return Object.freeze(command.type === 'focus'
    ? { type: 'move-highlight', id: command.id }
    : { type: 'submit-item', id: command.id })
}

class TerminalListboxConnection<ID extends StableID> implements ListboxConnection<ID> {
  readonly #options: ListboxConnectionOptions<ID>
  readonly #view: ControllerView

  public constructor(options: ListboxConnectionOptions<ID>) {
    this.#options = options
    this.#view = new ControllerView(options.controller, undefined, options.onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<ListboxState<ID>> { return this.#options.controller.getSnapshot() }

  public syncControlledValues(
    values: ListboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ListboxState<ID>>> {
    return this.#view.run(() => this.#options.controller.syncControlledValues(values))
  }

  public handleKeyboardInput(input: KeyboardInput): boolean {
    const { controller, orientation } = this.#options
    const found = controller.search(input)
    if (found !== null) return found.ok && this.handleEvent(found.value)
    const event = toListboxEvent<ID>(input, orientation)
    return event !== null && this.#dispatch(event, () => controller.handleKeyboardInput(input))
  }

  public handleEvent(event: ListboxEvent<ID>): boolean {
    return this.#dispatch(event, () => this.#options.controller.handleEvent(event))
  }

  #dispatch(
    event: ListboxTransitionDetails<ID>['event'],
    run: () => RevisionResult<ListboxState<ID>, ListboxEffect<ID>>,
  ): boolean {
    return this.#view.run(() => {
      const result = run()
      // A key that means nothing here, such as an Escape with nothing to clear, is no transition.
      if (result.ok || result.error.code !== 'unsupported-terminal-key') {
        this.#options.onTransition?.(Object.freeze({ event, result }))
      }
      return result.ok
    })
  }
}
