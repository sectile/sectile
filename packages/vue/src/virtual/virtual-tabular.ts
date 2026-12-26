import { computed, onScopeDispose, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import type { TabularColumnDefinition, TabularProjectedRow, TabularRowID } from '@sectile/tabular'
import { resolveTabularColumnExtents } from '@sectile/tabular/model'
import {
  createDataGridVirtualAdapter,
  createDataTableVirtualAdapter,
  getTabularVirtualRowKey,
  measureTabularVirtualSpan,
  planTabularVirtualAccess,
  planTabularVirtualWindow,
  reconcileDataGridVirtualAdapter,
  reconcileDataTableVirtualAdapter,
  tryCreateDataGridVirtualAdapter,
  tryCreateDataTableVirtualAdapter,
  type DataGridVirtualAdapter,
  type DataGridVirtualState,
  type DataTableVirtualAdapter,
  type TabularVirtualWindow,
} from '@sectile/tabular/virtual'
import type { DataGridProjection } from '@sectile/tabular/data-grid'
import type { DataTableProjection } from '@sectile/tabular/data-table'
import type { DataTreeGridProjection } from '@sectile/tabular/data-tree-grid'
import type { LinearMeasurement, LinearPatch } from '@sectile/virtual/linear-layout'
import { stateOf } from '../tabular/tabular.controller.js'
import type { TabularVirtualBody } from '../tabular/tabular.controller.js'
import { createAxisMeasurementResolver, useVirtualizer, type VirtualScrollAlignment } from './virtual-core.runtime.js'

type Projection = DataTableProjection | DataGridProjection | DataTreeGridProjection
type RowState = DataGridVirtualState['rows']
type ColumnState = DataGridVirtualState['columns']

/** What `useTabularVirtual` needs of a Vue profile controller: a snapshot to depend on, the projection and event admission. */
export interface TabularVirtualController {
  readonly snapshot: Readonly<ShallowRef<unknown>>
  getProjection(): Projection
  readonly columnSizes?: Readonly<ShallowRef<Readonly<Record<string, number>>>>
  dispatch(event: never): unknown
}

export interface UseTabularVirtualOptions {
  readonly controller: TabularVirtualController
  /** The element that scrolls; its sticky header and its body are found inside it. */
  readonly scrollport: Readonly<ShallowRef<HTMLElement | null | undefined>>
  /** The block size a row takes until it is measured. Measured rows keep what they measured. */
  readonly rowExtent: number
  /** The block size an open detail takes until it is measured. Defaults to `rowExtent`. */
  readonly detailExtent?: number
  /** The inline size of a column that declares no `size`. Defaults to 120, as the grids lay it out. */
  readonly columnExtent?: number
  /** Rows kept rendered beyond the viewport on each side. Defaults to 6. */
  readonly overscan?: number
  /** Center columns kept rendered beyond the viewport on each side. Defaults to 2. */
  readonly columnOverscan?: number
  /** Whether the center columns of a grid are windowed. Defaults to true; a table lays its columns out natively. */
  readonly columns?: boolean
  /** Window requests are aligned to this many rows; match the controller's `windowBlockSize`. Defaults to 100. */
  readonly blockSize?: number
  /**
   * Called when the layouts cannot follow the projection or a virtualizer reports an error. After a
   * failed reconciliation the layouts are built again from the projection; without a handler the
   * error is written to the console.
   */
  readonly onError?: (error: TabularVirtualError) => void
}

/** What a layout or reconciliation failure reports: the typed error of the layout owner. */
export interface TabularVirtualError {
  readonly class: string
  readonly code: string
  readonly message: string
  readonly details?: Readonly<Record<string, unknown>>
}

export interface TabularVirtual extends TabularVirtualBody {
  /** The rows to render and the room around them, as of the latest layout. */
  readonly window: TabularVirtualWindow
  /** The entries rendered now, for example to report a count; the cursor and editing rows are included. */
  readonly rowCount: ComputedRef<number>
  /** Pass to the root's `onCommand`: reveal commands scroll the cell into the window. */
  onCommand(command: unknown): void
  /** Scrolls a loaded row into view; false when it is not loaded. */
  scrollToRow(rowID: TabularRowID, alignment?: VirtualScrollAlignment): boolean
  /** Rows of the window that are rendered, with the cursor row and the row being edited always among them. */
  readonly rowsRendered: ComputedRef<readonly string[]>
}

const mutationFailure: TabularVirtualError = Object.freeze({
  class: 'transition-rejection',
  code: 'virtual-mutation-rejected',
  message: 'A virtualizer refused a layout mutation, so the layouts were built again from the projection.',
})
const DEFAULT_COLUMN_EXTENT = 120
const EMPTY_WINDOW: TabularVirtualWindow = Object.freeze({ rows: Object.freeze([]), tail: 0, columns: null })

const isGrid = (projection: Projection): projection is DataGridProjection | DataTreeGridProjection => 'cursor' in projection

const gridEntries = new WeakMap<object, readonly TabularProjectedRow[]>()

/**
 * The projected entries of a projection. A grid wraps each entry with its cells, so its entries are
 * unwrapped once per list of rows (O(entries)) instead of on every access plan and span measurement.
 */
function entriesOf(projection: Projection): readonly TabularProjectedRow[] {
  if (!isGrid(projection)) return projection.rows
  let entries = gridEntries.get(projection.rows)
  if (entries === undefined) {
    entries = projection.rows.map((entry) => entry.row)
    gridEntries.set(projection.rows, entries)
  }
  return entries
}

/** Whether two projections lay out alike: a cursor or an edit that moved leaves rows, columns and merges as they were. */
function sameLayout(left: Projection, right: Projection): boolean {
  return left.rows === right.rows && left.spans === right.spans
    && (isGrid(left) ? left.columns : null) === (isGrid(right) ? right.columns : null)
}

/**
 * Renders only the rows and the center columns a scrollport shows. It lays the projected entries out
 * (rows, details and one tall entry for each unloaded range), measures rows as they render, keeps
 * the cursor row and the row being edited rendered wherever the viewport is, asks the controller for
 * the rows the viewport reaches through window access, and scrolls revealed cells into view.
 * Pass the result to the `virtual` prop of the body. Layout memory is proportional to the loaded
 * rows, and what renders is proportional to the viewport.
 */
export function useTabularVirtual(options: UseTabularVirtualOptions): TabularVirtual {
  const { controller } = options
  const rowExtent = options.rowExtent
  const blockSize = Math.max(1, options.blockSize ?? 100)
  const projectionOf = (): Projection => { void controller.snapshot.value; return controller.getProjection() }
  const report = (error: TabularVirtualError): void => {
    if (options.onError !== undefined) options.onError(error)
    else console.warn(`[Sectile] ${error.code}: ${error.message}`)
  }
  const initial = projectionOf()
  const grid = isGrid(initial)
  const windowColumns = grid && options.columns !== false
  const rowExtents = { kind: 'entries', row: { kind: 'estimated', value: rowExtent }, detail: { kind: 'estimated', value: options.detailExtent ?? rowExtent }, gapRow: { kind: 'estimated', value: rowExtent } } as const

  let tableAdapter: DataTableVirtualAdapter | null = null
  let gridAdapter: DataGridVirtualAdapter | null = null
  // The inline size of each column as the grid lays it out, refreshed before a layout reads it: the adapter keeps
  // this policy for the columns a later projection adds, and a view that has not loaded yet has no columns.
  let columnWidths: ReadonlyMap<string, number> = new Map()
  const fallbackWidth = options.columnExtent ?? DEFAULT_COLUMN_EXTENT
  const refreshWidths = (projection: Projection): void => {
    if (!isGrid(projection)) return
    const schema = stateOf(controller.snapshot.value).acceptedViewState
    const definitions = schema.kind === 'none' ? [] : schema.view.columnSchema.columns
    const byID = new Map<string, TabularColumnDefinition>(definitions.map((definition) => [definition.id, definition]))
    const ordered = [...projection.columns.start, ...projection.columns.center, ...projection.columns.end]
    const resolved = resolveTabularColumnExtents(ordered.map((id) => byID.get(id) ?? { id }), controller.columnSizes?.value ?? {}, Number.POSITIVE_INFINITY)
    columnWidths = new Map(ordered.map((id, index) => [id, resolved.extents[index] ?? fallbackWidth]))
  }
  const columnExtents = { kind: 'by-id', getExtent: (id: string) => ({ kind: 'exact' as const, value: columnWidths.get(id) ?? fallbackWidth }) } as const
  if (grid) {
    refreshWidths(initial)
    gridAdapter = createDataGridVirtualAdapter({ projection: initial as DataGridProjection, rowExtents, columnExtents })
  } else {
    tableAdapter = createDataTableVirtualAdapter({ projection: initial as DataTableProjection, rowExtents })
  }
  const rowState = shallowRef<RowState>(gridAdapter?.state.rows ?? tableAdapter!.state)
  const columnState = shallowRef<ColumnState>(gridAdapter?.state.columns ?? (null as unknown as ColumnState))
  const adapter = shallowRef<DataTableVirtualAdapter | DataGridVirtualAdapter>(gridAdapter ?? tableAdapter!)
  const projectionRef = shallowRef<Projection>(initial)
  const header = shallowRef(0)
  const surface = shallowRef<HTMLElement | null>(null)
  const scrollport = options.scrollport as ShallowRef<HTMLElement | null | undefined>
  const overscan = Math.max(0, options.overscan ?? 6) * rowExtent
  const columnOverscan = Math.max(0, options.columnOverscan ?? 2) * (options.columnExtent ?? DEFAULT_COLUMN_EXTENT)

  const rowStrategy = (gridAdapter?.rowStrategy ?? tableAdapter!.strategy) as DataTableVirtualAdapter['strategy']
  let pendingAccess: string | null = null
  // The plans between the patches of one reconciliation describe layouts that never stand, so they request no window.
  let applying = false
  let accessSkipped = false
  const requestAccess = (plan: Parameters<typeof planTabularVirtualAccess>[2]): void => {
    if (applying) { accessSkipped = true; return }
    const access = stateOf(controller.snapshot.value).accessState
    if (access.kind !== 'window') return
    const projection = projectionRef.value
    const planned = planTabularVirtualAccess(adapter.value, entriesOf(projection), plan, { blockSize, rowOffset: projection.rowOffset, total: access.window.total })
    if (planned === null || (planned.start === access.window.start && planned.size === access.window.size)) return
    const key = `${planned.start}:${planned.size}`
    if (pendingAccess === key) return
    pendingAccess = key
    // The reconciliation a dispatch can cause mutates the layout this plan came from, so it runs after the frame.
    queueMicrotask(() => {
      pendingAccess = null
      const current = stateOf(controller.snapshot.value).accessState
      if (current.kind !== 'window') return
      // A request of Core belongs to the window it was made for.
      const window = { ...current.window, start: planned.start, size: planned.size, revision: current.window.revision + 1, pending: null }
      controller.dispatch({ type: 'set-access', accessState: { kind: 'window', window } } as never)
    })
  }

  const rowPlan = shallowRef<Parameters<typeof planTabularVirtualAccess>[2] | null>(null)
  const columnPlan = shallowRef<Parameters<typeof planTabularVirtualWindow>[2]['columns'] | null>(null)
  const rows = useVirtualizer({
    state: rowState,
    strategy: rowStrategy,
    scrollport: scrollport as ShallowRef<HTMLElement | null | undefined>,
    surface,
    viewportInsets: () => ({ top: header.value }),
    overscan: { top: overscan, bottom: overscan },
    measure: createAxisMeasurementResolver('vertical') as never,
    onPlanChange: (plan) => {
      rowPlan.value = plan
      requestAccess(plan)
    },
    onError: report,
  })
  const columns = useVirtualizer<ColumnState, string, LinearMeasurement, LinearPatch<string>>({
    state: columnState,
    strategy: (gridAdapter?.columnStrategy ?? rowStrategy) as never,
    scrollport: scrollport as ShallowRef<HTMLElement | null | undefined>,
    surface: windowColumns ? surface : shallowRef(null),
    viewportInsets: () => ({ left: pinned().start, right: pinned().end }),
    overscan: { left: columnOverscan, right: columnOverscan },
    onPlanChange: (plan) => { columnPlan.value = plan },
    onError: report,
  })
  function pinned(): { readonly start: number; readonly end: number } {
    const state = columnState.value as ColumnState | null
    const shape = gridAdapter === null ? null : (adapter.value as DataGridVirtualAdapter).partitions
    if (state === null || shape === null) return { start: 0, end: 0 }
    const offset = (index: number): number => index >= state.domain.size ? state.extents.totalExtent : state.extents.offsetAt(index) ?? 0
    return { start: offset(shape.start), end: offset(state.domain.size) - offset(shape.start + shape.center) }
  }

  /**
   * Builds the layouts again from the projection and sets the whole state, which the virtualizers
   * take as their new state. It is the way back after a reconciliation fails, so the layouts never
   * stay on rows that are gone while the projection moved on. O(entries + columns), at most once
   * per failed reconciliation.
   */
  const rebuild = (projection: Projection, cause: TabularVirtualError | null): void => {
    if (cause !== null) report(cause)
    if (isGrid(projection)) {
      refreshWidths(projection)
      const created = tryCreateDataGridVirtualAdapter({ projection: projection as DataGridProjection, rowExtents, columnExtents })
      if (!created.ok) { report(created.error); return }
      adapter.value = created.value
      rowState.value = created.value.state.rows
      columnState.value = created.value.state.columns
      syncColumnWidths(projection)
      return
    }
    const created = tryCreateDataTableVirtualAdapter({ projection, rowExtents })
    if (!created.ok) { report(created.error); return }
    adapter.value = created.value
    rowState.value = created.value.state
  }
  /** Follows the controller: the layouts take the new projection's identities, keeping what they measured. */
  const follow = (): void => {
    const projection = projectionOf()
    const previous = projectionRef.value
    if (projection === previous) return
    projectionRef.value = projection
    if (sameLayout(previous, projection)) return
    const current = adapter.value
    if (!isGrid(projection)) {
      const reconciled = reconcileDataTableVirtualAdapter(current as DataTableVirtualAdapter, rowState.value, projection)
      if (!reconciled.ok) { rebuild(projection, reconciled.error); return }
      adapter.value = reconciled.value.adapter
      if (!apply(rows, reconciled.value.mutations, reconciled.value.state, rowState)) rebuild(projection, mutationFailure)
      return
    }
    refreshWidths(projection)
    const reconciled = reconcileDataGridVirtualAdapter(current as DataGridVirtualAdapter, { rows: rowState.value, columns: columnState.value }, projection as DataGridProjection)
    if (!reconciled.ok) { rebuild(projection, reconciled.error); return }
    adapter.value = reconciled.value.adapter
    const applied = apply(rows, reconciled.value.rowMutations, reconciled.value.state.rows, rowState)
      && apply(columns, reconciled.value.columnMutations, reconciled.value.state.columns, columnState)
    if (!applied) { rebuild(projection, mutationFailure); return }
    syncColumnWidths(projection)
  }
  /**
   * Applies a reconciliation through the connection, which keeps the first visible row where it is;
   * before it connects the state is set. False when the connection refused a mutation.
   */
  function apply<State, Mutation>(
    virtualizer: { readonly connection: ShallowRef<{ mutate(mutation: Mutation): { readonly ok: boolean } } | undefined> },
    mutations: readonly Mutation[],
    state: State,
    target: ShallowRef<State>,
  ): boolean {
    const connection = virtualizer.connection.value
    if (connection === undefined) {
      target.value = state
      return true
    }
    let ok = true
    applying = true
    try {
      for (const mutation of mutations) if (!connection.mutate(mutation).ok) { ok = false; break }
    } finally {
      applying = false
    }
    // Only the plan the last patch left is asked about; a refused mutation is rebuilt by the caller.
    if (accessSkipped) {
      accessSkipped = false
      if (ok && rowPlan.value !== null) requestAccess(rowPlan.value)
    }
    return ok
  }
  /** A resized column measures its new inline size, so the room before and after the window follows it. */
  function syncColumnWidths(projection: Projection): void {
    if (!isGrid(projection)) return
    const state = columnState.value
    refreshWidths(projection)
    const changes: LinearMeasurement[] = []
    state.domain.ids.forEach((id, index) => {
      const next = columnWidths.get(id) ?? fallbackWidth
      const extent = state.extents.extentAt(index)
      if (extent === null || extent.kind === 'unknown' || extent.value !== next) changes.push({ index, extent: { kind: 'exact', value: next } })
    })
    if (changes.length > 0) columns.measure(changes)
  }
  watch(() => controller.snapshot.value, follow, { flush: 'sync' })
  if (controller.columnSizes !== undefined) watch(controller.columnSizes, () => syncColumnWidths(projectionRef.value), { flush: 'sync' })

  // The scrolling element holds the header and the body; the body is where the layouts begin.
  let headerObserver: ResizeObserver | null = null
  const attach = (): void => {
    const element = scrollport.value
    if (element === null || element === undefined) return
    const body = element.querySelector<HTMLElement>('[data-part="body"]')
    if (body !== surface.value) surface.value = body
    const head = element.querySelector<HTMLElement>('[data-part="header"]')
    headerObserver?.disconnect()
    headerObserver = null
    if (head === null) { header.value = 0; return }
    header.value = head.offsetHeight
    if (typeof ResizeObserver !== 'undefined') {
      headerObserver = new ResizeObserver(() => { header.value = head.offsetHeight })
      headerObserver.observe(head)
    }
  }
  watch(scrollport, attach, { flush: 'post', immediate: true })
  watch(() => projectionRef.value, () => { if (surface.value === null || !surface.value.isConnected) attach() }, { flush: 'post' })
  onScopeDispose(() => { headerObserver?.disconnect(); headerObserver = null })

  const retained = (projection: Projection): readonly (TabularRowID | null)[] => {
    if (!isGrid(projection)) return []
    const current = projection.cursor.current
    const edit = projection.edit
    return [
      current === null ? null : 'columnID' in current ? current.rowID : `detail:${current.rowID}`,
      edit.kind === 'editing' ? edit.cell.rowID : null,
    ]
  }
  const windowRef = computed<TabularVirtualWindow>(() => {
    const plan = rowPlan.value
    const projection = projectionRef.value
    if (plan === null) return EMPTY_WINDOW
    return planTabularVirtualWindow(adapter.value, projection, {
      rows: plan,
      columns: windowColumns ? columnPlan.value : null,
      layouts: isGrid(projection) ? { rows: rowState.value, columns: columnState.value } : { rows: rowState.value },
      retain: retained(projection),
    })
  })
  const columnIDs = computed<readonly string[] | null>(() => {
    const projection = projectionRef.value
    const range = windowRef.value.columns
    if (!isGrid(projection) || range === null) return null
    return Object.freeze([...projection.columns.start, ...projection.columns.center.slice(range.start, range.end), ...projection.columns.end])
  })
  const leads = computed<ReadonlyMap<string, number>>(() => {
    const projection = projectionRef.value
    const range = windowRef.value.columns
    const map = new Map<string, number>()
    if (!isGrid(projection) || range === null) return map
    const firstCenter = range.end > range.start ? projection.columns.center[range.start] : undefined
    const firstEnd = projection.columns.end[0]
    if (firstCenter !== undefined && range.before > 0) map.set(firstCenter, range.before)
    if (firstEnd !== undefined) {
      const room = firstCenter === undefined ? range.before : range.after
      if (room > 0) map.set(firstEnd, room)
    }
    return map
  })

  const locateKey = (rowID: TabularRowID): string | null => adapter.value.locateRow(rowID)?.id ?? null
  return Object.freeze({
    get window() { return windowRef.value },
    get columns() { return columnIDs.value },
    keyOf: (entry: object) => getTabularVirtualRowKey(entry as TabularProjectedRow),
    registerRow: (element: HTMLElement, key: string) => rows.registerItem(element, key),
    leadOf: (columnID: string) => leads.value.get(columnID) ?? 0,
    spanOf: (rowID: string, rowsCovered: number) => measureTabularVirtualSpan(rowState.value, entriesOf(projectionRef.value), { rowID, rows: rowsCovered }),
    rowCount: computed(() => windowRef.value.rows.length),
    rowsRendered: computed(() => windowRef.value.rows.map((slot) => slot.key)),
    onCommand(command: unknown): void {
      const candidate = command as { readonly type?: string; readonly cell?: { readonly rowID: string; readonly columnID: string }; readonly rowID?: string }
      if (candidate.type === 'request-reveal-cell' && candidate.cell !== undefined) {
        const target = gridAdapter === null ? null : (adapter.value as DataGridVirtualAdapter).locateCell(candidate.cell)
        if (target === null) return
        const key = locateKey(target.cell.rowID)
        if (key !== null) rows.scrollTo(key, 'nearest')
        const shape = (adapter.value as DataGridVirtualAdapter).partitions
        // A pinned column is always in view; only the center columns scroll.
        if (windowColumns && target.columnIndex >= shape.start && target.columnIndex < shape.start + shape.center) columns.scrollTo(target.cell.columnID, 'nearest')
      } else if (candidate.type === 'request-reveal-row' && candidate.rowID !== undefined) {
        const key = locateKey(candidate.rowID)
        if (key !== null) rows.scrollTo(key, 'nearest')
      }
    },
    scrollToRow(rowID: TabularRowID, alignment: VirtualScrollAlignment = 'nearest'): boolean {
      const key = locateKey(rowID)
      return key !== null && rows.scrollTo(key, alignment).ok
    },
  }) as TabularVirtual
}
