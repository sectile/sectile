import {
  type DataTableCommand as SemanticDataTableCommand,
  type DataTableController as SemanticDataTableController,
  type DataTableOptions as SemanticDataTableOptions,
  type DataTableProjection,
  type DataTableEvent,
  tryCreateDataTable as tryCreateSemanticDataTable,
  type DataTableUpdate,
} from '@sectile/tabular/data-table'
import type {
  TabularSnapshot,
  TabularControlledValues,
  TabularCellStatuses,
  TabularCommits,
  TabularColumnID,
  TabularRowID,
  TabularGroupID,
  TabularGroupStatus,
  TabularCellAddress,
  TabularResult,
  TabularViewResponse,
  TabularWireValue,
  TabularProjectedRow,
  TabularRow,
  TabularQuery,
  TabularRequestFailure,
  TabularSpanProjection,
  TabularRowSelection,
} from '@sectile/tabular'
import type {
  TabularDOMColumnSizeState,
  TabularDOMColumnSizeOptions,
  TabularDOMElementIDOptions,
  TabularDOMHeaderReference,
  TabularDOMRegistrationOptions,
  TabularDOMColumnResizeHandleOptions,
  TabularDOMColumnReorderOptions,
  TabularDOMEditorElement,
  TabularDOMEditorValueParser,
  TabularDOMEditorOptions,
  TabularDOMFilterControlOptions,
  TabularDOMLiveRegionOptions,
  TabularDOMSortTriggerOptions,
  TabularHeaderMetrics,
} from './tabular.contracts.js'
import {
  unwrap,
} from '@sectile/core/result'
import {
  validateColumnSizeOptions,
  TabularColumnSurface,
} from './bindings/columns.js'
import { serverColumnCellStyle, serverColumnLayout } from './bindings/column-layout.js'
import {
  ok,
  validateRegistrationGeneration,
  domFailure,
} from './tabular.result.js'
import {
  BindingScope,
  bindEvent,
  clearAttributes,
} from './bindings/scope.js'
import { createLoadAnnouncer, type TabularLoadAnnouncer } from './bindings/announcer.js'
import type { TabularCommitCommand } from './tabular.contracts.js'
import {
  columnDefinitions,
  currentView,
  detailDisclosureAttributes,
  detailElementID,
  detailOpen,
  expandedGroupIDs,
  headerElementID,
  headerMetricsFromColumnIndexes,
  headerRowCount,
  loadStateAttributes,
  primarySortDirection,
  resolveHeaderReference,
  rowCountAttribute,
  sortTriggerAttributes,
  cellStateAttributes,
  changedCommitRows,
  changedStatusRows,
  groupStateAttributes,
  NO_TABLE_SPAN,
  tableCellSpanAttributes,
} from './projection.js'
import { canMoveTabularColumn, getTabularCellCommit, getTabularCellDisplayState, getTabularGroupStatuses, getTabularLoadStatus, getTabularRowOffset, projectTabularRows } from '@sectile/tabular/model'
import {
  prepareSortTriggerBinding,
  prepareFilterControlBinding,
} from './bindings/query-controls.js'
import {
  createRowSelectionGroup,
  setRowSelectionControlAttributes,
  rowSelectionControlRole,
  rowSelected,
  rowSelectionActivationEvent,
  rowSelectionDisabled,
  bindRowSelectionActivation,
  prepareBulkSelectionBinding,
  selectionDelta,
} from './bindings/selection.js'
import { type SpanGroupRows, projectSpanGroups, spanGroupActive, writeSpanGroupMarker } from './bindings/span-groups.js'
import type { BulkSelectionBindingOptions } from './tabular.contracts.js'
import {
  cellKey,
  editorCommitOn,
  readEditorDraft,
  readEditorValue,
  setEditorAttributes,
  writeEditorDraft,
} from './bindings/editor.js'

export type DataTableDOMCommand = SemanticDataTableCommand

export type DataTableDOMCommandHandler = (command: DataTableDOMCommand) => void

export type DataTableSnapshotChangeHandler = (snapshot: TabularSnapshot) => void

export type DataTableColumnSizeChangeHandler = (state: DataTableColumnSizeState) => void

export type DataTableColumnSizeState = TabularDOMColumnSizeState

export interface DataTableControlledValues extends TabularControlledValues {
  readonly columnSizes?: Readonly<Record<TabularColumnID, number>>
}

export interface DataTableConnectionOptions extends TabularDOMColumnSizeOptions, TabularDOMElementIDOptions {
  readonly controller: SemanticDataTableController
  readonly table: HTMLTableElement
  readonly onCommand?: DataTableDOMCommandHandler
  readonly onSnapshotChange?: DataTableSnapshotChangeHandler
  /** Keep a polite live region that reads out settled loads; omitted, the table announces nothing. */
  readonly liveRegion?: TabularDOMLiveRegionOptions
}

export interface DataTableOptions extends SemanticDataTableOptions, Omit<DataTableConnectionOptions, 'controller'> {}

export type DataTableHeaderCellOptions = TabularDOMHeaderReference

export interface DataTableRowOptions extends TabularDOMRegistrationOptions {
  readonly rowID: TabularRowID | TabularGroupID
  /** Projects `aria-disabled`; selection exclusion comes only from `isRowSelectable`. */
  readonly disabled?: boolean
}

export interface DataTableCellOptions extends TabularDOMRegistrationOptions {
  readonly cell: TabularCellAddress
  /** Projects `aria-disabled`. */
  readonly disabled?: boolean
  /**
   * The id of the element the host renders to describe this cell's failure. While the cell shows an
   * error, `aria-describedby` points at it; without this option the cell never writes
   * `aria-describedby`.
   */
  readonly errorDescriptionID?: string
}

export type DataTableSortTriggerOptions = TabularDOMSortTriggerOptions

export type DataTableFilterControlOptions = TabularDOMFilterControlOptions

export interface DataTableSelectionControlOptions {
  readonly rowID: TabularRowID
  readonly disabled?: boolean
}

export type DataTableBulkSelectionControlOptions = BulkSelectionBindingOptions

export interface DataTableDisclosureOptions {
  readonly rowID: TabularGroupID
  readonly disabled?: boolean
}

/** The detail row of an open leaf row, named by the leaf row's ID. */
export interface DataTableDetailRowOptions extends TabularDOMRegistrationOptions {
  readonly rowID: TabularRowID
}

/** The one cell of a detail row, which spans every visible column. */
export interface DataTableDetailCellOptions extends TabularDOMRegistrationOptions {
  readonly rowID: TabularRowID
}

/** The control that opens and closes the detail of the leaf row `rowID`. */
export interface DataTableDetailDisclosureOptions {
  readonly rowID: TabularRowID
  readonly disabled?: boolean
}

export type DataTableColumnResizeHandleOptions = TabularDOMColumnResizeHandleOptions

export type DataTableColumnReorderOptions = TabularDOMColumnReorderOptions

export type DataTableEditorElement = TabularDOMEditorElement

export type DataTableEditorValueParser = TabularDOMEditorValueParser

/**
 * A DataTable editor is a control that is always there, so it has no edit to begin: it commits what the person
 * entered when `commitOn` and `blur` say, or puts the value it had when focus entered back.
 */
export interface DataTableEditorOptions extends TabularDOMEditorOptions {}

export interface DataTableConnection {
  readonly controller: SemanticDataTableController
  getSnapshot(): TabularSnapshot
  getProjection(): DataTableProjection
  getColumnSizeState(): DataTableColumnSizeState
  syncControlledValues(values: DataTableControlledValues): TabularResult<TabularSnapshot>
  synchronizeView(response: TabularViewResponse): TabularResult<TabularSnapshot>
  requestView(): TabularResult<TabularSnapshot>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<TabularSnapshot>
  abandonRequest(requestID: number): TabularResult<TabularSnapshot>
  attachRequestExecutor(listener: (command: Extract<DataTableDOMCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void
  resolveValueCommit(requestID: number): TabularResult<TabularSnapshot>
  failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<TabularSnapshot>
  handleEvent(event: DataTableEvent): boolean
  setTableAttributes(element?: HTMLTableElement): void
  setHeaderCellAttributes(element: HTMLTableCellElement, options: DataTableHeaderCellOptions): void
  setRowAttributes(element: HTMLTableRowElement, options: DataTableRowOptions): void
  setCellAttributes(element: HTMLTableCellElement, options: DataTableCellOptions): void
  registerRow(element: HTMLTableRowElement, options: DataTableRowOptions): TabularResult<() => void>
  registerCell(element: HTMLTableCellElement, options: DataTableCellOptions): TabularResult<() => void>
  setDetailRowAttributes(element: HTMLTableRowElement, options: DataTableDetailRowOptions): void
  setDetailCellAttributes(element: HTMLTableCellElement, options: DataTableDetailCellOptions): void
  /** Registers the detail row of an open row; it fails while the row's detail is not projected. */
  registerDetailRow(element: HTMLTableRowElement, options: DataTableDetailRowOptions): TabularResult<() => void>
  registerDetailCell(element: HTMLTableCellElement, options: DataTableDetailCellOptions): TabularResult<() => void>
  /** Makes an element the button that opens and closes a leaf row's detail; it carries `aria-expanded` and `aria-controls`. */
  bindDetailDisclosure(element: HTMLElement, options: DataTableDetailDisclosureOptions): () => void
  bindSortTrigger(element: HTMLElement, options: DataTableSortTriggerOptions): () => void
  bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: DataTableFilterControlOptions): () => void
  bindSelectionControl(element: HTMLElement, options: DataTableSelectionControlOptions): () => void
  bindBulkSelectionControl(element: HTMLElement, options: DataTableBulkSelectionControlOptions): () => void
  bindDisclosure(element: HTMLElement, options: DataTableDisclosureOptions): () => void
  bindEditor(element: DataTableEditorElement, options: DataTableEditorOptions): () => void
  /** Commits what the control bound to `cell` holds, as Enter does. */
  commitEditor(cell: TabularCellAddress): boolean
  /** Gives the control bound to `cell` the value it held when focus entered it. */
  cancelEditor(cell: TabularCellAddress): boolean
  bindColumnResizeHandle(element: HTMLElement, options: DataTableColumnResizeHandleOptions): () => void
  /** Makes a header movable with Alt and the arrow, Home and End keys and by dragging it. */
  bindColumnReorder(element: HTMLElement, options: DataTableColumnReorderOptions): () => void
  /** Reapply owned attributes, or apply projection changes only when force is false. */
  refresh(force?: boolean): void
  disconnect(): void
}

/** Accessibility attributes a DataTable connection projects on one part. */
export type DataTableAttributes = Readonly<Record<string, string | undefined>>

const NO_COLUMN_SIZES: Readonly<Record<TabularColumnID, number>> = Object.freeze({})
const NO_COLUMNS: DataTableProjection['columns'] = Object.freeze({ start: [], center: [], end: [] })

interface DataTableCellRegistration {
  readonly element: HTMLTableCellElement
  readonly options: DataTableCellOptions
}

/** A projected row and its absolute zero-based body position. */
type TableRowLookup = readonly [row: TabularRow, position: number, index: number]

const NO_TABLE_ROWS: ReadonlyMap<string, TableRowLookup> = new Map()
const NO_TABLE_DETAILS: ReadonlyMap<TabularRowID, number> = new Map()
// Accepted view rows are immutable; one ID index per rows array keeps row
// projection O(1) for server rendering and the mounted connection alike.
const tableRowIndexes = new WeakMap<readonly TabularProjectedRow[], ReadonlyMap<string, TableRowLookup>>()
const tableDetailIndexes = new WeakMap<readonly TabularProjectedRow[], ReadonlyMap<TabularRowID, number>>()

/**
 * A gap advances the position by the rows it stands for and is never registered by ID. A detail takes
 * one position like any row and is found by its parent's ID, in `projectedTableDetails`.
 */
function projectedTableRows(rows: readonly TabularProjectedRow[], offset: number): ReadonlyMap<string, TableRowLookup> {
  let index = tableRowIndexes.get(rows)
  if (index === undefined) {
    const lookups = new Map<string, TableRowLookup>()
    let details: Map<TabularRowID, number> | null = null
    let position = offset
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!
      if (row.kind === 'gap') position += row.count ?? 0
      else if (row.kind === 'detail') (details ??= new Map()).set(row.parentRowID, position++)
      else lookups.set(row.id, [row, position++, index])
    }
    index = lookups
    tableRowIndexes.set(rows, index)
    tableDetailIndexes.set(rows, details ?? NO_TABLE_DETAILS)
  }
  return index
}

/** The absolute zero-based body position of each open, loaded detail, by its parent row's ID. */
function projectedTableDetails(rows: readonly TabularProjectedRow[], offset: number): ReadonlyMap<TabularRowID, number> {
  projectedTableRows(rows, offset)
  return tableDetailIndexes.get(rows) ?? NO_TABLE_DETAILS
}

function tableHeaderCellAttributes(
  snapshot: TabularSnapshot,
  headerNodeID: string,
  metric: TabularHeaderMetrics | undefined,
  elementID: string,
): { id: string; colspan: string; rowspan: string; scope: string | undefined; 'aria-sort': string | undefined } {
  const columnID = metric?.columnID ?? null
  return {
    id: elementID,
    colspan: String(metric?.colSpan ?? 1),
    rowspan: String(metric?.rowSpan ?? 1),
    scope: metric === undefined ? undefined : columnID === null ? 'colgroup' : 'col',
    'aria-sort': columnID === null ? undefined : primarySortDirection(snapshot, columnID),
  }
}

/** The rows a merged group reads: the projection's rows in order, and a selected row as active. */
function tableSpanGroupRows(rows: readonly TabularProjectedRow[], spans: TabularSpanProjection, selection: TabularRowSelection): SpanGroupRows {
  return {
    spans,
    rowIDAt: index => {
      const row = rows[index]
      return row === undefined || row.kind === 'gap' || row.kind === 'detail' ? undefined : row.id
    },
    active: rowID => rowSelected(selection, rowID),
  }
}

function tableRowAttributes(
  lookup: TableRowLookup | undefined,
  headerRows: number,
  groupStatuses: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null,
  details: { readonly disabled: boolean | undefined; readonly selected: boolean; readonly spanActive: boolean },
): {
  'aria-level': string | undefined
  'aria-expanded': string | undefined
  'aria-rowindex': string | undefined
  'aria-disabled': 'true' | undefined
  'data-state': string | undefined
  'aria-busy': 'true' | undefined
  'data-selected': '' | undefined
  'data-span-active': '' | undefined
} {
  const row = lookup?.[0]
  const group = row?.kind === 'group' ? groupStateAttributes(groupStatuses, row.id) : undefined
  return {
    'aria-rowindex': lookup === undefined ? undefined : String(headerRows + lookup[1] + 1),
    'aria-disabled': details.disabled === true ? 'true' : undefined,
    // A native table row has no `aria-selected`, so a selected row states it for the stylesheet, which reads no checkbox.
    'data-selected': details.selected ? '' : undefined,
    // A row of a merged group states when the group holds a selected row, for the stylesheet to paint it.
    'data-span-active': details.spanActive ? '' : undefined,
    'data-state': group?.['data-state'],
    'aria-busy': group?.['aria-busy'],
    ...(row?.kind === 'group'
      ? { 'aria-level': String(row.depth + 1), 'aria-expanded': String(row.expanded) }
      : { 'aria-level': undefined, 'aria-expanded': undefined }),
  }
}

/**
 * Whether a group row is open as the accepted view shows it, which is what the row's own `aria-expanded`
 * states and what its disclosure toggles. The requested expansion leads only while the row is not loaded:
 * a pending or failed request keeps the last good view, so the requested state would contradict the row.
 */
function tableGroupShownOpen(snapshot: TabularSnapshot, rowID: TabularGroupID): boolean {
  const view = currentView(snapshot)
  const row = view === null ? undefined : projectedTableRows(projectTabularRows(view, snapshot.state.detailExpansion), getTabularRowOffset(view)).get(rowID)?.[0]
  return row?.kind === 'group' ? row.expanded : expandedGroupIDs(snapshot.state.expansion).has(rowID)
}

function tableDisclosureAttributes(snapshot: TabularSnapshot, options: DataTableDisclosureOptions): { 'aria-expanded': string; 'aria-disabled': string } {
  return {
    'aria-expanded': String(tableGroupShownOpen(snapshot, options.rowID)),
    'aria-disabled': String(options.disabled === true),
  }
}

/**
 * Root attributes the connection projects, for server rendering and hydration: the load state and, with `layout`, the
 * column sizes the connection starts with, such as a user's stored widths.
 */
export function getDataTableRootAttributes(
  snapshot: TabularSnapshot,
  layout?: { readonly columns: DataTableProjection['columns']; readonly columnSizes?: Readonly<Record<TabularColumnID, number>> },
): DataTableAttributes {
  const columns = layout === undefined ? undefined
    : serverColumnLayout({ partitions: layout.columns, definitions: columnDefinitions(snapshot), sizes: layout.columnSizes ?? NO_COLUMN_SIZES }, 'content')
  return Object.freeze({
    ...loadStateAttributes(snapshot),
    'aria-rowcount': rowCountAttribute(snapshot),
    ...(columns === undefined ? {} : {
      'data-column-sizing': columns.sized ? '' : undefined,
      style: columns.style === '' ? undefined : columns.style,
    }),
  })
}

/**
 * Attributes of the `<col>` element of a visible column. A table of a fixed layout reads its widths there, or from its
 * first row only, which a header group takes; the element follows the column's size through a resize.
 */
export function getDataTableColumnAttributes(snapshot: TabularSnapshot, options: { readonly columnID: TabularColumnID }): DataTableAttributes {
  return Object.freeze({
    'data-column-id': options.columnID,
    style: serverColumnCellStyle({ partitions: NO_COLUMNS, definitions: columnDefinitions(snapshot) }, options.columnID),
  })
}

/** Column header cell attributes the connection projects, for server rendering and hydration. */
export function getDataTableHeaderCellAttributes(
  snapshot: TabularSnapshot,
  reference: DataTableHeaderCellOptions & TabularDOMElementIDOptions,
): DataTableAttributes {
  const resolved = resolveHeaderReference(snapshot, reference)
  return Object.freeze({
    'data-header-node-id': resolved.headerNodeID,
    ...tableHeaderCellAttributes(snapshot, resolved.headerNodeID, resolved.metric, headerElementID(resolved.headerNodeID, reference.idPrefix)),
    'data-first-column': resolved.metric?.columnIndex === 1 ? '' : undefined,
  })
}

/** Row hierarchy attributes the connection projects, for server rendering and hydration. */
export function getDataTableRowAttributes(
  snapshot: TabularSnapshot,
  options: Pick<DataTableRowOptions, 'rowID' | 'disabled'> & {
    /** The projection's merged cells, so a row of a merged group that holds a selected row is marked. */
    readonly spans?: TabularSpanProjection
  },
): DataTableAttributes {
  const view = currentView(snapshot)
  const rows = view === null ? null : projectTabularRows(view, snapshot.state.detailExpansion)
  const lookup = view === null || rows === null ? undefined : projectedTableRows(rows, getTabularRowOffset(view)).get(options.rowID)
  const spans = options.spans
  const spanActive = rows !== null && lookup !== undefined && spans !== undefined && spans.count > 0
    && spanGroupActive(tableSpanGroupRows(rows, spans, snapshot.state.rowSelection), options.rowID, lookup[2])
  const selected = lookup?.[0].kind === 'leaf' && rowSelected(snapshot.state.rowSelection, options.rowID)
  return Object.freeze(tableRowAttributes(lookup, headerRowCount(snapshot), getTabularGroupStatuses(snapshot), { disabled: options.disabled, selected, spanActive }))
}

/**
 * Detail row attributes the connection projects, for server rendering and hydration. The row is
 * absent (`undefined` entries) while the parent's detail is closed or its row is not loaded.
 */
export function getDataTableDetailRowAttributes(
  snapshot: TabularSnapshot,
  options: DataTableDetailRowOptions & TabularDOMElementIDOptions,
): DataTableAttributes {
  const view = currentView(snapshot)
  const position = view === null
    ? undefined
    : projectedTableDetails(projectTabularRows(view, snapshot.state.detailExpansion), getTabularRowOffset(view)).get(options.rowID)
  return Object.freeze(tableDetailRowAttributes(options.rowID, position, headerRowCount(snapshot), options.idPrefix))
}

/** Detail disclosure attributes the connection projects, for server rendering and hydration. */
export function getDataTableDetailDisclosureAttributes(
  snapshot: TabularSnapshot,
  options: DataTableDetailDisclosureOptions & TabularDOMElementIDOptions,
): DataTableAttributes {
  return Object.freeze(detailDisclosureAttributes(snapshot, { ...options, controls: detailElementID(options.rowID, options.idPrefix) }))
}

function tableDetailRowAttributes(
  rowID: TabularRowID,
  position: number | undefined,
  headerRows: number,
  idPrefix: string | undefined,
): { id: string; 'aria-rowindex': string | undefined } {
  return { id: detailElementID(rowID, idPrefix), 'aria-rowindex': position === undefined ? undefined : String(headerRows + position + 1) }
}

/** Cell header association the connection projects, for server rendering and hydration. */
export function getDataTableCellAttributes(
  snapshot: TabularSnapshot,
  options: Pick<DataTableCellOptions, 'cell' | 'disabled' | 'errorDescriptionID'> & TabularDOMElementIDOptions & {
    /** The projection's merged cells, so a merged cell gets its native `colspan` and `rowspan`. */
    readonly spans?: TabularSpanProjection
  },
): DataTableAttributes {
  const metric = resolveHeaderReference(snapshot, { columnID: options.cell.columnID }).metric
  const span = options.spans === undefined ? NO_TABLE_SPAN :tableCellSpanAttributes(options.spans, options.cell)
  return Object.freeze({
    headers: metric === undefined ? undefined : headerElementID(metric.headerNodeID, options.idPrefix),
    colspan: span.colspan,
    rowspan: span.rowspan,
    hidden: span.covered ? '' : undefined,
    'data-first-column': metric?.columnIndex === 1 ? '' : undefined,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    ...cellStateAttributes(snapshot, options.cell, options.errorDescriptionID),
  })
}

/** Sort trigger attributes the connection projects, for server rendering and hydration. */
export function getDataTableSortTriggerAttributes(snapshot: TabularSnapshot, options: Pick<DataTableSortTriggerOptions, 'columnID'>): DataTableAttributes {
  return Object.freeze(sortTriggerAttributes(snapshot, options.columnID))
}

/** Group disclosure attributes the connection projects, for server rendering and hydration. */
export function getDataTableDisclosureAttributes(snapshot: TabularSnapshot, options: DataTableDisclosureOptions): DataTableAttributes {
  return Object.freeze(tableDisclosureAttributes(snapshot, options))
}

export function createDataTable(options: DataTableOptions): DataTableConnection {
  return unwrap(tryCreateDataTable(options))
}

export function tryCreateDataTable(options: DataTableOptions): TabularResult<DataTableConnection> {
  const host = validateColumnSizeOptions(options)
  if (!host.ok) return host
  const semantic = tryCreateSemanticDataTable(options)
  if (!semantic.ok) return semantic
  return ok(new DOMDataTable({ ...options, controller: semantic.value }, true))
}

export function connectDataTable(options: DataTableConnectionOptions): DataTableConnection {
  return new DOMDataTable(options, false)
}

class DOMDataTable implements DataTableConnection {
  public readonly controller: SemanticDataTableController
  readonly #options: DataTableConnectionOptions
  readonly #ownsController: boolean
  readonly #scope = new BindingScope()
  readonly #selectionGroup = createRowSelectionGroup()
  readonly #columns: TabularColumnSurface
  readonly #rows = new Map<string, { readonly element: HTMLTableRowElement; readonly options: DataTableRowOptions }>()
  readonly #cells = new Map<string, DataTableCellRegistration>()
  readonly #cellsByRow = new Map<TabularRowID, Set<DataTableCellRegistration>>()
  readonly #detailRows = new Map<TabularRowID, { readonly element: HTMLTableRowElement; readonly options: DataTableDetailRowOptions }>()
  readonly #detailCells = new Map<TabularRowID, { readonly element: HTMLTableCellElement; readonly options: DataTableDetailCellOptions }>()
  #appliedCellStatuses: TabularCellStatuses
  #appliedCommits: TabularCommits
  #appliedGroupStatuses: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null
  #projectedRowsByID: ReadonlyMap<string, TableRowLookup> = NO_TABLE_ROWS
  readonly #projectedColumnIndexes = new Map<TabularColumnID, number>()
  readonly #headerMetricsByNodeID = new Map<string, TabularHeaderMetrics>()
  readonly #headerMetricsByColumnID = new Map<TabularColumnID, TabularHeaderMetrics>()
  readonly #headerElementIDsByNodeID = new Map<string, string>()
  readonly #leafHeaderIDsByColumnID = new Map<TabularColumnID, string>()
  readonly #headerOptions = new WeakMap<Element, DataTableHeaderCellOptions>()
  readonly #refreshers = new Set<() => void>()
  readonly #editors = new Map<string, { readonly commit: () => boolean; readonly revert: () => void }>()
  #projectedRows: readonly TabularProjectedRow[] | null = null
  #projectedColumns: DataTableProjection['columns'] | null = null
  #projectedColumnSchemaRevision: number | null = null
  readonly #unsubscribeCommands: () => void
  readonly #announcer: TabularLoadAnnouncer | null
  #projectionGeneration: number
  #appliedProjection: DataTableProjection | null
  #appliedColumnSizes: TabularDOMColumnSizeState | null
  #appliedSchemaRevision: number
  #appliedLoadState: string | undefined
  #appliedRowCount: string | undefined

  public constructor(options: DataTableConnectionOptions, ownsController: boolean) {
    this.#options = options
    this.controller = options.controller
    this.#ownsController = ownsController
    this.#columns = new TabularColumnSurface({
      root: options.table,
      scope: this.#scope,
      sizing: options,
      intrinsic: 'content',
      refreshers: this.#refreshers,
      host: {
        definitions: () => columnDefinitions(this.getSnapshot()),
        partitions: () => this.getProjection().columns,
        cells: (columnID) => this.#cellsOfColumn(columnID),
        move: (columnID, target) => this.handleEvent({ type: 'move-column', columnID, target }),
        allows: (columnID, target) => canMoveTabularColumn(this.getSnapshot().state.columnState, { columnID, target }),
        changed: () => this.#updated(),
      },
    })
    this.#appliedProjection = this.getProjection()
    this.#appliedColumnSizes = this.getColumnSizeState()
    this.#appliedSchemaRevision = this.getSnapshot().state.columnSchemaRevision
    this.#appliedCellStatuses = this.getSnapshot().state.cellStatuses
    this.#appliedCommits = this.getSnapshot().state.commits
    this.#appliedGroupStatuses = getTabularGroupStatuses(this.getSnapshot())
    this.#projectionGeneration = this.#appliedProjection.generation
    this.setTableAttributes()
    bindEvent(this.#scope, options.table, 'focusout', (event) => this.#focusLeft(event))
    this.#announcer = options.liveRegion === undefined ? null : createLoadAnnouncer(options.table, options.liveRegion)
    this.#unsubscribeCommands = this.controller.subscribeCommands((command) => {
      if (command.type === 'announce-load') this.#announcer?.announce(command)
      else if (command.type === 'announce-selection') this.#announcer?.announceSelection(command)
      else if (command.type === 'announce-commit-failure') this.#announcer?.announceCommitFailure(command)
      else if (command.type === 'announce-column-move') {
        this.#announcer?.announceColumnMove({ columnID: command.columnID, label: this.#columns.moveLabel(command.columnID), position: command.index, count: command.count })
      }
      options.onCommand?.(command)
    })
  }

  public getSnapshot(): TabularSnapshot { return this.controller.getSnapshot() }
  public getProjection(): DataTableProjection { return this.controller.getProjection() }
  public getColumnSizeState(): DataTableColumnSizeState { return this.#columns.sizes.getState() }

  public syncControlledValues(values: DataTableControlledValues): TabularResult<TabularSnapshot> {
    const sizes = this.#columns.sizes.synchronize(values.columnSizes)
    if (!sizes.ok) return sizes
    const { columnSizes: _columnSizes, ...semanticValues } = values
    const result = this.controller.syncControlledValues(semanticValues)
    if (result.ok) this.#updated()
    return result
  }

  public synchronizeView(response: TabularViewResponse): TabularResult<TabularSnapshot> {
    const result = this.controller.synchronizeView(response)
    if (result.ok) this.#updated()
    return result
  }

  public requestView(): TabularResult<TabularSnapshot> {
    const result = this.controller.requestView()
    if (result.ok) this.#updated()
    return result
  }

  public failRequest(requestID: number, details: TabularRequestFailure): TabularResult<TabularSnapshot> {
    const result = this.controller.failRequest(requestID, details)
    if (result.ok) this.#updated()
    return result
  }

  public abandonRequest(requestID: number): TabularResult<TabularSnapshot> {
    const result = this.controller.abandonRequest(requestID)
    if (result.ok) this.#updated()
    return result
  }

  public attachRequestExecutor(listener: (command: Extract<DataTableDOMCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void> {
    return this.controller.attachRequestExecutor(listener)
  }

  public attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void {
    return this.controller.subscribeCommands((command) => {
      if (command.type === 'request-value-commit' || command.type === 'cancel-value-commits') listener(command)
    })
  }

  public resolveValueCommit(requestID: number): TabularResult<TabularSnapshot> {
    return this.#answerCommit({ type: 'resolve-value-commit', requestID })
  }

  public failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<TabularSnapshot> {
    return this.#answerCommit({ type: 'fail-value-commit', requestID, error: details.error, ...(details.cells === undefined ? {} : { cells: details.cells }) })
  }

  #answerCommit(event: DataTableEvent): TabularResult<TabularSnapshot> {
    if (!this.#scope.active) return domFailure('stale-revision', 'The connection is disconnected.')
    const result = this.controller.dispatch(event)
    if (!result.ok) return result
    this.#updated()
    return ok(result.value.snapshot)
  }

  public handleEvent(event: DataTableEvent): boolean {
    if (!this.#scope.active) return false
    const result = this.controller.dispatch(event)
    if (result.ok) this.#updated()
    return result.ok
  }

  public setTableAttributes(element: HTMLTableElement = this.#options.table): void {
    element.setAttribute('data-scope', 'data-table')
    element.setAttribute('data-part', 'root')
    element.removeAttribute('role')
    const load = loadStateAttributes(this.getSnapshot())
    element.setAttribute('data-state', load['data-state'])
    if (load['aria-busy'] === undefined) element.removeAttribute('aria-busy')
    else element.setAttribute('aria-busy', load['aria-busy'])
    this.#appliedLoadState = load['data-state']
    this.#syncRowCount(element)
  }

  #syncRowCount(element: HTMLTableElement = this.#options.table): void {
    const rowCount = rowCountAttribute(this.getSnapshot())
    this.#appliedRowCount = rowCount
    if (rowCount === undefined) element.removeAttribute('aria-rowcount')
    else element.setAttribute('aria-rowcount', rowCount)
  }

  public setHeaderCellAttributes(element: HTMLTableCellElement, options: DataTableHeaderCellOptions): void {
    this.#headerOptions.set(element, options)
    const snapshot = this.getSnapshot()
    const projection = this.getProjection()
    this.#ensureProjectedColumns(projection, snapshot)
    const metric = options.columnID === undefined
      ? this.#headerMetricsByNodeID.get(options.headerNodeID)
      : this.#headerMetricsByColumnID.get(options.columnID)
    const headerNodeID = metric?.headerNodeID ?? (options.columnID === undefined ? options.headerNodeID : options.columnID)
    const attributes = tableHeaderCellAttributes(snapshot, headerNodeID, metric,
      this.#headerElementIDsByNodeID.get(headerNodeID) ?? headerElementID(headerNodeID, this.#options.idPrefix))
    element.setAttribute('data-part', 'column-header')
    element.setAttribute('data-header-node-id', headerNodeID)
    element.id = attributes.id
    element.colSpan = Number(attributes.colspan)
    element.rowSpan = Number(attributes.rowspan)
    if (attributes.scope !== undefined) element.scope = attributes.scope
    if (attributes['aria-sort'] === undefined) element.removeAttribute('aria-sort')
    else element.setAttribute('aria-sort', attributes['aria-sort'])
    if (metric?.columnID != null) this.#columns.layout.projectCell(element, metric.columnID)
    else if (metric !== undefined) {
      const ids = this.#visibleColumnIDs()
      const first = ids[metric.columnIndex - 1]
      const last = ids[metric.columnIndex + metric.colSpan - 2]
      if (first !== undefined && last !== undefined) this.#columns.layout.projectSpan(element, first, last)
    }
  }

  #visibleColumnIDs(): readonly TabularColumnID[] {
    const { start, center, end } = this.getProjection().columns
    return [...start, ...center, ...end]
  }

  *#cellsOfColumn(columnID: TabularColumnID): Iterable<HTMLElement> {
    for (const { element, options } of this.#cells.values()) if (options.cell.columnID === columnID) yield element
  }

  public setRowAttributes(element: HTMLTableRowElement, options: DataTableRowOptions): void {
    this.#setRowAttributes(element, options, this.#projectedRow(this.getProjection(), options.rowID))
  }

  public setCellAttributes(element: HTMLTableCellElement, options: DataTableCellOptions): void {
    const snapshot = this.getSnapshot()
    const projection = this.getProjection()
    this.#ensureProjectedColumns(projection, snapshot)
    this.#setCellAttributes(element, options, this.#leafHeaderIDsByColumnID.get(options.cell.columnID), projection.spans)
  }

  public registerRow(element: HTMLTableRowElement, options: DataTableRowOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    const row = this.#projectedRow(projection, options.rowID)
    if (row === undefined) return domFailure('profile-view-mismatch', 'Registered DataTable row is not projected.', { rowID: options.rowID })
    const current = this.#rows.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'DataTable row is already registered.', { rowID: options.rowID })
    this.#rows.set(options.rowID, { element, options })
    this.#setRowAttributes(element, options, row)
    return ok(this.#scope.retain(() => { if (this.#rows.get(options.rowID)?.element === element) this.#rows.delete(options.rowID) }))
  }

  public registerCell(element: HTMLTableCellElement, options: DataTableCellOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const snapshot = this.getSnapshot()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    if (!this.#hasCell(projection, snapshot, options.cell)) return domFailure('profile-view-mismatch', 'Registered DataTable cell is not projected.', { cell: options.cell })
    const key = JSON.stringify([options.cell.rowID, options.cell.columnID])
    const current = this.#cells.get(key)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'DataTable cell is already registered.', { cell: options.cell })
    const registration = { element, options }
    this.#cells.set(key, registration)
    let rowCells = this.#cellsByRow.get(options.cell.rowID)
    if (rowCells === undefined) this.#cellsByRow.set(options.cell.rowID, rowCells = new Set())
    rowCells.add(registration)
    this.#setCellAttributes(element, options, this.#leafHeaderIDsByColumnID.get(options.cell.columnID), projection.spans)
    return ok(this.#scope.retain(() => {
      if (this.#cells.get(key) !== registration) return
      this.#cells.delete(key)
      const cells = this.#cellsByRow.get(options.cell.rowID)
      cells?.delete(registration)
      if (cells?.size === 0) this.#cellsByRow.delete(options.cell.rowID)
    }))
  }

  /**
   * A control inside a registered cell that the host removes while it holds focus, such as the retry button of a
   * failed cell once the load settles, leaves focus on the page body. The cell is the stable owner of what it holds,
   * so focus moves to it. Chromium reports a removal as a `focusout` without a related target while the element is
   * still connected, the same as a click on the page body, so a focus that left to nowhere is told apart a
   * microtask later: only an element that is gone was removed. A cell that left with its control, or focus the host
   * moved meanwhile, takes nothing.
   *
   * A control of a notice row of the body, such as the retry button of a failure notice, is in no cell and leaves
   * with the notice as soon as the retry starts; the table is its stable owner, and a grid puts the focus on
   * its current cell.
   */
  #focusLeft(event: FocusEvent): void {
    const target = event.target as Element | null
    const cell = target?.closest('[data-part="cell"]') as HTMLTableCellElement | null | undefined
    const owner = cell ?? (target?.closest('[data-part="body"]') == null ? null : this.#options.table)
    if (event.relatedTarget !== null || owner == null || owner === target) return
    const document = owner.ownerDocument
    if (!document.hasFocus()) return
    queueMicrotask(() => {
      if (!this.#scope.active || target?.isConnected !== false || !owner.isConnected) return
      const focused = document.activeElement
      if (focused !== null && focused !== document.body && focused !== document.documentElement) return
      if (cell != null) {
        const address = { rowID: cell.getAttribute('data-row-id') ?? '', columnID: cell.getAttribute('data-column-id') ?? '' }
        if (this.#cells.get(cellKey(address))?.element !== cell) return
      }
      // An owner reachable by script only leaves the tab order again when focus leaves it.
      if (!owner.hasAttribute('tabindex')) {
        owner.setAttribute('tabindex', '-1')
        // Leaving focus and ending the connection both put the owner back as it was.
        const release = this.#scope.retain(() => { stop(); owner.removeAttribute('tabindex') })
        const stop = bindEvent(this.#scope, owner, 'blur', release)
      }
      owner.focus({ preventScroll: true })
    })
  }

  public setDetailRowAttributes(element: HTMLTableRowElement, options: DataTableDetailRowOptions): void {
    this.#setDetailRowAttributes(element, options)
  }

  public setDetailCellAttributes(element: HTMLTableCellElement, options: DataTableDetailCellOptions): void {
    this.#setDetailCellAttributes(element, options)
  }

  public registerDetailRow(element: HTMLTableRowElement, options: DataTableDetailRowOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    this.#ensureProjectedRows(projection)
    if (!projectedTableDetails(projection.rows, projection.rowOffset).has(options.rowID)) {
      return domFailure('profile-view-mismatch', 'Registered DataTable detail row is not projected.', { rowID: options.rowID })
    }
    const current = this.#detailRows.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'DataTable detail row is already registered.', { rowID: options.rowID })
    this.#detailRows.set(options.rowID, { element, options })
    this.#setDetailRowAttributes(element, options)
    return ok(this.#scope.retain(() => { if (this.#detailRows.get(options.rowID)?.element === element) this.#detailRows.delete(options.rowID) }))
  }

  public registerDetailCell(element: HTMLTableCellElement, options: DataTableDetailCellOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    this.#ensureProjectedRows(projection)
    if (!projectedTableDetails(projection.rows, projection.rowOffset).has(options.rowID)) {
      return domFailure('profile-view-mismatch', 'Registered DataTable detail cell is not projected.', { rowID: options.rowID })
    }
    const current = this.#detailCells.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'DataTable detail cell is already registered.', { rowID: options.rowID })
    this.#detailCells.set(options.rowID, { element, options })
    this.#setDetailCellAttributes(element, options)
    return ok(this.#scope.retain(() => { if (this.#detailCells.get(options.rowID)?.element === element) this.#detailCells.delete(options.rowID) }))
  }

  public bindDetailDisclosure(element: HTMLElement, options: DataTableDetailDisclosureOptions): () => void {
    element.setAttribute('data-part', 'detail-disclosure')
    element.setAttribute('data-row-id', options.rowID)
    const update = (): void => {
      const attributes = detailDisclosureAttributes(this.getSnapshot(), { ...options, controls: detailElementID(options.rowID, this.#options.idPrefix) })
      element.setAttribute('aria-expanded', attributes['aria-expanded'])
      element.setAttribute('aria-disabled', attributes['aria-disabled'])
      setOptionalAttribute(element, 'aria-controls', attributes['aria-controls'])
    }
    const dispose = bindEvent(this.#scope, element, 'click', () => {
      if (options.disabled === true) return
      this.handleEvent({ type: 'set-row-detail-expanded', rowID: options.rowID, open: !detailOpen(this.getSnapshot(), options.rowID) })
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindSortTrigger(element: HTMLElement, options: DataTableSortTriggerOptions): () => void {
    const { update, dispose } = prepareSortTriggerBinding(this.#scope, element, options.columnID, this)
    this.#refreshers.add(update)
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: DataTableFilterControlOptions): () => void {
    const { update, dispose } = prepareFilterControlBinding(this.#scope, element, options, this)
    this.#refreshers.add(update)
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindSelectionControl(element: HTMLElement, options: DataTableSelectionControlOptions): () => void {
    element.setAttribute('data-part', 'selection-control')
    element.setAttribute('data-row-id', options.rowID)
    const update = (): void => {
      const { rowSelection, selection } = this.getProjection()
      setRowSelectionControlAttributes(element, {
        checked: rowSelected(rowSelection, options.rowID),
        disabled: rowSelectionDisabled(selection, options.rowID, options.disabled),
        role: rowSelectionControlRole(selection),
        group: this.#selectionGroup,
      })
    }
    const activate = (shiftKey: boolean): void => {
      const { selection } = this.getProjection()
      if (rowSelectionDisabled(selection, options.rowID, options.disabled)) return
      // A refused toggle leaves the native checkbox flipped, so the projection is written back.
      if (!this.handleEvent(rowSelectionActivationEvent(selection, options.rowID, shiftKey))) update()
    }
    const disposers = bindRowSelectionActivation(this.#scope, element, activate)
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { for (const dispose of disposers) dispose(); this.#refreshers.delete(update) })
  }

  public bindBulkSelectionControl(element: HTMLElement, options: DataTableBulkSelectionControlOptions): () => void {
    const { update, dispose } = prepareBulkSelectionBinding(this.#scope, element, options, {
      snapshot: () => this.getSnapshot(),
      rules: () => this.getProjection().selection,
      dispatch: event => this.handleEvent(event),
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindDisclosure(element: HTMLElement, options: DataTableDisclosureOptions): () => void {
    element.setAttribute('data-part', 'disclosure')
    element.setAttribute('data-row-id', options.rowID)
    const update = (): void => {
      const attributes = tableDisclosureAttributes(this.getSnapshot(), options)
      element.setAttribute('aria-expanded', attributes['aria-expanded'])
      element.setAttribute('aria-disabled', attributes['aria-disabled'])
    }
    const dispose = bindEvent(this.#scope, element, 'click', () => {
      if (options.disabled === true) return
      // The disclosure toggles what it states: the view's expansion, which a request still pending or failed has not changed.
      const snapshot = this.getSnapshot()
      const expansion = snapshot.state.expansion.filter((id) => id !== options.rowID)
      this.handleEvent({ type: 'set-expansion', expansion: tableGroupShownOpen(snapshot, options.rowID) ? expansion : [...expansion, options.rowID] })
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindEditor(element: DataTableEditorElement, options: DataTableEditorOptions): () => void {
    setEditorAttributes(element, options, 'editor')
    let composing = false
    // What the control held when focus entered it, which Escape gives back only when the table shows no value for the cell.
    let entered: TabularWireValue = readEditorDraft(element)
    let committed: TabularWireValue | undefined
    let rejected = false
    const update = (): void => {
      const failed = getTabularCellDisplayState(this.getSnapshot(), options.cell) === 'save-failed'
      if (failed || rejected) element.setAttribute('aria-invalid', 'true')
      else element.removeAttribute('aria-invalid')
    }
    const commit = (): boolean => {
      if (composing || !this.#scope.active || options.disabled === true || options.readOnly === true) return false
      const value = readEditorValue(element, options)
      rejected = !value.ok
      if (!value.ok) { update(); return false }
      // The same value twice in a row, as Enter followed by a blur, is one commit.
      if (committed === value.value) return false
      const accepted = this.handleEvent({ type: 'commit-values', changes: [{ cell: options.cell, value: value.value }] })
      if (accepted) committed = value.value
      update()
      return accepted
    }
    // What the cell holds now: the value of its own pending change, which the control keeps showing,
    // otherwise the projected value, so a failed or abandoned entry gives back what the table shows.
    const projected = (): TabularWireValue | undefined => {
      const pending = getTabularCellCommit(this.getSnapshot(), options.cell)
      if (pending !== null && pending.status === 'pending') return pending.value
      const projection = this.getProjection()
      const row = projectedTableRows(projection.rows, projection.rowOffset).get(options.cell.rowID)?.[0]
      return row?.kind === 'leaf' ? (row.cells as Readonly<Record<string, TabularWireValue>>)[options.cell.columnID] ?? null : undefined
    }
    const revert = (): void => {
      const held = projected()
      writeEditorDraft(element, held === undefined ? entered : held)
      rejected = false
      committed = undefined
      update()
    }
    const focus = (): void => {
      entered = readEditorDraft(element)
      committed = undefined
    }
    const keydown = (event: KeyboardEvent): void => {
      if (event.isComposing || composing) return
      if (event.key === 'Escape') { revert(); return }
      if (event.key !== 'Enter' || (element.tagName === 'TEXTAREA' && event.shiftKey)) return
      if (commit()) event.preventDefault()
    }
    const input = (): void => { rejected = false; committed = undefined; update() }
    const change = (): void => { if (editorCommitOn(element, options) === 'change') commit() }
    const blur = (event: FocusEvent): void => {
      const next = event.relatedTarget as Node | null
      if (composing || (next !== null && (element.contains(next) || options.ownsFocus?.(next) === true))) return
      // The window losing focus leaves the control focused; the person has not left it.
      if (next === null && element.ownerDocument.activeElement === element) return
      const policy = options.blur ?? 'commit'
      if (policy === 'commit') {
        if (!commit() && rejected) {
          // An invalid entry is never committed on blur; the control goes back to what it held and the revert is announced.
          revert()
          this.#announcer?.announceEditReverted({ cell: options.cell })
        }
      } else if (policy === 'cancel') revert()
    }
    const compositionStart = (): void => { composing = true }
    const compositionEnd = (): void => { composing = false }
    const disposers = [
      bindEvent(this.#scope, element, 'keydown', keydown),
      bindEvent(this.#scope, element, 'input', input),
      bindEvent(this.#scope, element, 'change', change),
      bindEvent(this.#scope, element, 'focus', focus),
      bindEvent(this.#scope, element, 'blur', blur),
      bindEvent(this.#scope, element, 'compositionstart', compositionStart),
      bindEvent(this.#scope, element, 'compositionend', compositionEnd),
    ]
    this.#refreshers.add(update)
    update()
    const registration = { commit, revert }
    this.#editors.set(cellKey(options.cell), registration)
    return this.#scope.retain(() => {
      for (const dispose of disposers) dispose()
      this.#refreshers.delete(update)
      if (this.#editors.get(cellKey(options.cell)) === registration) this.#editors.delete(cellKey(options.cell))
    })
  }

  /** Commits what the bound control of `cell` holds, as Enter does; false when its value is invalid or already committed. */
  public commitEditor(cell: TabularCellAddress): boolean {
    return this.#scope.active && this.#editors.get(cellKey(cell))?.commit() === true
  }

  /** Gives the bound control of `cell` the value it held when focus entered it. */
  public cancelEditor(cell: TabularCellAddress): boolean {
    const registration = this.#editors.get(cellKey(cell))
    if (!this.#scope.active || registration === undefined) return false
    registration.revert()
    return true
  }

  public bindColumnResizeHandle(element: HTMLElement, options: DataTableColumnResizeHandleOptions): () => void {
    return this.#columns.bindResizeHandle(element, options)
  }

  public bindColumnReorder(element: HTMLElement, options: DataTableColumnReorderOptions): () => void {
    return this.#columns.bindReorder(element, options)
  }

  public refresh(force = true): void {
    if (!this.#scope.active) return
    const projection = this.getProjection()
    const snapshot = this.getSnapshot()
    const previous = this.#appliedProjection ?? projection
    const sizes = this.getColumnSizeState()
    const schemaRevision = snapshot.state.columnSchemaRevision
    const generation = projection.generation
    this.#projectionGeneration = generation
    if (force || this.#appliedLoadState !== getTabularLoadStatus(snapshot)) this.setTableAttributes()
    else if (this.#appliedRowCount !== rowCountAttribute(snapshot)) this.#syncRowCount()
    if (this.#rows.size > 0 && (force || previous.rows !== projection.rows)) {
      this.#ensureProjectedRows(projection)
      for (const registration of this.#rows.values()) {
        this.#setRowAttributes(registration.element, registration.options, this.#projectedRowsByID.get(registration.options.rowID), force)
      }
    }
    if (this.#detailRows.size > 0 && (force || previous.rows !== projection.rows)) {
      for (const { element, options } of this.#detailRows.values()) this.#setDetailRowAttributes(element, options, force)
    }
    // A resize changes only the layout's custom properties; cells are reprojected for a new column set.
    const columnsChanged = force || previous.columns !== projection.columns || schemaRevision !== this.#appliedSchemaRevision
    if (this.#detailCells.size > 0 && columnsChanged) {
      for (const { element, options } of this.#detailCells.values()) this.#setDetailCellAttributes(element, options, force)
    }
    if (columnsChanged || sizes !== this.#appliedColumnSizes) this.#columns.sync()
    // A header is projected when it mounts, which can be before its column's pin is known.
    if (columnsChanged) {
      for (const header of this.#options.table.querySelectorAll<HTMLTableCellElement>('[data-part="column-header"]')) {
        const options = this.#headerOptions.get(header)
        if (options !== undefined) this.setHeaderCellAttributes(header, options)
      }
    }
    // Merged cells follow the projection generation, so a sort or a page reprojects them too.
    const cellsChanged = columnsChanged || previous.spans !== projection.spans
    if (this.#cells.size > 0 && cellsChanged) {
      this.#ensureProjectedColumns(projection, snapshot)
      for (const registration of this.#cells.values()) {
        this.#setCellAttributes(registration.element, registration.options, this.#leafHeaderIDsByColumnID.get(registration.options.cell.columnID), projection.spans, force)
      }
    }
    const cellStatuses = snapshot.state.cellStatuses
    const commits = snapshot.state.commits
    if ((cellStatuses !== this.#appliedCellStatuses || commits !== this.#appliedCommits) && !(this.#cells.size > 0 && cellsChanged)) {
      for (const rowID of [...changedStatusRows(this.#appliedCellStatuses, cellStatuses), ...changedCommitRows(this.#appliedCommits, commits)]) {
        for (const { element, options } of this.#cellsByRow.get(rowID) ?? []) this.#setCellState(element, options, snapshot)
      }
    }
    this.#appliedCellStatuses = cellStatuses
    this.#appliedCommits = commits
    const groupStatuses = getTabularGroupStatuses(snapshot)
    if (groupStatuses !== this.#appliedGroupStatuses && !force && previous.rows === projection.rows) {
      this.#ensureProjectedRows(projection)
      for (const statuses of [this.#appliedGroupStatuses, groupStatuses]) {
        for (const rowID of statuses?.keys() ?? []) {
          const registration = this.#rows.get(rowID)
          if (registration !== undefined) this.#setRowAttributes(registration.element, registration.options, this.#projectedRowsByID.get(rowID), false)
        }
      }
    }
    this.#appliedGroupStatuses = groupStatuses
    if (!force && previous.rows === projection.rows) this.#refreshRowStates(previous, projection)
    this.#appliedProjection = projection
    this.#appliedColumnSizes = sizes
    this.#appliedSchemaRevision = schemaRevision
    for (const refresh of this.#refreshers) refresh()
  }

  /**
   * Rows written again with the rows already carry their state. Otherwise a change of selection writes the rows
   * whose selected state changed and marks their merged groups, and a change of the merged cells marks every
   * mounted row again. Cost: O(selection delta * group size); O(1) while nothing changed.
   */
  #refreshRowStates(previous: DataTableProjection, projection: DataTableProjection): void {
    const selectionChanged = previous.rowSelection !== projection.rowSelection
    if (this.#rows.size === 0 || (!selectionChanged && previous.spans === projection.spans)) return
    this.#ensureProjectedRows(projection)
    const rows = tableSpanGroupRows(projection.rows, projection.spans, projection.rowSelection)
    const changed: TabularRowID[] = []
    if (selectionChanged) {
      const delta = selectionDelta(previous.rowSelection, projection.rowSelection)
      const write = (rowID: TabularRowID): void => {
        const registration = this.#rows.get(rowID)
        if (registration === undefined || this.#projectedRowsByID.get(rowID)?.[0].kind !== 'leaf') return
        const selected = rowSelected(projection.rowSelection, rowID)
        if (selected === rowSelected(previous.rowSelection, rowID)) return
        setOptionalAttribute(registration.element, 'data-selected', selected ? '' : undefined)
        changed.push(rowID)
      }
      if (delta === null) for (const rowID of this.#rows.keys()) write(rowID)
      else for (const ids of delta) for (const rowID of ids) write(rowID)
    }
    if (previous.spans !== projection.spans) {
      for (const [rowID, registration] of this.#rows) {
        const index = this.#projectedRowsByID.get(rowID)?.[2]
        writeSpanGroupMarker(registration.element, index !== undefined && projection.spans.count > 0 && spanGroupActive(rows, rowID, index))
      }
    } else if (projection.spans.count > 0) {
      projectSpanGroups({
        ...rows,
        indexOf: rowID => this.#projectedRowsByID.get(rowID)?.[2],
        write: (rowID, marked) => writeSpanGroupMarker(this.#rows.get(rowID)?.element, marked),
      }, changed)
    }
  }

  #setCellState(element: HTMLTableCellElement, options: DataTableCellOptions, snapshot: TabularSnapshot): void {
    const state = cellStateAttributes(snapshot, options.cell, options.errorDescriptionID)
    setOptionalAttribute(element, 'aria-disabled', options.disabled === true ? 'true' : undefined)
    setOptionalAttribute(element, 'data-state', state['data-state'])
    setOptionalAttribute(element, 'aria-busy', state['aria-busy'])
    if (options.errorDescriptionID !== undefined) setOptionalAttribute(element, 'aria-describedby', state['aria-describedby'])
  }

  public disconnect(): void {
    if (!this.#scope.active) return
    this.#scope.disconnect()
    this.#unsubscribeCommands()
    this.#announcer?.dispose()
    this.#columns.dispose()
    this.#rows.clear()
    this.#cells.clear()
    this.#cellsByRow.clear()
    this.#detailRows.clear()
    this.#detailCells.clear()
    this.#projectedRowsByID = NO_TABLE_ROWS
    this.#projectedColumnIndexes.clear()
    this.#headerMetricsByNodeID.clear()
    this.#headerMetricsByColumnID.clear()
    this.#headerElementIDsByNodeID.clear()
    this.#leafHeaderIDsByColumnID.clear()
    this.#projectedRows = null
    this.#projectedColumns = null
    this.#projectedColumnSchemaRevision = null
    this.#appliedProjection = null
    this.#appliedColumnSizes = null
    this.#refreshers.clear()
    clearAttributes(this.#options.table, ['data-scope', 'data-part', 'data-state', 'aria-busy'])
    if (this.#ownsController) this.controller.dispose()
  }

  #updated(): void {
    this.refresh(false)
    this.#options.onSnapshotChange?.(this.getSnapshot())
  }

  #setRowAttributes(element: HTMLTableRowElement, options: DataTableRowOptions, row: TableRowLookup | undefined, identity = true): void {
    if (identity) {
      element.setAttribute('data-part', 'row')
      element.setAttribute('data-row-id', options.rowID)
    }
    const snapshot = this.getSnapshot()
    const projection = this.getProjection()
    const spanActive = row !== undefined && projection.spans.count > 0
      && spanGroupActive(tableSpanGroupRows(projection.rows, projection.spans, projection.rowSelection), options.rowID, row[2])
    const selected = row?.[0].kind === 'leaf' && rowSelected(projection.rowSelection, options.rowID)
    const attributes = tableRowAttributes(row, headerRowCount(snapshot), getTabularGroupStatuses(snapshot), { disabled: options.disabled, selected, spanActive })
    setOptionalAttribute(element, 'data-selected', attributes['data-selected'])
    setOptionalAttribute(element, 'data-span-active', attributes['data-span-active'])
    setOptionalAttribute(element, 'aria-rowindex', attributes['aria-rowindex'])
    setOptionalAttribute(element, 'aria-disabled', attributes['aria-disabled'])
    setOptionalAttribute(element, 'data-state', attributes['data-state'])
    setOptionalAttribute(element, 'aria-busy', attributes['aria-busy'])
    if (attributes['aria-level'] === undefined || attributes['aria-expanded'] === undefined) clearAttributes(element, ['aria-level', 'aria-expanded'])
    else {
      element.setAttribute('aria-level', attributes['aria-level'])
      element.setAttribute('aria-expanded', attributes['aria-expanded'])
    }
  }

  #setCellAttributes(
    element: HTMLTableCellElement,
    options: DataTableCellOptions,
    headerID: string | undefined,
    spans: TabularSpanProjection,
    identity = true,
  ): void {
    if (identity) {
      element.setAttribute('data-part', 'cell')
      element.setAttribute('data-row-id', options.cell.rowID)
      element.setAttribute('data-column-id', options.cell.columnID)
    }
    if (headerID === undefined) element.removeAttribute('headers')
    else element.setAttribute('headers', headerID)
    const span = tableCellSpanAttributes(spans, options.cell)
    setOptionalAttribute(element, 'colspan', span.colspan)
    setOptionalAttribute(element, 'rowspan', span.rowspan)
    // A host that still renders a covered cell gets it out of the table's layout and accessibility tree.
    if (span.covered) element.setAttribute('hidden', '')
    else element.removeAttribute('hidden')
    this.#setCellState(element, options, this.getSnapshot())
    // A cell that spans columns is as wide as the columns it covers.
    this.#columns.layout.projectCell(element, options.cell.columnID, span.colspan === undefined ? undefined : this.#spannedColumnIDs(options.cell.columnID, Number(span.colspan)))
  }

  #setDetailRowAttributes(element: HTMLTableRowElement, options: DataTableDetailRowOptions, identity = true): void {
    const projection = this.getProjection()
    this.#ensureProjectedRows(projection)
    const position = projectedTableDetails(projection.rows, projection.rowOffset).get(options.rowID)
    const attributes = tableDetailRowAttributes(options.rowID, position, headerRowCount(this.getSnapshot()), this.#options.idPrefix)
    if (identity) {
      element.setAttribute('data-part', 'detail-row')
      element.setAttribute('data-row-id', options.rowID)
    }
    element.id = attributes.id
    setOptionalAttribute(element, 'aria-rowindex', attributes['aria-rowindex'])
  }

  /** The detail's one cell is as wide as every visible column together. */
  #setDetailCellAttributes(element: HTMLTableCellElement, options: DataTableDetailCellOptions, identity = true): void {
    if (identity) {
      element.setAttribute('data-part', 'detail')
      element.setAttribute('data-row-id', options.rowID)
    }
    element.colSpan = Math.max(1, this.#visibleColumnIDs().length)
  }

  #spannedColumnIDs(columnID: TabularColumnID, count: number): readonly TabularColumnID[] {
    const { start, center, end } = this.getProjection().columns
    const ordered = [...start, ...center, ...end]
    const first = ordered.indexOf(columnID)
    return first < 0 ? [columnID] : ordered.slice(first, first + count)
  }

  #projectedRow(projection: DataTableProjection, rowID: string): TableRowLookup | undefined {
    this.#ensureProjectedRows(projection)
    return this.#projectedRowsByID.get(rowID)
  }

  #ensureProjectedRows(projection: DataTableProjection): void {
    if (this.#projectedRows === projection.rows) return
    this.#projectedRows = projection.rows
    this.#projectedRowsByID = projectedTableRows(projection.rows, projection.rowOffset)
  }

  #ensureProjectedColumns(projection: DataTableProjection, snapshot: TabularSnapshot): void {
    const schemaRevision = snapshot.state.acceptedViewState.kind === 'none'
      ? null
      : snapshot.state.columnSchemaRevision
    if (this.#projectedColumns === projection.columns && this.#projectedColumnSchemaRevision === schemaRevision) return
    if (this.#projectedColumns !== null
      && this.#projectedColumnSchemaRevision === schemaRevision
      && sameProjectedColumns(this.#projectedColumns, projection.columns)) {
      this.#projectedColumns = projection.columns
      return
    }
    this.#projectedColumns = projection.columns
    this.#projectedColumnSchemaRevision = schemaRevision
    this.#projectedColumnIndexes.clear()
    this.#headerMetricsByNodeID.clear()
    this.#headerMetricsByColumnID.clear()
    this.#headerElementIDsByNodeID.clear()
    this.#leafHeaderIDsByColumnID.clear()
    let index = 1
    for (const columns of [projection.columns.start, projection.columns.center, projection.columns.end]) {
      for (const columnID of columns) this.#projectedColumnIndexes.set(columnID, index++)
    }
    for (const metric of headerMetricsFromColumnIndexes(snapshot, this.#projectedColumnIndexes)) {
      this.#headerMetricsByNodeID.set(metric.headerNodeID, metric)
      const elementID = headerElementID(metric.headerNodeID, this.#options.idPrefix)
      this.#headerElementIDsByNodeID.set(metric.headerNodeID, elementID)
      if (metric.columnID !== null) {
        this.#headerMetricsByColumnID.set(metric.columnID, metric)
        this.#leafHeaderIDsByColumnID.set(metric.columnID, elementID)
      }
    }
  }

  #hasCell(projection: DataTableProjection, snapshot: TabularSnapshot, cell: TabularCellAddress): boolean {
    if (this.#projectedRow(projection, cell.rowID) === undefined) return false
    this.#ensureProjectedColumns(projection, snapshot)
    return this.#projectedColumnIndexes.has(cell.columnID)
  }
}

function setOptionalAttribute(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) element.removeAttribute(name)
  else element.setAttribute(name, value)
}

function sameProjectedColumns(left: DataTableProjection['columns'], right: DataTableProjection['columns']): boolean {
  return sameIDs(left.start, right.start) && sameIDs(left.center, right.center) && sameIDs(left.end, right.end)
}

function sameIDs(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

/** The id the host gives the element that describes a failed cell, which the cell's `errorDescriptionID` names. */
export { cellErrorElementID as getTabularCellErrorElementID } from './projection.js'
/** The id of the element that explains why an edit cannot commit, which the editor's `aria-errormessage` names. */
export { editorErrorElementID as getTabularEditorErrorElementID } from './projection.js'
/** Whether a row's selection control is inert: its own `disabled`, a selection mode that holds no row, or a row the host excludes. */
export { rowSelectionDisabled as isTabularRowSelectionDisabled } from './bindings/selection.js'

export type {
  TabularDOMClipboardFailure,
  TabularDOMClipboardOptions,
  TabularDOMColumnMoveAnnouncement,
  TabularDOMCommitFailureAnnouncement,
  TabularDOMCopyResult,
  TabularDOMPasteResult,
  TabularDOMEditRevertAnnouncement,
  TabularDOMEditorBlur,
  TabularDOMEditorCommitOn,
  TabularDOMEditorElement,
  TabularDOMEditorErrorOptions,
  TabularDOMLiveRegionOptions,
  TabularDOMLoadAnnouncement,
  TabularDOMSelectionAnnouncement,
} from './tabular.contracts.js'

export type {
  DataTableController,
  DataTableEvent,
  DataTableProjection,
  DataTableUpdate,
} from '@sectile/tabular/data-table'

export type {
  TabularCellAddress,
  TabularColumnDefinition,
  TabularColumnID,
  TabularError,
  TabularHeaderNode,
  TabularQuery,
  TabularRow,
  TabularRowSelection,
  TabularViewResponse,
} from '@sectile/tabular'
