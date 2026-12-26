import { type DataTableController, type DataTableEvent, type DataTableOptions, type TabularAbandonOptions, tryCreateDataTable } from './data-table.js'
import { synchronizeTabularView } from '../source/source.js'
import { scanGridAxis } from '@sectile/core/grid'
import { fail, nextRevision, ok, sameQueryValue, visibleRowIndexOf } from '../foundation.js'
import { dataTableModelOf, getTabularCellSpan, isTabularCellCovered, prepareControlledDataTableState, projectDataTableState, stateFollowers, windowKeeps } from './table-state.js'
import { createPreparedViewResponse } from '../source/source.view.js'
import { getTabularCellValue, normalizeEditValue } from '../model/cell-values.js'
import { getTabularCellCommit } from '../model/commits.js'
import { tryResolveTabularLimits } from '../model/model.js'
import type {
  TabularCellAddress,
  TabularColumnSchema,
  TabularColumnID,
  TabularCommand,
  TabularControlledValues,
  TabularControlledOwnership,
  TabularGroupID,
  TabularLimits,
  TabularResult,
  TabularProjectedRow,
  TabularRow,
  TabularRowID,
  TabularRequestFailure,
  TabularRowSelection,
  TabularSelectionRules,
  TabularSnapshot,
  TabularSpanProjection,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'

export type GridProfileKind = 'data-grid' | 'data-tree-grid'
export type GridDirection = 'left' | 'right' | 'up' | 'down'
export type GridEditCancelReason = 'escape' | 'focus-transfer' | 'cell-removed' | 'source-reset' | 'application'

/** The cursor on the detail of an expanded row: a detail has one cell for the whole row, found by its parent. */
export interface GridDetailCursor {
  readonly kind: 'detail'
  readonly rowID: TabularRowID
}

/** What the cursor can stand on: a cell, or the detail row of an expanded row. */
export type GridCursorTarget = TabularCellAddress | GridDetailCursor

export function isGridDetailCursor(target: GridCursorTarget | null): target is GridDetailCursor {
  return target !== null && 'kind' in target
}

export interface GridCursorState {
  /** The cursor target. A merged cell is addressed by its owner, never by a cell it covers. */
  readonly current: GridCursorTarget | null
  /**
   * The column a vertical move keeps while the cursor passes through merged cells: a move up or down
   * returns to it as soon as a cell is there, and a horizontal move or a focus resets it. Null while the
   * cursor sits in the column it means.
   */
  readonly preferredColumnID: TabularColumnID | null
}

/** A cursor as a host supplies it; the preferred column is optional. */
export interface GridCursorInput {
  readonly current: GridCursorTarget | null
  readonly preferredColumnID?: TabularColumnID | null
}

/** `preserve` starts from the cell's value (Enter, F2, double click); `replace` starts from what was typed. */
export type GridEditEntry = 'preserve' | 'replace'

/** What the source holds for the edited cell when it differs from the value the edit began with. */
export interface GridEditConflict {
  readonly sourceValue: TabularWireValue
}

/**
 * One edit session. `baseValue` is the accepted value the edit began from, which the commit carries so a source
 * can compare before it writes. `draft` follows the editor (a string for text, a boolean for a checkbox), which
 * lets a recycled editor restore it; `error` is the editor's or the source's account of why it cannot commit.
 */
export type GridEditState =
  | { readonly kind: 'navigation' }
  | {
      readonly kind: 'editing'
      readonly cell: TabularCellAddress
      readonly entry: GridEditEntry
      readonly baseValue: TabularWireValue
      readonly draft: TabularWireValue
      readonly error: unknown
      readonly conflict: GridEditConflict | null
    }

/**
 * An edit as a host supplies it. Everything after the cell takes the value that the grid's edit of this cell has, else
 * the one a fresh edit would have, once the row is loaded.
 */
export type GridEditInput =
  | { readonly kind: 'navigation' }
  | {
      readonly kind: 'editing'
      readonly cell: TabularCellAddress
      readonly entry?: GridEditEntry
      readonly baseValue?: TabularWireValue
      readonly draft?: TabularWireValue
      readonly error?: unknown
      readonly conflict?: GridEditConflict | null
    }

/** What happens to an edit when focus moves to another cell: it commits, is canceled, or stays open. */
export type GridEditSettlement =
  | { readonly kind: 'commit'; readonly value: TabularWireValue }
  | { readonly kind: 'cancel' }
  | { readonly kind: 'keep' }

/**
 * The cells from `anchor` to `focus`: the rectangle the two corners span in the projected row order and the
 * visible column order. It is kept by IDs, separate from row selection, so it survives a render but not a
 * query, a source or a column change. The cursor stays on the anchor while the focus end moves.
 */
export interface GridCellRange {
  readonly anchor: TabularCellAddress
  readonly focus: TabularCellAddress
}

/**
 * A cell range resolved against the projection. The indexes are positions in `GridProfileProjection.rows` and
 * in the visible columns (start, center, end), both ends included. `contains` is a constant-time lookup
 * whatever the size of the range.
 */
export interface GridCellRangeProjection extends GridCellRange {
  readonly firstRowIndex: number
  readonly lastRowIndex: number
  readonly firstColumnIndex: number
  readonly lastColumnIndex: number
  contains(cell: TabularCellAddress): boolean
}

export interface GridProfileState {
  readonly revision: number
  readonly tabular: TabularSnapshot
  readonly cursor: GridCursorState
  readonly edit: GridEditState
  /** The cell range, or null; only grids with `cellSelection` ever hold one. */
  readonly cellRange: GridCellRange | null
}

export interface GridProfileRow {
  /**
   * A row, the detail of an expanded row, or one gap for each unloaded range of a window. A gap has no
   * cells and no cursor stop; a detail has no cells and one cursor stop, which `GridDetailCursor` names.
   */
  readonly row: TabularProjectedRow
  /** A detail and a gap carry a key that identifies the entry only; neither is a row ID. */
  readonly rowID: TabularRowID | TabularGroupID
  readonly parentRowID: TabularGroupID | null
  readonly depth: number
  readonly cells: readonly TabularCellAddress[]
}

export interface GridExpansionState {
  readonly expandedRowIDs: readonly TabularGroupID[]
}

export interface GridProfileProjection {
  readonly generation: number
  readonly rows: readonly GridProfileRow[]
  /** Absolute position of the first projected row; window views carry positions in their gaps. */
  readonly rowOffset: number
  readonly columns: {
    readonly start: readonly TabularColumnID[]
    readonly center: readonly TabularColumnID[]
    readonly end: readonly TabularColumnID[]
  }
  /** The merged body cells of the loaded rows; `count` is 0 when no column declares a span. */
  readonly spans: TabularSpanProjection
  /** `visual` draws a merge and keeps every cell in the accessibility tree; `merged` also states it with ARIA and omits covered cells. */
  readonly spanSemantics: GridSpanSemantics
  readonly cursor: GridCursorState
  readonly edit: GridEditState
  /** Whether Shift with an arrow extends a cell range, and Shift with Space selects the row instead. */
  readonly cellSelection: boolean
  /** The cell range with its resolved bounds, or null. */
  readonly cellRange: GridCellRangeProjection | null
  readonly rowSelection: TabularRowSelection
  /** How many rows can be selected and which can; the bulk controls read it. */
  readonly selection: TabularSelectionRules
  readonly expansion: GridExpansionState
  /** The leaf rows whose detail is open, loaded or not. */
  readonly detailExpansion: readonly TabularRowID[]
  /** How many of `rows` are details; `aria-rowcount` adds them to the total. */
  readonly detailRowCount: number
  /** Whether a paste may write the cell: an enabled cell of a leaf row whose column can be edited and that no merge stands for. */
  canEditCell(cell: TabularCellAddress): boolean
  /** Whether `focus-cell` takes it. */
  canFocusCell(cell: TabularCellAddress): boolean
}

export type GridSpanSemantics = 'visual' | 'merged'

interface GridProfileDomain {
  readonly generation: number
  readonly rows: readonly GridProfileRow[]
  readonly columns: GridProfileProjection['columns']
  readonly spans: TabularSpanProjection
  readonly orderedColumns: readonly TabularColumnID[]
  readonly cells: readonly TabularCellAddress[]
  readonly cellsByRow: ReadonlyMap<TabularRowID | TabularGroupID, ReadonlyMap<TabularColumnID, TabularCellAddress>>
  readonly rowByID: ReadonlyMap<TabularRowID | TabularGroupID, GridProfileRow>
  readonly rowIndexByID: ReadonlyMap<TabularRowID | TabularGroupID, number>
  /** Where the detail of each expanded loaded row sits in `rows`, by parent row ID. */
  readonly detailIndexByParent: ReadonlyMap<TabularRowID, number>
  readonly columnIndexByID: ReadonlyMap<TabularColumnID, number>
  readonly editableColumnIDs: ReadonlySet<TabularColumnID>
  readonly canEditCell: (cell: TabularCellAddress) => boolean
  readonly canFocusCell: (cell: TabularCellAddress) => boolean
}

/**
 * A cursor move beyond one step: the first or last enabled cell of the cursor row (`row-start`, `row-end`)
 * or of the whole projection (`first`, `last`). Both ends are the projected edge, which is the loaded edge
 * of a window.
 */
export type GridEdgeDirection = 'row-start' | 'row-end' | 'first' | 'last'

export type GridInteractionEvent =
  /** Puts the cursor on a cell. An edit on another cell settles first as `settle` says, and is canceled without it. */
  | { readonly type: 'focus-cell'; readonly cell: TabularCellAddress; readonly settle?: GridEditSettlement }
  /** Puts the cursor on the detail row of an expanded row, for a pointer or focus that lands inside it. */
  | { readonly type: 'focus-detail'; readonly rowID: TabularRowID; readonly settle?: GridEditSettlement }
  /**
   * `count` repeats an `up` or `down` move as one jump of that many rows, clamped to the projected edge and
   * never wrapping, which is how a page key moves. It is a positive safe integer and needs the `stop` boundary.
   * `extendRowSelection` takes the row selection along to the row that the move reaches, as `extend-row-selection`
   * does from the row it left. A row that cannot be selected does not hold the move back.
   */
  | { readonly type: 'move-cell'; readonly direction: GridDirection | GridEdgeDirection; readonly count?: number; readonly boundary?: 'stop' | 'wrap-axis'; readonly extendRowSelection?: boolean }
  /**
   * Starts editing the cell, or the cursor's cell. `replace` entry starts from `draft` (empty when absent) instead
   * of the cell's value. A cell whose commit is pending cannot be edited, and a saved or failed marker ends here.
   */
  | { readonly type: 'begin-edit'; readonly cell?: TabularCellAddress; readonly entry?: GridEditEntry; readonly draft?: TabularWireValue }
  /** The editor's value as it is now; it clears the edit's error, because the person is correcting it. */
  | { readonly type: 'set-edit-draft'; readonly draft: TabularWireValue }
  /** The editor could not turn its draft into a value; null clears the error. Commit is not attempted. */
  | { readonly type: 'set-edit-error'; readonly error: unknown }
  /** Settles the edit with `value`: it leaves editing at once and issues the commit, which the source answers later. */
  | { readonly type: 'commit-edit'; readonly value: TabularWireValue }
  | { readonly type: 'cancel-edit'; readonly reason: GridEditCancelReason }
  /** DataTreeGrid only: opens, closes (`open`) or toggles (omitted) the group row the cursor is on. */
  | { readonly type: 'set-cursor-row-expanded'; readonly open?: boolean }
  /**
   * Sets the cell range, or clears it with null. Both ends must be projected cells and the range at most
   * `limits.maxRangeCells`. The cursor goes to the anchor. Needs `cellSelection`.
   */
  | { readonly type: 'set-cell-range'; readonly range: GridCellRange | null }
  /**
   * Moves the focus end of the cell range one step as `move-cell` moves the cursor, starting a range at the
   * cursor's cell when there is none. A range that returns to one cell is cleared. Needs `cellSelection`.
   */
  | { readonly type: 'extend-cell-range'; readonly direction: GridDirection | GridEdgeDirection; readonly count?: number }

type DispatchedInteraction = Exclude<GridInteractionEvent, { readonly type: 'set-cursor-row-expanded' }>

/** What an interaction asks of the table state beside its own: a commit, the end of a saved marker or a longer row selection. */
type GridBaseEvent = Extract<DataTableEvent, { readonly type: 'commit-values' | 'clear-value-commit' | 'extend-row-selection' }>

interface GridInteractionResult {
  readonly cursor: GridCursorState
  readonly edit: GridEditState
  readonly cellRange: GridCellRange | null
  readonly commands: readonly GridEditCommand[]
  readonly baseEvent: GridBaseEvent | null
}

export type GridProfileEvent = DataTableEvent | GridInteractionEvent

export type GridEditCommand =
  | { readonly type: 'begin-edit'; readonly cell: TabularCellAddress }
  | { readonly type: 'cancel-edit'; readonly cell: TabularCellAddress; readonly reason: GridEditCancelReason }

export type GridProfileCommand = TabularCommand | GridEditCommand

export interface GridProfileUpdate {
  readonly snapshot: GridProfileState
  readonly commands: readonly GridProfileCommand[]
}

export interface GridProfileControlledOwnership extends TabularControlledOwnership {
  readonly cursor?: boolean
  readonly edit?: boolean
}

export interface GridProfileControlledValues extends TabularControlledValues {
  readonly cursor?: GridCursorInput
  readonly edit?: GridEditInput
}

export interface GridProfileOptions extends Omit<DataTableOptions, 'controlled' | 'initialValues'> {
  readonly controlled?: GridProfileControlledOwnership
  readonly initialValues?: GridProfileControlledValues
  /** How a merged cell is stated to assistive technology. Defaults to `visual`. */
  readonly spanSemantics?: GridSpanSemantics
  /** Lets Shift with an arrow extend a cell range, and Shift with Space select the focused row. Defaults to false. */
  readonly cellSelection?: boolean
  readonly isCellDisabled?: (cell: TabularCellAddress) => boolean
  readonly onCursorChange?: (state: GridCursorState) => void
  readonly onEditStateChange?: (state: GridEditState) => void
  /** Called when the cell range changes, with the new range or null. */
  readonly onCellRangeChange?: (range: GridCellRange | null) => void
}

export interface GridProfileController {
  getSnapshot(): GridProfileState
  getProjection(): GridProfileProjection
  dispatch(event: GridProfileEvent, expectedRevision?: number): TabularResult<GridProfileUpdate>
  synchronizeView(response: TabularViewResponse): TabularResult<GridProfileState>
  syncControlledValues(values: GridProfileControlledValues): TabularResult<GridProfileState>
  requestView(): TabularResult<GridProfileState>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<GridProfileState>
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<GridProfileState>
  subscribeCommands(listener: (command: GridProfileCommand) => void): () => void
  attachRequestExecutor(listener: (command: Extract<GridProfileCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  dispose(): void
}

function nextGridProfileRevision(revision: number): TabularResult<number> {
  return nextRevision(revision)
}

export function createGridProfileController(
  kind: GridProfileKind,
  options: GridProfileOptions,
): TabularResult<GridProfileController> {
  const interaction = normalizeInteractionOptions(options)
  if (!interaction.ok) return interaction
  const controlled = options.controlled ?? {}
  const initialValues = options.initialValues ?? {}
  const base = tryCreateDataTable({
    ...options,
    controlled: {
      ...(controlled.query === undefined ? {} : { query: controlled.query }),
      ...(controlled.rowSelection === undefined ? {} : { rowSelection: controlled.rowSelection }),
      ...(controlled.columnState === undefined ? {} : { columnState: controlled.columnState }),
      ...(controlled.accessState === undefined ? {} : { accessState: controlled.accessState }),
      ...(controlled.expansion === undefined ? {} : { expansion: controlled.expansion }),
      ...(controlled.detailExpansion === undefined ? {} : { detailExpansion: controlled.detailExpansion }),
    },
    initialValues: {
      ...(initialValues.query === undefined ? {} : { query: initialValues.query }),
      ...(initialValues.rowSelection === undefined ? {} : { rowSelection: initialValues.rowSelection }),
      ...(initialValues.columnState === undefined ? {} : { columnState: initialValues.columnState }),
      ...(initialValues.accessState === undefined ? {} : { accessState: initialValues.accessState }),
      ...(initialValues.expansion === undefined ? {} : { expansion: initialValues.expansion }),
      ...(initialValues.detailExpansion === undefined ? {} : { detailExpansion: initialValues.detailExpansion }),
    },
  })
  return base.ok ? ok(new GridProfileRuntime(kind, options, base.value, interaction.value)) : base
}

interface NormalizedInteractionOptions {
  readonly controlledCursor: boolean
  readonly controlledEdit: boolean
  readonly cursor: GridCursorState | undefined
  readonly edit: GridEditState | undefined
}

/** What a step of the grid tells: its commands, and the cursor and edit that the owners hear of. */
interface GridStep {
  readonly commands: readonly GridEditCommand[]
  readonly cursor: GridCursorState
  readonly edit: GridEditState
}

class GridProfileRuntime implements GridProfileController {
  readonly #kind: GridProfileKind
  readonly #options: GridProfileOptions
  readonly #base: DataTableController
  readonly #controlledCursor: boolean
  readonly #controlledEdit: boolean
  readonly #listeners = new Set<(command: GridProfileCommand) => void>()
  readonly #unsubscribeBase: () => void
  #snapshot: GridProfileState
  #domain: GridProfileDomain | null = null
  #domainRows: readonly TabularProjectedRow[] | null = null
  #domainColumnState: TabularSnapshot['state']['columnState'] | null = null
  #domainSchema: TabularColumnSchema | null = null
  #rangeResolved: { readonly range: GridCellRange; readonly domain: GridProfileDomain; readonly projection: GridCellRangeProjection } | null = null
  #pendingDefaultCursor: GridCursorState | undefined
  #pendingDefaultEdit: GridEditState | undefined
  /** An edit of the grid on a cell that the owner of the cursor has not moved to yet. */
  #awaitedEdit: Extract<GridEditState, { readonly kind: 'editing' }> | null = null
  /** The edit last proposed to its owner, with the commands that wait for the answer. */
  #proposedEdit: { readonly edit: GridEditState; readonly commands: readonly GridEditCommand[] } | null = null
  /** What the step under way makes of the table's new state. */
  #follow: ((tabular: TabularSnapshot) => void) | null = null
  #disposed = false

  public constructor(kind: GridProfileKind, options: GridProfileOptions, base: DataTableController, interaction: NormalizedInteractionOptions) {
    this.#kind = kind
    this.#options = options
    this.#base = base
    this.#controlledCursor = interaction.controlledCursor
    this.#controlledEdit = interaction.controlledEdit
    this.#pendingDefaultCursor = interaction.controlledCursor ? undefined : interaction.cursor
    this.#pendingDefaultEdit = interaction.controlledEdit ? undefined : interaction.edit
    const initialCursor = interaction.controlledCursor ? interaction.cursor ?? freezeCursor(null) : freezeCursor(null)
    const initialEdit = interaction.controlledEdit ? interaction.edit ?? freezeNavigation() : freezeNavigation()
    this.#snapshot = freezeState(0, base.getSnapshot(), initialCursor, initialEdit, null)
    // A window that loads more blocks keeps the blocks of the cursor and edit rows, so the cursor stays where the person put it.
    windowKeeps.set(base, () => [this.#snapshot.cursor.current?.rowID ?? null, this.#snapshot.edit.kind === 'editing' ? this.#snapshot.edit.cell.rowID : null])
    stateFollowers.set(base, (tabular) => this.#followBase(tabular))
    this.#unsubscribeBase = base.subscribeCommands((command) => this.#emitAll([command]))
  }

  public getSnapshot(): GridProfileState { return this.#snapshot }

  public getProjection(): GridProfileProjection {
    const base = this.#base.getProjection()
    const domain = this.#domainFor(this.#snapshot, base)
    return projectDomain(domain, this.#snapshot, base, this.#options.spanSemantics ?? 'visual', this.#options.cellSelection === true, this.#rangeProjection(domain))
  }

  /** The range resolved against the domain, kept while neither the range nor the domain changes. */
  #rangeProjection(domain: GridProfileDomain): GridCellRangeProjection | null {
    const range = this.#snapshot.cellRange
    if (range === null) return null
    if (this.#rangeResolved !== null && this.#rangeResolved.range === range && this.#rangeResolved.domain === domain) return this.#rangeResolved.projection
    const projection = resolveCellRange(domain, range)
    this.#rangeResolved = projection === null ? null : { range, domain, projection }
    return projection
  }

  public dispatch(event: GridProfileEvent, expectedRevision: number = this.#snapshot.revision): TabularResult<GridProfileUpdate> {
    const ready = this.#ready(expectedRevision)
    if (!ready.ok) return ready
    if (event === null || typeof event !== 'object') {
      return fail('transition-rejection', 'invalid-data-table-event', 'Grid event must be a recognized event object.')
    }
    const before = this.#snapshot
    if (event.type === 'set-cursor-row-expanded') {
      const rowID = this.#snapshot.cursor.current?.rowID
      return rowID === undefined ? profileFailure('Expanding a row requires a cursor.')
        : this.dispatch({ type: 'set-row-expanded', rowID, ...(event.open === undefined ? {} : { open: event.open }) })
    }
    if (event.type === 'set-row-expanded') {
      if (this.#kind !== 'data-tree-grid') return profileFailure('DataGrid does not own hierarchical expansion.')
      if (this.#domainFor(this.#snapshot, this.#base.getProjection()).rowByID.get(event.rowID)?.row.kind !== 'group') {
        return profileFailure('Tree-grid expansion requires a projected group row.')
      }
    }
    if (isInteractionEvent(event)) return this.#dispatchInteraction(event)

    const previousBase = this.#base.getProjection()
    const previous = this.#domainFor(this.#snapshot, previousBase)
    if (contextRow(previous, event)) return profileFailure('Context-only rows cannot be selected.')
    const stepped = this.#step(() => this.#base.dispatch(event), (answered) => {
      let tabular = answered
      let proposedEdit = before.edit
      if (event.type === 'fail-value-commit') {
        // A failed commit on the cell the cursor still stands on puts the person back in the editor with the error.
        const reentry = this.#reenterFailedEdit(tabular, event.requestID)
        if (reentry?.kind === 'editing') {
          const cleared = this.#base.dispatch({ type: 'clear-value-commit', cell: reentry.cell })
          if (cleared.ok) {
            tabular = cleared.value.snapshot
            proposedEdit = reentry
          }
        }
      }
      const candidate = freezeState(before.revision, tabular, before.cursor, proposedEdit, before.cellRange)
      const nextDomain = this.#domainFor(candidate, this.#base.getProjection())
      const reconciled = reconcileInteractionState(this.#kind, previous, nextDomain, candidate, this.#options, event.type === 'replace-source' ? 'source-reset' : 'cell-removed')
      const interaction = this.#resolveInteraction(reconciled.cursor, reconciled.edit, reconciled.commands)
      const cellRange = retainCellRange(before.cellRange, previous, nextDomain, before.tabular.state, tabular.state)
      this.#snapshot = freezeState(before.revision + 1, tabular, interaction.cursor, interaction.edit, cellRange)
      return { commands: interaction.commands, cursor: reconciled.cursor, edit: interaction.proposedEdit }
    })
    if (!stepped.ok) return stepped
    const { result, snapshot, commands } = stepped.value
    return ok(Object.freeze({ snapshot, commands: Object.freeze([...commands, ...result.commands]) }))
  }

  public synchronizeView(response: TabularViewResponse): TabularResult<GridProfileState> {
    if (this.#disposed) return gridProfileDisposed('synchronize view responses')
    const before = this.#snapshot
    const pending = before.tabular.state.requestState.pendingRequest
    if (pending === null) return fail('transition-rejection', 'stale-request', 'No request is pending for this response.')
    const currentView = before.tabular.state.acceptedViewState.kind === 'none'
      ? null
      : before.tabular.state.acceptedViewState.view
    const prepared = synchronizeTabularView(pending, response, currentView, this.#options.limits)
    if (!prepared.ok) return prepared
    const profile = validateProfileRows(this.#kind, prepared.value.rows)
    if (!profile.ok) return profile
    const revision = nextGridProfileRevision(before.revision)
    if (!revision.ok) return revision
    const previous = this.#domainFor(before, this.#base.getProjection())
    const stepped = this.#step(() => this.#base.synchronizeView(createPreparedViewResponse(pending, currentView, prepared.value)), (tabular) => {
      let { cursor } = before
      let edit = fillEdit(before.edit, tabular.state)
      const provisional = freezeState(before.revision, tabular, cursor, edit, before.cellRange)
      this.#snapshot = provisional
      const nextDomain = this.#domainFor(provisional, this.#base.getProjection())
      if (nextDomain.cells.length > 0 && this.#pendingDefaultCursor !== undefined) {
        cursor = this.#pendingDefaultCursor
        this.#pendingDefaultCursor = undefined
      }
      if (nextDomain.cells.length > 0 && this.#pendingDefaultEdit !== undefined) {
        edit = fillEdit(this.#pendingDefaultEdit, tabular.state)
        this.#pendingDefaultEdit = undefined
      }
      const candidate = freezeState(before.revision, tabular, cursor, edit, before.cellRange)
      const reconciled = reconcileInteractionState(this.#kind, previous, nextDomain, candidate, this.#options, 'cell-removed')
      // The one edited cell is compared with the source's value now, which is a lookup in the accepted view.
      const interaction = this.#resolveInteraction(reconciled.cursor, withEditConflict(reconciled.edit, tabular.state), reconciled.commands)
      const cellRange = retainCellRange(before.cellRange, previous, nextDomain, before.tabular.state, tabular.state)
      this.#snapshot = freezeState(revision.value, tabular, interaction.cursor, interaction.edit, cellRange)
      return { commands: interaction.commands, cursor: reconciled.cursor, edit: interaction.proposedEdit }
    })
    // A listener may have changed the grid in turn.
    return stepped.ok ? ok(this.#snapshot) : stepped
  }

  public syncControlledValues(values: GridProfileControlledValues): TabularResult<GridProfileState> {
    if (this.#disposed) return gridProfileDisposed('synchronize controlled values')
    const inputCursor = values.cursor
    const inputEdit = values.edit
    if ((inputCursor !== undefined) !== this.#controlledCursor || (inputEdit !== undefined) !== this.#controlledEdit) {
      return fail('transition-rejection', 'invalid-controlled-shape', 'Controlled grid values must preserve construction-time cursor and edit ownership.')
    }
    const before = this.#snapshot
    const givenCursor = inputCursor === undefined ? ok(before.cursor) : normalizeCursor(inputCursor)
    if (!givenCursor.ok) return givenCursor
    const model = dataTableModelOf(this.#base)
    const statedEdit = inputEdit === undefined ? ok(before.edit) : normalizeEdit(inputEdit, model.limits, before.edit)
    if (!statedEdit.ok) return statedEdit
    const givenEdit = fillEdit(statedEdit.value, before.tabular.state)
    const cursorMoved = !sameCursor(before.cursor, givenCursor.value)
    const editMoved = !sameEdit(before.edit, givenEdit)
    // An edit that the owner opens takes a cursor of the grid with it, and a cursor of the owner opens the edit that waited for it.
    const cursor = editMoved && !this.#controlledCursor && givenEdit.kind === 'editing' ? freezeCursor(givenEdit.cell) : givenCursor.value
    const awaited = this.#awaitedEdit
    const edit = cursorMoved && awaited !== null && sameTarget(cursor.current, awaited.cell) ? awaited : givenEdit
    const previousBase = this.#base.getProjection()
    const previous = this.#domainFor(this.#snapshot, previousBase)
    const { cursor: _cursor, edit: _edit, ...tabularValues } = values
    const prepared = prepareControlledDataTableState(model, this.#snapshot.tabular.state, tabularValues)
    if (!prepared.ok) return prepared
    const revision = nextGridProfileRevision(this.#snapshot.revision)
    if (!revision.ok) return revision
    const tabularRevision = nextRevision(this.#snapshot.tabular.revision)
    if (!tabularRevision.ok) return tabularRevision
    const preparedSnapshot = Object.freeze({
      revision: tabularRevision.value,
      state: prepared.value.state,
    })
    const candidate = freezeState(
      this.#snapshot.revision,
      preparedSnapshot,
      cursor,
      edit,
      this.#snapshot.cellRange,
    )
    const nextBase = projectDataTableState(model, prepared.value.state)
    const nextDomain = this.#domainFor(candidate, nextBase)
    // Only what the owner changed can be refused. What it left alone, and what the grid holds, follows the rows and columns.
    if (cursorMoved || editMoved) {
      const checkedEdit = this.#controlledEdit ? edit : freezeNavigation()
      const checkedCursor = cursorMoved || checkedEdit.kind === 'editing' ? cursor : freezeCursor(null)
      const valid = validateInteractionState(this.#kind, nextDomain, checkedCursor, checkedEdit, this.#options)
      if (!valid.ok) return valid
    }
    const left = edit.kind === 'editing' && !sameTarget(cursor.current, edit.cell)
    // A cursor on a row that is not loaded waits for its rows, which no value of an owner brings.
    const reconciled = !left && cursor.current !== null && !nextDomain.rowByID.has(cursor.current.rowID)
      ? { cursor, edit, commands: NO_EDIT_COMMANDS }
      : reconcileInteractionState(this.#kind, previous, nextDomain, candidate, this.#options, left ? 'focus-transfer' : 'cell-removed')
    const canonicalValues: TabularControlledValues = Object.freeze({
      ...(tabularValues.query === undefined ? {} : { query: prepared.value.state.query }),
      ...(tabularValues.rowSelection === undefined ? {} : { rowSelection: prepared.value.state.rowSelection }),
      ...(tabularValues.columnState === undefined ? {} : { columnState: prepared.value.state.columnState }),
      ...(tabularValues.accessState === undefined ? {} : { accessState: prepared.value.state.accessState }),
      ...(tabularValues.expansion === undefined ? {} : { expansion: prepared.value.state.expansion }),
      ...(tabularValues.detailExpansion === undefined ? {} : { detailExpansion: prepared.value.state.detailExpansion }),
    })
    const stepped = this.#step(() => this.#base.syncControlledValues(canonicalValues), (tabular) => {
      const nextEdit = this.#controlledEdit ? edit : reconciled.edit
      const cellRange = retainCellRange(before.cellRange, previous, nextDomain, before.tabular.state, tabular.state)
      this.#awaitedEdit = null
      this.#snapshot = freezeState(revision.value, tabular, this.#controlledCursor ? cursor : reconciled.cursor, nextEdit, cellRange)
      return {
        commands: this.#controlledEdit ? (editMoved ? this.#ownedEditCommands(before.edit, edit) : NO_EDIT_COMMANDS)
          : edit === awaited && nextEdit.kind === 'editing' ? [Object.freeze({ type: 'begin-edit' as const, cell: nextEdit.cell })]
          : reconciled.commands,
        // The owner knows what it changed itself, and is told what follows from it.
        cursor: cursorMoved ? before.cursor : reconciled.cursor,
        edit: editMoved ? before.edit : reconciled.edit,
      }
    })
    return stepped.ok ? ok(this.#snapshot) : stepped
  }

  public requestView(): TabularResult<GridProfileState> {
    const updated = this.dispatch({ type: 'request-view' })
    return updated.ok ? ok(updated.value.snapshot) : updated
  }

  public failRequest(requestID: number, details: TabularRequestFailure): TabularResult<GridProfileState> {
    if (this.#disposed) return gridProfileDisposed('fail requests')
    return this.#withRequestOutcome((base) => base.failRequest(requestID, details))
  }

  public abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<GridProfileState> {
    if (this.#disposed) return gridProfileDisposed('abandon requests')
    return this.#withRequestOutcome((base) => base.abandonRequest(requestID, options))
  }

  /** A request outcome changes only Tabular state, so the grid keeps its cursor and edit. */
  #withRequestOutcome(apply: (base: DataTableController) => TabularResult<TabularSnapshot>): TabularResult<GridProfileState> {
    const { revision: current, cursor, edit, cellRange } = this.#snapshot
    const revision = nextGridProfileRevision(current)
    if (!revision.ok) return revision
    const stepped = this.#step(() => apply(this.#base), (tabular) => {
      this.#snapshot = freezeState(revision.value, tabular, cursor, edit, cellRange)
      return { commands: NO_EDIT_COMMANDS, cursor, edit }
    })
    return stepped.ok ? ok(this.#snapshot) : stepped
  }

  public subscribeCommands(listener: (command: GridProfileCommand) => void): () => void {
    if (!this.#disposed) this.#listeners.add(listener)
    let active = true
    return () => { if (active) { active = false; this.#listeners.delete(listener) } }
  }

  public attachRequestExecutor(listener: (command: Extract<GridProfileCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void> {
    if (this.#disposed) return gridProfileDisposed('attach request executors')
    return this.#base.attachRequestExecutor(listener)
  }

  public dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#unsubscribeBase()
    this.#listeners.clear()
    this.#domain = null
    this.#domainRows = null
    this.#domainColumnState = null
    this.#domainSchema = null
    this.#base.dispose()
  }

  #dispatchInteraction(event: DispatchedInteraction): TabularResult<GridProfileUpdate> {
    const before = this.#snapshot
    const reduced = reduceInteraction(this.#kind, before, this.#domainFor(before, this.#base.getProjection()), event, this.#options, dataTableModelOf(this.#base).limits)
    if (!reduced.ok) return reduced
    const { cursor, edit, cellRange, baseEvent } = reduced.value
    // A change of table state is the base's alone; the grid hands it over and keeps whatever it answers. The commit goes
    // through even when the edit is controlled, and the selection follows a move even when the cursor is: only what an
    // owner holds waits. A row that cannot be selected leaves the move as it is.
    const stepped = this.#step((): TabularResult<{ readonly commands: readonly GridProfileCommand[] }> => {
      const answered = baseEvent === null ? null : this.#base.dispatch(baseEvent)
      if (answered !== null && (answered.ok || baseEvent?.type !== 'extend-row-selection')) return answered
      this.#followBase(before.tabular)
      return ok({ commands: NO_EDIT_COMMANDS })
    }, (tabular) => {
      const interaction = this.#resolveInteraction(cursor, edit, reduced.value.commands)
      // The range is not controlled, so it follows the event even while a controlled cursor waits for its host.
      this.#snapshot = freezeState(before.revision + 1, tabular, interaction.cursor, interaction.edit, cellRange)
      return { commands: interaction.commands, cursor, edit: interaction.proposedEdit }
    })
    if (!stepped.ok) return stepped
    const { result, snapshot, commands } = stepped.value
    return ok(Object.freeze({ snapshot, commands: result.commands.length === 0 ? commands : Object.freeze([...commands, ...result.commands]) }))
  }

  /** The edit a failed commit puts the person back into: the cursor's own cell, still editable, whose newest commit failed. */
  #reenterFailedEdit(tabular: TabularSnapshot, requestID: number): GridEditState | null {
    const current = this.#snapshot
    const cursor = current.cursor.current
    if (current.edit.kind !== 'navigation' || cursor === null || isGridDetailCursor(cursor)) return null
    const { commits } = tabular.state
    const record = commits.records.get(requestID)
    if (record === undefined || record.status !== 'failed' || commits.rows.get(cursor.rowID)?.get(cursor.columnID)?.requestID !== requestID) return null
    if (record.failedCells !== null && record.failedCells.get(cursor.rowID)?.has(cursor.columnID) !== true) return null
    const change = record.changes.find((candidate) => sameCell(candidate.cell, cursor))
    if (change === undefined || !editableCell(this.#kind, this.#domainFor(current, this.#base.getProjection()), cursor, this.#options)) return null
    return freezeEditing(cursor, { entry: 'preserve', baseValue: change.baseValue, draft: change.value, error: record.error ?? FAILED_COMMIT_ERROR })
  }

  #ready(expectedRevision: number): TabularResult<true> {
    if (this.#disposed) return gridProfileDisposed('dispatch events')
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== this.#snapshot.revision) {
      return fail('transition-rejection', 'stale-revision', 'Expected grid profile revision is stale.', { expectedRevision, currentRevision: this.#snapshot.revision })
    }
    const revision = nextGridProfileRevision(expectedRevision)
    return revision.ok ? ok(true) : revision
  }

  #domainFor(
    state: GridProfileState,
    base: ReturnType<DataTableController['getProjection']>,
  ): GridProfileDomain {
    const schema = state.tabular.state.acceptedViewState.kind === 'none'
      ? null
      : state.tabular.state.acceptedViewState.view.columnSchema
    if (this.#domain !== null
      && this.#domainRows === base.rows
      && this.#domainColumnState === state.tabular.state.columnState
      && this.#domainSchema === schema) return this.#domain
    this.#domain = createProfileDomain(this.#kind, state, base, this.#options)
    this.#domainRows = base.rows
    this.#domainColumnState = state.tabular.state.columnState
    this.#domainSchema = schema
    return this.#domain
  }

  #followBase(tabular: TabularSnapshot): void {
    const follow = this.#follow
    this.#follow = null
    follow?.(tabular)
  }

  /**
   * One step of the table and of the grid on it. `follow` stores what the grid makes of the table's new state before
   * anyone hears of the step, so a callback that goes on with the grid finds both in step. Told are the grid's commands,
   * then those of the table and the table's values, then the grid's own values. The first error of them is thrown at the end.
   */
  #step<Value>(
    operation: () => TabularResult<Value>,
    follow: (tabular: TabularSnapshot) => GridStep,
  ): TabularResult<{ readonly result: Value; readonly snapshot: GridProfileState; readonly commands: readonly GridEditCommand[] }> {
    const before = this.#snapshot
    const errors: unknown[] = []
    const attempt = (tell: () => void): void => { try { tell() } catch (error) { errors.push(error) } }
    const followed: { step?: GridStep; snapshot?: GridProfileState } = {}
    let result: TabularResult<Value> | null = null
    this.#follow = (tabular) => {
      const step = follow(tabular)
      followed.step = step
      followed.snapshot = this.#snapshot
      attempt(() => this.#emitAll(step.commands))
    }
    attempt(() => { result = operation() })
    this.#follow = null
    const { step, snapshot } = followed
    if (step !== undefined && snapshot !== undefined) attempt(() => this.#notifyInteraction(before, step.cursor, step.edit, snapshot.cellRange))
    if (errors.length > 0) throw errors[0]
    const answered = result! as TabularResult<Value>
    return answered.ok ? ok({ result: answered.value, snapshot: snapshot!, commands: step!.commands }) : answered
  }

  #emitAll(commands: readonly GridProfileCommand[]): void {
    const listeners = [...this.#listeners]
    let firstError: unknown
    let failed = false
    for (const command of commands) {
      for (const listener of listeners) {
        try { listener(command) }
        catch (error) {
          if (!failed) { failed = true; firstError = error }
        }
      }
    }
    if (failed) throw firstError
  }

  /**
   * What the grid holds itself takes effect at once, and what its owner holds stays until the owner answers. An edit that
   * opens on another cell waits for the cursor there. `proposedEdit` is what the owner is told.
   */
  #resolveInteraction(
    cursor: GridCursorState,
    edit: GridEditState,
    commands: readonly GridEditCommand[],
  ): { readonly cursor: GridCursorState; readonly edit: GridEditState; readonly proposedEdit: GridEditState; readonly commands: readonly GridEditCommand[] } {
    const held = this.#snapshot
    const waits = this.#controlledCursor && !this.#controlledEdit && edit.kind === 'editing' && !sameTarget(held.cursor.current, edit.cell)
    if (waits) this.#awaitedEdit = edit
    else if (edit.kind === 'editing' || !sameCursor(held.cursor, cursor)) this.#awaitedEdit = null
    const nextEdit = this.#controlledEdit ? held.edit : waits ? freezeNavigation() : edit
    if (this.#controlledEdit) this.#proposedEdit = sameEdit(held.edit, edit) ? null : { edit, commands }
    return Object.freeze({
      cursor: this.#controlledCursor ? held.cursor : cursor,
      edit: nextEdit,
      proposedEdit: this.#controlledEdit ? edit : nextEdit,
      commands: this.#controlledEdit && !sameEdit(held.edit, edit) ? NO_EDIT_COMMANDS
        : waits ? commands.filter((command) => command.type !== 'begin-edit') : commands,
    })
  }

  /**
   * The commands of an edit that its owner changed: those the grid proposed it with, which waited for the owner, and
   * otherwise the end of the former edit and the start of the next.
   */
  #ownedEditCommands(previous: GridEditState, next: GridEditState): readonly GridEditCommand[] {
    const proposed = this.#proposedEdit
    this.#proposedEdit = null
    if (proposed !== null && sameEdit(proposed.edit, next)) return proposed.commands
    if (previous.kind === 'editing' && next.kind === 'editing' && sameCell(previous.cell, next.cell)) return NO_EDIT_COMMANDS
    const commands: GridEditCommand[] = []
    if (previous.kind === 'editing') commands.push(freezeCancel(previous.cell, 'application'))
    if (next.kind === 'editing') commands.push(Object.freeze({ type: 'begin-edit', cell: next.cell }))
    return Object.freeze(commands)
  }

  #notifyInteraction(previous: GridProfileState, cursor: GridCursorState, edit: GridEditState, cellRange: GridCellRange | null): void {
    let firstError: unknown
    let failed = false
    if (!sameCursor(previous.cursor, cursor)) {
      try { this.#options.onCursorChange?.(cursor) }
      catch (error) { failed = true; firstError = error }
    }
    if (!sameEdit(previous.edit, edit)) {
      try { this.#options.onEditStateChange?.(edit) }
      catch (error) {
        if (!failed) { failed = true; firstError = error }
      }
    }
    if (!sameRange(previous.cellRange, cellRange)) {
      try { this.#options.onCellRangeChange?.(cellRange) }
      catch (error) {
        if (!failed) { failed = true; firstError = error }
      }
    }
    if (failed) throw firstError
  }
}

function reduceInteraction(
  kind: GridProfileKind,
  state: GridProfileState,
  domain: GridProfileDomain,
  event: DispatchedInteraction,
  options: GridProfileOptions,
  limits: TabularLimits,
): TabularResult<GridInteractionResult> {
  // A range survives only the events that state it: whatever else moves the cursor or starts an edit ends it.
  const result = (cursor: GridCursorState, edit: GridEditState, commands: readonly GridEditCommand[] = NO_EDIT_COMMANDS, baseEvent: GridBaseEvent | null = null): TabularResult<GridInteractionResult> => (
    ok(Object.freeze({ cursor, edit, cellRange: null, commands, baseEvent }))
  )
  if (event.type === 'set-cell-range' || event.type === 'extend-cell-range') {
    if (options.cellSelection !== true) return fail('transition-rejection', 'invalid-cell-range', 'Cell ranges need the cellSelection option.')
    if (state.edit.kind === 'editing') return invalidEditTarget(state.edit.cell, 'Cell ranges are suspended while editing.')
    const range = event.type === 'set-cell-range' ? setCellRange(domain, event.range) : extendCellRange(domain, state, event, options)
    if (!range.ok) return range
    if (range.value !== null) {
      const area = cellRangeArea(domain, range.value)
      if (area > limits.maxRangeCells) {
        return fail('resource-rejection', 'range-cell-ceiling-exceeded', 'The cell range exceeds the configured ceiling.', { actual: area, ceiling: limits.maxRangeCells })
      }
    }
    // The cursor stays on the anchor, so a plain move starts from where the range began.
    return ok(Object.freeze({
      cursor: range.value === null || sameTarget(state.cursor.current, range.value.anchor) ? state.cursor : freezeCursor(range.value.anchor),
      edit: state.edit,
      cellRange: range.value,
      commands: NO_EDIT_COMMANDS,
      baseEvent: null,
    }))
  }
  if (event.type === 'focus-cell') {
    const target = findCell(domain, event.cell)
    // A covered cell hands the cursor to its owner and remembers the column that was asked for.
    const owner = target === null ? null : spanOwner(domain, target)
    if (owner === null || disabled(options, owner)) return invalidEditTarget(event.cell, 'Focus target must be an enabled projected cell.')
    const preferred = owner.columnID === event.cell.columnID ? null : event.cell.columnID
    if (state.edit.kind === 'editing' && sameCell(state.edit.cell, owner)) return result(freezeCursor(owner, preferred), state.edit)
    const settled = settleEdit(state, event.settle, limits)
    if (!settled.ok) return settled
    // `keep` leaves the edit open and the cursor where it is: the person has not finished.
    return settled.value.kept ? result(state.cursor, state.edit) : result(freezeCursor(owner, preferred), freezeNavigation(), settled.value.commands, settled.value.baseEvent)
  }
  if (event.type === 'focus-detail') {
    if (!domain.detailIndexByParent.has(event.rowID)) return invalidEditTarget(null, 'Focus target must be the detail row of an open row.')
    const from = state.cursor.current
    const preferred = state.cursor.preferredColumnID ?? (from !== null && !isGridDetailCursor(from) ? from.columnID : null)
    const settled = settleEdit(state, event.settle, limits)
    if (!settled.ok) return settled
    return settled.value.kept
      ? result(state.cursor, state.edit)
      : result(freezeCursor(detailTarget(event.rowID), preferred), freezeNavigation(), settled.value.commands, settled.value.baseEvent)
  }
  if (event.type === 'move-cell') {
    if (state.edit.kind === 'editing') return invalidEditTarget(state.edit.cell, 'Navigation is suspended while editing.')
    const invalid = invalidCellMove(event)
    if (invalid !== null) return invalid
    const moved = moveCell(domain, state.cursor, event.direction, event.boundary ?? 'stop', options, event.count)
    const from = state.cursor.current?.rowID
    const rowID = moved.current?.rowID
    const selects = event.extendRowSelection === true && from !== undefined && rowID !== undefined && from !== rowID
    return result(moved, state.edit, NO_EDIT_COMMANDS, selects ? Object.freeze({ type: 'extend-row-selection' as const, rowID, from }) : null)
  }
  if (event.type === 'begin-edit') {
    const target = event.cell ?? state.cursor.current
    // A detail has no cell to edit; its content handles its own input.
    const requested = isGridDetailCursor(target) ? null : target
    const found = requested === null ? null : findCell(domain, requested)
    // A column-spanned cell edits its owner's column; a covered address means its owner.
    const cell = found === null ? requested : spanOwner(domain, found)
    if (cell === null || !editableCell(kind, domain, cell, options)) return invalidEditTarget(cell, 'Editing requires an enabled editable leaf cell.')
    const entry = event.entry ?? 'preserve'
    if (entry !== 'preserve' && entry !== 'replace') return invalidEditTarget(cell, 'Edit entry must be preserve or replace.')
    const given = event.draft === undefined ? null : normalizeEditValue(event.draft, cell, limits)
    if (given !== null && !given.ok) return given
    if (state.edit.kind === 'editing' && sameCell(state.edit.cell, cell)) {
      // Already editing here: a draft, as typing into a cell the editor has not taken focus in yet, replaces the text.
      return result(freezeCursor(cell), given === null ? state.edit : freezeEditing(cell, { ...state.edit, draft: given.value }))
    }
    if (getTabularCellCommit(state.tabular, cell)?.status === 'pending') {
      return fail('transition-rejection', 'edit-commit-pending', 'A cell whose commit is pending cannot be edited.', { cell })
    }
    const baseValue = acceptedCellValue(state.tabular.state, cell)
    const draft = given === null ? startingDraft(entry, baseValue) : given.value
    const commands: GridEditCommand[] = state.edit.kind === 'editing' ? [freezeCancel(state.edit.cell, 'focus-transfer')] : []
    commands.push(Object.freeze({ type: 'begin-edit', cell: freezeCell(cell) }))
    // A saved or failed marker has said its piece once the person edits the cell again.
    const baseEvent = state.tabular.state.commitCellCount === 0 ? null : Object.freeze({ type: 'clear-value-commit' as const, cell: freezeCell(cell) })
    return result(freezeCursor(cell), freezeEditing(cell, { entry, baseValue, draft }), Object.freeze(commands), baseEvent)
  }
  if (state.edit.kind !== 'editing') return invalidEditTarget(state.cursor.current, 'Edit completion requires an active edit.')
  if (event.type === 'set-edit-draft') {
    const draft = normalizeEditValue(event.draft, state.edit.cell, limits)
    if (!draft.ok) return draft
    return sameQueryValue(state.edit.draft, draft.value) && state.edit.error === null
      ? result(state.cursor, state.edit)
      : result(state.cursor, freezeEditing(state.edit.cell, { ...state.edit, draft: draft.value, error: null }))
  }
  if (event.type === 'set-edit-error') {
    const error = event.error ?? null
    return state.edit.error === error ? result(state.cursor, state.edit) : result(state.cursor, freezeEditing(state.edit.cell, { ...state.edit, error }))
  }
  if (event.type === 'commit-edit') {
    const settled = settleEdit(state, { kind: 'commit', value: event.value }, limits)
    return settled.ok ? result(state.cursor, freezeNavigation(), settled.value.commands, settled.value.baseEvent) : settled
  }
  return result(state.cursor, freezeNavigation(), Object.freeze([freezeCancel(state.edit.cell, event.reason)]))
}

const NO_EDIT_COMMANDS: readonly GridEditCommand[] = Object.freeze([])
const FAILED_COMMIT_ERROR = Object.freeze({ code: 'commit-failed' })

/**
 * How an edit ends when another target takes the cursor, or when it commits. Without a settlement the edit is
 * canceled; an edit whose value did not change commits nothing and says it ended like a cancel.
 */
function settleEdit(
  state: GridProfileState,
  settle: GridEditSettlement | undefined,
  limits: TabularLimits,
): TabularResult<{ readonly kept: boolean; readonly commands: readonly GridEditCommand[]; readonly baseEvent: GridBaseEvent | null }> {
  const edit = state.edit
  if (edit.kind !== 'editing') return ok(Object.freeze({ kept: false, commands: NO_EDIT_COMMANDS, baseEvent: null }))
  if (settle?.kind === 'keep') return ok(Object.freeze({ kept: true, commands: NO_EDIT_COMMANDS, baseEvent: null }))
  if (settle === undefined || settle?.kind === 'cancel') {
    return ok(Object.freeze({ kept: false, commands: Object.freeze([freezeCancel(edit.cell, 'focus-transfer')]), baseEvent: null }))
  }
  if (settle?.kind !== 'commit') return invalidEditTarget(edit.cell, 'An edit ends by commit, cancel or keep.')
  const value = normalizeEditValue(settle.value, edit.cell, limits)
  if (!value.ok) return value
  if (sameQueryValue(value.value, edit.baseValue)) {
    return ok(Object.freeze({ kept: false, commands: Object.freeze([freezeCancel(edit.cell, 'application')]), baseEvent: null }))
  }
  const change = Object.freeze({ cell: freezeCell(edit.cell), value: value.value, baseValue: edit.baseValue })
  return ok(Object.freeze({ kept: false, commands: NO_EDIT_COMMANDS, baseEvent: Object.freeze({ type: 'commit-values' as const, changes: Object.freeze([change]) }) }))
}

/** The leaf row of a cell in the accepted view, or null when it is not loaded. Cost: one map read. */
function acceptedRow(state: TabularSnapshot['state'], cell: TabularCellAddress): Extract<TabularRow, { readonly kind: 'leaf' }> | null {
  if (state.acceptedViewState.kind === 'none') return null
  const { view } = state.acceptedViewState
  const row = view.rows[visibleRowIndexOf(view).indexes.get(cell.rowID) ?? -1]
  return row?.kind === 'leaf' ? row : null
}

/** The accepted view's value of a cell, which an edit starts from and a source change is compared with; null when absent. */
function acceptedCellValue(state: TabularSnapshot['state'], cell: TabularCellAddress): TabularWireValue {
  const row = acceptedRow(state, cell)
  return row === null ? null : getTabularCellValue(row.cells, cell.columnID)
}

/** `replace` starts from what is typed, and `preserve` from the cell's value. */
function startingDraft(entry: GridEditEntry, baseValue: TabularWireValue): TabularWireValue {
  return entry === 'replace' ? '' : baseValue
}

/** The parts that a host left out of an edit on a cell whose value is not known yet. */
const openParts = new WeakMap<GridEditState, { readonly baseValue: boolean; readonly draft: boolean }>()

/** Gives an edit whose row is loaded now the parts that its host left out. */
function fillEdit(edit: GridEditState, state: TabularSnapshot['state']): GridEditState {
  const open = openParts.get(edit)
  if (open === undefined || edit.kind !== 'editing' || acceptedRow(state, edit.cell) === null) return edit
  const baseValue = open.baseValue ? acceptedCellValue(state, edit.cell) : edit.baseValue
  return freezeEditing(edit.cell, { ...edit, baseValue, draft: open.draft ? startingDraft(edit.entry, baseValue) : edit.draft })
}

/** Sets or clears the conflict of the edit from the source's value now. Cost: one row lookup in the accepted view. */
function withEditConflict(edit: GridEditState, state: TabularSnapshot['state']): GridEditState {
  if (edit.kind !== 'editing') return edit
  const sourceValue = acceptedCellValue(state, edit.cell)
  const differs = !sameQueryValue(sourceValue, edit.baseValue)
  if (!differs) return edit.conflict === null ? edit : freezeEditing(edit.cell, { ...edit, conflict: null })
  if (edit.conflict !== null && sameQueryValue(edit.conflict.sourceValue, sourceValue)) return edit
  return freezeEditing(edit.cell, { ...edit, conflict: Object.freeze({ sourceValue }) })
}

function projectDomain(
  domain: GridProfileDomain,
  state: GridProfileState,
  base: ReturnType<DataTableController['getProjection']>,
  spanSemantics: GridSpanSemantics,
  cellSelection: boolean,
  cellRange: GridCellRangeProjection | null,
): GridProfileProjection {
  return Object.freeze({
    generation: domain.generation,
    rows: domain.rows,
    rowOffset: base.rowOffset,
    columns: domain.columns,
    spans: domain.spans,
    spanSemantics,
    cursor: state.cursor,
    edit: state.edit,
    cellSelection,
    cellRange,
    rowSelection: base.rowSelection,
    selection: base.selection,
    expansion: Object.freeze({ expandedRowIDs: base.expansion }),
    detailExpansion: base.detailExpansion,
    detailRowCount: base.detailRowCount,
    canEditCell: domain.canEditCell,
    canFocusCell: domain.canFocusCell,
  })
}

function createProfileDomain(
  kind: GridProfileKind,
  state: GridProfileState,
  base: ReturnType<DataTableController['getProjection']>,
  options: GridProfileOptions,
): GridProfileDomain {
  const columns = Object.freeze({ start: base.columns.start, center: base.columns.center, end: base.columns.end })
  const orderedColumns = Object.freeze([...columns.start, ...columns.center, ...columns.end])
  const cells: TabularCellAddress[] = []
  const cellsByRow = new Map<TabularRowID | TabularGroupID, ReadonlyMap<TabularColumnID, TabularCellAddress>>()
  const rowByID = new Map<TabularRowID | TabularGroupID, GridProfileRow>()
  const acceptedView = state.tabular.state.acceptedViewState.kind === 'none' ? null : state.tabular.state.acceptedViewState.view
  // The retained index counts data rows only, so it fits a projection without gaps.
  const retainedRowIndexes = kind === 'data-grid' && acceptedView !== null && base.rows.length === acceptedView.rows.length
    ? visibleRowIndexOf(acceptedView).indexes
    : null
  const mutableRowIndexes = retainedRowIndexes === null
    ? new Map<TabularRowID | TabularGroupID, number>()
    : null
  const rowIndexByID: ReadonlyMap<TabularRowID | TabularGroupID, number> = retainedRowIndexes ?? mutableRowIndexes!
  const columnIndexByID = new Map<TabularColumnID, number>()
  for (let index = 0; index < orderedColumns.length; index += 1) columnIndexByID.set(orderedColumns[index]!, index)
  const detailIndexByParent = new Map<TabularRowID, number>()
  const rows = profileRows(kind, base.rows, orderedColumns, { cells, cellsByRow, rowByID, rowIndexByID: mutableRowIndexes, detailIndexByParent })
  const schema = acceptedView?.columnSchema.columns ?? Object.freeze([])
  const editableColumnIDs = new Set(schema.filter((column) => column.capabilities?.includes('edit') === true).map((column) => column.id))
  const domain: GridProfileDomain = Object.freeze({
    generation: base.generation,
    rows,
    columns,
    spans: base.spans,
    orderedColumns,
    cells: Object.freeze(cells),
    cellsByRow,
    rowByID,
    rowIndexByID,
    detailIndexByParent,
    columnIndexByID,
    editableColumnIDs,
    canEditCell: (cell: TabularCellAddress): boolean => editableCell(kind, domain, cell, options),
    canFocusCell: (cell: TabularCellAddress): boolean => usableCell(domain, cell, options) !== null,
  })
  return domain
}

function profileRows(
  kind: GridProfileKind,
  rows: readonly TabularProjectedRow[],
  columns: readonly TabularColumnID[],
  index: {
    readonly cells: TabularCellAddress[]
    readonly cellsByRow: Map<TabularRowID | TabularGroupID, ReadonlyMap<TabularColumnID, TabularCellAddress>>
    readonly rowByID: Map<TabularRowID | TabularGroupID, GridProfileRow>
    readonly rowIndexByID: Map<TabularRowID | TabularGroupID, number> | null
    readonly detailIndexByParent: Map<TabularRowID, number>
  },
): readonly GridProfileRow[] {
  const { cells, cellsByRow, rowByID, rowIndexByID, detailIndexByParent } = index
  const output: GridProfileRow[] = []
  const ancestors: TabularGroupID[] = []
  for (const row of rows) {
    if (row.kind === 'detail') {
      // Found by its parent and never by ID: the key only identifies the entry. It sits at its leaf's level.
      detailIndexByParent.set(row.parentRowID, output.length)
      output.push(Object.freeze({
        row,
        rowID: `detail:${row.parentRowID}`,
        parentRowID: kind === 'data-tree-grid' ? ancestors.at(-1) ?? null : null,
        depth: kind === 'data-tree-grid' ? ancestors.length : 0,
        cells: Object.freeze([]),
      }))
      continue
    }
    if (row.kind === 'gap') {
      // Not registered by ID: the key only identifies the entry, and a row may carry the same text.
      output.push(Object.freeze({ row, rowID: `gap:${row.start}`, parentRowID: null, depth: 0, cells: Object.freeze([]) }))
      continue
    }
    let parentRowID: TabularGroupID | null = null
    let depth = 0
    if (row.kind === 'group') {
      ancestors.length = row.depth
      parentRowID = row.parentGroupID
      depth = row.depth
      ancestors[row.depth] = row.id
    } else if (kind === 'data-tree-grid') {
      parentRowID = ancestors.at(-1) ?? null
      depth = ancestors.length
    }
    const rowCells = (row as { readonly contextOnly?: boolean }).contextOnly === true
      ? []
      : columns.map((columnID) => freezeCell({ rowID: row.id, columnID }))
    const byColumn = new Map<TabularColumnID, TabularCellAddress>()
    for (const cell of rowCells) byColumn.set(cell.columnID, cell)
    const profile = Object.freeze({
      row,
      rowID: row.id,
      parentRowID,
      depth,
      cells: Object.freeze(rowCells),
    })
    rowIndexByID?.set(row.id, output.length)
    rowByID.set(row.id, profile)
    cellsByRow.set(row.id, byColumn)
    cells.push(...rowCells)
    output.push(profile)
  }
  return Object.freeze(output)
}

function validateProfileRows(kind: GridProfileKind, rows: readonly TabularRow[]): TabularResult<true> {
  if (kind === 'data-grid' && rows.some((row) => row.kind === 'group')) return profileFailure('DataGrid accepts only flat leaf-row views.')
  if (kind === 'data-grid') return ok(true)
  const ancestors: TabularGroupID[] = []
  for (const row of rows) {
    if (row.kind !== 'group') continue
    const expectedParent = row.depth === 0 ? null : ancestors[row.depth - 1] ?? null
    if (row.parentGroupID !== expectedParent) return profileFailure('DataTreeGrid group rows must form one ordered visible ancestry.')
    ancestors.length = row.depth
    ancestors[row.depth] = row.id
  }
  return ok(true)
}

function contextRow(domain: GridProfileDomain, event: GridProfileEvent): boolean {
  const context = (id: TabularRowID | TabularGroupID): boolean => (
    domain.rowByID.get(id)?.row as { readonly contextOnly?: boolean } | undefined
  )?.contextOnly === true
  if (event.type === 'toggle-row-selection') return context(event.rowID)
  if (event.type === 'set-row-selection-range') return context(event.anchorRowID) || context(event.rowID)
  return event.type === 'set-row-selection'
    && event.selection?.kind === 'explicit-rows'
    && Array.isArray(event.selection.rowIDs) && event.selection.rowIDs.some(context)
}

function reconcileInteractionState(
  kind: GridProfileKind,
  previous: GridProfileDomain,
  next: GridProfileDomain,
  state: GridProfileState,
  options: GridProfileOptions,
  reason: GridEditCancelReason,
): { readonly cursor: GridCursorState; readonly edit: GridEditState; readonly commands: readonly GridEditCommand[] } {
  const current = state.cursor.current
  if (isGridDetailCursor(current)) {
    // The detail stays while its row is open and loaded; otherwise the cursor goes back to the row's cell.
    const retainedDetail = next.detailIndexByParent.has(current.rowID)
    const fallbackTarget = retainedDetail ? null : fallbackCell(previous, next, current, options)
    const commands = state.edit.kind === 'editing' ? Object.freeze([freezeCancel(state.edit.cell, reason)]) : Object.freeze([])
    return Object.freeze({
      cursor: retainedDetail ? state.cursor : freezeCursor(fallbackTarget, null),
      edit: freezeNavigation(),
      commands,
    })
  }
  const found = current === null ? null : findCell(next, current)
  // A span that grew over the cursor's cell hands the cursor to its owner.
  const owner = found === null ? null : spanOwner(next, found)
  const retained = owner !== null && !disabled(options, owner)
  const fallback = retained ? owner : current === null ? null : fallbackCell(previous, next, current, options)
  const preferred = retained && current !== null && !sameCell(owner, current) ? current.columnID : retained ? state.cursor.preferredColumnID : null
  const editRetained = state.edit.kind === 'editing'
    && fallback !== null
    && sameCell(state.edit.cell, fallback)
    && editableCell(kind, next, fallback, options)
  const commands = state.edit.kind === 'editing' && !editRetained
    ? Object.freeze([freezeCancel(state.edit.cell, reason)])
    : Object.freeze([])
  return Object.freeze({ cursor: freezeCursor(fallback, preferred), edit: editRetained ? state.edit : freezeNavigation(), commands })
}

function fallbackCell(
  previous: GridProfileDomain,
  next: GridProfileDomain,
  current: GridCursorTarget,
  options: GridProfileOptions,
): TabularCellAddress | null {
  if (isGridDetailCursor(current)) {
    // A closed or removed detail hands the cursor to its row's first enabled cell, or the first one of the grid.
    const byColumn = next.cellsByRow.get(current.rowID)
    for (const columnID of next.orderedColumns) {
      const candidate = byColumn?.get(columnID)
      const usable = candidate === undefined ? null : usableCell(next, candidate, options)
      if (usable !== null) return usable
    }
    for (const candidate of next.cells) {
      const usable = usableCell(next, candidate, options)
      if (usable !== null) return usable
    }
    return null
  }
  // Detail, gap and context rows have no cells, so the place among the cells does not follow from the row's position.
  const left = findCell(previous, current)
  const index = left === null ? -1 : previous.cells.indexOf(left)
  for (let cursor = index + 1; cursor < previous.cells.length; cursor += 1) {
    const candidate = usableCell(next, previous.cells[cursor]!, options)
    if (candidate !== null) return candidate
  }
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = usableCell(next, previous.cells[cursor]!, options)
    if (candidate !== null) return candidate
  }
  for (const candidate of next.cells) {
    const usable = usableCell(next, candidate, options)
    if (usable !== null) return usable
  }
  return null
}

/** The enabled cell that stands for this address in the domain: the cell itself, or the owner that covers it. */
function usableCell(domain: GridProfileDomain, cell: TabularCellAddress, options: GridProfileOptions): TabularCellAddress | null {
  const found = findCell(domain, cell)
  if (found === null) return null
  const owner = spanOwner(domain, found)
  return disabled(options, owner) ? null : owner
}

/**
 * Moves the cursor one step. A merged cell is left from its far edge in the direction of travel, so
 * ArrowRight passes the whole span and ArrowDown the rows it covers, and every candidate resolves to
 * its owner. A vertical move aims at the preferred column, which the cursor keeps while it passes
 * through spans, and a horizontal move forgets it.
 */
function moveCell(
  domain: GridProfileDomain,
  cursor: GridCursorState,
  direction: GridDirection | GridEdgeDirection,
  boundary: 'stop' | 'wrap-axis',
  options: GridProfileOptions,
  count?: number,
): GridCursorState {
  const current = cursor.current
  const rows = domain.rows
  const columns = domain.orderedColumns
  if (rows.length === 0 || columns.length === 0) return freezeCursor(null)
  if (direction === 'first' || direction === 'last') return edgeCell(domain, direction === 'last', options) ?? cursor
  if (direction === 'row-start' || direction === 'row-end') {
    if (current === null) return edgeCell(domain, direction === 'row-end', options) ?? cursor
    // A detail is one stop for the whole row, so there is no edge to move to.
    if (isGridDetailCursor(current)) return cursor
    return rowEdgeCell(domain, current, direction === 'row-end', options) ?? cursor
  }
  if (count !== undefined && current !== null) return pageCell(domain, cursor, current, direction === 'up', count, options)
  if (current === null) {
    if (direction === 'left' || direction === 'up') {
      for (let index = domain.cells.length - 1; index >= 0; index -= 1) {
        const cell = usableCell(domain, domain.cells[index]!, options)
        if (cell !== null) return freezeCursor(cell)
      }
      return freezeCursor(null)
    }
    for (const candidate of domain.cells) {
      const cell = usableCell(domain, candidate, options)
      if (cell !== null) return freezeCursor(cell)
    }
    return freezeCursor(null)
  }
  const detail = isGridDetailCursor(current)
  // A detail has no column to leave from, so a horizontal move stays and a vertical move uses the column
  // the cursor came from, or the first.
  if (detail && (direction === 'left' || direction === 'right')) return cursor
  const row = detail ? domain.detailIndexByParent.get(current.rowID) ?? -1 : domain.rowIndexByID.get(current.rowID) ?? -1
  const column = detail
    ? domain.columnIndexByID.get(cursor.preferredColumnID ?? columns[0]!) ?? 0
    : domain.columnIndexByID.get(current.columnID) ?? -1
  if (row < 0 || column < 0) return freezeCursor(fallbackCell(domain, domain, current, options))
  const span = detail ? null : getTabularCellSpan(domain.spans, current)
  const owner = detail ? null : span?.owner ?? current
  const vertical = direction === 'up' || direction === 'down'
  const aimed = vertical ? cursor.preferredColumnID ?? (detail ? columns[0]! : current.columnID) : null
  const aimedColumn = aimed === null ? column : domain.columnIndexByID.get(aimed) ?? column
  const movement = scanGridAxis(rows.length, columns.length, {
    row: direction === 'down' ? row + (span?.rows ?? 1) - 1 : row,
    column: direction === 'right' ? column + (span?.columns ?? 1) - 1 : vertical ? aimedColumn : column,
  }, direction, {
    boundary,
    accepts: (candidateRow, candidateColumn) => {
      const entry = rows[candidateRow]!
      if (entry.row.kind === 'detail') return !(detail && entry.row.parentRowID === current.rowID)
      const candidate = domain.cellsByRow
        .get(entry.rowID)
        ?.get(columns[candidateColumn]!)
      if (candidate === undefined) return false
      const target = spanOwner(domain, candidate)
      return (owner === null || !sameCell(target, owner)) && !disabled(options, target)
    },
  })
  if (movement.kind !== 'found') return cursor
  const entry = rows[movement.position.row]!
  // The detail row is one stop; the cursor remembers the column it came from for the next vertical move.
  if (entry.row.kind === 'detail') return freezeCursor(detailTarget(entry.row.parentRowID), aimed)
  const found = domain.cellsByRow
    .get(entry.rowID)
    ?.get(columns[movement.position.column]!)
  if (found === undefined) return cursor
  const target = spanOwner(domain, found)
  return freezeCursor(target, aimed !== null && aimed !== target.columnID ? aimed : null)
}

function detailTarget(rowID: TabularRowID): GridDetailCursor { return Object.freeze({ kind: 'detail', rowID }) }

/** A move event the cursor cannot make: an unknown direction or boundary, or a page count that is not a positive safe integer. */
function invalidCellMove(event: Extract<GridInteractionEvent, { readonly type: 'move-cell' }>): TabularResult<never> | null {
  const { direction, count, boundary, extendRowSelection } = event
  if (!MOVE_DIRECTIONS.has(direction)) return fail('transition-rejection', 'invalid-cell-move', 'Unknown cursor move direction.', { direction })
  if (extendRowSelection !== undefined && typeof extendRowSelection !== 'boolean') return fail('transition-rejection', 'invalid-cell-move', 'extendRowSelection must be a boolean when stated.', { extendRowSelection })
  if (boundary !== undefined && boundary !== 'stop' && boundary !== 'wrap-axis') return fail('transition-rejection', 'invalid-cell-move', 'A move stops at the edge or wraps its axis.', { boundary })
  if (count === undefined) return null
  if (direction !== 'up' && direction !== 'down') return fail('transition-rejection', 'invalid-cell-move', 'Only an up or down move takes a count.', { direction, count })
  if (!Number.isSafeInteger(count) || count < 1 || (boundary ?? 'stop') !== 'stop') {
    return fail('transition-rejection', 'invalid-cell-move', 'A move count must be a positive safe integer and stops at the edge.', { count })
  }
  return null
}

const MOVE_DIRECTIONS: ReadonlySet<unknown> = new Set(['left', 'right', 'up', 'down', 'row-start', 'row-end', 'first', 'last'])

/** The first (or last) enabled cell of the projection: one step for a grid whose first cell is enabled. */
function edgeCell(domain: GridProfileDomain, fromEnd: boolean, options: GridProfileOptions): GridCursorState | null {
  const cells = domain.cells
  for (let index = fromEnd ? cells.length - 1 : 0; fromEnd ? index >= 0 : index < cells.length; index += fromEnd ? -1 : 1) {
    const cell = usableCell(domain, cells[index]!, options)
    if (cell !== null) return freezeCursor(cell)
  }
  return null
}

/**
 * The first (or last) enabled cell of the cursor's row, from the edge inward. A cell a merged cell of
 * another row covers belongs to that row and is passed over, so the cursor never leaves its row.
 */
function rowEdgeCell(domain: GridProfileDomain, current: TabularCellAddress, fromEnd: boolean, options: GridProfileOptions): GridCursorState | null {
  const byColumn = domain.cellsByRow.get(current.rowID)
  if (byColumn === undefined) return null
  const columns = domain.orderedColumns
  for (let index = fromEnd ? columns.length - 1 : 0; fromEnd ? index >= 0 : index < columns.length; index += fromEnd ? -1 : 1) {
    const found = byColumn.get(columns[index]!)
    if (found === undefined) continue
    const owner = spanOwner(domain, found)
    if (owner.rowID === current.rowID && !disabled(options, owner)) return freezeCursor(owner)
  }
  return null
}

/**
 * Moves `count` rows up or down in the aimed column, clamped to the projected edge. When the aimed row has
 * no enabled cell there, the move keeps looking toward the edge and then back toward the cursor, so a page
 * key that lands among disabled cells still moves. Typical cost is two map reads; the scan is bounded by the rows.
 */
function pageCell(
  domain: GridProfileDomain,
  cursor: GridCursorState,
  current: GridCursorTarget,
  up: boolean,
  count: number,
  options: GridProfileOptions,
): GridCursorState {
  const rows = domain.rows
  const detail = isGridDetailCursor(current)
  const row = detail ? domain.detailIndexByParent.get(current.rowID) ?? -1 : domain.rowIndexByID.get(current.rowID) ?? -1
  const column = detail
    ? domain.columnIndexByID.get(cursor.preferredColumnID ?? domain.orderedColumns[0]!) ?? 0
    : domain.columnIndexByID.get(current.columnID) ?? -1
  if (row < 0 || column < 0) return cursor
  const span = detail ? null : getTabularCellSpan(domain.spans, current)
  const owner = detail ? null : span?.owner ?? current
  const aimed = cursor.preferredColumnID ?? (detail ? domain.orderedColumns[0]! : current.columnID)
  const columnID = domain.orderedColumns[domain.columnIndexByID.get(aimed) ?? column]!
  const origin = up ? row : row + (span?.rows ?? 1) - 1
  const last = rows.length - 1
  const aim = up ? Math.max(0, origin - count) : Math.min(last, origin + count)
  const step = up ? -1 : 1
  const reach = (index: number): GridCursorTarget | null => {
    const entry = rows[index]!
    if (entry.row.kind === 'detail') return detail && entry.row.parentRowID === current.rowID ? null : detailTarget(entry.row.parentRowID)
    const found = domain.cellsByRow.get(entry.rowID)?.get(columnID)
    if (found === undefined) return null
    const target = spanOwner(domain, found)
    return (owner !== null && sameCell(target, owner)) || disabled(options, target) ? null : target
  }
  let target: GridCursorTarget | null = null
  for (let index = aim; target === null && index >= 0 && index <= last; index += step) target = reach(index)
  for (let index = aim - step; target === null && (up ? index < origin : index > origin); index -= step) target = reach(index)
  if (target === null) return cursor
  return freezeCursor(target, isGridDetailCursor(target) ? aimed : aimed !== target.columnID ? aimed : null)
}

function editableCell(
  kind: GridProfileKind,
  domain: GridProfileDomain,
  cell: TabularCellAddress,
  options: GridProfileOptions,
): boolean {
  const row = domain.rowByID.get(cell.rowID)?.row
  if (row === undefined || row.kind !== 'leaf' || disabled(options, cell)) return false
  // A row-spanned cell stands for several records, so it is read-only; a column-spanned cell edits its own column.
  const span = getTabularCellSpan(domain.spans, cell)
  if (span !== null && (span.rows > 1 || isTabularCellCovered(span, cell))) return false
  return domain.editableColumnIDs.has(cell.columnID) && (kind === 'data-grid' || row.kind === 'leaf')
}

/** The cell that owns this one's place: itself unless a merged cell covers it. */
function spanOwner(domain: GridProfileDomain, cell: TabularCellAddress): TabularCellAddress {
  const span = getTabularCellSpan(domain.spans, cell)
  return span === null ? cell : domain.cellsByRow.get(span.owner.rowID)?.get(span.owner.columnID) ?? cell
}

function findCell(domain: GridProfileDomain, cell: TabularCellAddress): TabularCellAddress | null {
  if (cell === null || typeof cell !== 'object') return null
  return domain.cellsByRow.get(cell.rowID)?.get(cell.columnID) ?? null
}

const INTERACTION_EVENTS: ReadonlySet<string> = new Set([
  'focus-cell', 'focus-detail', 'move-cell', 'begin-edit', 'set-edit-draft', 'set-edit-error', 'commit-edit', 'cancel-edit',
  'set-cell-range', 'extend-cell-range',
])

/** A range end as the cell that stands for it: the projected cell, or the owner of the merged cell that covers it. */
function rangeCorner(domain: GridProfileDomain, input: TabularCellAddress): TabularCellAddress | null {
  if (input === null || typeof input !== 'object' || typeof input.rowID !== 'string' || typeof input.columnID !== 'string') return null
  const found = findCell(domain, input)
  return found === null ? null : spanOwner(domain, found)
}

function setCellRange(domain: GridProfileDomain, input: GridCellRange | null): TabularResult<GridCellRange | null> {
  if (input === null) return ok(null)
  if (input === undefined || typeof input !== 'object') return fail('transition-rejection', 'invalid-cell-range', 'A cell range is two cells or null.')
  const anchor = rangeCorner(domain, input.anchor)
  const focus = rangeCorner(domain, input.focus)
  if (anchor === null || focus === null) return fail('transition-rejection', 'invalid-cell-range', 'Both ends of a cell range must be projected cells.')
  return ok(sameCell(anchor, focus) ? null : Object.freeze({ anchor: freezeCell(anchor), focus: freezeCell(focus) }))
}

/**
 * Moves the focus end of the range as the cursor would move from it, passing over a detail row, which holds no cell.
 * Cost: one cursor move, at most two.
 */
function extendCellRange(
  domain: GridProfileDomain,
  state: GridProfileState,
  event: Extract<GridInteractionEvent, { readonly type: 'extend-cell-range' }>,
  options: GridProfileOptions,
): TabularResult<GridCellRange | null> {
  const range = state.cellRange
  const origin = range?.anchor ?? state.cursor.current
  if (origin === null || isGridDetailCursor(origin)) return fail('transition-rejection', 'invalid-cell-range', 'Extending a cell range needs a cursor on a cell.')
  const invalid = invalidCellMove({ type: 'move-cell', direction: event.direction, ...(event.count === undefined ? {} : { count: event.count }) })
  if (invalid !== null) return invalid
  let cursor = freezeCursor(range?.focus ?? origin)
  let focus: TabularCellAddress | null = null
  for (let step = 0; step < 2 && focus === null; step += 1) {
    const moved = moveCell(domain, cursor, event.direction, 'stop', options, event.count)
    if (moved.current === null || sameTarget(moved.current, cursor.current)) break
    cursor = moved
    if (!isGridDetailCursor(moved.current)) focus = moved.current
  }
  if (focus === null) return ok(range)
  if (range !== null && sameCell(range.focus, focus)) return ok(range)
  return ok(sameCell(origin, focus) ? null : Object.freeze({ anchor: freezeCell(origin), focus: freezeCell(focus) }))
}

/** The rows by columns between the two ends, which the ceiling bounds. Cost: four map reads. */
function cellRangeArea(domain: GridProfileDomain, range: GridCellRange): number {
  const rows = [domain.rowIndexByID.get(range.anchor.rowID), domain.rowIndexByID.get(range.focus.rowID)]
  const columns = [domain.columnIndexByID.get(range.anchor.columnID), domain.columnIndexByID.get(range.focus.columnID)]
  if (rows[0] === undefined || rows[1] === undefined || columns[0] === undefined || columns[1] === undefined) return 0
  return (Math.abs(rows[0] - rows[1]) + 1) * (Math.abs(columns[0] - columns[1]) + 1)
}

/** The range against the domain's row and column order, or null when an end is no longer projected. Cost: four map reads. */
function resolveCellRange(domain: GridProfileDomain, range: GridCellRange): GridCellRangeProjection | null {
  const rowA = domain.rowIndexByID.get(range.anchor.rowID)
  const rowB = domain.rowIndexByID.get(range.focus.rowID)
  const columnA = domain.columnIndexByID.get(range.anchor.columnID)
  const columnB = domain.columnIndexByID.get(range.focus.columnID)
  if (rowA === undefined || rowB === undefined || columnA === undefined || columnB === undefined) return null
  const firstRowIndex = Math.min(rowA, rowB)
  const lastRowIndex = Math.max(rowA, rowB)
  const firstColumnIndex = Math.min(columnA, columnB)
  const lastColumnIndex = Math.max(columnA, columnB)
  return Object.freeze({
    anchor: range.anchor,
    focus: range.focus,
    firstRowIndex,
    lastRowIndex,
    firstColumnIndex,
    lastColumnIndex,
    contains: (cell: TabularCellAddress): boolean => {
      const row = domain.rowIndexByID.get(cell.rowID)
      const column = domain.columnIndexByID.get(cell.columnID)
      return row !== undefined && column !== undefined
        && row >= firstRowIndex && row <= lastRowIndex && column >= firstColumnIndex && column <= lastColumnIndex
    },
  })
}

/**
 * The range after a change: it ends with the query, the source or the column order, because rows and columns
 * then stand where others stood, and when an end leaves the projection. Cost: O(1), plus the visible columns
 * when the domain was rebuilt.
 */
function retainCellRange(
  range: GridCellRange | null,
  previous: GridProfileDomain,
  next: GridProfileDomain,
  before: TabularSnapshot['state'],
  after: TabularSnapshot['state'],
): GridCellRange | null {
  if (range === null) return null
  if (before.queryRevision !== after.queryRevision || before.sourceGeneration !== after.sourceGeneration) return null
  if (previous !== next) {
    const columns = previous.orderedColumns
    if (columns.length !== next.orderedColumns.length || columns.some((id, index) => id !== next.orderedColumns[index])) return null
  }
  return findCell(next, range.anchor) !== null && findCell(next, range.focus) !== null ? range : null
}

function sameRange(left: GridCellRange | null, right: GridCellRange | null): boolean {
  if (left === right) return true
  return left !== null && right !== null && sameCell(left.anchor, right.anchor) && sameCell(left.focus, right.focus)
}

function isInteractionEvent(event: GridProfileEvent): event is DispatchedInteraction {
  return INTERACTION_EVENTS.has(event.type)
}

function freezeState(
  revision: number,
  tabular: TabularSnapshot,
  cursor: GridCursorState,
  edit: GridEditState,
  cellRange: GridCellRange | null,
): GridProfileState {
  return Object.freeze({ revision, tabular, cursor: freezeCursor(cursor.current, cursor.preferredColumnID), edit, cellRange })
}

function normalizeInteractionOptions(options: GridProfileOptions): TabularResult<NormalizedInteractionOptions> {
  const controlledCursor = options.controlled?.cursor ?? false
  const controlledEdit = options.controlled?.edit ?? false
  if (typeof controlledCursor !== 'boolean' || typeof controlledEdit !== 'boolean') {
    return fail('construction', 'invalid-controlled-shape', 'Grid cursor and edit controlled flags must be boolean.')
  }
  if (options.cellSelection !== undefined && typeof options.cellSelection !== 'boolean') {
    return fail('construction', 'invalid-controlled-shape', 'The cellSelection option must be boolean.')
  }
  if (controlledCursor && options.initialValues?.cursor === undefined) {
    return fail('construction', 'controlled-value-required', 'Controlled grid cursor requires an initial value.')
  }
  if (controlledEdit && options.initialValues?.edit === undefined) {
    return fail('construction', 'controlled-value-required', 'Controlled grid edit state requires an initial value.')
  }
  const cursor = options.initialValues?.cursor === undefined ? ok(undefined) : normalizeCursor(options.initialValues.cursor)
  if (!cursor.ok) return cursor
  const limits = tryResolveTabularLimits(options.limits)
  if (!limits.ok) return limits
  const edit = options.initialValues?.edit === undefined ? ok(undefined) : normalizeEdit(options.initialValues.edit, limits.value, null)
  if (!edit.ok) return edit
  return ok(Object.freeze({ controlledCursor, controlledEdit, cursor: cursor.value, edit: edit.value }))
}

function normalizeCursor(input: GridCursorInput): TabularResult<GridCursorState> {
  if (input === null || typeof input !== 'object' || !('current' in input)) {
    return fail('construction', 'invalid-controlled-shape', 'Grid cursor must contain a current cell or null.')
  }
  const preferred = input.preferredColumnID ?? null
  if (preferred !== null && (typeof preferred !== 'string' || preferred.length === 0)) {
    return fail('construction', 'invalid-controlled-shape', 'Grid cursor preferredColumnID must be a non-empty column ID or null.')
  }
  if (input.current === null) return ok(freezeCursor(null))
  if (isGridDetailCursor(input.current)) {
    const rowID = input.current.rowID
    if (input.current.kind !== 'detail' || typeof rowID !== 'string' || rowID.length === 0) {
      return fail('construction', 'invalid-controlled-shape', 'A detail cursor requires a non-empty row ID.')
    }
    return ok(freezeCursor(detailTarget(rowID), preferred))
  }
  const cell = normalizeCell(input.current)
  return cell.ok ? ok(freezeCursor(cell.value, preferred)) : cell
}

/** The edit that a host states. What it leaves out comes from the edit the grid holds on the same cell, else from the row once it is loaded. */
function normalizeEdit(input: GridEditInput, limits: TabularLimits, held: GridEditState | null): TabularResult<GridEditState> {
  if (input === null || typeof input !== 'object') {
    return fail('construction', 'invalid-controlled-shape', 'Grid edit state must be navigation or editing.')
  }
  if (input.kind === 'navigation') return ok(freezeNavigation())
  if (input.kind !== 'editing') return fail('construction', 'invalid-controlled-shape', 'Grid edit state must be navigation or editing.')
  const cell = normalizeCell(input.cell)
  if (!cell.ok) return cell
  const own = held?.kind === 'editing' && sameCell(held.cell, cell.value) ? held : null
  const {
    entry = own?.entry ?? 'preserve', baseValue = own?.baseValue, draft = own?.draft, error = own?.error, conflict = own?.conflict ?? null,
  } = input
  if ((entry !== 'preserve' && entry !== 'replace') || typeof conflict !== 'object') {
    return fail('construction', 'invalid-controlled-shape', 'Grid edit state must carry an entry and wire values.')
  }
  const values: TabularWireValue[] = []
  for (const value of [baseValue ?? null, draft ?? null, conflict?.sourceValue ?? null]) {
    const normalized = normalizeEditValue(value, cell.value, limits)
    if (!normalized.ok) return normalized.error.class === 'resource-rejection' ? normalized
      : fail('construction', 'invalid-controlled-shape', 'Grid edit state must carry an entry and wire values.')
    values.push(normalized.value)
  }
  const [base, text, sourceValue] = values as [TabularWireValue, TabularWireValue, TabularWireValue]
  const edit = freezeEditing(cell.value, {
    entry, baseValue: base, error, conflict: conflict === null ? null : Object.freeze({ sourceValue }),
    draft: draft === undefined && baseValue !== undefined ? startingDraft(entry, base) : text,
  })
  const heldOpen = own === null ? undefined : openParts.get(own)
  const open = {
    baseValue: baseValue === undefined || (input.baseValue === undefined && heldOpen?.baseValue === true),
    draft: (draft === undefined && baseValue === undefined) || (input.draft === undefined && heldOpen?.draft === true),
  }
  if (open.baseValue || open.draft) openParts.set(edit, open)
  return ok(edit)
}

function normalizeCell(input: TabularCellAddress): TabularResult<TabularCellAddress> {
  if (input === null || typeof input !== 'object'
    || typeof input.rowID !== 'string' || input.rowID.length === 0
    || typeof input.columnID !== 'string' || input.columnID.length === 0) {
    return fail('construction', 'invalid-controlled-shape', 'Grid interaction cells require non-empty row and column IDs.')
  }
  return ok(freezeCell(input))
}

/** Refuses what the loaded rows disprove. A cursor or an edit on a row that is not loaded stands until its rows come. */
function validateInteractionState(
  kind: GridProfileKind,
  domain: GridProfileDomain,
  cursor: GridCursorState,
  edit: GridEditState,
  options: GridProfileOptions,
): TabularResult<true> {
  const current = cursor.current
  const loaded = current !== null && domain.rowByID.has(current.rowID)
  if (isGridDetailCursor(current)) {
    if (loaded && !domain.detailIndexByParent.has(current.rowID)) return invalidEditTarget(null, 'Controlled cursor must identify the detail row of an open row.')
  } else if (current !== null && ((loaded && findCell(domain, current) === null) || disabled(options, current))) {
    return invalidEditTarget(current, 'Controlled cursor must identify an enabled cell, a detail row or null.')
  }
  if (edit.kind === 'editing'
    && (current === null || isGridDetailCursor(current) || !sameCell(current, edit.cell) || (loaded && !editableCell(kind, domain, edit.cell, options)))) {
    return invalidEditTarget(edit.cell, 'Controlled editing requires the enabled editable cell of the cursor.')
  }
  return ok(true)
}

function freezeCursor(target: GridCursorTarget | null, preferredColumnID: TabularColumnID | null = null): GridCursorState {
  return Object.freeze({
    current: target === null ? null : isGridDetailCursor(target) ? detailTarget(target.rowID) : freezeCell(target),
    preferredColumnID: target === null ? null : preferredColumnID,
  })
}

function freezeNavigation(): GridEditState { return Object.freeze({ kind: 'navigation' }) }
function freezeEditing(
  cell: TabularCellAddress,
  details: { readonly entry: GridEditEntry; readonly baseValue: TabularWireValue; readonly draft: TabularWireValue; readonly error?: unknown; readonly conflict?: GridEditConflict | null },
): GridEditState {
  return Object.freeze({
    kind: 'editing',
    cell: freezeCell(cell),
    entry: details.entry,
    baseValue: details.baseValue,
    draft: details.draft,
    error: details.error ?? null,
    conflict: details.conflict ?? null,
  })
}
function freezeCell(cell: TabularCellAddress): TabularCellAddress { return Object.freeze({ rowID: cell.rowID, columnID: cell.columnID }) }
function freezeCancel(cell: TabularCellAddress, reason: GridEditCancelReason): GridEditCommand { return Object.freeze({ type: 'cancel-edit', cell: freezeCell(cell), reason }) }
function sameCell(left: TabularCellAddress, right: TabularCellAddress): boolean { return left.rowID === right.rowID && left.columnID === right.columnID }
function sameCursor(left: GridCursorState, right: GridCursorState): boolean {
  return left.preferredColumnID === right.preferredColumnID && sameTarget(left.current, right.current)
}
function sameTarget(left: GridCursorTarget | null, right: GridCursorTarget | null): boolean {
  if (left === null || right === null) return left === right
  if (isGridDetailCursor(left) || isGridDetailCursor(right)) {
    return isGridDetailCursor(left) && isGridDetailCursor(right) && left.rowID === right.rowID
  }
  return sameCell(left, right)
}
function sameEdit(left: GridEditState, right: GridEditState): boolean {
  if (left === right) return true
  if (left.kind === 'navigation' || right.kind === 'navigation') return left.kind === right.kind
  return sameCell(left.cell, right.cell) && left.entry === right.entry && sameQueryValue(left.baseValue, right.baseValue)
    && sameQueryValue(left.draft, right.draft) && left.error === right.error && sameQueryValue(left.conflict, right.conflict)
    && openParts.has(left) === openParts.has(right)
}
function disabled(options: GridProfileOptions, cell: TabularCellAddress): boolean { return options.isCellDisabled?.(cell) === true }

function invalidEditTarget<T>(cell: GridCursorTarget | null, message: string): TabularResult<T> {
  return fail('transition-rejection', 'invalid-edit-target', message, { cell })
}

function profileFailure<T>(message: string): TabularResult<T> {
  return fail('transition-rejection', 'profile-view-mismatch', message)
}

function gridProfileDisposed<T>(operation: string): TabularResult<T> {
  return fail('transition-rejection', 'controller-disposed', `Disposed grid profile controller cannot ${operation}.`)
}
