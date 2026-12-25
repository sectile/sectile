import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createFeedController,
  type FeedCommand,
  type FeedController,
  type FeedControllerOptions,
  type FeedDirection,
  type FeedEvent,
  type FeedInteraction,
  type FeedState,
  type FeedWindow,
} from '@sectile/core/feed'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalControl } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { FeedDirection, FeedInteraction, FeedWindow, FeedWindowRequest } from '@sectile/core/feed'

export interface FeedOptions<ID extends StableID = StableID> extends FeedControllerOptions<ID> {
  readonly onUpdate?: () => void
}

export type FeedHighlightedValueChangeHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onHighlightedValueChange']>
export type FeedRequestWindowHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onRequestWindow']>
export type FeedUpdateHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onUpdate']>

export interface FeedConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<FeedState<ID>>
  /** Whether a person may ask for more items on that side now. */
  canRequest(direction: FeedDirection): boolean
  /** Puts another window in the place of the present one. A window that changes nothing makes no revision. */
  syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>>
  configure(interaction: FeedInteraction): Result<RevisionSnapshot<FeedState<ID>>>
  handleEvent(event: FeedEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createFeed<ID extends StableID>(
  options: FeedOptions<ID>,
): FacadeConnection<FeedConnection<ID>> {
  return unwrap(tryCreateFeed(options))
}

export function tryCreateFeed<ID extends StableID>(
  options: FeedOptions<ID>,
): Result<FacadeConnection<FeedConnection<ID>>> {
  return createFacadeConnection(options, (connected: FeedOptions<ID>): Result<FeedConnection<ID>> => {
    const controller = createFeedController<ID, TerminalKeyboardInput, FeedCommand<ID>>(connected, {
      toEvent: toFeedEvent,
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalFeed({ ...connected, controller: controller.value }, toFeedEvent) }
      : controller
  })
}

class TerminalFeed<ID extends StableID>
  extends TerminalControl<FeedEvent<ID>, FeedState<ID>, FeedCommand<ID>, FeedController<ID, TerminalKeyboardInput, FeedCommand<ID>>>
  implements FeedConnection<ID> {
  public canRequest(direction: FeedDirection): boolean { return this.controller.canRequest(direction) }

  public syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>> {
    return this.change(() => this.controller.syncWindow(window))
  }

  public configure(interaction: FeedInteraction): Result<RevisionSnapshot<FeedState<ID>>> {
    return this.change(() => this.controller.configure(interaction))
  }
}

function toFeedEvent({ key, altKey, ctrlKey }: TerminalKeyboardInput): Extract<FeedEvent, string> | null {
  if (altKey === true || ctrlKey === true) return null
  if (key === 'down' || key === 'page-down') return 'next'
  if (key === 'up' || key === 'page-up') return 'previous'
  return key === 'load-before' ? 'request-before' : key === 'load-after' ? 'request-after' : null
}
