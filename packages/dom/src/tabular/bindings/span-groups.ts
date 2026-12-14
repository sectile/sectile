import type { TabularCellSpan, TabularRowID, TabularSpanProjection } from '@sectile/tabular'

/**
 * What a merged group needs to know about the rows of a projection. A group is the owner row of a cell that
 * spans N rows and the N - 1 rows after it; Tabular's span projection states it, and the projected rows give
 * the order the rows follow.
 */
export interface SpanGroupRows {
  readonly spans: TabularSpanProjection
  /** The ID of the projected row at an index of the projection's rows, or undefined where no row stands. */
  readonly rowIDAt: (index: number) => TabularRowID | undefined
  /** Whether the row is current or selected: the state a whole group takes when any of its rows has it. */
  readonly active: (rowID: TabularRowID) => boolean
}

export interface SpanGroupHost extends SpanGroupRows {
  readonly indexOf: (rowID: TabularRowID) => number | undefined
  /** Writes the marker of a mounted row; an unmounted row is skipped by the host. */
  readonly write: (rowID: TabularRowID, marked: boolean) => void
}

/** The first row of a span, found by walking back from a row it covers: at most `span.rows - 1` steps. */
function spanStart(rows: SpanGroupRows, span: TabularCellSpan, index: number): number {
  for (let back = 0; back < span.rows; back += 1) if (rows.rowIDAt(index - back) === span.owner.rowID) return index - back
  return index
}

function spanActive(rows: SpanGroupRows, span: TabularCellSpan, index: number): boolean {
  const start = spanStart(rows, span, index)
  for (let offset = 0; offset < span.rows; offset += 1) {
    const rowID = rows.rowIDAt(start + offset)
    if (rowID !== undefined && rows.active(rowID)) return true
  }
  return false
}

/** Whether `test` holds for a merged group that covers the row; a span of one row is no group. */
function someGroup(spans: TabularSpanProjection, rowID: TabularRowID, test: (span: TabularCellSpan) => boolean): boolean {
  const covered = spans.cells.get(rowID)
  if (covered === undefined) return false
  let last: TabularCellSpan | undefined
  for (const span of covered.values()) {
    if (span === last || span.rows < 2) continue
    last = span
    if (test(span)) return true
  }
  return false
}

/**
 * Whether a merged group that covers the row holds the state in any of its rows, which is what marks the row.
 * Cost: O(g * N) for the g groups that cover the row and their N rows; O(1) for a row no group covers.
 */
export function spanGroupActive(rows: SpanGroupRows, rowID: TabularRowID, index: number): boolean {
  return someGroup(rows.spans, rowID, span => spanActive(rows, span, index))
}

/**
 * Marks again the rows of every merged group that covers one of the changed rows. A row is marked when any
 * group that covers it holds the state, so each row is written once, from one verdict per group. Cost:
 * O(g * N) per changed row for its g groups of N rows; nothing while the projection has no merged cell.
 */
export function projectSpanGroups(host: SpanGroupHost, changed: Iterable<TabularRowID>): void {
  const { spans } = host
  if (spans.count === 0) return
  const verdicts = new Map<TabularCellSpan, boolean>()
  const written = new Set<TabularRowID>()
  const verdict = (span: TabularCellSpan, index: number): boolean => {
    let active = verdicts.get(span)
    if (active === undefined) verdicts.set(span, active = spanActive(host, span, index))
    return active
  }
  for (const rowID of changed) {
    const index = host.indexOf(rowID)
    const covered = spans.cells.get(rowID)
    if (index === undefined || covered === undefined) continue
    let last: TabularCellSpan | undefined
    for (const span of covered.values()) {
      if (span === last || span.rows < 2) continue
      last = span
      const start = spanStart(host, span, index)
      for (let offset = 0; offset < span.rows; offset += 1) {
        const member = host.rowIDAt(start + offset)
        if (member === undefined || written.has(member)) continue
        written.add(member)
        host.write(member, someGroup(spans, member, other => verdict(other, start + offset)))
      }
    }
  }
}

/** Sets or clears the marker the stylesheet reads on a row of an active group. */
export function writeSpanGroupMarker(element: Element | undefined, marked: boolean): void {
  if (element === undefined) return
  if (marked) {
    if (!element.hasAttribute('data-span-active')) element.setAttribute('data-span-active', '')
  } else if (element.hasAttribute('data-span-active')) element.removeAttribute('data-span-active')
}
