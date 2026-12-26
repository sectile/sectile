/** Core's transfer that reads the keys of a page. */
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createTransferController as createCoreTransferController,
  type TransferCommand,
  type TransferConfiguration as CoreTransferConfiguration,
  type TransferControlledValues,
  type TransferController as CoreTransferController,
  type TransferControllerOptions as CoreTransferControllerOptions,
  type TransferEvent,
  type TransferMove,
  type TransferSide,
  type TransferState,
} from '@sectile/core/transfer'
import type { TreeNodeInput } from '@sectile/core/tree'
import {
  withDirection,
  type PageConfiguration,
  type PageController,
  type PageDirection,
} from '../composite/reading-direction.js'
import { horizontalArrow, printableKey, unsupportedKey, type KeyboardInput, type ReadingDirection } from '../interaction/keyboard.js'
import { toListboxEvent } from '../listbox.js'

export interface TransferKeyboardInput extends KeyboardInput {
  readonly shiftKey?: boolean
}

export type TransferEffect<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> =
  | { readonly type: 'set-active-descendant'; readonly side: TransferSide; readonly id: ID | null }
  | { readonly type: 'dispatch-activation'; readonly side: TransferSide; readonly id: ID }
  | { readonly type: 'items-moved' } & TransferMove<ID, Node>

/** The two lists, the rules for them and the reading direction, which the keys that move items follow. */
export interface TransferConfiguration<ID extends StableID = StableID> extends CoreTransferConfiguration<ID>, PageConfiguration {}

export interface TransferControllerOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>
  extends CoreTransferControllerOptions<ID, Node>, PageConfiguration {}

type SharedController<ID extends StableID, Node extends TreeNodeInput<ID>> =
  CoreTransferController<ID, TransferKeyboardInput, TransferEffect<ID, Node>, Node>

export interface TransferController<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>
  extends Omit<SharedController<ID, Node>, 'configure'>,
  PageController<CoreTransferConfiguration<ID>, TransferControlledValues<ID, Node>, RevisionSnapshot<TransferState<ID, Node>>> {}

/** The keys of a listbox, and Control with the arrow that points to the other list. */
export function toTransferEvent<ID extends StableID = StableID>(
  side: TransferSide,
  input: TransferKeyboardInput,
  direction?: ReadingDirection,
): TransferEvent<ID> | null {
  if (input.shiftKey === true) return null
  if (input.ctrlKey === true && input.altKey !== true && input.metaKey !== true) {
    return horizontalArrow(input.key, direction) === (side === 'source' ? 'next' : 'previous') ? { type: 'move', from: side } : null
  }
  const event = toListboxEvent<ID>(input)
  return event === null ? null : { type: 'listbox', side, event }
}

export function toTransferEffect<ID extends StableID, Node extends TreeNodeInput<ID>>(
  command: TransferCommand<ID, Node>,
): TransferEffect<ID, Node> {
  if (command.type === 'items-moved') return command
  const { side } = command
  return Object.freeze(command.type === 'focus'
    ? { type: 'set-active-descendant', side, id: command.id }
    : { type: 'dispatch-activation', side, id: command.id })
}

export function createTransferController<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TransferControllerOptions<ID, Node>,
): Result<TransferController<ID, Node>> {
  const direction: PageDirection = { current: options.direction }
  const created = createCoreTransferController<ID, TransferKeyboardInput, TransferEffect<ID, Node>, Node>(options, {
    toEvent: ({ side, input }) => toTransferEvent<ID>(side, input, direction.current),
    toEffect: toTransferEffect,
    // A Space together with Shift scrolls the page back.
    toText: ({ input }) => input.key === ' ' && input.shiftKey === true ? null : printableKey(input),
    unsupported: ({ input }, name) => unsupportedKey(input, name),
  })
  return created.ok ? { ok: true, value: withDirection(created.value, direction) } : created
}
