import { computed, shallowRef, watch, type ComputedRef, type ShallowRef, type WritableComputedRef } from 'vue'
import type { TabularCommitCommand, TabularSourceResolver } from '@sectile/dom/tabular'
import { exportTabular, type TabularExportAdapter, type TabularExportController, type TabularExportOptions } from '@sectile/tabular/interchange'
import type { TabularAbandonOptions, TabularAcceptedViewState, TabularAccessState, TabularCellAddress, TabularColumnState, TabularControlledValues, TabularQuery, TabularQueryValue, TabularRequestFailure, TabularRequestState, TabularResult, TabularRowSelection, TabularSnapshot, TabularViewResponse } from '@sectile/tabular'

export interface SemanticController<State, Event, Command, ControlledValues extends TabularControlledValues = TabularControlledValues> {
  getSnapshot(): State
  dispatch(event: Event, expectedRevision?: number): TabularResult<{ readonly snapshot: State; readonly commands: readonly Command[] }>
  synchronizeView(response: TabularViewResponse): TabularResult<State>
  syncControlledValues(values: ControlledValues): TabularResult<State>
  requestView(): TabularResult<State>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<State>
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<State>
  subscribeCommands(listener: (command: Command) => void): () => void
  attachRequestExecutor(listener: (command: Extract<Command, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  dispose(): void
}

export interface VueProfileController<State, Event, Command, ControlledValues extends TabularControlledValues = TabularControlledValues> extends SemanticController<State, Event, Command, ControlledValues> {
  /** Hears value commit requests and their cancellation; the source executor attaches here to write edits. */
  attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void
  /** Answers a commit request as saved. */
  resolveValueCommit(requestID: number): TabularResult<unknown>
  /** Answers a commit request as failed, for every cell or only for `cells`. */
  failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<unknown>
  readonly snapshot: Readonly<ShallowRef<State>>
  readonly acceptedViewState: ComputedRef<TabularAcceptedViewState>
  readonly requestState: ComputedRef<TabularRequestState>
}

const semantics = new WeakMap<object, SemanticController<unknown, unknown, unknown>>()

const refreshers = new WeakMap<object, () => void>()

export function createVueProfileController<State, Event, Command, ControlledValues extends TabularControlledValues = TabularControlledValues>(
  semantic: SemanticController<State, Event, Command, ControlledValues>,
): VueProfileController<State, Event, Command, ControlledValues> {
  const snapshot = shallowRef(semantic.getSnapshot()) as ShallowRef<State>
  const refresh = (): void => { snapshot.value = semantic.getSnapshot() }
  const controller: VueProfileController<State, Event, Command, ControlledValues> = Object.freeze({
    snapshot: snapshot as Readonly<ShallowRef<State>>,
    acceptedViewState: computed(() => stateOf(snapshot.value).acceptedViewState),
    requestState: computed(() => stateOf(snapshot.value).requestState),
    getSnapshot: () => semantic.getSnapshot(),
    dispatch: (event: Event, revision?: number) => {
      const result = semantic.dispatch(event, revision)
      if (result.ok) refresh()
      return result
    },
    synchronizeView: (response: TabularViewResponse) => {
      const result = semantic.synchronizeView(response)
      if (result.ok) refresh()
      return result
    },
    syncControlledValues: (values: ControlledValues) => {
      const result = semantic.syncControlledValues(values)
      if (result.ok) refresh()
      return result
    },
    requestView: () => {
      const result = semantic.requestView()
      if (result.ok) refresh()
      return result
    },
    failRequest: (requestID: number, details: TabularRequestFailure) => {
      const result = semantic.failRequest(requestID, details)
      if (result.ok) refresh()
      return result
    },
    abandonRequest: (requestID: number, options?: TabularAbandonOptions) => {
      const result = semantic.abandonRequest(requestID, options)
      if (result.ok) refresh()
      return result
    },
    subscribeCommands: (listener: (command: Command) => void) => semantic.subscribeCommands(listener),
    attachRequestExecutor: (listener: (command: Extract<Command, { readonly type: 'request-view' }>) => void) => semantic.attachRequestExecutor(listener),
    attachCommitExecutor: (listener: (command: TabularCommitCommand) => void) => semantic.subscribeCommands((command) => {
      const type = (command as { readonly type?: unknown }).type
      if (type === 'request-value-commit' || type === 'cancel-value-commits') listener(command as unknown as TabularCommitCommand)
    }),
    resolveValueCommit: (requestID: number) => {
      const result = semantic.dispatch({ type: 'resolve-value-commit', requestID } as unknown as Event)
      if (result.ok) refresh()
      return result
    },
    failValueCommit: (requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }) => {
      const result = semantic.dispatch({ type: 'fail-value-commit', requestID, error: details.error, ...(details.cells === undefined ? {} : { cells: details.cells }) } as unknown as Event)
      if (result.ok) refresh()
      return result
    },
    dispose: () => semantic.dispose(),
  })
  semantics.set(controller, semantic as SemanticController<unknown, unknown, unknown>)
  refreshers.set(controller, refresh)
  return controller
}

export function refreshVueProfileController<State, Event, Command>(controller: VueProfileController<State, Event, Command>): void {
  refreshers.get(controller)?.()
}

export function semanticController<State, Event, Command>(controller: VueProfileController<State, Event, Command>): SemanticController<State, Event, Command> {
  const semantic = semantics.get(controller) as SemanticController<State, Event, Command> | undefined
  if (semantic === undefined) throw new TypeError('Unknown Vue Tabular controller.')
  return semantic
}

export function aliasVueProfileController<State, Event, Command>(
  alias: VueProfileController<State, Event, Command>,
  source: VueProfileController<State, Event, Command>,
): void {
  const semantic = semantics.get(source)
  const refresh = refreshers.get(source)
  const resolver = resolvers.get(source)
  if (semantic !== undefined) semantics.set(alias, semantic)
  if (refresh !== undefined) refreshers.set(alias, refresh)
  if (resolver !== undefined) resolvers.set(alias, resolver)
}

const resolvers = new WeakMap<object, () => TabularSourceResolver>()

/** Remembers how to read the resolver the controller's source currently uses, so an export answers its own requests through it. */
export function rememberProfileResolver(controller: object, read: () => TabularSourceResolver): void {
  resolvers.set(controller, read)
}

/**
 * Writes the rows of the table to an adapter, a chunk at a time (see `exportTabular`). The controller's own
 * source answers the windows and the selected rows the export asks for, so `resolve` is never passed.
 */
export function exportProfileRows<State, Event, Command, Out>(
  controller: VueProfileController<State, Event, Command>,
  adapter: TabularExportAdapter<Out>,
  options?: Omit<TabularExportOptions, 'resolve'>,
): Promise<TabularResult<Out>> {
  const read = resolvers.get(controller)
  return exportTabular(semanticController(controller) as unknown as TabularExportController, adapter, {
    ...options,
    ...(read === undefined ? {} : { resolve: (request, context) => read()(request, context as { readonly signal: AbortSignal }) }),
  })
}

export function snapshotOf(value: unknown): TabularSnapshot {
  const candidate = value as TabularSnapshot & { readonly tabular?: TabularSnapshot }
  const snapshot = candidate.tabular ?? candidate
  if (snapshot.state === undefined) throw new TypeError('Invalid Tabular profile snapshot.')
  return snapshot
}

export function stateOf(value: unknown): TabularSnapshot['state'] {
  return snapshotOf(value).state
}

/** What the host receives when a cell asks to be loaded again: the cell and the source generation it was shown under. */
export interface TabularCellReloadDetails {
  readonly cell: TabularCellAddress
  readonly sourceGeneration: number
}

/**
 * Hands each `request-cell-reload` command to the host. The command works with or without a mounted
 * root, so the subscription lives with the controller and ends when the returned function runs.
 */
export function subscribeCellReload<State, Event, Command>(
  controller: VueProfileController<State, Event, Command>,
  handler: (details: TabularCellReloadDetails) => void,
): () => void {
  return controller.subscribeCommands((command) => {
    const candidate = command as { readonly type?: string; readonly cell?: TabularCellAddress; readonly sourceGeneration?: number }
    if (candidate.type === 'request-cell-reload' && candidate.cell !== undefined && candidate.sourceGeneration !== undefined) {
      handler({ cell: candidate.cell, sourceGeneration: candidate.sourceGeneration })
    }
  })
}

/**
 * A new query waits for the owner of the page to say which page of it to show. An owner that leaves its page as it is
 * changes no ref, so the values are handed over once the tick is over and the query still waits.
 */
export function watchPageOwner<State, Event, Command>(controller: VueProfileController<State, Event, Command>, sync: () => void): () => void {
  return watch(() => {
    const { queryRevision, requestedQueryRevision } = stateOf(controller.snapshot.value)
    return queryRevision === requestedQueryRevision ? null : queryRevision
  }, (waiting) => { if (waiting !== null) sync() }, { flush: 'post' })
}

export function controlledValues(options: {
  readonly query?: { readonly value: TabularQuery }
  readonly rowSelection?: { readonly value: TabularRowSelection }
  readonly columnState?: { readonly value: TabularColumnState }
  readonly accessState?: { readonly value: TabularAccessState }
  readonly expansion?: { readonly value: readonly string[] }
  readonly detailExpansion?: { readonly value: readonly string[] }
}): TabularControlledValues {
  return Object.freeze({
    ...(options.query === undefined ? {} : { query: options.query.value }),
    ...(options.rowSelection === undefined ? {} : { rowSelection: options.rowSelection.value }),
    ...(options.columnState === undefined ? {} : { columnState: options.columnState.value }),
    ...(options.accessState === undefined ? {} : { accessState: options.accessState.value }),
    ...(options.expansion === undefined ? {} : { expansion: options.expansion.value }),
    ...(options.detailExpansion === undefined ? {} : { detailExpansion: options.detailExpansion.value }),
  })
}

/** What `useColumnFilter` needs from a profile controller: a snapshot and event admission. */
export interface ColumnFilterController {
  readonly snapshot: Readonly<ShallowRef<unknown>>
  dispatch(event: never): unknown
}

export type ColumnFilterOptions = {
  readonly predicate: string
} & ({
  /** The descriptor this value stands for, where a column has several. */
  readonly id: string
  /** Omit for a global filter. */
  readonly columnID?: string
} | {
  /** Without an id the value stands for the filter the column has, whatever its id is. A new one takes the id of the column. */
  readonly id?: undefined
  readonly columnID: string
})

/**
 * One filter descriptor as a writable value: reading gives the current filter value or null, writing a
 * value upserts the descriptor and writing null removes it. The controller owns every transition.
 */
export function useColumnFilter(controller: ColumnFilterController, options: ColumnFilterOptions): WritableComputedRef<TabularQueryValue | null> {
  const { predicate, columnID } = options
  const id = options.id ?? options.columnID
  const dispatch = controller.dispatch as (event: unknown) => unknown
  const current = () => {
    const { filters } = stateOf(controller.snapshot.value).query
    return filters.find((filter) => filter.id === id)
      ?? (options.id === undefined ? filters.find((filter) => filter.columnID === columnID) : undefined)
  }
  return computed<TabularQueryValue | null>({
    get: () => current()?.value ?? null,
    set: (value) => {
      const held = current()
      if (value !== null) {
        dispatch({
          type: 'set-filter',
          filter: { id: held?.id ?? id, scope: columnID === undefined ? 'global' : 'column', ...(columnID === undefined ? {} : { columnID }), predicate, value, enabled: true },
        })
      } else if (held !== undefined) dispatch({ type: 'remove-filter', id: held.id })
    },
  })
}

/** One entry of a window: the position of a projected entry, its layout key and where it sits in the content. */
export interface TabularVirtualBodySlot {
  readonly index: number
  readonly key: string
  readonly offset: number
  readonly extent: number
}

/**
 * What a virtualizing host gives the body: the entries to render now, and a way to measure them. The
 * `useTabularVirtual` composable returns one; a body without it renders every loaded row.
 */
export interface TabularVirtualBody {
  /** Read while rendering, so a new window renders the body again. */
  readonly window: {
    readonly rows: readonly TabularVirtualBodySlot[]
    /** The block size of the content past the last rendered row. */
    readonly tail: number
  }
  /** The ids of the columns a body row renders: the start pins, the center columns of the window and the end pins. */
  readonly columns: readonly string[] | null
  /** The layout key of a projected entry; a slot whose key differs is stale and is not rendered. */
  keyOf(entry: object): string
  /** Measures a rendered row or detail under its layout key; the returned function ends it. */
  registerRow(element: HTMLElement, key: string): () => void
  /** The room a body cell leaves for the center columns that are not rendered before it, in pixels; 0 when there is none. */
  leadOf(columnID: string): number
  /** The block size of a merged cell that starts at the row and covers `rows` rows, and what the row takes of it; null when the row is not laid out. */
  spanOf(rowID: string, rows: number): { readonly size: number; readonly own: number } | null
}
