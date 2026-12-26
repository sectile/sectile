import type {
  TabularDOMCommitFailureAnnouncement,
  TabularDOMEditorElement,
  TabularDOMEditorErrorOptions,
  TabularDOMLoadAnnouncement,
  TabularDOMSelectionAnnouncement,
  TabularDOMColumnSizeState,
  TabularDOMColumnResizeHandleOptions,
  TabularDOMColumnReorderOptions,
} from '../tabular.contracts.js'
import { focusedElementOf, focusIsNowhere, watchFocusLoss } from '../../internal/focus-loss.js'
import { createLoadAnnouncer, type TabularLoadAnnouncer } from '../bindings/announcer.js'
import type { TabularCommitCommand, TabularValueCommitRequest } from '../tabular.contracts.js'
import { canMoveTabularColumn, getTabularGroupStatuses, getTabularLoadStatus } from '@sectile/tabular/model'
import type {
  GridDOMEditorOptions,
  GridDOMCellOptions,
  GridDOMRow,
  GridDOMState,
  GridDOMProjection,
  GridDOMController,
  GridDOMConnectionOptions,
  GridDOMRowOptions,
  GridRevealCellCommand,
  GridRevealRowCommand,
  GridDOMControlledValues,
  GridDOMColumnHeaderOptions,
  GridDOMSortTriggerOptions,
  GridDOMFilterControlOptions,
  GridDOMSelectionControlOptions,
  GridDOMBulkSelectionControlOptions,
  GridDOMDetailCellOptions,
  GridDOMDetailDisclosureOptions,
  GridDOMDetailRowOptions,
  GridDOMDisclosureOptions,
  GridDOMGroupTriggerOptions,
} from './data-grid.contracts.js'
import type {
  DataGridEditSettlement,
  TabularAbandonOptions,
  TabularCellAddress,
  TabularCellStatuses,
  TabularCommits,
  TabularWireValue,
  TabularGroupStatus,
  TabularRowID,
  TabularRowSelection,
  TabularGroupID,
  TabularSnapshot,
  TabularSelectionRules,
  TabularColumnID,
  TabularRequestFailure,
  TabularResult,
  TabularViewResponse,
} from '@sectile/tabular'
import {
  BindingScope,
  bindEvent,
  clearAttributes,
} from '../bindings/scope.js'
import { TabularColumnSurface } from '../bindings/columns.js'
import { GridClipboard } from '../bindings/clipboard.js'
import {
  cellStateAttributes,
  changedCommitRows,
  changedStatusRows,
  editorErrorElementID,
  columnDefinitions,
  currentView,
  detailOpen,
  headerRowCount,
  resolveHeaderReference,
} from '../projection.js'
import {
  type GridDOMRowLookup,
  projectedGridDetails,
  projectedGridRows,
  projectedGridColumns,
  forgetGridEntryCell,
  gridEntryCell,
  gridRootAttributes,
  gridColumnHeaderAttributes,
  gridRowAttributes,
  gridSpanGroupRows,
  gridCellAttributes,
  gridDetailCellAttributes,
  gridDetailDisclosureAttributes,
  gridDetailRowAttributes,
  gridHeaderPlacement,
  gridRowDisclosureAttributes,
  gridEditorAttributes,
  omittedColumnRoom,
  spannedColumnIDs,
} from './data-grid.attributes.js'
import {
  validateRegistrationGeneration,
  domFailure,
  ok,
} from '../tabular.result.js'
import {
  cellKey,
  editorCommitOn,
  invalidEditError,
  readEditorDraft,
  readEditorValue,
  setEditorAttributes,
  writeEditorDraft,
} from '../bindings/editor.js'
import {
  type TabularDOMQueryEvent,
  prepareGroupTriggerBinding,
  prepareSortTriggerBinding,
  prepareFilterControlBinding,
} from '../bindings/query-controls.js'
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
} from '../bindings/selection.js'
import { type SpanGroupHost, projectSpanGroups, spanGroupActive, writeSpanGroupMarker } from '../bindings/span-groups.js'

interface GridDOMEditorRegistration {
  readonly element: TabularDOMEditorElement
  readonly options: GridDOMEditorOptions
  composing: boolean
  commit: () => boolean
  /** What `blur` settles the edit with right now: the value to commit, or a cancel when the draft cannot be one. */
  settlement: () => DataGridEditSettlement
  /** The editor's value and validity when its edit began, restored if the edit is canceled. */
  draft: { readonly value: TabularWireValue; readonly invalid: string | null } | null
  /** The draft of the edit that the editor shows or was last told of, so one that came another way is written into it. */
  shown: TabularWireValue
}

/** The options are the latest the host gave this cell: `setCellAttributes` replaces them, so a change of `disabled` is read from here. */
type GridDOMCellRegistration = [key: string, element: HTMLElement, options: GridDOMCellOptions]

const NO_ROWS: ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup> = new Map()
const NO_COLUMNS: ReadonlyMap<TabularColumnID, number> = new Map()
const ROW_ATTRIBUTES = ['aria-rowindex', 'aria-disabled', 'aria-selected', 'data-span-active', 'aria-level', 'aria-expanded', 'aria-posinset', 'aria-setsize', 'data-state', 'aria-busy'] as const
const CELL_STATE_ATTRIBUTES = ['data-state', 'aria-busy'] as const
const CELL_STATE_ATTRIBUTES_WITH_ERROR = ['data-state', 'aria-busy', 'aria-describedby'] as const
const DETAIL_ROW_ATTRIBUTES = ['id', 'aria-rowindex'] as const
const DETAIL_CELL_ATTRIBUTES = ['aria-rowindex', 'aria-colindex', 'aria-colspan', 'tabindex', 'data-current'] as const
/** What a registered detail cell takes from its projection: its tab index is the connection's. */
const REGISTERED_DETAIL_CELL_ATTRIBUTES = ['aria-rowindex', 'aria-colindex', 'aria-colspan', 'data-current'] as const
/** What a keyboard can focus inside a detail's content: the target of Enter or F2 on the detail row. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable]:not([contenteditable="false"])'
const CELL_ATTRIBUTES = ['aria-rowindex', 'aria-colindex', 'aria-rowspan', 'aria-colspan', 'data-row-span', 'data-column-span', 'data-covered', 'aria-selected', 'aria-disabled', 'tabindex', 'data-current', 'aria-readonly', 'data-in-range'] as const
/** What a registered cell takes from its projection: its tab index is the connection's. */
const REGISTERED_CELL_ATTRIBUTES = ['aria-rowindex', 'aria-colindex', 'aria-rowspan', 'aria-colspan', 'data-row-span', 'data-column-span', 'data-covered', 'aria-selected', 'aria-disabled', 'data-current', 'aria-readonly', 'data-in-range'] as const
const HEADER_ATTRIBUTES = ['role', 'data-header-node-id', 'id', 'aria-rowindex', 'aria-colindex', 'aria-colspan', 'aria-rowspan', 'aria-sort'] as const

function projectAttributes(element: HTMLElement, attributes: Readonly<Record<string, string | number | undefined>>, names: readonly string[]): void {
  for (const name of names) {
    const value = attributes[name]
    if (value === undefined) element.removeAttribute(name)
    else element.setAttribute(name, String(value))
  }
}

export class DOMTabularGrid<
  Event,
  Command,
  State extends GridDOMState,
  Projection extends GridDOMProjection,
> {
  public readonly controller: GridDOMController<Event, Command, State, Projection>
  readonly #options: GridDOMConnectionOptions<GridDOMController<Event, Command, State, Projection>, Command>
  readonly #tree: boolean
  readonly #ownsController: boolean
  readonly #scope = new BindingScope()
  readonly #selectionGroup = createRowSelectionGroup()
  readonly #columns: TabularColumnSurface
  readonly #rows = new Map<string, { readonly element: HTMLElement; readonly options: GridDOMRowOptions }>()
  readonly #cells = new Map<string, GridDOMCellRegistration>()
  /** What a mounted header was projected from, so a column change can project it again without a registry of elements. */
  readonly #headerOptions = new WeakMap<HTMLElement, GridDOMColumnHeaderOptions>()
  readonly #cellsByRow = new Map<TabularRowID, Set<GridDOMCellRegistration>>()
  readonly #cellOwners = new WeakMap<HTMLElement, GridDOMCellRegistration>()
  readonly #editors = new Map<string, GridDOMEditorRegistration>()
  readonly #detailRows = new Map<TabularRowID, { readonly element: HTMLElement; readonly options: GridDOMDetailRowOptions }>()
  readonly #detailCells = new Map<TabularRowID, { readonly element: HTMLElement; readonly options: GridDOMDetailCellOptions }>()
  readonly #detailOwners = new WeakMap<HTMLElement, TabularRowID>()
  /** The controls a registered cell or detail holds and the tab index each had before the grid took it out of the Tab sequence. */
  readonly #tabStops = new Map<HTMLElement, [HTMLElement, string | null][]>()
  readonly #sparseProjectedCellColumns = new WeakMap<GridDOMRow, ReadonlySet<TabularColumnID>>()
  readonly #refreshers = new Set<() => void>()
  readonly #unsubscribeCommands: () => void
  readonly #announcer: TabularLoadAnnouncer | null
  readonly #clipboard: GridClipboard | null
  #appliedLoadState: string | undefined
  #appliedCellStatuses: TabularCellStatuses
  #appliedCommits: TabularCommits
  #appliedGroupStatuses: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null
  #projectedRowsByID = NO_ROWS
  #projectedColumnIndexes = NO_COLUMNS
  #projectedRows: readonly GridDOMRow[] | null = null
  #projectedColumnGeneration: number | null = null
  #projectedColumnSchemaRevision: number | null = null
  #pendingCell: GridRevealCellCommand | null = null
  /** The one element that is the grid's Tab stop (a cell, a detail cell or the root), and whether choosing it again is already queued. */
  #stop: HTMLElement | undefined
  #stopQueued = false
  #editingCell: string | null = null
  /** The cell whose edit the latest update began, until the next update or click. */
  #begunEdit: string | null = null
  #pendingRow: GridRevealRowCommand | null = null
  #projectionGeneration: number
  /** Whether focus was on a cell, an editor or the root when it last moved, so a render that drops it can put it back. */
  #focusInside = false
  #appliedProjection: Projection | null
  #appliedColumnSizes: TabularDOMColumnSizeState | null
  #appliedView: ReturnType<typeof currentView>

  public constructor(
    options: GridDOMConnectionOptions<GridDOMController<Event, Command, State, Projection>, Command>,
    tree: boolean,
    ownsController: boolean,
  ) {
    this.#options = options
    this.controller = options.controller
    this.#tree = tree
    this.#ownsController = ownsController
    this.#columns = new TabularColumnSurface({
      root: options.root,
      scope: this.#scope,
      sizing: options,
      intrinsic: 'default',
      refreshers: this.#refreshers,
      host: {
        definitions: () => columnDefinitions(this.#semanticSnapshot()),
        partitions: () => this.getProjection().columns,
        cells: (columnID) => this.#cellsOfColumn(columnID),
        move: (columnID, target) => this.handleEvent({ type: 'move-column', columnID, target } as Event),
        allows: (columnID, target) => canMoveTabularColumn(this.#semanticSnapshot().state.columnState, { columnID, target }),
        changed: () => this.#updated(),
      },
    })
    this.#appliedProjection = this.getProjection()
    this.#appliedColumnSizes = this.getColumnSizeState()
    this.#appliedView = currentView(this.#semanticSnapshot())
    this.#appliedCellStatuses = this.#semanticSnapshot().state.cellStatuses
    this.#appliedCommits = this.#semanticSnapshot().state.commits
    this.#appliedGroupStatuses = getTabularGroupStatuses(this.#semanticSnapshot())
    this.#projectionGeneration = this.#appliedProjection.generation
    this.setGridAttributes()
    this.#announcer = options.liveRegion === undefined ? null : createLoadAnnouncer(options.root, options.liveRegion)
    this.#unsubscribeCommands = this.controller.subscribeCommands((command) => {
      const type = (command as { readonly type?: unknown }).type
      if (type === 'cancel-edit') this.#restoreDraft((command as unknown as { readonly cell: TabularCellAddress }).cell)
      else if (type === 'request-value-commit') {
        // The cell shows the accepted value while the commit is on its way, so the editor gives its text back.
        for (const change of (command as unknown as TabularValueCommitRequest).changes) this.#restoreDraft(change.cell)
      } else if (type === 'announce-load') this.#announcer?.announce(command as unknown as TabularDOMLoadAnnouncement)
      else if (type === 'announce-selection') this.#announcer?.announceSelection(command as unknown as TabularDOMSelectionAnnouncement)
      else if (type === 'announce-commit-failure') this.#announcer?.announceCommitFailure(command as unknown as TabularDOMCommitFailureAnnouncement)
      else if (type === 'announce-column-move') {
        const move = command as unknown as { readonly columnID: TabularColumnID; readonly index: number; readonly count: number }
        this.#announcer?.announceColumnMove({ columnID: move.columnID, label: this.#columns.moveLabel(move.columnID), position: move.index, count: move.count })
      }
      options.onCommand?.(command)
    })
    bindEvent(this.#scope, options.root, 'keydown', (event) => this.#keydown(event))
    this.#clipboard = options.clipboard === undefined ? null : new GridClipboard({
      root: options.root,
      scope: this.#scope,
      projection: () => this.getProjection(),
      editing: () => this.getSnapshot().edit.kind === 'editing',
      ownsFocus: (target) => this.#ownsFocusTarget(target),
      commit: (changes) => {
        const result = this.controller.dispatch({ type: 'commit-values', changes } as Event)
        if (result.ok) this.#updated()
        return result
      },
    }, options.clipboard)
    bindEvent(this.#scope, options.root, 'focusin', (event) => {
      // Focus on a button inside a detail or a cell widget counts as inside; key ownership is narrower. The controls of a
      // column header belong to the host, which places focus itself when it removes them, so they do not.
      const target = event.target as Element | null
      this.#focusInside = this.#options.root.contains(target) && target?.closest('[data-part="column-header"]') == null
      this.#focusTarget(event.target)
    })
    bindEvent(this.#scope, options.root, 'focusout', (event) => {
      const next = event.relatedTarget as Node | null
      if (next !== null && !this.#options.root.contains(next)) this.#focusInside = false
    })
    this.#scope.retain(watchFocusLoss(options.root, { place: () => undefined, lost: (_, removed) => this.#focusLost(removed) }))
    bindEvent(this.#scope, options.root, 'click', (event) => this.#focusTarget(event.target))
    bindEvent(this.#scope, options.root, 'dblclick', (event) => this.#doubleClick(event))
    // A click does not focus a button in every browser, so an edit begun by a
    // click inside its cell, such as on an edit button, moves focus here.
    bindEvent(this.#scope, options.root, 'click', (event) => {
      const begun = this.#begunEdit
      this.#begunEdit = null
      if (begun === null || this.#findCell(event.target)?.[0] !== begun) return
      if (focusedElementOf(options.root) !== this.#editors.get(begun)?.element) this.focusCurrent()
    })
  }

  public getSnapshot(): State { return this.controller.getSnapshot() }
  public getProjection(): Projection { return this.controller.getProjection() }
  public getColumnSizeState(): TabularDOMColumnSizeState { return this.#columns.sizes.getState() }

  public syncControlledValues(values: GridDOMControlledValues): TabularResult<State> {
    const { columnSizes, ...semantic } = values
    const result = this.#columns.sizes.synchronize(columnSizes, () => this.controller.syncControlledValues(semantic))
    if (result.ok) this.#updated()
    return result
  }

  public synchronizeView(response: TabularViewResponse): TabularResult<State> {
    const result = this.controller.synchronizeView(response)
    if (result.ok) this.#updated()
    return result
  }

  public requestView(): TabularResult<State> {
    const result = this.controller.requestView()
    if (result.ok) this.#updated()
    return result
  }

  public failRequest(requestID: number, details: TabularRequestFailure): TabularResult<State> {
    const result = this.controller.failRequest(requestID, details)
    if (result.ok) this.#updated()
    return result
  }

  public abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<State> {
    const result = this.controller.abandonRequest(requestID, options)
    if (result.ok) this.#updated()
    return result
  }

  public attachRequestExecutor(listener: (command: Extract<Command, { readonly type: 'request-view' }>) => void): TabularResult<() => void> {
    return this.controller.attachRequestExecutor(listener)
  }

  public attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void {
    return this.controller.subscribeCommands((command) => {
      const type = (command as { readonly type?: unknown }).type
      if (type === 'request-value-commit' || type === 'cancel-value-commits') listener(command as unknown as TabularCommitCommand)
    })
  }

  public resolveValueCommit(requestID: number): TabularResult<State> {
    return this.#answerCommit({ type: 'resolve-value-commit', requestID } as Event)
  }

  public failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<State> {
    return this.#answerCommit({ type: 'fail-value-commit', requestID, error: details.error, ...(details.cells === undefined ? {} : { cells: details.cells }) } as Event)
  }

  #answerCommit(event: Event): TabularResult<State> {
    if (!this.#scope.active) return domFailure('stale-revision', 'The connection is disconnected.')
    const result = this.controller.dispatch(event)
    if (!result.ok) return result
    this.#updated()
    return ok(result.value.snapshot)
  }

  public handleEvent(event: Event): boolean {
    if (!this.#scope.active) return false
    const result = this.controller.dispatch(event)
    if (result.ok) this.#updated()
    return result.ok
  }

  public setGridAttributes(element: HTMLElement = this.#options.root): void {
    const attributes = gridRootAttributes(this.#semanticSnapshot(), this.getProjection(), this.#tree)
    element.setAttribute('role', String(attributes['role']))
    element.setAttribute('data-scope', this.#tree ? 'data-tree-grid' : 'data-grid')
    element.setAttribute('data-part', 'root')
    projectAttributes(element, attributes, ['aria-rowcount', 'aria-colcount', 'aria-multiselectable', 'tabindex', 'data-state', 'aria-busy'])
    this.#appliedLoadState = String(attributes['data-state'])
    if (element === this.#options.root && this.#stop !== undefined) element.tabIndex = this.#stop === element ? 0 : -1
    this.#queueStop()
  }

  /** Chooses the Tab stop again once the registrations and the projection of this render have settled; one pass serves a burst, and the check is one flag. */
  #queueStop(): void {
    if (this.#stopQueued) return
    this.#stopQueued = true
    queueMicrotask(() => {
      this.#stopQueued = false
      this.#applyStop()
    })
  }

  /**
   * The grid is one Tab stop, and this is the only place that decides it after the registrations: the current cell
   * (or detail) when it is mounted, otherwise the entry cell, otherwise a registered cell that stands in for it,
   * otherwise the root. The root comes before the controls the grid holds (the sort and filter triggers, the retry
   * button of a failure notice) and forwards its focus to a cell, so as the stop it would take forward Tab past all
   * of them; it is the stop only where no cell can be. Cells and the root are written as stop or not by identity
   * with `#stop` (their attributes seed the first render, which server rendering shares), so lowering the previous
   * stop and raising the next one is all there is, and running it again changes nothing. Before the first pass the
   * root stands for the previous stop, since its seeded attribute can be 0. Cost: O(1) while the cursor is mounted
   * or the entry cell is registered and not part-disabled; the stand-in search over the registered cells runs only
   * otherwise.
   */
  #applyStop(): void {
    if (!this.#scope.active) return
    const projection = this.getProjection()
    const next = this.#cursorElement(projection.cursor.current) ?? this.#entryFor(gridEntryCell(projection), projection) ?? this.#options.root
    const previous = this.#stop ?? this.#options.root
    if (previous !== next) previous.tabIndex = -1
    this.#stop = next
    if (next.getAttribute('tabindex') !== '0') next.tabIndex = 0
  }

  /**
   * The element of the entry cell Tabular names when it is registered and enabled, otherwise the first registered
   * cell that neither the `disabled` option nor Tabular's `isCellDisabled` rules out. No entry cell means Tabular has
   * no enabled cell, so no element stands in.
   */
  #entryFor(target: TabularCellAddress | null, projection: Projection): HTMLElement | undefined {
    if (target === null) return undefined
    const registration = this.#cells.get(cellKey(target))
    return registration !== undefined && registration[2].disabled !== true ? registration[1] : this.#firstAvailableCell(projection)
  }

  public setColumnHeaderAttributes(element: HTMLElement, options: GridDOMColumnHeaderOptions): void {
    this.#headerOptions.set(element, options)
    const snapshot = this.#semanticSnapshot()
    const resolved = resolveHeaderReference(snapshot, options)
    element.setAttribute('data-part', 'column-header')
    projectAttributes(element, gridColumnHeaderAttributes(snapshot, resolved, this.#options.idPrefix), HEADER_ATTRIBUTES)
    const columnID = resolved.metric?.columnID ?? null
    const metric = resolved.metric
    for (const [property, value] of gridHeaderPlacement(metric)) {
      if (value === '') element.style.removeProperty(property)
      else element.style.setProperty(property, value)
    }
    const header = element.closest<HTMLElement>('[data-part="header"]')
    if (header !== null && this.#options.root.contains(header)) this.#columns.layout.projectHeader(header)
    if (columnID !== null) this.#columns.layout.projectCell(element, columnID)
    else if (metric !== undefined) {
      const { start, center, end } = this.getProjection().columns
      const ids = [...start, ...center, ...end]
      const first = ids[metric.columnIndex - 1]
      const last = ids[metric.columnIndex + metric.colSpan - 2]
      if (first !== undefined && last !== undefined) {
        this.#columns.layout.projectSpan(element, first, last)
        this.#columns.layout.projectSpanSize(element, ids.slice(metric.columnIndex - 1, metric.columnIndex + metric.colSpan - 1))
      }
    }
  }

  *#cellsOfColumn(columnID: TabularColumnID): Iterable<HTMLElement> {
    for (const registration of this.#cells.values()) if (registration[2].cell.columnID === columnID) yield registration[1]
  }

  public setRowAttributes(element: HTMLElement, options: GridDOMRowOptions): void {
    const projection = this.getProjection()
    this.#ensureProjectedRows(projection.rows)
    this.#setRowAttributes(element, options, projection, this.#projectedRowsByID.get(options.rowID))
  }

  public setCellAttributes(element: HTMLElement, options: GridDOMCellOptions): void {
    const projection = this.getProjection()
    this.#ensureProjectedRows(projection.rows)
    this.#ensureProjectedColumns(projection, this.#semanticSnapshot())
    this.#setCellAttributes(element, options, projection, this.#projectedRowsByID.get(options.cell.rowID), this.#projectedColumnIndexes.get(options.cell.columnID))
    // A cell registered under this element keeps the options it was last given, so a cell that became disabled stops being the entry.
    const registration = this.#cellOwners.get(element)
    if (registration !== undefined && registration[0] === cellKey(options.cell) && this.#cells.get(registration[0]) === registration) registration[2] = options
    this.#queueStop()
  }

  public registerRow(element: HTMLElement, options: GridDOMRowOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    this.#ensureProjectedRows(projection.rows)
    const row = this.#projectedRowsByID.get(options.rowID)
    if (row === undefined) return domFailure('profile-view-mismatch', 'Registered grid row is not projected.', { rowID: options.rowID })
    const current = this.#rows.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'Grid row is already registered.', { rowID: options.rowID })
    this.#rows.set(options.rowID, { element, options })
    this.#setRowAttributes(element, options, projection, row)
    if (this.#pendingRow?.rowID === options.rowID && this.#pendingRow.expectedProjectionGeneration === projection.generation) this.#pendingRow = null
    return ok(this.#scope.retain(() => { if (this.#rows.get(options.rowID)?.element === element) this.#rows.delete(options.rowID) }))
  }

  public registerCell(element: HTMLElement, options: GridDOMCellOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    this.#ensureProjectedRows(projection.rows)
    this.#ensureProjectedColumns(projection, this.#semanticSnapshot())
    const row = this.#projectedRowsByID.get(options.cell.rowID)
    const columnIndex = this.#projectedColumnIndexes.get(options.cell.columnID)
    if (row === undefined || columnIndex === undefined || !this.#rowHasCell(row[0], options.cell.columnID)) return domFailure('profile-view-mismatch', 'Registered grid cell is not projected.', { cell: options.cell })
    const key = cellKey(options.cell)
    const current = this.#cells.get(key)
    if (current !== undefined && current[1] !== element) return domFailure('profile-view-mismatch', 'Grid cell is already registered.', { cell: options.cell })
    const owner = this.#cellOwners.get(element)
    if (owner !== undefined) this.#removeCell(owner)
    const registration: GridDOMCellRegistration = [key, element, options]
    this.#cells.set(key, registration)
    let rowCells = this.#cellsByRow.get(options.cell.rowID)
    if (rowCells === undefined) {
      rowCells = new Set()
      this.#cellsByRow.set(options.cell.rowID, rowCells)
    }
    rowCells.add(registration)
    this.#cellOwners.set(element, registration)
    this.#setCellAttributes(element, options, projection, row, columnIndex)
    this.#leaveTabSequence(element, this.#editors.get(key)?.element)
    // The current cell is the stop as soon as it exists; any other cell waits for the pass that serves the burst.
    const now = projection.cursor.current
    if (now !== null && !('kind' in now) && cellKey(now) === key) this.#applyStop()
    else this.#queueStop()
    const pending = this.#pendingCell
    if (pending !== null && cellKey(pending.cell) === key && pending.expectedProjectionGeneration === projection.generation) {
      this.#pendingCell = null
      queueMicrotask(() => { if (this.#scope.active) element.focus({ preventScroll: true }) })
    } else if (this.#focusInside && projection.cursor.current !== null && !('kind' in projection.cursor.current) && cellKey(projection.cursor.current) === key) {
      // The cell that held focus has been rendered again; focus follows it unless something else took it.
      queueMicrotask(() => { if (this.#scope.active) this.#restoreFocus() })
    }
    return ok(this.#scope.retain(() => {
      this.#removeCell(registration)
    }))
  }

  /**
   * A grid is one Tab stop and Enter or F2 reaches what a cell or a detail holds, so the controls it was rendered with
   * leave the Tab sequence while it is registered, apart from the cell's own editor, which its edit state tabs.
   * A cell without element children costs one read, which keeps a virtualizing window's registrations cheap.
   */
  #leaveTabSequence(container: HTMLElement, editor?: HTMLElement): void {
    if (container.firstElementChild === null) return
    let stops = this.#tabStops.get(container)
    for (const element of container.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      if (element === editor || element.getAttribute('tabindex') === '-1') continue
      if (stops === undefined) {
        stops = []
        this.#tabStops.set(container, stops)
      }
      stops.push([element, element.getAttribute('tabindex')])
      element.setAttribute('tabindex', '-1')
    }
  }

  #restoreTabSequence(container: HTMLElement): void {
    const stops = this.#tabStops.get(container)
    if (stops === undefined) return
    this.#tabStops.delete(container)
    for (const [element, tabindex] of stops) {
      if (tabindex === null) element.removeAttribute('tabindex')
      else element.setAttribute('tabindex', tabindex)
    }
  }

  #removeCell(registration: GridDOMCellRegistration): void {
    const [key, element, options] = registration
    if (this.#cells.get(key) !== registration) return
    this.#cells.delete(key)
    if (this.#cellOwners.get(element) === registration) this.#cellOwners.delete(element)
    this.#restoreTabSequence(element)
    const cells = this.#cellsByRow.get(options.cell.rowID)
    cells?.delete(registration)
    if (cells?.size === 0) this.#cellsByRow.delete(options.cell.rowID)
    this.#queueStop()
  }

  public setDetailRowAttributes(element: HTMLElement, options: GridDOMDetailRowOptions): void {
    this.#setDetailRowAttributes(element, options)
  }

  public setDetailCellAttributes(element: HTMLElement, options: GridDOMDetailCellOptions): void {
    this.#setDetailCellAttributes(element, options)
  }

  public registerDetailRow(element: HTMLElement, options: GridDOMDetailRowOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    if (this.#detailLookup(projection, options.rowID) === undefined) return domFailure('profile-view-mismatch', 'Registered grid detail row is not projected.', { rowID: options.rowID })
    const current = this.#detailRows.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'Grid detail row is already registered.', { rowID: options.rowID })
    this.#detailRows.set(options.rowID, { element, options })
    this.#setDetailRowAttributes(element, options)
    return ok(this.#scope.retain(() => { if (this.#detailRows.get(options.rowID)?.element === element) this.#detailRows.delete(options.rowID) }))
  }

  public registerDetailCell(element: HTMLElement, options: GridDOMDetailCellOptions): TabularResult<() => void> {
    const projection = this.getProjection()
    const valid = validateRegistrationGeneration(projection.generation, options)
    if (!valid.ok) return valid
    if (this.#detailLookup(projection, options.rowID) === undefined) return domFailure('profile-view-mismatch', 'Registered grid detail cell is not projected.', { rowID: options.rowID })
    const current = this.#detailCells.get(options.rowID)
    if (current !== undefined && current.element !== element) return domFailure('profile-view-mismatch', 'Grid detail cell is already registered.', { rowID: options.rowID })
    this.#detailCells.set(options.rowID, { element, options })
    this.#detailOwners.set(element, options.rowID)
    this.#setDetailCellAttributes(element, options)
    this.#leaveTabSequence(element)
    // A detail is a cursor target, so its arrival or departure can decide where the stop is: it takes the stop at once when it is current.
    const now = projection.cursor.current
    if (now !== null && 'kind' in now && now.rowID === options.rowID) this.#applyStop()
    else this.#queueStop()
    if (this.#focusInside && now !== null && 'kind' in now && now.rowID === options.rowID) {
      // The detail that held focus has been rendered again; focus follows it unless something else took it.
      queueMicrotask(() => { if (this.#scope.active) this.#restoreFocus() })
    }
    return ok(this.#scope.retain(() => {
      this.#restoreTabSequence(element)
      if (this.#detailCells.get(options.rowID)?.element !== element) return
      this.#detailCells.delete(options.rowID)
      this.#detailOwners.delete(element)
      this.#queueStop()
      // A closed detail takes the focus inside its content with it; the current cell takes it back once the host has removed the element.
      if (this.#focusInside) queueMicrotask(() => { if (this.#scope.active) this.#restoreFocus() })
    }))
  }

  #detailLookup(projection: Projection, rowID: TabularRowID): GridDOMRowLookup | undefined {
    return projectedGridDetails(projection.rows, this.#tree, projection.rowOffset).get(rowID)
  }

  #setDetailRowAttributes(element: HTMLElement, options: GridDOMDetailRowOptions, identity = true): void {
    const projection = this.getProjection()
    const attributes = gridDetailRowAttributes(this.#detailLookup(projection, options.rowID), {
      rowID: options.rowID,
      headerRows: headerRowCount(this.#semanticSnapshot()),
      idPrefix: this.#options.idPrefix,
    })
    if (identity) {
      element.setAttribute('role', String(attributes['role']))
      element.setAttribute('data-part', 'detail-row')
      element.setAttribute('data-row-id', options.rowID)
    }
    projectAttributes(element, attributes, DETAIL_ROW_ATTRIBUTES)
  }

  #setDetailCellAttributes(element: HTMLElement, options: GridDOMDetailCellOptions, identity = true): void {
    const projection = this.getProjection()
    const attributes = gridDetailCellAttributes(projection, options.rowID, this.#detailLookup(projection, options.rowID), headerRowCount(this.#semanticSnapshot()))
    if (identity) {
      element.setAttribute('role', String(attributes['role']))
      element.setAttribute('data-part', 'detail')
      element.setAttribute('data-row-id', options.rowID)
    }
    if (this.#detailOwners.has(element)) {
      projectAttributes(element, attributes, REGISTERED_DETAIL_CELL_ATTRIBUTES)
      element.tabIndex = element === this.#stop ? 0 : -1
    } else projectAttributes(element, attributes, DETAIL_CELL_ATTRIBUTES)
  }

  readonly #queryHost = {
    getSnapshot: (): TabularSnapshot => this.#semanticSnapshot(),
    handleEvent: (event: TabularDOMQueryEvent): boolean => this.handleEvent(event as Event),
  }

  public bindSortTrigger(element: HTMLElement, options: GridDOMSortTriggerOptions): () => void {
    const { update, dispose } = prepareSortTriggerBinding(this.#scope, element, options.columnID, this.#queryHost)
    this.#refreshers.add(update)
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindGroupTrigger(element: HTMLElement, options: GridDOMGroupTriggerOptions): () => void {
    const { update, dispose } = prepareGroupTriggerBinding(this.#scope, element, options.columnID, this.#queryHost)
    this.#refreshers.add(update)
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: GridDOMFilterControlOptions): () => void {
    const { update, dispose } = prepareFilterControlBinding(this.#scope, element, options, this.#queryHost)
    this.#refreshers.add(update)
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindRowSelectionControl(element: HTMLElement, options: GridDOMSelectionControlOptions): () => void {
    element.setAttribute('data-part', 'row-selection-control')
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
      if (!this.handleEvent(rowSelectionActivationEvent(selection, options.rowID, shiftKey) as Event)) update()
    }
    const disposers = bindRowSelectionActivation(this.#scope, element, activate)
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { for (const dispose of disposers) dispose(); this.#refreshers.delete(update) })
  }

  public bindBulkSelectionControl(element: HTMLElement, options: GridDOMBulkSelectionControlOptions): () => void {
    const { update, dispose } = prepareBulkSelectionBinding(this.#scope, element, options, {
      snapshot: () => this.#semanticSnapshot(),
      rules: () => this.getProjection().selection,
      dispatch: event => this.handleEvent(event as Event),
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindRowDisclosure(element: HTMLElement, options: GridDOMDisclosureOptions): () => void {
    element.setAttribute('data-part', 'row-disclosure')
    element.setAttribute('data-row-id', options.rowID)
    const update = (): void => {
      projectAttributes(element, gridRowDisclosureAttributes(this.getProjection(), options.rowID, options.disabled), ['aria-expanded', 'aria-disabled'])
    }
    const dispose = bindEvent(this.#scope, element, 'click', () => {
      if (!this.#tree || options.disabled === true) return
      // Tabular toggles what the view shows, which a request still pending or failed has not changed.
      this.handleEvent({ type: 'set-row-expanded', rowID: options.rowID } as Event)
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindDetailDisclosure(element: HTMLElement, options: GridDOMDetailDisclosureOptions): () => void {
    element.setAttribute('data-part', 'detail-disclosure')
    element.setAttribute('data-row-id', options.rowID)
    const update = (): void => {
      projectAttributes(element, gridDetailDisclosureAttributes(this.#semanticSnapshot(), { ...options, idPrefix: this.#options.idPrefix }), ['aria-expanded', 'aria-disabled', 'aria-controls'])
    }
    const dispose = bindEvent(this.#scope, element, 'click', () => {
      if (options.disabled === true) return
      this.handleEvent({ type: 'set-row-detail-expanded', rowID: options.rowID, open: !detailOpen(this.#semanticSnapshot(), options.rowID) } as Event)
    })
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => { dispose(); this.#refreshers.delete(update) })
  }

  public bindEditor(element: TabularDOMEditorElement, options: GridDOMEditorOptions): () => void {
    const key = cellKey(options.cell)
    const registration: GridDOMEditorRegistration = { element, options, composing: false, commit: () => false, settlement: () => CANCEL_SETTLEMENT, draft: null, shown: null }
    this.#editors.set(key, registration)
    setEditorAttributes(element, options, 'editor')
    const update = (): void => {
      const edit = this.getSnapshot().edit
      const attributes = gridEditorAttributes(edit, options.cell, options.disabled)
      const active = attributes['hidden'] === undefined && edit.kind === 'editing'
      if (active && registration.draft === null) {
        registration.draft = { value: readEditorDraft(element), invalid: element.getAttribute('aria-invalid') }
        // A replace entry or a failed commit starts from what the person typed. A plain edit keeps text the host
        // rendered (a formatted value), and otherwise starts from the accepted value: a checkbox and a select have
        // no text to keep, and an empty control has nothing the host chose.
        if (edit.draft !== edit.baseValue || registration.draft.value === '' || element.tagName === 'SELECT' || (element as HTMLInputElement).type === 'checkbox') writeEditorDraft(element, edit.draft)
        registration.shown = edit.draft
      } else if (active && edit.draft !== registration.shown) {
        registration.shown = edit.draft
        // What the person types into the editor is there already, and an owner may be behind with it.
        if (focusedElementOf(element) !== element) writeEditorDraft(element, edit.draft)
      } else if (!active) this.#restoreDraft(options.cell)
      element.hidden = attributes['hidden'] !== undefined
      element.tabIndex = Number(attributes['tabindex'])
      element.setAttribute('data-state', active ? 'editing' : 'idle')
      const failed = active && edit.error !== null
      if (failed) element.setAttribute('aria-invalid', 'true')
      else element.removeAttribute('aria-invalid')
      if (active && edit.conflict !== null) element.setAttribute('data-conflict', '')
      else element.removeAttribute('data-conflict')
      const cell = this.#cells.get(key)?.[1]
      if (cell !== undefined) {
        if (failed) cell.setAttribute('aria-invalid', 'true')
        else cell.removeAttribute('aria-invalid')
      }
    }
    const commit = (): boolean => {
      if (registration.composing || options.disabled === true || options.readOnly === true) return false
      const edit = this.getSnapshot().edit
      if (edit.kind !== 'editing' || cellKey(edit.cell) !== key) return false
      const value = readEditorValue(element, options)
      if (!value.ok) {
        this.handleEvent({ type: 'set-edit-error', error: invalidEditError(value.error) } as Event)
        return false
      }
      return this.handleEvent({ type: 'commit-edit', value: value.value } as Event)
    }
    registration.commit = commit
    registration.settlement = () => {
      const policy = options.blur ?? 'commit'
      if (policy !== 'commit') return policy === 'keep' ? KEEP_SETTLEMENT : CANCEL_SETTLEMENT
      if (options.disabled === true || options.readOnly === true) return CANCEL_SETTLEMENT
      const value = readEditorValue(element, options)
      if (value.ok) return { kind: 'commit', value: value.value }
      // An invalid draft is never committed and never kept silently: the edit reverts and says so.
      this.#announcer?.announceEditReverted({ cell: options.cell })
      return CANCEL_SETTLEMENT
    }
    const keydown = (event: KeyboardEvent): void => {
      if (event.isComposing || registration.composing) return
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (this.handleEvent({ type: 'cancel-edit', reason: 'escape' } as Event)) event.preventDefault()
      } else if (event.key === 'Enter' && !(element.tagName === 'TEXTAREA' && event.shiftKey)) {
        event.stopPropagation()
        if (commit()) event.preventDefault()
      }
    }
    const input = (): void => { if (!registration.composing) this.#setDraft(readEditorDraft(element)) }
    const blur = (event: FocusEvent): void => {
      const edit = this.getSnapshot().edit
      if (edit.kind !== 'editing' || cellKey(edit.cell) !== key || registration.composing) return
      const next = event.relatedTarget as Node | null
      // Focus moving inside the editor or into its popup is not leaving it.
      if (next !== null && (element.contains(next) || options.ownsFocus?.(next) === true)) return
      // The window losing focus leaves the editor focused; the person has not left it.
      if (next === null && focusedElementOf(element) === element) return
      const settlement = registration.settlement()
      if (settlement.kind === 'keep') return
      if (settlement.kind === 'commit') this.handleEvent({ type: 'commit-edit', value: settlement.value } as Event)
      else this.handleEvent({ type: 'cancel-edit', reason: 'focus-transfer' } as Event)
    }
    const compositionStart = (): void => { registration.composing = true }
    const compositionEnd = (): void => {
      registration.composing = false
      this.#setDraft(readEditorDraft(element))
    }
    const disposers = [
      bindEvent(this.#scope, element, 'keydown', keydown),
      bindEvent(this.#scope, element, 'input', input),
      bindEvent(this.#scope, element, 'blur', blur),
      bindEvent(this.#scope, element, 'compositionstart', compositionStart),
      bindEvent(this.#scope, element, 'compositionend', compositionEnd),
    ]
    if (editorCommitOn(element, options) === 'change') disposers.push(bindEvent(this.#scope, element, 'change', () => { commit() }))
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => {
      for (const dispose of disposers) dispose()
      this.#refreshers.delete(update)
      if (this.#editors.get(key) === registration) this.#editors.delete(key)
    })
  }

  /** Commits what the bound editor of `cell` holds, as Enter does; false when the cell is not being edited or its value is invalid. */
  public commitEditor(cell: TabularCellAddress): boolean {
    return this.#scope.active && this.#editors.get(cellKey(cell))?.commit() === true
  }

  /** Ends the edit of `cell` without committing and gives the editor its text back; false when the cell is not being edited. */
  public cancelEditor(cell: TabularCellAddress): boolean {
    const edit = this.getSnapshot().edit
    if (edit.kind !== 'editing' || cellKey(edit.cell) !== cellKey(cell)) return false
    return this.handleEvent({ type: 'cancel-edit', reason: 'application' } as Event)
  }

  /**
   * Makes an element the place a failed edit is explained. It shows only while the edit of `cell` has an
   * error or a conflict, carries a stable id, and links the cell's editor to itself through `aria-describedby` and
   * `aria-errormessage`; the host renders the text.
   */
  public bindEditorError(element: HTMLElement, options: TabularDOMEditorErrorOptions): () => void {
    const key = cellKey(options.cell)
    const id = editorErrorElementID(options.cell, this.#options.idPrefix)
    element.setAttribute('data-part', 'editor-error')
    element.id = id
    let linked: TabularDOMEditorElement | null = null
    const link = (editor: TabularDOMEditorElement, on: boolean): void => {
      for (const name of ['aria-describedby', 'aria-errormessage']) {
        const tokens = (editor.getAttribute(name) ?? '').split(/\s+/u).filter((token) => token !== '' && token !== id)
        if (on) tokens.push(id)
        if (tokens.length === 0) editor.removeAttribute(name)
        else editor.setAttribute(name, tokens.join(' '))
      }
    }
    const update = (): void => {
      const edit = this.getSnapshot().edit
      // A source value that changed under the draft is explained here as well as a failed commit.
      const failed = edit.kind === 'editing' && cellKey(edit.cell) === key && (edit.error !== null || edit.conflict !== null)
      element.hidden = !failed
      const editor = this.#editors.get(key)?.element ?? null
      if (linked !== null && (!failed || linked !== editor)) { link(linked, false); linked = null }
      if (failed && editor !== null && linked === null) { link(editor, true); linked = editor }
    }
    this.#refreshers.add(update)
    update()
    return this.#scope.retain(() => {
      this.#refreshers.delete(update)
      if (linked !== null) link(linked, false)
      element.removeAttribute('id')
      element.removeAttribute('data-part')
    })
  }

  /**
   * The draft follows the editor on each input. Only the edit slice changes, so the cells and the projection are
   * left alone unless the error just cleared, which the editor and its error element must show.
   */
  #setDraft(draft: TabularWireValue): void {
    if (!this.#scope.active) return
    const before = this.getSnapshot().edit
    const result = this.controller.dispatch({ type: 'set-edit-draft', draft } as Event)
    if (!result.ok) return
    const after = this.getSnapshot().edit
    if (before.kind === 'editing' && after.kind === 'editing' && before.error !== null && after.error === null) this.#updated()
    else this.#options.onSnapshotChange?.(this.getSnapshot())
  }

  /** What a cell taking the cursor does to an open edit, as the edit's editor settles it. */
  #settlement(): { readonly settle?: DataGridEditSettlement } {
    const edit = this.getSnapshot().edit
    const settle = edit.kind === 'editing' ? this.#editors.get(cellKey(edit.cell))?.settlement() : undefined
    return settle === undefined ? {} : { settle }
  }

  public bindColumnResizeHandle(element: HTMLElement, options: TabularDOMColumnResizeHandleOptions): () => void {
    return this.#columns.bindResizeHandle(element, options)
  }

  public bindColumnReorder(element: HTMLElement, options: TabularDOMColumnReorderOptions): () => void {
    return this.#columns.bindReorder(element, options)
  }

  public requestRevealCell(cell: TabularCellAddress, expectedProjectionGeneration: number = this.getProjection().generation): boolean {
    if (!this.#scope.active) return false
    const projection = this.getProjection()
    if (expectedProjectionGeneration !== projection.generation || !this.#hasCell(projection, cell)) return false
    const command = Object.freeze({ type: 'request-reveal-cell' as const, cell: Object.freeze({ ...cell }), expectedProjectionGeneration })
    if (this.#pendingCell !== null && cellKey(this.#pendingCell.cell) === cellKey(cell) && this.#pendingCell.expectedProjectionGeneration === expectedProjectionGeneration) return true
    this.#pendingCell = command
    this.#options.onCommand?.(command)
    return true
  }

  public requestRevealRow(rowID: TabularRowID, expectedProjectionGeneration: number = this.getProjection().generation): boolean {
    if (!this.#tree || !this.#scope.active) return false
    const projection = this.getProjection()
    if (expectedProjectionGeneration !== projection.generation) return false
    this.#ensureProjectedRows(projection.rows)
    if (!this.#projectedRowsByID.has(rowID)) return false
    const command = Object.freeze({ type: 'request-reveal-row' as const, rowID, expectedProjectionGeneration })
    if (this.#pendingRow?.rowID === rowID && this.#pendingRow.expectedProjectionGeneration === expectedProjectionGeneration) return true
    this.#pendingRow = command
    this.#options.onCommand?.(command)
    return true
  }

  public focusCurrent(): void { this.#focusCurrent(false) }

  /**
   * Moves focus to the current cell, detail or editor in a microtask. A restore only fills a gap, so it
   * gives way when the host has put focus somewhere by the time the microtask runs.
   */
  #focusCurrent(restoring: boolean): void {
    if (!this.#scope.active) return
    const current = this.getProjection().cursor.current
    if (current === null) {
      this.#options.root.focus({ preventScroll: true })
      return
    }
    if ('kind' in current) {
      // A render queued by the same change may replace the detail's element first, so it is read when focus moves.
      this.#pendingCell = null
      queueMicrotask(() => {
        if (!this.#scope.active || (restoring && !this.#focusDropped())) return
        const now = this.getProjection().cursor.current
        const element = now !== null && 'kind' in now ? this.#detailCells.get(now.rowID)?.element : undefined
        if (element === undefined) return
        element.focus({ preventScroll: true })
        this.#scrollIntoView(element)
      })
      return
    }
    const edit = this.getSnapshot().edit
    const editorRegistration = edit.kind === 'editing' ? this.#editors.get(cellKey(edit.cell)) : undefined
    const editor = editorRegistration?.options.disabled === true ? undefined : editorRegistration?.element
    if (editor !== undefined) {
      queueMicrotask(() => {
        if (!this.#scope.active || this.getSnapshot().edit.kind !== 'editing' || (restoring && !this.#focusDropped())) return
        editor.focus({ preventScroll: true })
        const now = this.getSnapshot().edit
        if (now.kind === 'editing' && now.entry === 'replace' && 'setSelectionRange' in editor && 'value' in editor && editor.type !== 'checkbox') {
          // What was typed to start the edit is kept, and the caret goes after it.
          try { editor.setSelectionRange(editor.value.length, editor.value.length) } catch { /* a control without a caret */ }
        } else if ('select' in editor && typeof editor.select === 'function') editor.select()
      })
      return
    }
    if (this.#cells.has(cellKey(current))) {
      this.#pendingCell = null
      // A render queued by the same change may replace the cell's element first, so the element is read when focus moves.
      queueMicrotask(() => {
        if (!this.#scope.active || (restoring && !this.#focusDropped())) return
        // An edit begun meanwhile moves focus to its editor, and this cell is not where focus belongs.
        if (this.getSnapshot().edit.kind === 'editing') return
        const now = this.getProjection().cursor.current
        // The cursor may have moved onto a detail meanwhile; its own focus move follows.
        if (now !== null && 'kind' in now) return
        const element = now === null ? undefined : this.#cells.get(cellKey(now))?.[1]
        if (element !== undefined) {
          // The cursor moved to a cell that may lie outside its scroll container; a host that
          // virtualizes rows reveals through the command, so a rendered cell only needs the nearest edge.
          element.focus({ preventScroll: true })
          this.#scrollIntoView(element)
        } else if (now !== null && !restoring) this.requestRevealCell(now)
      })
    } else if (!restoring) this.requestRevealCell(current)
  }

  public refresh(force = true): void {
    if (!this.#scope.active) return
    const focusedBefore = focusedElementOf(this.#options.root)
    const projection = this.getProjection()
    // The boundary where a host predicate that changed its answers for the same rows is asked again: the kept entry cell is dropped and the next read, if any, asks.
    if (force) forgetGridEntryCell(projection)
    const snapshot = this.#semanticSnapshot()
    const previous = this.#appliedProjection ?? projection
    const sizes = this.getColumnSizeState()
    const view = currentView(snapshot)
    const generation = projection.generation
    if (generation !== this.#projectionGeneration) {
      this.#projectionGeneration = generation
      this.#pendingCell = null
      this.#pendingRow = null
    }
    const rowsChanged = previous.rows !== projection.rows
    const columnsChanged = previous.columns !== projection.columns || this.#appliedView?.columnSchema !== view?.columnSchema
    if (force || rowsChanged || columnsChanged || this.#appliedView !== view || this.#appliedLoadState !== getTabularLoadStatus(snapshot)) this.setGridAttributes()
    this.#ensureProjectedRows(projection.rows)
    this.#ensureProjectedColumns(projection, snapshot)
    if (force || rowsChanged) {
      for (const registration of this.#rows.values()) this.#setRowAttributes(registration.element, registration.options, projection, this.#projectedRowsByID.get(registration.options.rowID), force)
    }
    // A resize changes only the layout's custom properties; cells are reprojected for a new column set or rows.
    if (force || columnsChanged || sizes !== this.#appliedColumnSizes) this.#columns.sync()
    // A header is projected when it mounts, which can be before its column's pin is known.
    if (force || columnsChanged) {
      for (const header of this.#options.root.querySelectorAll<HTMLElement>('[data-part="column-header"]')) {
        const options = this.#headerOptions.get(header)
        if (options !== undefined) this.setColumnHeaderAttributes(header, options)
      }
    }
    if (this.#detailRows.size > 0 && (force || rowsChanged)) {
      for (const { element, options } of this.#detailRows.values()) this.#setDetailRowAttributes(element, options, force)
    }
    if (this.#detailCells.size > 0 && (force || rowsChanged || columnsChanged)) {
      for (const { element, options } of this.#detailCells.values()) this.#setDetailCellAttributes(element, options, force)
    }
    const projectCells = force || rowsChanged || columnsChanged || previous.spans !== projection.spans
    if (projectCells) {
      for (const registration of this.#cells.values()) this.#setCellAttributes(registration[1], registration[2], projection, this.#projectedRowsByID.get(registration[2].cell.rowID), this.#projectedColumnIndexes.get(registration[2].cell.columnID), force)
    } else {
      this.#refreshCursor(previous.cursor.current, projection.cursor.current)
      if (previous.cellRange !== projection.cellRange) this.#refreshRange(projection)
    }
    const cellStatuses = snapshot.state.cellStatuses
    const commits = snapshot.state.commits
    if (!projectCells && (cellStatuses !== this.#appliedCellStatuses || commits !== this.#appliedCommits)) {
      this.#refreshCellStates([...changedStatusRows(this.#appliedCellStatuses, cellStatuses), ...changedCommitRows(this.#appliedCommits, commits)], snapshot)
    }
    this.#appliedCellStatuses = cellStatuses
    this.#appliedCommits = commits
    const groupStatuses = getTabularGroupStatuses(snapshot)
    if (!force && !rowsChanged && groupStatuses !== this.#appliedGroupStatuses) this.#refreshGroupStates(this.#appliedGroupStatuses, groupStatuses, projection)
    this.#appliedGroupStatuses = groupStatuses
    // The stop follows the cursor at once, and a render that projects the cells writes every tab index again from `#stop`.
    const cursorMoved = !sameCursorTarget(previous.cursor.current, projection.cursor.current)
    if (projectCells || cursorMoved) this.#applyStop()
    // Rows of a merged group state that it holds the cursor or a selected row. Rows written above already carry the
    // current marker; otherwise only the groups of the rows whose state changed are marked again.
    const spanRows: TabularRowID[] | null = projection.spans.count > 0 && !force && !rowsChanged && previous.spans === projection.spans ? [] : null
    if (spanRows !== null && cursorMoved) {
      for (const target of [previous.cursor.current, projection.cursor.current]) if (target !== null && !('kind' in target)) spanRows.push(target.rowID)
    }
    if (!force && !rowsChanged && previous.rowSelection !== projection.rowSelection) {
      this.#refreshSelection(previous.rowSelection, projection.rowSelection, !projectCells, spanRows)
    }
    if (spanRows !== null) projectSpanGroups(this.#spanGroupHost(projection), spanRows)
    else if (!force && !rowsChanged && previous.spans !== projection.spans) this.#refreshSpanMarkers(projection)
    this.#appliedProjection = projection
    this.#appliedColumnSizes = sizes
    this.#appliedView = view
    for (const refresh of this.#refreshers) refresh()
    // An edit begun through the host's controller, such as a button inside a cell dispatching `begin-edit`, never
    // reaches `#updated`, so its focus move happens here once the editor is rendered.
    const edit = this.getSnapshot().edit
    const editing = edit.kind === 'editing' ? cellKey(edit.cell) : null
    if (editing !== this.#editingCell) {
      this.#editingCell = editing
      if (editing !== null && (this.#ownsFocusTarget(focusedBefore) || this.#findCell(focusedBefore) !== null)) {
        this.focusCurrent()
        return
      }
    }
    this.#restoreFocus()
  }

  #refreshCursor(previous: GridDOMProjection['cursor']['current'], next: GridDOMProjection['cursor']['current']): void {
    if (previous === next || sameCursorTarget(previous, next)) return
    const before = this.#cursorElement(previous)
    const after = this.#cursorElement(next)
    if (before !== undefined) before.removeAttribute('data-current')
    if (after !== undefined) after.setAttribute('data-current', '')
  }

  /** The element that holds the cursor target: a cell, or the detail cell of an open row. */
  #cursorElement(target: GridDOMProjection['cursor']['current']): HTMLElement | undefined {
    if (target === null) return undefined
    return 'kind' in target ? this.#detailCells.get(target.rowID)?.element : this.#cells.get(cellKey(target))?.[1]
  }

  #spanGroupHost(projection: Projection): SpanGroupHost {
    return {
      ...gridSpanGroupRows(projection),
      indexOf: rowID => this.#projectedRowsByID.get(rowID)?.[1],
      write: (rowID, marked) => writeSpanGroupMarker(this.#rows.get(rowID)?.element, marked),
    }
  }

  /** Marks every mounted row again after the merged cells changed, which can move a row in or out of a group. */
  #refreshSpanMarkers(projection: Projection): void {
    const rows = gridSpanGroupRows(projection)
    for (const [rowID, registration] of this.#rows) {
      const index = this.#projectedRowsByID.get(rowID)?.[1]
      writeSpanGroupMarker(registration.element, index !== undefined && projection.spans.count > 0 && spanGroupActive(rows, rowID, index))
    }
  }

  /** `changed` receives each row whose selected state changed, for the groups it belongs to. */
  #refreshSelection(previous: TabularRowSelection, next: TabularRowSelection, updateCells: boolean, changed: TabularRowID[] | null): void {
    const update = (rowID: TabularRowID): void => {
      if (this.#projectedRowsByID.get(rowID)?.[0].row.kind !== 'leaf') return
      const selected = rowSelected(next, rowID)
      if (selected === rowSelected(previous, rowID)) return
      changed?.push(rowID)
      const value = String(selected)
      this.#rows.get(rowID)?.element.setAttribute('aria-selected', value)
      const cells = this.#cellsByRow.get(rowID)
      if (updateCells && cells !== undefined) {
        for (const registration of cells) registration[1].setAttribute('aria-selected', value)
      }
    }
    const delta = selectionDelta(previous, next)
    if (delta === null) {
      for (const id of this.#rows.keys()) update(id)
      if (updateCells) for (const id of this.#cellsByRow.keys()) if (!this.#rows.has(id)) update(id)
      return
    }
    for (const id of delta[0]) update(id)
    for (const id of delta[1]) update(id)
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
    this.#editors.clear()
    this.#detailRows.clear()
    this.#detailCells.clear()
    this.#tabStops.clear()
    this.#stop = undefined
    this.#projectedRowsByID = NO_ROWS
    this.#projectedColumnIndexes = NO_COLUMNS
    this.#projectedRows = null
    this.#projectedColumnGeneration = null
    this.#projectedColumnSchemaRevision = null
    this.#appliedProjection = null
    this.#appliedColumnSizes = null
    this.#appliedView = null
    this.#refreshers.clear()
    this.#pendingCell = null
    this.#pendingRow = null
    this.#focusInside = false
    clearAttributes(this.#options.root, ['role', 'data-scope', 'data-part', 'aria-rowcount', 'aria-colcount', 'aria-multiselectable', 'tabindex', 'data-state', 'aria-busy'])
    if (this.#ownsController) this.controller.dispose()
  }

  #restoreDraft(cell: TabularCellAddress): void {
    const registration = this.#editors.get(cellKey(cell))
    const draft = registration?.draft
    if (registration === undefined || draft == null) return
    registration.draft = null
    writeEditorDraft(registration.element, draft.value)
    if (draft.invalid === null) registration.element.removeAttribute('aria-invalid')
    else registration.element.setAttribute('aria-invalid', draft.invalid)
  }

  #updated(): void {
    const focused = focusedElementOf(this.#options.root)
    const edit = this.getSnapshot().edit
    const editing = edit.kind === 'editing' ? cellKey(edit.cell) : null
    const began = editing !== null && editing !== this.#editingCell
    this.#editingCell = editing
    this.#begunEdit = began ? editing : null
    // An edit begun from a control inside a cell, such as an edit button,
    // also moves focus to the editor.
    const ownsFocus = this.#ownsFocusTarget(focused) || (began && this.#findCell(focused) !== null)
    this.refresh(false)
    this.#options.onSnapshotChange?.(this.getSnapshot())
    if (ownsFocus) this.focusCurrent()
  }

  /**
   * Focus that left the grid for good stops counting as inside. A removed or moved element drops focus
   * without a target, and a render can do that to the focused cell, so it keeps counting until the
   * document or another element takes focus. Focus goes back to the current cell whenever the host got to
   * it, however long after the release it removed the element. A virtualizing host removes the current
   * cell the same way when its window moves away from it; the viewport took the cell, so focus stays gone
   * and neither a restore nor a reveal follows.
   */
  #focusLost(removed: boolean): void {
    if (removed) {
      const current = this.getProjection().cursor.current
      if (current !== null && !('kind' in current) && !this.#cells.has(cellKey(current))) this.#focusInside = false
      else this.#restoreFocus()
    }
    // Focus that came back into the grid meanwhile, such as a host moving it to a neighbouring control, was recorded by its focusin.
    else if (!this.#options.root.contains(focusedElementOf(this.#options.root))) this.#focusInside = false
  }

  /** Whether no element holds focus, as after the focused one was removed. */
  #focusDropped(): boolean { return focusIsNowhere(this.#options.root.ownerDocument) }

  /** Puts focus back on the current cell when a render took it from the grid, as the grid last had it. A restore fills a gap and never scrolls or asks the host to reveal a cell. */
  #restoreFocus(): void {
    if (this.#focusInside && this.#focusDropped()) this.#focusCurrent(true)
  }

  #setRowAttributes(
    element: HTMLElement,
    options: GridDOMRowOptions,
    projection: Projection,
    lookup: GridDOMRowLookup | undefined,
    identity = true,
  ): void {
    const snapshot = this.#semanticSnapshot()
    const attributes = gridRowAttributes(projection, lookup, {
      tree: this.#tree,
      disabled: options.disabled,
      headerRows: headerRowCount(snapshot),
      groupStatuses: getTabularGroupStatuses(snapshot),
    })
    if (identity) {
      element.setAttribute('role', String(attributes['role']))
      element.setAttribute('data-part', 'row')
      element.setAttribute('data-row-id', options.rowID)
    }
    projectAttributes(element, attributes, ROW_ATTRIBUTES)
  }

  #setCellAttributes(
    element: HTMLElement,
    options: GridDOMCellOptions,
    projection: Projection,
    rowLookup: GridDOMRowLookup | undefined,
    columnIndex: number | undefined,
    identity = true,
  ): void {
    const snapshot = this.#semanticSnapshot()
    const attributes = gridCellAttributes(projection, options.cell, rowLookup, {
      columnIndex,
      disabled: options.disabled,
      headerRows: headerRowCount(snapshot),
      state: cellStateAttributes(snapshot, options.cell, options.errorDescriptionID),
    })
    if (identity) {
      element.setAttribute('role', String(attributes['role']))
      element.setAttribute('data-part', 'cell')
      element.setAttribute('data-row-id', options.cell.rowID)
      element.setAttribute('data-column-id', options.cell.columnID)
    }
    // A registered cell is the stop by identity with `#stop`; its projected tab index only seeds the first render.
    if (this.#cellOwners.has(element)) {
      projectAttributes(element, attributes, REGISTERED_CELL_ATTRIBUTES)
      element.tabIndex = element === this.#stop ? 0 : -1
    } else projectAttributes(element, attributes, CELL_ATTRIBUTES)
    projectAttributes(element, attributes, options.errorDescriptionID === undefined ? CELL_STATE_ATTRIBUTES : CELL_STATE_ATTRIBUTES_WITH_ERROR)
    // A column-spanned cell is as wide as the columns it covers.
    const columnSpan = attributes['data-column-span']
    // A merged grid leaves covered cells out, so the cell after them skips the room they would take.
    this.#columns.layout.projectCell(
      element,
      options.cell.columnID,
      columnSpan === undefined || columnIndex === undefined ? undefined : spannedColumnIDs(projection, columnIndex, Number(columnSpan)),
      projection.spanSemantics === 'merged' ? omittedColumnRoom(projection, options.cell, columnIndex, Number(columnSpan ?? 1)) : undefined,
    )
  }

  /** Reprojects only the status attributes of the registered cells in rows whose statuses changed. */
  #refreshCellStates(rowIDs: readonly TabularRowID[], snapshot: TabularSnapshot): void {
    for (const rowID of rowIDs) {
      const cells = this.#cellsByRow.get(rowID)
      if (cells === undefined) continue
      for (const [, element, options] of cells) {
        projectAttributes(
          element,
          cellStateAttributes(snapshot, options.cell, options.errorDescriptionID),
          options.errorDescriptionID === undefined ? CELL_STATE_ATTRIBUTES : CELL_STATE_ATTRIBUTES_WITH_ERROR,
        )
      }
    }
  }

  /**
   * Reprojects the range marks of the registered cells after the range changed. Cost: O(registered cells), one
   * constant-time `contains` each, which is the rendered cells of a virtual grid and not its rows.
   */
  #refreshRange(projection: Projection): void {
    const stated = projection.cellSelection && projection.selection.mode === 'none'
    for (const [, element, options] of this.#cells.values()) {
      const inRange = projection.cellRange?.contains(options.cell) === true
      if (inRange) element.setAttribute('data-in-range', '')
      else element.removeAttribute('data-in-range')
      if (stated) element.setAttribute('aria-selected', String(inRange))
    }
  }

  /** Brings the focus end of the range into view when its cell is rendered. */
  #revealRangeFocus(): void {
    const focus = this.getProjection().cellRange?.focus
    const element = focus === undefined ? undefined : this.#cells.get(cellKey(focus))?.[1]
    if (element !== undefined) this.#scrollIntoView(element)
  }

  /** Reprojects the group rows whose loading or failure began or ended. */
  #refreshGroupStates(
    previous: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null,
    next: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null,
    projection: Projection,
  ): void {
    for (const statuses of [previous, next]) {
      if (statuses === null) continue
      for (const rowID of statuses.keys()) {
        const registration = this.#rows.get(rowID)
        if (registration !== undefined) this.#setRowAttributes(registration.element, registration.options, projection, this.#projectedRowsByID.get(rowID), false)
      }
    }
  }

  #ensureProjectedRows(rows: readonly GridDOMRow[]): void {
    if (this.#projectedRows === rows) return
    this.#projectedRows = rows
    this.#projectedRowsByID = projectedGridRows(rows, this.#tree, this.getProjection().rowOffset)
  }

  #ensureProjectedColumns(projection: Projection, snapshot: TabularSnapshot): void {
    // A row-only view replacement keeps generation and schema revision but
    // re-creates column state; it retains the equivalent column index.
    const schemaRevision = snapshot.state.acceptedViewState.kind === 'none' ? null : snapshot.state.columnSchemaRevision
    if (this.#projectedColumnGeneration === projection.generation && this.#projectedColumnSchemaRevision === schemaRevision) return
    this.#projectedColumnGeneration = projection.generation
    this.#projectedColumnSchemaRevision = schemaRevision
    this.#projectedColumnIndexes = projectedGridColumns(projection, snapshot)
  }

  #semanticSnapshot(): TabularSnapshot { return this.getSnapshot().tabular }
  #rowHasCell(row: GridDOMRow, columnID: TabularColumnID): boolean {
    if (row.cells.length === 0) return false
    if (row.cells.length === this.#projectedColumnIndexes.size) return true
    let columns = this.#sparseProjectedCellColumns.get(row)
    if (columns === undefined) {
      columns = new Set(row.cells.map((cell) => cell.columnID))
      this.#sparseProjectedCellColumns.set(row, columns)
    }
    return columns.has(columnID)
  }
  #hasCell(projection: Projection, cell: TabularCellAddress): boolean {
    this.#ensureProjectedRows(projection.rows)
    this.#ensureProjectedColumns(projection, this.#semanticSnapshot())
    const row = this.#projectedRowsByID.get(cell.rowID)
    return row !== undefined && this.#projectedColumnIndexes.has(cell.columnID) && this.#rowHasCell(row[0], cell.columnID)
  }
  /**
   * The first registered cell in projected row and column order that the `disabled` option and Tabular's
   * `isCellDisabled` both leave enabled; scanned only when the projection's entry cell is disabled or not mounted.
   * One pass over the registered cells; the host predicate is asked only for a cell that would become the first, so
   * at most once per such cell.
   */
  #firstAvailableCell(projection: Projection): HTMLElement | undefined {
    this.#ensureProjectedRows(projection.rows)
    this.#ensureProjectedColumns(projection, this.#semanticSnapshot())
    let first: HTMLElement | undefined, firstRow = Infinity, firstColumn = Infinity
    for (const [, element, options] of this.#cells.values()) {
      if (options.disabled === true) continue
      const row = this.#projectedRowsByID.get(options.cell.rowID)?.[1]
      const column = this.#projectedColumnIndexes.get(options.cell.columnID)
      if (row === undefined || column === undefined) continue
      const columnOrder = Math.abs(column)
      if ((row < firstRow || (row === firstRow && columnOrder < firstColumn)) && projection.canFocusCell(options.cell)) {
        first = element; firstRow = row; firstColumn = columnOrder
      }
    }
    return first
  }
  #findCell(target: EventTarget | null): GridDOMCellRegistration | null {
    let node = target as Node | null
    while (node !== null) {
      const registration = this.#cellOwners.get(node as HTMLElement)
      if (registration !== undefined && this.#cells.get(registration[0]) === registration) return registration
      if (node === this.#options.root) break
      node = node.parentNode
    }
    return null
  }
  /** The row ID of the open detail whose cell or content holds the target, when the target is inside one. */
  #findDetail(target: EventTarget | null): TabularRowID | null {
    let node = target as Node | null
    while (node !== null) {
      const rowID = this.#detailOwners.get(node as HTMLElement)
      if (rowID !== undefined && this.#detailCells.get(rowID)?.element === node) return rowID
      if (node === this.#options.root) break
      node = node.parentNode
    }
    return null
  }
  #ownsFocusTarget(target: EventTarget | null): boolean {
    if (target === this.#options.root) return true
    // The detail cell is a cursor stop; what it contains owns its own keys, like an input in a cell.
    const detail = this.#findDetail(target)
    if (detail !== null) return this.#detailCells.get(detail)?.element === target
    const registration = this.#findCell(target)
    return registration !== null && (registration[1] === target || this.#editors.get(registration[0])?.element === target)
  }
  #focusTarget(target: EventTarget | null): void {
    // The root only forwards focus. Tab does not enter through it while a cell can be entered (the stop is a cell);
    // a pointer or script focus on it without a cursor lands on the stop, and with a cursor returns to the cursor,
    // which asks the host to reveal it when it is not mounted (the root keeps the focus until the host does).
    if (target === this.#options.root) {
      if (this.getProjection().cursor.current !== null) { this.focusCurrent(); return }
      this.#applyStop()
      if (this.#stop !== this.#options.root) this.#stop?.focus()
      return
    }
    // A pointer or focus that lands anywhere inside a detail puts the cursor on that detail.
    const detail = this.#findDetail(target)
    if (detail !== null) {
      const now = this.getProjection().cursor.current
      if (now === null || !('kind' in now) || now.rowID !== detail) this.handleEvent({ type: 'focus-detail', rowID: detail, ...this.#settlement() } as Event)
      return
    }
    const registration = this.#findCell(target)?.[2] ?? null
    if (registration === null || registration.disabled === true) return
    const current = this.getProjection().cursor.current
    if (current !== null && !('kind' in current) && cellKey(current) === cellKey(registration.cell)) return
    this.handleEvent({ type: 'focus-cell', cell: registration.cell, ...this.#settlement() } as Event)
  }

  /** A double click on a cell begins editing it, unless it landed on something the cell holds that handles clicks itself. */
  #doubleClick(event: MouseEvent): void {
    const target = event.target as Element | null
    const registration = this.#findCell(target)
    if (registration === null || registration[2].disabled === true) return
    if (target !== registration[1] && target?.closest('a[href], button, input, select, textarea, [contenteditable]') != null) return
    if (this.#hasEditor(registration[2].cell) && this.handleEvent({ type: 'begin-edit', cell: registration[2].cell } as Event)) event.preventDefault()
  }

  /**
   * Whether `cell` has an editor that can take the edit. An edit with no editor to hold it has nothing to focus and
   * nothing to settle, yet it keeps the arrow keys, so a cell the host gave no editor never begins one.
   */
  #hasEditor(cell: TabularCellAddress): boolean {
    const registration = this.#editors.get(cellKey(cell))
    return registration !== undefined && registration.options.disabled !== true
  }

  /**
   * Starts an edit from typing: the key replaces the cell's text. The key goes through Tabular as the draft and the
   * editor is seeded from it, never from the element's own input, so the character cannot be lost or doubled by when
   * focus lands. A cell without a text editor, a select or a checkbox does not start by typing.
   */
  #typeIntoCell(draft: string, synchronous: boolean): boolean {
    const current = this.getProjection().cursor.current
    if (current === null || 'kind' in current) return false
    const registration = this.#editors.get(cellKey(current))
    if (registration === undefined || registration.options.disabled === true || registration.options.readOnly === true) return false
    const element = registration.element
    if (element.tagName === 'SELECT' || (element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'checkbox')) return false
    if (!this.handleEvent({ type: 'begin-edit', entry: 'replace', draft } as Event)) return false
    // An input method composes in the focused element, so focus cannot wait for a microtask.
    if (synchronous) element.focus({ preventScroll: true })
    return true
  }
  /**
   * The grid's keyboard map. Keys act only while a cell, an editor or the root has focus, so the header keys
   * (sort, Alt+Arrow column moves, resize separators) never reach it; a button inside a cell lends only the
   * plain arrows. Left and Right follow the writing direction; every other move is logical.
   */
  #keydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing) return
    const arrow = ARROW_DIRECTIONS[event.key]
    // Windows reports AltGr as Ctrl+Alt, so a printable key typed with AltGraph is the character itself, not a shortcut.
    const modified = event.key.length === 1 && event.getModifierState?.('AltGraph') === true ? event.metaKey : event.ctrlKey || event.metaKey || event.altKey
    const ownsFocus = this.#ownsFocusTarget(event.target)
    const detail = this.#findDetail(event.target)
    if (detail !== null) {
      const cell = this.#detailCells.get(detail)?.element
      if (cell !== undefined && event.target !== cell) {
        // Escape leaves a detail's content for its row; every other key belongs to the content.
        if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          cell.focus({ preventScroll: true })
          event.preventDefault()
        }
        return
      }
      if ((event.key === 'Enter' || event.key === 'F2') && !(event.ctrlKey || event.metaKey || event.altKey)) {
        // Enter or F2 moves focus into the detail's content, as it does into a cell's widget.
        const inner = cell?.querySelector<HTMLElement>(FOCUSABLE)
        if (inner !== null && inner !== undefined) {
          inner.focus()
          event.preventDefault()
        }
        return
      }
    }
    // Escape leaves a widget inside a cell for the cell, the way it leaves a detail's content.
    if (!ownsFocus && event.key === 'Escape' && !modified) {
      const registration = this.#findCell(event.target)
      if (registration !== null && registration[1] !== event.target) {
        registration[1].focus({ preventScroll: true })
        event.preventDefault()
      }
      return
    }
    // Cell actions retain native activation while arrow keys leave their action
    // and return to grid navigation. A row's radio is an action too: its native arrow keys would move
    // the checked row through the browser's radio group, which the grid's own selection owns. Other
    // embedded inputs own their keys.
    if (!ownsFocus && (arrow === undefined || modified || !isCellAction(event.target))) return
    // Even a move the grid refuses, at an edge, must not fall through to the radio group.
    if (!ownsFocus && (event.target as HTMLElement).tagName === 'INPUT') event.preventDefault()
    const edit = this.getSnapshot().edit
    if (edit.kind === 'editing') {
      if (modified) return
      if (event.key === 'Escape') {
        if (this.handleEvent({ type: 'cancel-edit', reason: 'escape' } as Event)) event.preventDefault()
      } else if (event.key === 'Enter') {
        if (this.#editors.get(cellKey(edit.cell))?.commit() === true) event.preventDefault()
      } else if (event.key.length === 1 && event.keyCode !== 229 && !KOREAN_LETTER.test(event.key) && !this.#insideEditor(edit.cell, event.target)) {
        // A key that reached the cell before the editor took focus joins the draft; the editor gets focus with it.
        const draft = `${edit.draft === null ? '' : String(edit.draft)}${event.key}`
        if (this.handleEvent({ type: 'begin-edit', cell: edit.cell, draft } as Event)) event.preventDefault()
      }
      return
    }
    const projection = this.getProjection()
    const { mode } = projection.selection
    if (arrow !== undefined) {
      const direction = arrow === 'up' || arrow === 'down' || !this.#rtl() ? arrow : arrow === 'left' ? 'right' : 'left'
      if (event.ctrlKey || event.metaKey) return
      if (event.altKey) {
        // Alt+Arrow opens or closes the group row under the cursor; in a DataGrid it is left to the page.
        if (this.#tree && !event.shiftKey && (direction === 'left' || direction === 'right')
          && this.handleEvent({ type: 'set-cursor-row-expanded', open: direction === 'right' } as Event)) event.preventDefault()
        return
      }
      // With cell selection Shift extends the cell range from the cursor's cell; the cursor stays on the anchor.
      if (event.shiftKey && projection.cellSelection) {
        if (!this.handleEvent({ type: 'extend-cell-range', direction } as Event)) return
        this.#revealRangeFocus()
        if (!ownsFocus) this.focusCurrent()
        event.preventDefault()
        return
      }
      // Shift takes the row selection along to the row the cursor reaches.
      const extendRowSelection = event.shiftKey && mode === 'multiple' && (direction === 'up' || direction === 'down')
      if (!this.handleEvent({ type: 'move-cell', direction, ...(extendRowSelection ? { extendRowSelection } : {}) } as Event)) return
      if (!ownsFocus) this.focusCurrent()
      event.preventDefault()
      return
    }
    const key = event.key
    if (key === 'Enter' || key === 'F2') {
      if (modified) return
      // A row that cannot be edited opens or closes with Enter, when the grid has hierarchy.
      const cursor = projection.cursor.current
      if ((cursor !== null && !('kind' in cursor) && this.#hasEditor(cursor) && this.handleEvent({ type: 'begin-edit' } as Event))
        || (key === 'Enter' && this.#tree && cursor !== null && this.handleEvent({ type: 'set-cursor-row-expanded' } as Event))) event.preventDefault()
      // Otherwise the cell may hold a widget, such as a menu button; Enter or F2 moves focus into it.
      else if (this.#focusCellWidget()) event.preventDefault()
      return
    }
    if (!modified && !event.isComposing) {
      // Safari and some input methods report the first key of a composition as `Process` or by the code 229; the editor
      // must already hold focus for the composition to land in it, and the key itself is not prevented.
      if (key === 'Process' || event.keyCode === 229) {
        this.#typeIntoCell('', true)
        return
      }
      // Typing replaces the cell's text, so Space stays the row toggle and the keys that edit nothing stay out. A lone
      // Korean letter is one that an input method would have joined with the next, which no cell can take part in: as a
      // finished text it could not be joined any more, so such an entry starts with Enter, F2 or a double click.
      if (key.length === 1 && key !== ' ') {
        if (!KOREAN_LETTER.test(key) && this.#typeIntoCell(key, false)) event.preventDefault()
        return
      }
      if (key === 'Backspace' || key === 'Delete') {
        if (this.#typeIntoCell('', false)) event.preventDefault()
        return
      }
    }
    if (key === ' ') {
      if (modified || mode === 'none') return
      const current = projection.cursor.current
      // A detail is not a selectable row.
      if (current !== null && 'kind' in current) return
      this.#ensureProjectedRows(projection.rows)
      const row = current === null ? undefined : this.#projectedRowsByID.get(current.rowID)?.[0].row
      if (row?.kind !== 'leaf' || this.#rows.get(row.id)?.options.disabled === true) return
      // With cell selection Shift+Space selects the row, as a spreadsheet does, instead of extending the row selection.
      const select = projection.cellSelection && event.shiftKey && mode === 'multiple'
      const extend = !projection.cellSelection && event.shiftKey && mode === 'multiple'
      const next = select
        ? { type: 'set-row-selection-range', anchorRowID: row.id, rowID: row.id, selected: true }
        : extend ? { type: 'extend-row-selection', rowID: row.id } : { type: 'toggle-row-selection', rowID: row.id }
      if (this.handleEvent(next as Event)) event.preventDefault()
      return
    }
    if ((key === 'c' || key === 'C') && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      // The clipboard binding writes asynchronously and consumes the key, or leaves it for the browser's copy event.
      this.#clipboard?.copyKey(event)
      return
    }
    if ((key === 'a' || key === 'A') && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      if (mode === 'multiple' && this.handleEvent({ type: 'select-all-matching' } as Event)) event.preventDefault()
      return
    }
    if (event.altKey || event.isComposing) return
    if (key === 'Home' || key === 'End') {
      const far = key === 'End'
      const jump = event.ctrlKey || event.metaKey
      if (this.handleEvent({ type: 'move-cell', direction: jump ? far ? 'last' : 'first' : far ? 'row-end' : 'row-start' } as Event)) event.preventDefault()
      return
    }
    if ((key === 'PageUp' || key === 'PageDown') && !modified) {
      if (this.handleEvent({ type: 'move-cell', direction: key === 'PageUp' ? 'up' : 'down', count: this.#pageRows() } as Event)) event.preventDefault()
    }
  }

  /** Whether `target` is the editor of `cell` or inside it. */
  #insideEditor(cell: TabularCellAddress, target: EventTarget | null): boolean {
    const editor = this.#editors.get(cellKey(cell))?.element
    return editor !== undefined && target !== null && (target === editor || editor.contains(target as Node))
  }

  /** Moves focus to the first focusable element inside the current cell, when the cell holds one. */
  #focusCellWidget(): boolean {
    const current = this.getProjection().cursor.current
    if (current === null || 'kind' in current) return false
    const widget = this.#cells.get(cellKey(current))?.[1].querySelector<HTMLElement>(FOCUSABLE)
    if (widget === null || widget === undefined) return false
    widget.focus()
    return true
  }

  #rtl(): boolean {
    const root = this.#options.root
    return root.ownerDocument.defaultView?.getComputedStyle(root).direction === 'rtl'
  }

  /**
   * How many rows a page key moves: the rows that fit fully in the scrolling ancestor, from the height of the
   * cursor row. Two layout reads and a walk up the ancestors; without layout the move is a fixed page.
   */
  /** Brings the cell to the nearest edge of its scroll container, and out from under a sticky header and pinned columns. */
  #scrollIntoView(element: HTMLElement): void {
    if (typeof element.scrollIntoView !== 'function') return
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const root = this.#options.root
    const view = root.ownerDocument.defaultView
    if (view === null) return
    revealFromPins(view, element)
    const header = root.querySelector<HTMLElement>('[data-part="header"]')
    if (header === null || view.getComputedStyle(header).position !== 'sticky') return
    let scroller: HTMLElement | null = root
    while (scroller !== null && !scrollsVertically(view, scroller)) scroller = scroller.parentElement
    if (scroller === null) return
    const covered = header.getBoundingClientRect().bottom - element.getBoundingClientRect().top
    if (covered > 0 && !header.contains(element)) scroller.scrollTop -= covered
  }

  #pageRows(): number {
    const root = this.#options.root
    const view = root.ownerDocument.defaultView
    const current = this.getProjection().cursor.current
    const row = current === null ? undefined : 'kind' in current
      ? (this.#detailRows.get(current.rowID)?.element ?? this.#detailCells.get(current.rowID)?.element)
      : (this.#rows.get(current.rowID)?.element ?? this.#cells.get(cellKey(current))?.[1])
    if (view === null || row === undefined) return FALLBACK_PAGE_ROWS
    let scroller: HTMLElement | null = root
    while (scroller !== null && !scrollsVertically(view, scroller)) scroller = scroller.parentElement
    const height = scroller === null ? view.innerHeight : scroller.clientHeight
    const rowHeight = row.getBoundingClientRect().height
    return rowHeight > 0 && height > 0 ? Math.max(1, Math.floor(height / rowHeight)) : FALLBACK_PAGE_ROWS
  }
}

function sameCursorTarget(a: GridDOMProjection['cursor']['current'], b: GridDOMProjection['cursor']['current']): boolean {
  if (a === null || b === null) return a === b
  if ('kind' in a || 'kind' in b) return 'kind' in a && 'kind' in b && a.rowID === b.rowID
  return a.rowID === b.rowID && a.columnID === b.columnID
}

const CANCEL_SETTLEMENT: DataGridEditSettlement = Object.freeze({ kind: 'cancel' })
const KEEP_SETTLEMENT: DataGridEditSettlement = Object.freeze({ kind: 'keep' })

/** A Korean consonant or vowel on its own, in any of the Unicode blocks that hold them. */
const KOREAN_LETTER = /^[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff]$/

const ARROW_DIRECTIONS: Readonly<Record<string, 'left' | 'right' | 'up' | 'down' | undefined>> = Object.freeze({
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
})
/** A button in a cell, or the row's own radio, lends the plain arrows to the grid. */
function isCellAction(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return element?.tagName === 'BUTTON'
    || (element?.tagName === 'INPUT' && (element as HTMLInputElement).type === 'radio' && element.getAttribute('data-part') === 'row-selection-control')
}
/** Rows a page key moves when the layout cannot say how many fit, as in a detached or unstyled tree. */
const FALLBACK_PAGE_ROWS = 10

/**
 * A pinned column is sticky, so scrolling the cell to the nearest edge can leave it under that column. The
 * covering pins are the row's other pinned cells, and the cell moves out from under them by the overlap.
 * Layout is read only for a cell in a row that has a pin.
 */
function revealFromPins(view: Window, element: HTMLElement): void {
  const row = element.parentElement
  if (row === null || element.hasAttribute('data-pinned')) return
  let pins: HTMLElement[] | undefined
  for (const sibling of row.children) {
    if (sibling.hasAttribute('data-pinned')) (pins ??= []).push(sibling as HTMLElement)
  }
  if (pins === undefined) return
  let scroller: HTMLElement | null = row
  while (scroller !== null && !scrollsHorizontally(view, scroller)) scroller = scroller.parentElement
  if (scroller === null) return
  const cell = element.getBoundingClientRect()
  const port = scroller.getBoundingClientRect()
  let before = 0
  let after = 0
  for (const pin of pins) {
    const rect = pin.getBoundingClientRect()
    if (rect.right <= cell.left || rect.left >= cell.right) continue
    // A pin sits against the edge of the scroller it belongs to, so its side is the side of the scroller's middle.
    if (rect.left + rect.right < port.left + port.right) before = Math.max(before, rect.right - cell.left)
    else after = Math.max(after, cell.right - rect.left)
  }
  // A cell wider than the room between the pins cannot clear both.
  if (before > 0 && after <= 0) scroller.scrollLeft -= before
  else if (after > 0 && before <= 0) scroller.scrollLeft += after
}

function scrollsHorizontally(view: Window, element: HTMLElement): boolean {
  const overflow = view.getComputedStyle(element).overflowX
  return (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') && element.scrollWidth > element.clientWidth
}

function scrollsVertically(view: Window, element: HTMLElement): boolean {
  const overflow = view.getComputedStyle(element).overflowY
  return (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') && element.scrollHeight > element.clientHeight
}
