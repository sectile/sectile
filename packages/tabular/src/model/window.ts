import { fail, ok } from '../foundation.js'
import { visibleRowIndexOf } from '../source/source.view.js'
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

function hasBlockAt(blocks: readonly TabularWindowBlock[], start: number): boolean {
  let low = 0
  let high = blocks.length - 1
  while (low <= high) {
    const middle = (low + high) >>> 1
    const found = blocks[middle]!.start
    if (found === start) return true
    if (found < start) low = middle + 1
    else high = middle - 1
  }
  return false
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
 * The next window request. Grouped windows ask for exactly the viewport and replace the view. Flat
 * windows ask for one missing aligned block at a time, the first missing block of the viewport (the
 * last when the pending Core request moves `before`), and ask for nothing when every block of the
 * viewport is retained. Time: O(B log B) over viewport blocks, no allocation beyond the request.
 */
export function planTabularWindowRequest(
  state: TabularState,
  details: { readonly blockSize: number; readonly refresh: boolean; readonly limits: Pick<TabularLimits, 'maxRetainedWindowRows'> },
): TabularResult<{ readonly access: TabularAccessRange; readonly append: boolean } | null> {
  const access = state.accessState
  if (access.kind !== 'window') return fail('transition-rejection', 'invalid-controlled-shape', 'Window planning requires window access.')
  const { start, size, total, pending } = access.window
  const extras = {
    ...(pending === null ? {} : { direction: pending.direction }),
    ...(pending === null || pending.anchor === null ? {} : { anchorRowID: pending.anchor }),
  }
  if (state.query.groups.length > 0) {
    return ok(Object.freeze({ access: Object.freeze({ kind: 'window' as const, start, count: size, ...extras }), append: false }))
  }
  const blockSize = details.blockSize
  const current = details.refresh ? null : windowBlocksAreCurrent(state)
  // A total is trusted only next to a view it was synchronized from; a first or refreshed request
  // has no retained block to bound it, so it asks for the viewport's own blocks.
  const knownTotal = current === null ? null : total
  if (knownTotal === 0) return ok(null)
  const lastBlock = knownTotal === null ? Number.MAX_SAFE_INTEGER : Math.floor((knownTotal - 1) / blockSize)
  const end = Math.max(start + size, start + 1)
  const last = Math.min(Math.floor((end - 1) / blockSize), lastBlock)
  const first = Math.min(Math.floor(start / blockSize), last)
  if ((last - first + 1) * blockSize > details.limits.maxRetainedWindowRows) {
    return fail('resource-rejection', 'row-ceiling-exceeded', 'The window viewport needs more rows than the retained window ceiling.', {
      actual: (last - first + 1) * blockSize,
      ceiling: details.limits.maxRetainedWindowRows,
    })
  }
  const retained = current?.windowBlocks ?? []
  const missing: number[] = []
  for (let block = first; block <= last; block += 1) if (!hasBlockAt(retained, block * blockSize)) missing.push(block)
  if (missing.length === 0 && current !== null) return ok(null)
  const block = missing.length === 0 ? first : pending?.direction === 'before' ? missing[missing.length - 1]! : missing[0]!
  const blockStart = block * blockSize
  const count = knownTotal === null ? blockSize : Math.max(1, Math.min(blockSize, knownTotal - blockStart))
  return ok(Object.freeze({
    access: Object.freeze({ kind: 'window' as const, start: blockStart, count, ...extras }),
    append: current !== null,
  }))
}

function blockDistance(block: TabularWindowBlock, viewportStart: number, viewportEnd: number): number {
  const end = block.start + block.count
  if (end <= viewportStart) return viewportStart - end + 1
  if (block.start >= viewportEnd) return block.start - viewportEnd + 1
  return 0
}

/**
 * Merges one accepted window block into the retained blocks and evicts the blocks farthest from the
 * viewport while more than `maxRetainedWindowRows` rows remain. `current` is the accepted view when
 * the request appended, null when it replaced the view. A removed row that is retained drops every
 * other block, because positions after it shifted. Time and allocation: O(retained rows) per
 * accepted block, bounded by `maxRetainedWindowRows`; eviction adds O(B) per evicted block.
 */
export function mergeTabularWindowBlock(
  current: TabularView | null,
  incoming: TabularView,
  removedRowIDs: readonly TabularRowID[],
  details: { readonly viewportStart: number; readonly viewportEnd: number; readonly maxRetainedWindowRows: number },
): TabularResult<{ readonly view: TabularView; readonly indexes: ReadonlyMap<TabularRowID, number> }> {
  const access = incoming.access
  if (access.kind !== 'window') return fail('transition-rejection', 'response-envelope-mismatch', 'Window merging requires window access.')
  const incomingBlock: TabularWindowBlock = Object.freeze({ start: access.start, count: incoming.rows.length })
  let retained: readonly TabularWindowBlock[] = current?.windowBlocks ?? []
  if (current !== null && removedRowIDs.length > 0) {
    const indexes = visibleRowIndexOf(current).indexes
    if (removedRowIDs.some((id) => indexes.has(id))) retained = []
  }
  const kept: { readonly block: TabularWindowBlock; readonly offset: number }[] = []
  let offset = 0
  for (const block of retained) {
    if (block.start + block.count <= incomingBlock.start || block.start >= incomingBlock.start + incomingBlock.count) {
      kept.push({ block, offset })
    }
    offset += block.count
  }
  let rowCount = incomingBlock.count
  for (const entry of kept) rowCount += entry.block.count
  const incomingEntry = { block: incomingBlock, offset: -1 }
  if (incomingBlock.count > 0) kept.push(incomingEntry)
  kept.sort((left, right) => left.block.start - right.block.start)
  while (rowCount > details.maxRetainedWindowRows && kept.length > 0) {
    let farthest = 0
    let farthestDistance = -1
    for (let index = 0; index < kept.length; index += 1) {
      const distance = blockDistance(kept[index]!.block, details.viewportStart, details.viewportEnd)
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
  if (visibleRowCount.kind === 'unknown' && current?.visibleRowCount.kind === 'known') visibleRowCount = current.visibleRowCount
  if (matchingLeafCount.kind === 'unknown' && current?.matchingLeafCount.kind === 'known') matchingLeafCount = current.matchingLeafCount
  // Fewer rows than asked for means the data ended there, which settles an unknown total.
  if (visibleRowCount.kind === 'unknown' && (incomingBlock.count < access.count || incoming.pageInfo?.hasNextPage === false)) {
    visibleRowCount = Object.freeze({ kind: 'known' as const, value: incomingBlock.start + incomingBlock.count })
    if (matchingLeafCount.kind === 'unknown') matchingLeafCount = visibleRowCount
  }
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
export function projectTabularRows(view: TabularView): readonly TabularProjectedRow[] {
  const blocks = view.windowBlocks
  if (blocks === null) return view.rows
  let entries = projected.get(view)
  if (entries !== undefined) return entries
  const output: TabularProjectedRow[] = []
  const total = view.visibleRowCount.kind === 'known' ? view.visibleRowCount.value : null
  let position = 0
  let index = 0
  for (const block of blocks) {
    if (block.start > position) output.push(gapOf(position, block.start - position))
    for (let local = 0; local < block.count; local += 1) output.push(view.rows[index++]!)
    position = block.start + block.count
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
 * views with retained blocks need none: their gap entries carry the positions.
 */
export function getTabularRowOffset(view: TabularView): number {
  const access = view.access
  if (view.windowBlocks !== null) return 0
  return access.kind === 'page' ? (access.page - 1) * access.itemsPerPage : access.start
}

/** `aria-rowcount` without header rows: the known row total, or -1 while it is unknown. */
export function getTabularRowTotal(view: TabularView | null): number {
  return view !== null && view.visibleRowCount.kind === 'known' ? view.visibleRowCount.value : -1
}
