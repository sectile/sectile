import type { Result, StableID } from '@sectile/core'
import {
  applyFeedEvent,
  synchronizeFeedWindow,
  tryCreateFeedState,
  type FeedCommand,
  type FeedDirection,
  type FeedEvent,
  type FeedState,
} from '@sectile/core/feed'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'
import { findDelegatedIdentity } from './identity/delegated-event.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { readAxisAlignedScale } from './internal/viewport.js'

export type { FeedDirection } from '@sectile/core/feed'

export interface FeedOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement
  readonly items: readonly ID[]
  readonly revision?: number
  readonly start?: number
  readonly total?: number | null
  readonly defaultHighlightedValue?: ID | null
  readonly disabled?: boolean
  readonly label?: string
  readonly setSize?: number
  readonly getPosition?: (id: ID) => number
  /**
   * Scroll owner kept in place after an accepted earlier window. Omitted, it is the anchor
   * item's nearest scrolling ancestor or the page; `null` turns compensation off.
   */
  readonly scrollport?: HTMLElement | null
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onRequestWindow?: (
    direction: FeedDirection,
    anchor: ID | null,
    revision: number,
    requestGeneration: number,
  ) => void
  readonly onUpdate?: () => void
}

export type FeedPositionResolver<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['getPosition']>
export type FeedHighlightedValueChangeHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onHighlightedValueChange']>
export type FeedRequestWindowHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onRequestWindow']>
export type FeedUpdateHandler<ID extends StableID = StableID> =
  NonNullable<FeedOptions<ID>['onUpdate']>

export interface FeedWindow<ID extends StableID = StableID> {
  readonly items: readonly ID[]
  readonly revision: number
  readonly requestGeneration?: number
  readonly start?: number
  readonly total?: number | null
  readonly highlightedValue?: ID | null
}

export interface FeedRootAttributesOptions {
  readonly label?: string
  readonly disabled?: boolean
}

export interface FeedItemAttributesOptions {
  /** Whether the article is the current article, which is the feed's only Tab stop. */
  readonly current: boolean
  readonly setSize?: number
  /** The one-based position resolved for the article. */
  readonly position?: number
}

type FeedAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the feed connection projects on its root, for server rendering and hydration. */
export function getFeedRootAttributes(options: FeedRootAttributesOptions = {}): FeedAttributeRecord {
  return Object.freeze({
    role: 'feed', ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}

/** Accessibility attributes the feed connection projects on one article, for server rendering and hydration. */
export function getFeedItemAttributes(options: FeedItemAttributesOptions): FeedAttributeRecord {
  return Object.freeze({
    role: 'article',
    ...(options.setSize === undefined ? {} : { 'aria-setsize': String(options.setSize) }),
    ...(options.position === undefined ? {} : { 'aria-posinset': String(options.position) }),
    tabindex: options.current ? 0 : -1,
  })
}

export interface FeedConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<FeedState<ID>>
  syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>>
  /** Apply pending compensation after the accepted items have been rendered. */
  restoreScrollAnchor(): void
  setItemAttributes(element: HTMLElement, id: ID): void
  handleEvent(event: FeedEvent<ID>): boolean
  focusCurrent(): void
  disconnect(): void
}

export function createFeed<ID extends StableID>(
  options: FeedOptions<ID>,
): FacadeConnection<FeedConnection<ID>> {
  return unwrap(tryCreateFeed(options))
}

export function tryCreateFeed<ID extends StableID>(
  options: FeedOptions<ID>,
): Result<FacadeConnection<FeedConnection<ID>>> {
  return createFacadeConnection(options, tryCreateFeedConnection)
}

function tryCreateFeedConnection<ID extends StableID>(
  options: FeedOptions<ID>,
): Result<FeedConnection<ID>> {
  const items = tryCreateSequence(options.items)
  if (!items.ok) return items
  const model = { value: items.value }
  const runtime = createSemanticController<FeedState<ID>, FeedEvent<ID>, FeedCommand<ID>, FeedCommand<ID>>({
    initial: tryCreateFeedState(
      items.value,
      options.defaultHighlightedValue === undefined ? items.value.at(0) : options.defaultHighlightedValue,
      options.revision ?? 0,
      null,
      { start: options.start ?? 0, total: options.total ?? options.setSize ?? null },
    ),
    reducer: (state, event) => applyFeedEvent(model.value, state, event),
    notify: (previous, proposed) => {
      if (previous.cursor.current !== proposed.cursor.current) {
        options.onHighlightedValueChange?.(proposed.cursor.current)
      }
    },
    toEffect: (command) => command,
    interaction: options,
  })
  return runtime.ok
    ? { ok: true, value: new DOMFeed(options, model, runtime.value) }
    : runtime
}

class DOMFeed<ID extends StableID> implements FeedConnection<ID> {
  readonly #options: FeedOptions<ID>
  readonly #model: { value: Sequence<ID> }
  readonly #runtime: SemanticController<FeedState<ID>, FeedEvent<ID>, FeedCommand<ID>>
  readonly #elements = new Map<ID, HTMLElement>()
  readonly #owners = new WeakMap<HTMLElement, ID>()
  readonly #listeners = new ConnectionListeners()
  #active = true
  #earlierRequest: { readonly id: ID; readonly generation: number; readonly scrollport: HTMLElement } | undefined
  #scrollAnchor: { readonly id: ID; readonly scrollTop: number; readonly offset: number; readonly scrollport: HTMLElement } | undefined
  #pendingFocus: boolean | undefined

  public constructor(
    options: FeedOptions<ID>,
    model: { value: Sequence<ID> },
    runtime: SemanticController<FeedState<ID>, FeedEvent<ID>, FeedCommand<ID>>,
  ) {
    this.#options = options
    this.#model = model
    this.#runtime = runtime
    this.#listeners.add(options.root, 'keydown', (event) => {
      const semantic = event.key === 'ArrowDown' || event.key === 'PageDown'
        ? 'next'
        : event.key === 'ArrowUp' || event.key === 'PageUp' ? 'previous' : null
      if (semantic !== null) {
        this.handleEvent(semantic)
        event.preventDefault()
      }
    })
    this.#listeners.add(options.root, 'click', (event) => {
      const id = findDelegatedIdentity(event.target, options.root, this.#owners)
      if (id !== null) this.handleEvent({ type: 'focus', id })
    })
    options.root.setAttribute('role', String(getFeedRootAttributes()['role']))
    setInteractionAttributes(options.root, options)
  }

  public getSnapshot(): RevisionSnapshot<FeedState<ID>> {
    return this.#runtime.getSnapshot()
  }

  public syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>> {
    const items = tryCreateSequence(window.items)
    if (!items.ok) return items
    const state = synchronizeFeedWindow(items.value, this.getSnapshot().state, {
      revision: window.revision,
      ...(window.requestGeneration === undefined ? {} : { requestGeneration: window.requestGeneration }),
      ...(window.start === undefined ? {} : { start: window.start }),
      ...(window.total === undefined ? {} : { total: window.total }),
      current: window.highlightedValue === undefined
        ? resolveCurrent(items.value, this.getSnapshot().state.cursor.current)
        : window.highlightedValue,
    })
    if (!state.ok) return state
    this.#scrollAnchor = undefined
    const request = this.#earlierRequest
    if (request !== undefined && state.value.pending === null) {
      const scrollport = request.scrollport
      this.#earlierRequest = undefined
      const item = this.#elements.get(request.id)
      const previousIndex = this.#model.value.indexOf(request.id)
      const nextIndex = items.value.indexOf(request.id)
      if (item !== undefined && scrollport.contains(item)
        && window.requestGeneration === request.generation && previousIndex !== null && nextIndex !== null && nextIndex > previousIndex) {
        this.#scrollAnchor = {
          id: request.id,
          offset: item.getBoundingClientRect().top - scrollport.getBoundingClientRect().top,
          scrollTop: scrollport.scrollTop,
          scrollport,
        }
      }
    }
    this.#model.value = items.value
    for (const [id, element] of this.#elements) {
      if (items.value.contains(id)) continue
      this.#elements.delete(id)
      if (this.#owners.get(element) === id) this.#owners.delete(element)
    }
    const result = this.#runtime.replace(state)
    if (result.ok) {
      this.#refresh()
      const preserveScroll = this.#scrollAnchor !== undefined
      this.#options.onUpdate?.()
      this.#queueFocus(preserveScroll)
    }
    return result
  }

  public restoreScrollAnchor(): void {
    const anchor = this.#scrollAnchor
    this.#scrollAnchor = undefined
    if (!this.#active || anchor === undefined) return
    const scrollport = anchor.scrollport
    const item = this.#elements.get(anchor.id)
    if (item === undefined || !scrollport.contains(item)) return
    const offset = item.getBoundingClientRect().top - scrollport.getBoundingClientRect().top
    // The native anchor, or the application, may already have adjusted the scrollport.
    if (scrollport.scrollTop === anchor.scrollTop && offset !== anchor.offset) {
      const delta = (offset - anchor.offset) / readAxisAlignedScale(scrollport).y
      scrollport.scrollTop = anchor.scrollTop + delta
    }
  }

  public setItemAttributes(element: HTMLElement, id: ID): void {
    if (!this.#model.value.contains(id)) return
    const previous = this.#elements.get(id)
    if (previous !== undefined && previous !== element && this.#owners.get(previous) === id) this.#owners.delete(previous)
    this.#elements.set(id, element)
    this.#owners.set(element, id)
    this.#refresh()
  }

  /** The authored scrollport, or the anchor's nearest scrolling ancestor; `null` opts out. */
  #scrollportFor(anchor: ID): HTMLElement | null {
    const authored = this.#options.scrollport
    if (authored !== undefined) return authored
    const item = this.#elements.get(anchor), view = item?.ownerDocument?.defaultView
    if (item === undefined || !view) return null
    for (let parent = item.parentElement; parent !== null; parent = parent.parentElement) {
      if (/^(auto|scroll|overlay)$/u.test(view.getComputedStyle(parent).overflowY)) return parent
    }
    const page = item.ownerDocument.scrollingElement
    return page instanceof view.HTMLElement ? page : null
  }

  public handleEvent(event: FeedEvent<ID>): boolean {
    const result = this.#runtime.handle(event)
    if (result.ok) {
      for (const command of result.commands) {
        if (command.type === 'request-window') {
          const scrollport = command.direction === 'before' && command.anchor !== null ? this.#scrollportFor(command.anchor) : null
          this.#earlierRequest = scrollport !== null && command.anchor !== null
            ? { id: command.anchor, generation: command.requestGeneration, scrollport } : undefined
          this.#options.onRequestWindow?.(
            command.direction,
            command.anchor,
            command.revision,
            command.requestGeneration,
          )
        } else {
          this.#elements.get(command.id)?.focus()
        }
      }
      this.#refresh()
    }
    this.#options.onUpdate?.()
    this.focusCurrent()
    return result.ok
  }

  public focusCurrent(): void {
    this.#queueFocus(this.#scrollAnchor !== undefined)
  }

  #queueFocus(preventScroll: boolean): void {
    if (!this.#active) return
    if (this.#pendingFocus !== undefined) {
      // A window accepted during the same update also owns the queued focus.
      this.#pendingFocus ||= preventScroll
      return
    }
    this.#pendingFocus = preventScroll
    queueMicrotask(() => {
      const preserveScroll = this.#pendingFocus
      this.#pendingFocus = undefined
      if (preserveScroll === undefined) return
      const current = this.getSnapshot().state.cursor.current
      if (current === null) this.#options.root.focus({ preventScroll: preserveScroll })
      else this.#elements.get(current)?.focus({ preventScroll: preserveScroll })
    })
  }

  public disconnect(): void {
    this.#active = false
    this.#earlierRequest = undefined
    this.#scrollAnchor = undefined
    this.#pendingFocus = undefined
    this.#listeners.remove()
    this.#elements.clear()
  }

  #refresh(): void {
    const current = this.getSnapshot().state.cursor.current
    if (this.#options.label !== undefined) {
      this.#options.root.setAttribute('aria-label', this.#options.label)
    }
    const setSize = this.#options.setSize
    for (const [id, element] of this.#elements) {
      const position = this.#options.getPosition?.(id)
      const attributes = getFeedItemAttributes({
        current: id === current,
        ...(setSize === undefined ? {} : { setSize }),
        ...(position === undefined ? {} : { position }),
      })
      for (const name of ['role', 'aria-setsize', 'aria-posinset'] as const) {
        const value = attributes[name]; if (value !== undefined) element.setAttribute(name, String(value))
      }
      element.tabIndex = attributes['tabindex'] as number
    }
  }
}

function resolveCurrent<ID extends StableID>(items: Sequence<ID>, current: ID | null): ID | null {
  return current !== null && items.contains(current) ? current : items.at(0)
}
