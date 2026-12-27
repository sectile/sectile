import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createFeedController as createCoreFeedController,
  type FeedCommand,
  type FeedController as CoreFeedController,
  type FeedControllerOptions,
  type FeedDirection,
  type FeedEvent,
  type FeedInteraction,
  type FeedState,
  type FeedWindow,
} from '@sectile/core/feed'
import { sameStableIDOrder } from '@sectile/core/identity'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Sequence } from '@sectile/core/sequence'
import { DOMCompositeHost, type HostAttributes } from './composite/composite-host.js'
import { unsupportedKey, type KeyboardInput } from './interaction/keyboard.js'
import { readAxisAlignedScale } from './internal/viewport.js'

export type { FeedControllerOptions, FeedDirection, FeedWindow, FeedWindowRequest } from '@sectile/core/feed'

export interface FeedController<ID extends StableID = StableID>
  extends CoreFeedController<ID, KeyboardInput, FeedCommand<ID>> {}

/** How the articles of a feed stand on the page. */
export interface FeedPresentation<ID extends StableID = StableID> {
  readonly label?: string | undefined
  /** The number of items that assistive technology hears in the place of the total. */
  readonly setSize?: number | undefined
  /** The one-based position that assistive technology hears in the place of the one in the window. */
  readonly getPosition?: ((id: ID) => number) | undefined
  /**
   * Scroll owner kept in place after an accepted earlier window. Omitted, it is the nearest scrolling ancestor of the
   * article that is kept in place, or the page; `null` turns compensation off.
   */
  readonly scrollport?: HTMLElement | null | undefined
}

/** What an application can change while the feed is in use. What it leaves out takes its default. */
export interface FeedConfiguration<ID extends StableID = StableID> extends FeedPresentation<ID>, FeedInteraction {}

export interface FeedConnectionOptions<ID extends StableID = StableID> extends FeedPresentation<ID> {
  readonly controller: FeedController<ID>
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

export type FeedOptions<ID extends StableID = StableID> =
  & FeedControllerOptions<ID>
  & Omit<FeedConnectionOptions<ID>, 'controller'>

export type FeedPositionResolver<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['getPosition']>
export type FeedHighlightedValueChangeHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onHighlightedValueChange']>
export type FeedRequestWindowHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onRequestWindow']>
export type FeedUpdateHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onUpdate']>

export interface FeedRootAttributesOptions {
  readonly label?: string
  readonly disabled?: boolean
  /** Whether items were asked for and have not come yet. */
  readonly busy?: boolean
  /** Whether there is a current article that can receive focus; otherwise the root is the Tab entry. */
  readonly currentAvailable: boolean
}

export interface FeedItemAttributesOptions {
  /** Whether the article is the current article, which is the feed's only Tab stop. */
  readonly current: boolean
  /** The number of items in the whole feed, or null while it is not known. */
  readonly setSize?: number | null
  /** The one-based position resolved for the article. */
  readonly position?: number
}

/** Accessibility attributes the feed connection projects on its root, for server rendering and hydration. */
export function getFeedRootAttributes(options: FeedRootAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'feed', 'aria-label': options.label,
    'aria-busy': options.busy === true ? 'true' : undefined,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    tabindex: options.disabled !== true && !options.currentAvailable ? 0 : -1,
  })
}

/** Accessibility attributes the feed connection projects on one article, for server rendering and hydration. */
export function getFeedItemAttributes(options: FeedItemAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'article',
    'aria-setsize': options.setSize === undefined ? undefined : String(options.setSize ?? -1),
    'aria-posinset': options.position === undefined ? undefined : String(options.position),
    tabindex: options.current ? 0 : -1,
  })
}

export interface FeedConnection<ID extends StableID = StableID> {
  readonly items: Sequence<ID>
  getSnapshot(): RevisionSnapshot<FeedState<ID>>
  /** Whether a person may ask for more items on that side now. */
  canRequest(direction: FeedDirection): boolean
  /** Puts another window in the place of the present one. A window that changes nothing makes no revision. */
  syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>>
  /** Changes how the feed stands on the page. The items, the person's place and a pending request stay. */
  configure(configuration: FeedConfiguration<ID>): Result<RevisionSnapshot<FeedState<ID>>>
  /** Apply pending compensation after the accepted items have been rendered. */
  restoreScrollAnchor(): void
  /** Gives an item its article. The feed writes the article again whenever its place changes. */
  setItemAttributes(element: HTMLElement, id: ID): void
  /** Lets go of an item whose article leaves the page. */
  releaseItem(element: HTMLElement, id: ID): void
  handleEvent(event: FeedEvent<ID>): boolean
  /** Whether the feed used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

export function createFeedController<ID extends StableID>(
  options: FeedControllerOptions<ID>,
): Result<FeedController<ID>> {
  return createCoreFeedController(options, {
    toEvent: (input) => toFeedEvent(input),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
}

/** Connects a feed to its elements. */
export function connectFeed<ID extends StableID>(options: FeedConnectionOptions<ID>): FeedConnection<ID> {
  return new DOMFeed(options)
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
    const controller = createFeedController(connected)
    return controller.ok ? { ok: true, value: connectFeed({ ...connected, controller: controller.value }) } : controller
  })
}

function toFeedEvent(input: KeyboardInput): 'next' | 'previous' | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  if (input.key === 'ArrowDown' || input.key === 'PageDown') return 'next'
  return input.key === 'ArrowUp' || input.key === 'PageUp' ? 'previous' : null
}

/** An article that a person saw before earlier ones came, with its place at that time. */
interface ScrollAnchor {
  readonly element: HTMLElement
  readonly scrollport: HTMLElement
  readonly scrollTop: number
  readonly offset: number
}

class DOMFeed<ID extends StableID> implements FeedConnection<ID> {
  readonly #controller: FeedController<ID>
  readonly #host: DOMCompositeHost<ID, FeedState<ID>, FeedEvent<ID>, FeedCommand<ID>, FeedInteraction, FeedWindow<ID>>
  #presentation: FeedPresentation<ID>
  #shown: Sequence<ID>
  #scrollAnchor: ScrollAnchor | undefined

  public constructor({ controller, root, onUpdate, ...presentation }: FeedConnectionOptions<ID>) {
    this.#controller = controller
    this.#presentation = presentation
    this.#shown = controller.items
    const { available, configure, follow, getInteraction, getSnapshot, handleEvent, syncWindow } = controller
    this.#host = new DOMCompositeHost({
      root,
      controller: { available, configure, follow, getInteraction, getSnapshot, handleEvent, syncControlledValues: syncWindow },
      rootAttributes: () => getFeedRootAttributes({
        busy: getSnapshot().state.pending !== null, disabled: getInteraction().disabled, currentAvailable: false,
      }),
      itemAttributes: (id, state) => {
        const index = controller.items.indexOf(id), { getPosition, setSize = state.total } = this.#presentation
        return index === null ? null : getFeedItemAttributes({
          current: false, setSize, position: getPosition?.(id) ?? state.start + index + 1,
        })
      },
      changed: (previous, state) => {
        const { items } = controller
        const placed = items === this.#shown && previous.start === state.start && previous.total === state.total
        this.#shown = items
        return placed && previous.pending === state.pending ? [] : null
      },
      toEvent: toFeedEvent,
      press: (id) => ({ type: 'focus', id }),
      enter: (id) => ({ type: 'focus', id }),
      start: 'next',
      moves: ({ type }) => type === 'focus',
      onUpdate,
    })
    this.#host.setLabel(presentation.label)
  }

  public get items(): Sequence<ID> { return this.#controller.items }
  public getSnapshot(): RevisionSnapshot<FeedState<ID>> { return this.#controller.getSnapshot() }
  public canRequest(direction: FeedDirection): boolean { return this.#host.active && this.#controller.canRequest(direction) }

  public syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>> {
    const before = this.#scrollAnchor
    // The application may render the new items as soon as it hears of them. An update that brings none, as one that only
    // says where the person is, leaves the ones that still have to show.
    if (!sameStableIDOrder(this.#controller.items.ids, window.items)) this.#scrollAnchor = this.#measureAnchor(window.items)
    const result = this.#host.syncControlledValues(window)
    if (!result.ok) this.#scrollAnchor = before
    return result
  }

  public configure({ disabled = false, ...presentation }: FeedConfiguration<ID>): Result<RevisionSnapshot<FeedState<ID>>> {
    this.#presentation = presentation
    this.#host.setLabel(presentation.label)
    if (disabled !== this.#controller.getInteraction().disabled) return this.#host.configure({ disabled })
    this.#host.project()
    return { ok: true, value: this.getSnapshot() }
  }

  public restoreScrollAnchor(): void {
    const anchor = this.#scrollAnchor
    this.#scrollAnchor = undefined
    if (!this.#host.active || anchor === undefined) return
    const { element, scrollport } = anchor
    if (!scrollport.contains(element)) return
    const offset = element.getBoundingClientRect().top - scrollport.getBoundingClientRect().top
    // The native anchor, or the application, may already have adjusted the scrollport.
    if (scrollport.scrollTop === anchor.scrollTop && offset !== anchor.offset) {
      const delta = (offset - anchor.offset) / readAxisAlignedScale(scrollport).y
      scrollport.scrollTop = anchor.scrollTop + delta
    }
  }

  public setItemAttributes(element: HTMLElement, id: ID): void { this.#host.setItem(element, id) }
  public releaseItem(element: HTMLElement, id: ID): void { this.#host.releaseItem(id, element) }
  public handleEvent(event: FeedEvent<ID>): boolean { return this.#host.handleEvent(event) }
  public handleKeyboardEvent(event: KeyboardEvent): boolean { return this.#host.handleKeyboardEvent(event) }
  public focusCurrent(options?: FocusOptions): void { this.#host.focusCurrent(options) }

  public disconnect(): void {
    this.#scrollAnchor = undefined
    this.#host.disconnect()
  }

  /** The article to keep in place when earlier items come: the current one, or else the first that is shown now. */
  #measureAnchor(next: readonly ID[]): ScrollAnchor | undefined {
    const { items } = this.#controller, { cursor, pending } = this.getSnapshot().state
    if (pending !== 'before') return undefined
    for (const id of [cursor.current, items.at(0)]) {
      const element = id === null ? undefined : this.#host.itemElement(id)
      if (id === null || element === undefined || next.indexOf(id) <= (items.indexOf(id) ?? 0)) continue
      const scrollport = this.#scrollportOf(element)
      return scrollport?.contains(element) !== true ? undefined : {
        element,
        scrollport,
        scrollTop: scrollport.scrollTop,
        offset: element.getBoundingClientRect().top - scrollport.getBoundingClientRect().top,
      }
    }
    return undefined
  }

  /** The authored scrollport, or the article's nearest scrolling ancestor; `null` opts out. */
  #scrollportOf(element: HTMLElement): HTMLElement | null {
    const authored = this.#presentation.scrollport, view = element.ownerDocument?.defaultView
    if (authored !== undefined || !view) return authored ?? null
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      if (/^(auto|scroll|overlay)$/u.test(view.getComputedStyle(parent).overflowY)) return parent
    }
    const page = element.ownerDocument.scrollingElement
    return page instanceof view.HTMLElement ? page : null
  }
}
