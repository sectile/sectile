import type { ContentView } from '@sectile/core/data-source'
import { focusIsNowhere, lendFocus, watchFocusLoss } from './internal/focus-loss.js'
import { createLiveRegion, type LiveRegion } from './internal/live-region.js'

export { getContentView } from '@sectile/core/data-source'
export type { ContentView } from '@sectile/core/data-source'
export type { ContentState } from './data-source.js'

/** What a screen reader is told about content that is loaded. An empty text tells nothing. */
export interface AsyncContentTexts {
  /** Told once a first load has taken longer than a moment. */
  readonly loading: string
  /** Told when the content arrives after such a wait. */
  readonly loaded: string
  /** Told when there turns out to be nothing to show. */
  readonly empty: string
  /** Told when loading failed, also while earlier content stays. */
  readonly error: string
}

export const asyncContentTexts: AsyncContentTexts = Object.freeze({
  loading: 'Loading…',
  loaded: 'Loaded.',
  empty: 'Nothing to show.',
  error: 'The content could not be loaded.',
})

export interface AsyncContentOptions {
  readonly root: HTMLElement
  readonly view: ContentView
  readonly texts?: AsyncContentTexts
  /** Milliseconds a first load may take before it is told; 200 when unset. */
  readonly announceAfterMs?: number
}

/**
 * The region that shows loaded content. It tells a screen reader how loading went, beside the region so that nothing
 * inside it has to stay in place, and takes the focus of a control that leaves with the state it belongs to, such as
 * the retry button of a failure. It owns one live region, at most two timers and the listeners of the root.
 */
export interface AsyncContentConnection {
  update(view: ContentView, texts?: AsyncContentTexts): void
  disconnect(): void
}

type AsyncContentAttributes = Readonly<Record<string, string | undefined>>

/** Attributes of the region, for server rendering and hydration. */
export function getAsyncContentAttributes(view: ContentView): AsyncContentAttributes {
  return Object.freeze({
    'data-scope': 'async-content',
    'data-part': 'root',
    'data-notice': view.notice ?? undefined,
    'data-content': view.hasContent ? '' : undefined,
    'aria-busy': view.busy ? 'true' : undefined,
  })
}

const DEFAULT_ANNOUNCE_AFTER_MS = 200
/** Joins the last two states of a load that settles at once. */
const THROTTLE_MS = 100

export function createAsyncContent(options: AsyncContentOptions): AsyncContentConnection {
  return new DOMAsyncContent(options)
}

class DOMAsyncContent implements AsyncContentConnection {
  readonly #announceAfterMs: number
  readonly #region: LiveRegion
  readonly #stopWatching: () => void
  #releaseFocus = (): void => {}
  #texts: AsyncContentTexts
  #view: ContentView
  #wait: ReturnType<typeof setTimeout> | null = null
  /** Whether the wait for the content was told, so its end is worth telling too. */
  #waitTold = false
  #active = true

  public constructor({ root, view, texts = asyncContentTexts, announceAfterMs = DEFAULT_ANNOUNCE_AFTER_MS }: AsyncContentOptions) {
    if (!(Number.isFinite(announceAfterMs) && announceAfterMs >= 0)) {
      throw new TypeError('Async content announceAfterMs must be a non-negative finite number.')
    }
    this.#announceAfterMs = announceAfterMs
    this.#texts = texts
    this.#view = view
    this.#region = createLiveRegion(root, { scope: 'async-content', throttleMs: THROTTLE_MS })
    this.#stopWatching = watchFocusLoss(root, {
      place: (control) => control === root,
      lost: (isRoot, removed) => {
        if (!removed || isRoot || !root.isConnected || !focusIsNowhere(root.ownerDocument)) return
        this.#releaseFocus()
        this.#releaseFocus = lendFocus(root)
      },
    })
    // What is there from the start is read in its place.
    if (view.notice === 'loading') this.#startWait()
  }

  public update(view: ContentView, texts: AsyncContentTexts = this.#texts): void {
    if (!this.#active) return
    const previous = this.#view
    this.#view = view
    this.#texts = texts
    if (view.notice === previous.notice && view.hasContent === previous.hasContent) return
    if (view.notice === 'loading') {
      this.#region.announce('')
      this.#startWait()
      return
    }
    const waited = this.#waitTold
    this.#endWait()
    this.#region.announce(view.notice === null ? (waited && view.hasContent ? texts.loaded : '') : texts[view.notice])
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#endWait()
    this.#stopWatching()
    this.#releaseFocus()
    this.#region.dispose()
  }

  #startWait(): void {
    this.#endWait()
    this.#wait = setTimeout(() => {
      this.#wait = null
      this.#waitTold = true
      this.#region.announce(this.#texts.loading)
    }, this.#announceAfterMs)
  }

  #endWait(): void {
    if (this.#wait !== null) clearTimeout(this.#wait)
    this.#wait = null
    this.#waitTold = false
  }
}
