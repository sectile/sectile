import type {
  TabularDOMColumnMoveAnnouncement,
  TabularDOMCommitFailureAnnouncement,
  TabularDOMEditRevertAnnouncement,
  TabularDOMLiveRegionOptions,
  TabularDOMLoadAnnouncement,
  TabularDOMSelectionAnnouncement,
} from '../tabular.contracts.js'

const DEFAULT_THROTTLE_MS = 500

export interface TabularLoadAnnouncer {
  announce(announcement: TabularDOMLoadAnnouncement): void
  announceSelection(announcement: TabularDOMSelectionAnnouncement): void
  announceColumnMove(announcement: TabularDOMColumnMoveAnnouncement): void
  announceCommitFailure(announcement: TabularDOMCommitFailureAnnouncement): void
  announceEditReverted(announcement: TabularDOMEditRevertAnnouncement): void
  dispose(): void
}

/**
 * One polite live region after the root. Messages are coalesced by a trailing throttle, so a burst of
 * settlements is read once, as its last message. The connection owns the region and at most one timer;
 * disposal removes both and a late timer does nothing.
 */
export function createLoadAnnouncer(root: HTMLElement, options: TabularDOMLiveRegionOptions): TabularLoadAnnouncer {
  const throttle = options.throttleMs ?? DEFAULT_THROTTLE_MS
  if (!(Number.isFinite(throttle) && throttle >= 0)) throw new TypeError('Tabular liveRegion throttleMs must be a non-negative finite number.')
  let region: HTMLElement | null = null
  let pending: string | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0

  // A region must exist before its text changes to be read, so it is created at connection and, if the
  // root was detached then, on the first announcement that finds it attached.
  const ensure = (): HTMLElement | null => {
    if (region !== null) return region
    if (root.parentNode === null) return null
    const element = root.ownerDocument.createElement('div')
    element.setAttribute('role', 'status')
    element.setAttribute('aria-live', 'polite')
    element.setAttribute('aria-atomic', 'true')
    element.setAttribute('data-scope', root.getAttribute('data-scope') ?? 'tabular')
    element.setAttribute('data-part', 'live-region')
    const style = element.style
    style.position = 'absolute'
    style.width = '1px'
    style.height = '1px'
    style.padding = '0'
    style.margin = '-1px'
    style.overflow = 'hidden'
    style.clipPath = 'inset(50%)'
    style.whiteSpace = 'nowrap'
    root.after(element)
    region = element
    return element
  }
  const flush = (owner: number): void => {
    timer = null
    if (owner !== generation || pending === null) return
    const text = pending
    pending = null
    const target = ensure()
    if (target !== null) target.textContent = text
  }
  const queue = (text: string | null | undefined): void => {
    if (text === null || text === undefined) return
    ensure()
    pending = text
    if (timer === null) {
      const owner = generation
      timer = setTimeout(() => flush(owner), throttle)
    }
  }
  ensure()
  return {
    announce: (announcement) => queue(options.message(announcement)),
    announceSelection: (announcement) => queue(options.selectionChanged?.(announcement)),
    announceColumnMove: (announcement) => queue(options.columnMoved?.(announcement)),
    announceCommitFailure: (announcement) => queue(options.commitFailed?.(announcement)),
    announceEditReverted: (announcement) => queue(options.editReverted?.(announcement)),
    dispose() {
      generation++
      if (timer !== null) clearTimeout(timer)
      timer = null
      pending = null
      region?.remove()
      region = null
    },
  }
}
