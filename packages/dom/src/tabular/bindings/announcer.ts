import { createLiveRegion } from '../../internal/live-region.js'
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

/** The live region of a table or grid, in the words its host gives for each event. */
export function createLoadAnnouncer(root: HTMLElement, options: TabularDOMLiveRegionOptions): TabularLoadAnnouncer {
  const throttle = options.throttleMs ?? DEFAULT_THROTTLE_MS
  if (!(Number.isFinite(throttle) && throttle >= 0)) throw new TypeError('Tabular liveRegion throttleMs must be a non-negative finite number.')
  const region = createLiveRegion(root, { scope: 'tabular', throttleMs: throttle })
  const queue = (text: string | null | undefined): void => {
    if (text !== null && text !== undefined) region.announce(text)
  }
  return {
    announce: (announcement) => queue(options.message(announcement)),
    announceSelection: (announcement) => queue(options.selectionChanged?.(announcement)),
    announceColumnMove: (announcement) => queue(options.columnMoved?.(announcement)),
    announceCommitFailure: (announcement) => queue(options.commitFailed?.(announcement)),
    announceEditReverted: (announcement) => queue(options.editReverted?.(announcement)),
    dispose: () => region.dispose(),
  }
}
