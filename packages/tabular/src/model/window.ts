import { countLeaves, leadingContextCount } from './access.js'
import { fail, ok, visibleRowIndexOf } from '../foundation.js'
import type {
  TabularAccessRange,
  TabularCount,
  TabularLimits,
  TabularProjectedRow,
  TabularResolvedRow,
  TabularResult,
  TabularRowGap,
  TabularRowID,
  TabularState,
  TabularView,
  TabularWindowBlock,
} from '../tabular.contracts.js'

const projected = new WeakMap<TabularView, readonly TabularProjectedRow[]>()

/**
 * The first run of rows between `start` and `end` that no block holds, or null when the blocks hold them all. A source
 * may answer with fewer rows than it was asked for, so what follows them is a run of its own. Cost: O(log B + blocks between).
 */
function missingRun(blocks: readonly TabularWindowBlock[], start: number, end: number): { readonly start: number; readonly count: number } | null {
  let low = 0
  let high = blocks.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (blocks[middle]!.start + blocks[middle]!.count <= start) low = middle + 1
    else high = middle
  }
  let from = start
  for (; low < blocks.length && blocks[low]!.start <= from; low += 1) from = blocks[low]!.start + blocks[low]!.count
  return from >= end ? null : { start: from, count: Math.min(end, blocks[low]?.start ?? end) - from }
}

/** Whether the accepted view still describes the scope a request would ask in, so its blocks may be kept. */
export function windowBlocksAreCurrent(state: TabularState): TabularView | null {
  const accepted = state.acceptedViewState
  if (accepted.kind !== 'current') return null
  const view = accepted.view
  return view.windowBlocks !== null
    && view.sourceGeneration === state.sourceGeneration
    && view.queryRevision === state.queryRevision
    && view.expansionRevision === state.expansionRevision
    ? view
    : null
}

/**
 * Whether the accepted grouped window already holds the viewport: it is current for the state's
 * source generation, query revision and expansion revision, and its access range covers the
 * viewport. Without this a grouped window would ask for its own viewport again after every response.
 * Time and allocation: O(1).
 */
function groupedWindowHolds(state: TabularState, start: number, size: number): boolean {
  const accepted = state.acceptedViewState
  if (accepted.kind !== 'current') return false
  const view = accepted.view
  const held = view.access
  return held.kind === 'window'
    && view.sourceGeneration === state.sourceGeneration
    && view.queryRevision === state.queryRevision
    && view.expansionRevision === state.expansionRevision
    && held.start <= start
    && held.start + held.count >= start + size
}

/**
 * The next window request. Grouped windows ask for exactly the viewport and replace the view, and
 * ask for nothing when the accepted view already covers it. Flat windows ask for one missing aligned
 * block at a time, the first missing block of the viewport (the last when the pending Core request
 * moves `before`), and ask for nothing when every block of the viewport is retained. Of a block that
 * came short, the rows that follow it are asked for. Time: O(B log B) over viewport blocks, no
 * allocation beyond the request.
 */
export function planTabularWindowRequest(
  state: TabularState,
  details: { readonly blockSize: number; readonly refresh: boolean; readonly limits: Pick<TabularLimits, 'maxRetainedWindowRows' | 'maxRows'> },
): TabularResult<{ readonly access: TabularAccessRange; readonly append: boolean } | null> {
  const access = state.accessState
  if (access.kind !== 'window') return fail('transition-rejection', 'invalid-controlled-shape', 'Window planning requires window access.')
  const { start, size, total, pending } = access.window
  const extras = {
    ...(pending === null ? {} : { direction: pending.direction }),
    ...(pending === null || pending.anchor === null ? {} : { anchorRowID: pending.anchor }),
  }
  if (state.query.groups.length > 0) {
    if (!details.refresh && groupedWindowHolds(state, start, size)) return ok(null)
    if (size > details.limits.maxRows) {
      return fail('resource-rejection', 'row-ceiling-exceeded', 'The window viewport needs more rows than one answer may hold.', { actual: size, ceiling: details.limits.maxRows })
    }
    return ok(Object.freeze({ access: Object.freeze({ kind: 'window' as const, start, count: size, ...extras }), append: false }))
  }
  const blockSize = details.blockSize
  const current = details.refresh ? null : windowBlocksAreCurrent(state)
  // A total is trusted only next to a view it was synchronized from; a first or refreshed request
  // has no retained block to bound it, so it asks for the viewport's own blocks.
  const knownTotal = current === null ? null : total
  if (knownTotal === 0) return ok(null)
  const lastBlock = knownTotal === null ? Number.MAX_SAFE_INTEGER : Math.floor((knownTotal - 1) / blockSize)
  const end = windowEnd(start, size)
  const last = Math.min(Math.floor((end - 1) / blockSize), lastBlock)
  const first = Math.min(Math.floor(start / blockSize), last)
  if ((last - first + 1) * blockSize > details.limits.maxRetainedWindowRows) {
    return fail('resource-rejection', 'row-ceiling-exceeded', 'The window viewport needs more rows than the retained window ceiling.', {
      actual: (last - first + 1) * blockSize,
      ceiling: details.limits.maxRetainedWindowRows,
    })
  }
  const retained = current?.windowBlocks ?? []
  const backward = pending?.direction === 'before'
  for (let step = 0; step <= last - first; step += 1) {
    const blockStart = (backward ? last - step : first + step) * blockSize
    const run = missingRun(retained, blockStart, Math.min(blockStart + blockSize, knownTotal ?? Number.MAX_SAFE_INTEGER))
    if (run !== null) return ok(Object.freeze({ access: Object.freeze({ kind: 'window' as const, ...run, ...extras }), append: current !== null }))
  }
  return ok(null)
}

// A viewport of no rows still stands on the row at `start`: the planner asks for its block and the merge keeps it.
function windowEnd(start: number, size: number): number {
  return Math.max(start + size, start + 1)
}

function blockDistance(block: TabularWindowBlock, viewportStart: number, viewportEnd: number): number {
  const end = block.start + block.count
  if (end <= viewportStart) return viewportStart - end + 1
  if (block.start >= viewportEnd) return block.start - viewportEnd + 1
  return 0
}

/**
 * Merges one accepted window block into the retained blocks and evicts the blocks farthest from the
 * viewport while more than `maxRetainedWindowRows` rows remain, sparing blocks of `keep` rows (not
 * counted). `current` is the accepted view when the request appended, null when it replaced the view. A removed row that is retained, or a block
 * that repeats a retained row, drops every other block, because positions shifted. The rest of a block that came short
 * is refused for it with `duplicate-identity`, as is a row repeated inside the incoming block: such a source does not
 * count its rows by position, and asking again would not end. Time and allocation: O(retained rows) per
 * accepted block, bounded by `maxRetainedWindowRows`; eviction adds O(B) per evicted block.
 */
export function mergeTabularWindowBlock(
  current: TabularView | null,
  incoming: TabularView,
  removedRowIDs: readonly TabularRowID[],
  details: { readonly blockSize: number; readonly viewportStart: number; readonly viewportSize: number; readonly maxRetainedWindowRows: number; readonly keep: readonly (TabularRowID | null)[] | undefined },
): TabularResult<{ readonly view: TabularView; readonly indexes: ReadonlyMap<TabularRowID, number> }> {
  const access = incoming.access
  if (access.kind !== 'window') return fail('transition-rejection', 'response-envelope-mismatch', 'Window merging requires window access.')
  const incomingBlock: TabularWindowBlock = Object.freeze({ start: access.start, count: incoming.rows.length })
  let retained: readonly TabularWindowBlock[] = current?.windowBlocks ?? []
  if (current !== null && removedRowIDs.length > 0) {
    const removed = new Set<TabularRowID>(removedRowIDs)
    if (current.rows.some((row) => removed.has(row.id))) retained = []
  }
  const kept: { readonly block: TabularWindowBlock; readonly offset: number }[] = []
  const former = current?.visibleRowCount.kind === 'known' ? current.visibleRowCount.value : null
  const total = incoming.visibleRowCount.kind === 'known' ? incoming.visibleRowCount.value : settleWindowTotal(former, access, incomingBlock.count, {
    hasNext: incoming.pageInfo?.hasNextPage,
    follows: retained.some((block) => block.start + block.count === access.start),
  })
  // Rows past the end that the answer tells or shows are gone.
  let offset = 0
  for (const block of retained) {
    const end = block.start + block.count
    if ((total === null || end <= total) && (end <= incomingBlock.start || block.start >= incomingBlock.start + incomingBlock.count)) {
      kept.push({ block, offset })
    }
    offset += block.count
  }
  // A retained row the block repeats means the source shifted since that block loaded, which is
  // not an invalid response: every retained position is stale, so only the incoming block stays.
  if (current !== null && kept.length > 0 && incoming.rows.length > 0) {
    const incomingIDs = new Set<TabularRowID>()
    for (const row of incoming.rows) incomingIDs.add(row.id)
    shifted: for (const entry of kept) {
      for (let index = 0; index < entry.block.count; index += 1) {
        const { id } = current.rows[entry.offset + index]!
        if (!incomingIDs.has(id)) continue
        if (access.start % details.blockSize !== 0) {
          return fail('transition-rejection', 'duplicate-identity', 'The rows after a short window block repeat a row before them. Reload the window.', { rowID: id })
        }
        kept.length = 0
        break shifted
      }
    }
  }
  let rowCount = incomingBlock.count
  for (const entry of kept) rowCount += entry.block.count
  const incomingEntry = { block: incomingBlock, offset: -1 }
  if (incomingBlock.count > 0) kept.push(incomingEntry)
  kept.sort((left, right) => left.block.start - right.block.start)
  // A block that holds a `keep` row (a grid's cursor or edit row) is never evicted, since dropping it would hand the
  // cursor to another row, and its rows do not count against the ceiling: the other blocks keep the room they had.
  let pinned: Set<TabularWindowBlock> | null = null
  if (current !== null && details.keep !== undefined) {
    const indexes = visibleRowIndexOf(current).indexes
    for (const rowID of details.keep) {
      const position = rowID === null ? undefined : indexes.get(rowID)
      if (position === undefined) continue
      for (const entry of kept) if (entry !== incomingEntry && position >= entry.offset && position < entry.offset + entry.block.count) (pinned ??= new Set()).add(entry.block)
    }
    if (pinned !== null) for (const block of pinned) rowCount -= block.count
  }
  const viewportEnd = windowEnd(details.viewportStart, details.viewportSize)
  while (rowCount > details.maxRetainedWindowRows && kept.length > 0) {
    let farthest = 0
    let farthestDistance = -1
    for (let index = 0; index < kept.length; index += 1) {
      if (pinned?.has(kept[index]!.block) === true) continue
      const distance = blockDistance(kept[index]!.block, details.viewportStart, viewportEnd)
      if (distance >= farthestDistance) { farthest = index; farthestDistance = distance }
    }
    rowCount -= kept[farthest]!.block.count
    kept.splice(farthest, 1)
  }
  const rows: TabularResolvedRow[] = []
  const indexes = new Map<TabularRowID, number>()
  const blocks: TabularWindowBlock[] = []
  for (const entry of kept) {
    const source = entry === incomingEntry ? incoming.rows : current!.rows
    const from = entry === incomingEntry ? 0 : entry.offset
    for (let index = 0; index < entry.block.count; index += 1) {
      const row = source[from + index]!
      if (indexes.has(row.id)) return fail('transition-rejection', 'duplicate-identity', 'A window block repeats a retained row. Reload the window.', { rowID: row.id })
      indexes.set(row.id, rows.length)
      rows.push(row)
    }
    blocks.push(entry.block)
  }
  let visibleRowCount: TabularCount = incoming.visibleRowCount
  let matchingLeafCount: TabularCount = incoming.matchingLeafCount
  if (visibleRowCount.kind === 'unknown' && total !== null) {
    visibleRowCount = Object.freeze({ kind: 'known' as const, value: total })
    if (matchingLeafCount.kind === 'unknown' && total === former) matchingLeafCount = current!.matchingLeafCount
  }
  // Every row of a flat window matches, so the total counts the matches too.
  if (matchingLeafCount.kind === 'unknown' && countLeaves(rows) === rows.length) matchingLeafCount = visibleRowCount
  const view: TabularView = Object.freeze({
    ...incoming,
    visibleRowCount,
    matchingLeafCount,
    rows: Object.freeze(rows),
    windowBlocks: Object.freeze(blocks),
  })
  return ok(Object.freeze({ view, indexes }))
}

/**
 * The rows a view projects: its rows for page and grouped access, and for retained window blocks
 * the rows with one gap entry per unloaded range, so the projection is O(rows + blocks) whatever
 * the total. The open end of an unknown total is one gap whose count is null.
 */
export function projectTabularRows(view: TabularView, detailExpansion: readonly TabularRowID[] = NO_DETAILS): readonly TabularProjectedRow[] {
  return projectTabularDetails(view, detailExpansion).rows
}

/**
 * The rows `projectTabularRows` returns and how many of them are details. A detail follows each
 * expanded leaf row that is loaded; an ID that is unloaded, filtered out or not a leaf adds nothing.
 * With no match the base projection is returned unchanged, so a view without open details pays only
 * one index lookup per expanded ID. Otherwise it is one pass over the rows and the output holds the
 * base rows and one entry per detail. The result is cached per view for the latest expansion array.
 */
export function projectTabularDetails(
  view: TabularView,
  detailExpansion: readonly TabularRowID[] = NO_DETAILS,
): { readonly rows: readonly TabularProjectedRow[]; readonly count: number } {
  const base = projectWindowRows(view)
  if (detailExpansion.length === 0) return { rows: base, count: 0 }
  const cached = withDetails.get(view)
  if (cached !== undefined && cached.expansion === detailExpansion) return cached
  const indexes = visibleRowIndexOf(view).indexes
  let matched: Set<TabularRowID> | null = null
  for (const id of detailExpansion) {
    const index = indexes.get(id)
    if (index !== undefined && view.rows[index]!.kind === 'leaf') (matched ??= new Set()).add(id)
  }
  let result: DetailProjection
  if (matched === null) {
    result = { expansion: detailExpansion, rows: base, count: 0 }
  } else {
    const output: TabularProjectedRow[] = []
    for (const row of base) {
      output.push(row)
      if (row.kind === 'leaf' && matched.has(row.id)) output.push(Object.freeze({ kind: 'detail' as const, parentRowID: row.id }))
    }
    result = { expansion: detailExpansion, rows: Object.freeze(output), count: matched.size }
  }
  withDetails.set(view, result)
  return result
}

const NO_DETAILS: readonly TabularRowID[] = Object.freeze([])
interface DetailProjection {
  readonly expansion: readonly TabularRowID[]
  readonly rows: readonly TabularProjectedRow[]
  readonly count: number
}

const withDetails = new WeakMap<TabularView, DetailProjection>()

function projectWindowRows(view: TabularView): readonly TabularProjectedRow[] {
  const access = view.access
  const blocks = view.windowBlocks
  if (blocks === null && access.kind !== 'window') return view.rows
  let entries = projected.get(view)
  if (entries !== undefined) return entries
  const output: TabularProjectedRow[] = []
  const total = view.visibleRowCount.kind === 'known' ? view.visibleRowCount.value : null
  let position = 0
  if (blocks === null) {
    // A grouped window is one run that starts at its access. The context-only ancestors in front of
    // it are repeated rows that take the positions just before it, so the leading gap is that much
    // shorter and the row at `access.start` keeps its absolute position.
    const context = leadingContextCount(view.rows)
    const start = access.kind === 'window' ? access.start : 0
    if (start - context > 0) output.push(gapOf(0, start - context))
    for (const row of view.rows) output.push(row)
    position = start + view.rows.length - context
  } else {
    let index = 0
    for (const block of blocks) {
      if (block.start > position) output.push(gapOf(position, block.start - position))
      for (let local = 0; local < block.count; local += 1) output.push(view.rows[index++]!)
      position = block.start + block.count
    }
  }
  if (total === null) output.push(gapOf(position, null))
  else if (position < total) output.push(gapOf(position, total - position))
  entries = Object.freeze(output)
  projected.set(view, entries)
  return entries
}

function gapOf(start: number, count: number | null): TabularRowGap {
  return Object.freeze({ kind: 'gap', start, count })
}

/**
 * The absolute position of the view's first projected row, which `aria-rowindex` builds on. Window
 * views need none: their gap entries carry the positions.
 */
export function getTabularRowOffset(view: TabularView): number {
  const access = view.access
  return access.kind === 'page' ? (access.page - 1) * access.itemsPerPage : 0
}

/**
 * The row total that a window without a count of its own tells, or null while none is known. A `former` total of the same
 * rows stands as long as the window agrees with it. Otherwise fewer rows than asked for, or the word that none follow,
 * mean that the data ended there. No rows at all mean that it ended there or earlier, whatever is said to follow them,
 * and the row before the window decides which: `follows` tells whether it is held.
 */
function settleWindowTotal(
  former: number | null,
  asked: { readonly start: number; readonly count: number },
  read: number,
  { hasNext: told, follows }: { readonly hasNext: boolean | undefined; readonly follows: boolean },
): number | null {
  const end = asked.start + read
  const hasNext = read === 0 ? undefined : told
  if (former !== null && read === Math.max(0, Math.min(asked.count, former - asked.start)) && (hasNext === undefined || hasNext === end < former)) return former
  const ended = hasNext === undefined ? read < asked.count : !hasNext
  return ended && (end === 0 || read > 0 || follows) ? end : null
}

/** Settles the total of a grouped window, which replaces the view. Flat windows settle in `mergeTabularWindowBlock`. Time: O(context rows). */
export function settleGroupedWindowTotal(view: TabularView, former: number | null): TabularView {
  const access = view.access
  if (access.kind !== 'window' || view.visibleRowCount.kind !== 'unknown') return view
  const total = settleWindowTotal(former, access, view.rows.length - leadingContextCount(view.rows), { hasNext: view.pageInfo?.hasNextPage, follows: false })
  return total === null ? view : Object.freeze({ ...view, visibleRowCount: Object.freeze({ kind: 'known' as const, value: total }) })
}

/** `aria-rowcount` without header rows: the known row total, or -1 while it is unknown. */
export function getTabularRowTotal(view: TabularView | null): number {
  return view !== null && view.visibleRowCount.kind === 'known' ? view.visibleRowCount.value : -1
}
