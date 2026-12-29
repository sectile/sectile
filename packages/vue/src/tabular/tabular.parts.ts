import {
  computed,
  defineComponent,
  Fragment,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  watch,
  provide,
  shallowRef,
  type Component,
  type ComputedRef,
  type InjectionKey,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import type { TabularCellAddress, TabularCellDisplayState, TabularCellSpan, TabularColumnID, TabularGroupID, TabularGroupStatus, TabularHeaderNodeID, TabularProjectedRow, TabularQueryValue, TabularRow, TabularRowID, TabularSelectionRules, TabularSnapshot, TabularSpanProjection } from '@sectile/tabular'
import { getAllMatchingSelectionState, getGroupSelectionState, getVisibleRowsSelectionState, rowSelectionContains, type DataTableProjection, type TabularGroupSelectionAggregate } from '@sectile/tabular/data-table'
import {
  getTabularGridCellAttributes,
  getTabularGridColumnHeaderAttributes,
  getTabularGridEditorAttributes,
  getTabularGridHeaderAttributes,
  getTabularGridRootAttributes,
  getTabularGridRowAttributes,
  getTabularGridRowDisclosureAttributes,
  getTabularGridGroupTriggerAttributes,
  getTabularGridDetailCellAttributes,
  getTabularGridDetailDisclosureAttributes,
  getTabularGridDetailRowAttributes,
  getTabularGridSortTriggerAttributes,
  getDataTableCellAttributes,
  getDataTableColumnAttributes,
  getDataTableDetailDisclosureAttributes,
  getDataTableDetailRowAttributes,
  getDataTableDisclosureAttributes,
  getDataTableHeaderCellAttributes,
  getDataTableRootAttributes,
  getDataTableRowAttributes,
  getDataTableSortTriggerAttributes,
  getTabularCellErrorElementID,
  getTabularEditorErrorElementID,
  isTabularRowSelectionDisabled,
  type DataTableConnectionOptions,
  type DataTableColumnSizeState,
  type TabularDOMColumnMoveAnnouncement,
  type TabularDOMCommitFailureAnnouncement,
  type TabularDOMEditRevertAnnouncement,
  type TabularDOMEditorBlur,
  type TabularDOMEditorCommitOn,
  type TabularDOMEditorElement,
  type TabularDOMLiveRegionOptions,
  type TabularDOMClipboardOptions,
  type TabularDOMLoadAnnouncement,
  type TabularDOMSelectionAnnouncement,
  type TabularGridAttributeContext,
} from '@sectile/dom/tabular'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { provideProfile, useProfile, type ProfileContext } from './tabular.context.js'
import { refreshVueProfileController, snapshotOf, stateOf, type TabularVirtualBody, type VueProfileController } from './tabular.controller.js'
import { getTabularCellCommit, getTabularCellDisplayState, getTabularCellSpan, getTabularCellStatus, getTabularGroupStatuses, getTabularLoadStatus, getTabularRowKey, isTabularCellCovered, projectTabularColumnPartitions, projectTabularRows } from '@sectile/tabular/model'

/** Set on a cell's slot state when the cell is covered by a merged cell and the profile leaves it out. */
const OMITTED_CELL = Symbol('sectile.omitted-cell')

/** What a cell's slot knows about its display state beyond its value. */
export interface TabularCellSlotState {
  /** The rows and columns this cell merges, or null when it is not merged or is covered by another cell. */
  readonly span: { readonly rows: number; readonly columns: number } | null
  /** True when a merged cell covers this cell. Tables and merged grids render nothing for it; visual grids keep it. */
  readonly covered: boolean
  /** `saving`, `save-failed`, `loading`, `error` or `saved`, the most urgent first, or null while nothing is reported for this cell. */
  readonly cellState: TabularCellDisplayState | null
  /** The error the host attached to a failed load, or the source's rejection of the cell's last save while `cellState` is `save-failed`. */
  readonly cellError: unknown
  /** The id a rendered failure description carries; the cell's `aria-describedby` points at it while the cell shows an error. */
  readonly errorID: string
  /** Asks the host to load this cell again: emits the `request-cell-reload` command. */
  reload(): void
}

/** What an editor's slot knows about the edit: its error, a conflicting source change, and the ways to settle it. */
export interface TabularEditorSlotState {
  /** Why the edit cannot commit (a parse failure or the source's rejection), or null. */
  readonly editError: unknown
  /** The source's value when it changed under the edit, or null. */
  readonly editConflict: { readonly sourceValue: unknown } | null
  /** Commits what the editor holds, as Enter does; false when this cell is not being edited. */
  commit(): boolean
  /** Ends the edit without committing; false when this cell is not being edited. */
  cancel(): boolean
}

/** What an automatic body row's slot knows about a group whose children are loading or failed to arrive. */
export interface TabularGroupSlotState {
  readonly groupStatus: TabularGroupStatus | null
  /** Requests the view again, which is how a failed group expansion is retried. */
  retry(): void
}

/**
 * A slot argument with further fields. The base fields stay lazy getters and so do the added ones that
 * are given as getters, so a consumer subscribes only to the fields it reads.
 */
const specialEntries = new WeakMap<readonly TabularProjectedRow[], Int32Array>()

/**
 * The indexes of the gap and detail entries, ascending, kept for one entries array. It is built once
 * per projection (O(entries)) and holds only the entries that are not data rows, so it stays small.
 */
function specialEntriesOf(entries: readonly TabularProjectedRow[]): Int32Array {
  let found = specialEntries.get(entries)
  if (found === undefined) {
    const indexes: number[] = []
    for (let index = 0; index < entries.length; index += 1) if (entries[index]!.kind === 'gap' || entries[index]!.kind === 'detail') indexes.push(index)
    found = Int32Array.from(indexes)
    specialEntries.set(entries, found)
  }
  return found
}

/** How many data rows (leaves and groups) come before an entry: its index less the special entries before it. O(log S). */
function rowsBefore(specials: Int32Array, index: number): number {
  let low = 0
  let high = specials.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (specials[middle]! < index) low = middle + 1
    else high = middle
  }
  return index - low
}

function extendSlotScope<Scope extends object>(scope: Scope, extra: object): Scope {
  return Object.freeze(Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(scope), ...Object.getOwnPropertyDescriptors(extra) })) as Scope
}

type BulkTarget = { readonly kind: 'all-matching' } | { readonly kind: 'visible-rows' } | { readonly kind: 'group-leaves'; readonly groupID: string }

/** The selection rules of a profile controller; every Vue profile controller exposes its projection. */
function selectionRulesOf(controller: unknown): TabularSelectionRules {
  return (controller as { getProjection(): { readonly selection: TabularSelectionRules } }).getProjection().selection
}

/** How a filter control converts between its text and the filter value. */
export interface TabularFilterControlConversion {
  /** Text to filter value; null removes the filter. Defaults to the text itself, empty removing it. */
  readonly parse?: (text: string) => TabularQueryValue | null
  /** Filter value to control text. Defaults to a string value itself or a search value's `text`, otherwise empty. */
  readonly format?: (value: TabularQueryValue) => string
  /** Milliseconds between the last input event and the update. Defaults to 250 for inputs and 0 for selects. */
  readonly debounce?: number
}

export interface HostConnection {
  disconnect(): void
  refresh(force?: boolean): void
  getProjection(): { readonly generation: number }
  getColumnSizeState(): DataTableColumnSizeState
  /** Puts focus on the current cell, or on the root while there is none. */
  focusCurrent?(): void
  requestRevealCell?(cell: TabularCellAddress): boolean
  requestRevealRow?(rowID: TabularRowID): boolean
  setHeaderCellAttributes?(element: HTMLTableCellElement, options: HeaderReference): void
  setColumnHeaderAttributes?(element: HTMLElement, options: HeaderReference): void
  registerRow(element: HTMLElement, options: { readonly rowID: TabularRowID | TabularGroupID; readonly disabled?: boolean; readonly expectedProjectionGeneration?: number }): { readonly ok: boolean; readonly value?: () => void }
  registerCell(element: HTMLElement, options: { readonly cell: TabularCellAddress; readonly disabled?: boolean; readonly expectedProjectionGeneration?: number; readonly errorDescriptionID?: string }): { readonly ok: boolean; readonly value?: () => void }
  bindSortTrigger(element: HTMLElement, options: { readonly columnID: string }): () => void
  bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: unknown): () => void
  bindSelectionControl?(element: HTMLElement, options: unknown): () => void
  bindRowSelectionControl?(element: HTMLElement, options: unknown): () => void
  bindBulkSelectionControl(element: HTMLElement, options: unknown): () => void
  bindDisclosure?(element: HTMLElement, options: unknown): () => void
  bindRowDisclosure?(element: HTMLElement, options: unknown): () => void
  bindGroupTrigger?(element: HTMLElement, options: { readonly columnID: TabularColumnID }): () => void
  bindDetailDisclosure?(element: HTMLElement, options: { readonly rowID: TabularRowID; readonly disabled?: boolean }): () => void
  registerDetailRow?(element: HTMLElement, options: { readonly rowID: TabularRowID; readonly expectedProjectionGeneration?: number }): { readonly ok: boolean; readonly value?: () => void }
  registerDetailCell?(element: HTMLElement, options: { readonly rowID: TabularRowID; readonly expectedProjectionGeneration?: number }): { readonly ok: boolean; readonly value?: () => void }
  bindEditor(element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, options: unknown): () => void
  /** Present on the grids: the element that explains a failed edit and links the editor to itself. */
  bindEditorError?(element: HTMLElement, options: { readonly cell: TabularCellAddress }): () => void
  /** Commits what the editor of `cell` holds, as Enter does. */
  commitEditor?(cell: TabularCellAddress): boolean
  /** Ends the edit of `cell` without committing. */
  cancelEditor?(cell: TabularCellAddress): boolean
  bindColumnResizeHandle(element: HTMLElement, options: unknown): () => void
  bindColumnReorder?(element: HTMLElement, options: { readonly columnID: string }): () => void
  syncControlledValues?(values: Readonly<Record<string, unknown>>): { readonly ok: boolean }
}

type HostColumnSizeOptions = Pick<DataTableConnectionOptions, 'columnSizes' | 'defaultColumnSizes' | 'onColumnSizesChange'>

const NO_COLUMN_SIZES: Readonly<Record<string, number>> = Object.freeze({})

export interface TabularHost {
  readonly columnSizes: Readonly<ShallowRef<Readonly<Record<string, number>>>>
  getOptions(): HostColumnSizeOptions
  /** The sizes a connection starts with, for the render before it exists. */
  startingColumnSizes(): Readonly<Record<string, number>>
  connectionChanged(connection: HostConnection | null): void
  synchronizeColumnSizes(values: Readonly<Record<string, number>>, controlled: object): void
}

export function createTabularHost(initialOptions: HostColumnSizeOptions): TabularHost {
  let options = initialOptions
  let connection: HostConnection | null = null
  const columnSizes = shallowRef(options.columnSizes ?? options.defaultColumnSizes ?? NO_COLUMN_SIZES)
  return {
    columnSizes,
    // The next connection goes on with the sizes of the last one, as the order and the pins of the columns do.
    getOptions: () => options.columnSizes === undefined ? Object.freeze({ ...options, defaultColumnSizes: columnSizes.value }) : options,
    startingColumnSizes: () => columnSizes.value,
    connectionChanged: (value) => {
      connection = value
      if (value !== null) columnSizes.value = value.getColumnSizeState().values
    },
    synchronizeColumnSizes: (values, controlled) => {
      const result = connection?.syncControlledValues?.({ ...controlled, columnSizes: values })
      if (result !== undefined && !result.ok) throw new TypeError('Controlled Tabular column sizes failed to synchronize.')
      options = Object.freeze({ ...options, columnSizes: values })
      if (connection === null) columnSizes.value = values
    },
  }
}

type HeaderReference =
  | { readonly columnID: TabularColumnID; readonly headerNodeID?: never }
  | { readonly headerNodeID: TabularHeaderNodeID; readonly columnID?: never }

export interface TabularConnectCallbacks {
  readonly onCommand?: (command: unknown) => void
  readonly onSnapshotChange: () => void
  readonly idPrefix: string
  /** Present when the root was given `announce`; the connection then keeps a polite live region. */
  readonly liveRegion?: TabularDOMLiveRegionOptions
  /** Present when a grid root was given `clipboard`; the connection then binds copy and paste. */
  readonly clipboard?: TabularDOMClipboardOptions
}

interface PartConfig<State, Event, Command> {
  readonly profile: 'data-table' | 'data-grid' | 'data-tree-grid'
  readonly prefix: 'DataTable' | 'DataGrid' | 'DataTreeGrid'
  readonly publicKey: InjectionKey<ProfileContext<State, Event, Command, HostConnection>>
  readonly privateKey: InjectionKey<ProfileContext<State, Event, Command, HostConnection>>
  connect(element: HTMLElement, controller: VueProfileController<State, Event, Command>, callbacks: TabularConnectCallbacks): HostConnection
  connectionChanged?(controller: VueProfileController<State, Event, Command>, connection: HostConnection | null): void
  /** The column sizes the next connection starts with, such as a user's stored widths. */
  startingColumnSizes(controller: VueProfileController<State, Event, Command>): Readonly<Record<string, number>> | undefined
}

type PartAttributes = Readonly<Record<string, unknown>>

/**
 * DOM-owned accessibility projection for one profile. Each profile supplies
 * only its own owner, so a Table consumer does not bundle Grid projection.
 */
export interface TabularPartAttributes<Source extends object> {
  source(snapshot: object, controller: unknown): Source
  root(source: Source, columnSizes: Readonly<Record<string, number>> | undefined): PartAttributes
  /** The element around the header rows; a grid states its columns there. */
  headerGroup?(source: Source): PartAttributes
  /** The visible columns in order, with the attributes of the `<col>` each has in a table. */
  columns?(source: Source): readonly { readonly id: TabularColumnID; readonly attributes: PartAttributes }[]
  header(source: Source, reference: HeaderReference, nativeHeader: boolean, idPrefix: string): PartAttributes | undefined
  row(source: Source, options: { readonly rowID: TabularRowID; readonly disabled: boolean }): PartAttributes
  cell(source: Source, options: { readonly cell: TabularCellAddress; readonly disabled: boolean; readonly idPrefix: string }): PartAttributes
  /** The merged cell this cell owns or is covered by, or null; the same object for every cell it spans. */
  cellSpan(source: Source, cell: TabularCellAddress): TabularCellSpan | null
  /** Whether a covered cell is left out: a table always omits it, a grid only when it states the merge with ARIA. */
  omitsCovered(source: Source): boolean
  sortTrigger(source: Source, columnID: TabularColumnID): PartAttributes
  /** The group-by toggle of a column; only the tree grid has one. */
  groupTrigger?(source: Source, columnID: TabularColumnID): PartAttributes
  disclosure?(source: Source, options: { readonly rowID: TabularRowID; readonly disabled: boolean }): PartAttributes | undefined
  /** The control that opens and closes a leaf row's detail: `aria-expanded`, and `aria-controls` while open. */
  detailDisclosure(source: Source, options: { readonly rowID: TabularRowID; readonly disabled: boolean; readonly idPrefix: string }): PartAttributes
  /** The detail row: its id, which the disclosure's `aria-controls` names, and its row index counted with the details before it. */
  detailRow(source: Source, options: { readonly rowID: TabularRowID; readonly idPrefix: string }): PartAttributes
  /** The detail's one cell, as wide as every visible column. */
  detailCell(source: Source, options: { readonly rowID: TabularRowID }): PartAttributes
  editor?(source: Source, cell: TabularCellAddress): PartAttributes
  /** The message that explains a failed edit: its id, and hidden while the edit of the cell has no error. */
  editorError?(source: Source, options: { readonly cell: TabularCellAddress; readonly idPrefix: string }): PartAttributes
}

/** The snapshot a table part projects from, with the merged cells of the projection it was taken at. */
interface TabularTableAttributeContext {
  readonly snapshot: TabularSnapshot
  readonly spans: TabularSpanProjection
  /** The visible columns by pin region. */
  readonly columns: DataTableProjection['columns']
}

export function dataTablePartAttributes(): TabularPartAttributes<TabularTableAttributeContext> {
  return {
    source: (snapshot, controller) => {
      const { spans, columns } = (controller as { getProjection(): DataTableProjection }).getProjection()
      return Object.freeze({ snapshot: snapshotOf(snapshot as never), spans, columns })
    },
    detailDisclosure: (table, options) => getDataTableDetailDisclosureAttributes(table.snapshot, options),
    detailRow: (table, options) => getDataTableDetailRowAttributes(table.snapshot, options),
    // A detail is as wide as every visible column.
    detailCell: ({ columns: { start, center, end } }) => ({ colspan: Math.max(1, start.length + center.length + end.length) }),
    root: ({ snapshot, columns }, columnSizes) => getDataTableRootAttributes(snapshot, { columns, ...(columnSizes === undefined ? {} : { columnSizes }) }),
    columns: ({ snapshot, columns: { start, center, end } }) => [...start, ...center, ...end].map((id) => ({ id, attributes: getDataTableColumnAttributes(snapshot, { columnID: id }) })),
    // The connection projects table header semantics only on native header cells.
    header: (table, reference, nativeHeader, idPrefix) => nativeHeader ? getDataTableHeaderCellAttributes(table.snapshot, { ...reference, idPrefix }) : undefined,
    row: (table, options) => getDataTableRowAttributes(table.snapshot, { ...options, spans: table.spans }),
    cell: (table, { cell, disabled, idPrefix }) => getDataTableCellAttributes(table.snapshot, { cell, disabled, idPrefix, spans: table.spans, errorDescriptionID: getTabularCellErrorElementID(cell, idPrefix) }),
    cellSpan: (table, cell) => getTabularCellSpan(table.spans, cell),
    omitsCovered: () => true,
    sortTrigger: (table, columnID) => getDataTableSortTriggerAttributes(table.snapshot, { columnID }),
    disclosure: (table, options) => getDataTableDisclosureAttributes(table.snapshot, options),
  }
}

export function tabularGridPartAttributes(profile: 'data-grid' | 'data-tree-grid'): TabularPartAttributes<TabularGridAttributeContext> {
  return {
    source: (snapshot, controller) => Object.freeze({
      profile,
      snapshot: snapshot as TabularGridAttributeContext['snapshot'],
      projection: (controller as { getProjection(): TabularGridAttributeContext['projection'] }).getProjection(),
    }),
    root: (grid, columnSizes) => getTabularGridRootAttributes(grid, columnSizes),
    headerGroup: (grid) => getTabularGridHeaderAttributes(grid),
    detailDisclosure: (grid, options) => getTabularGridDetailDisclosureAttributes(grid, options),
    detailRow: (grid, options) => getTabularGridDetailRowAttributes(grid, options),
    detailCell: (grid, options) => getTabularGridDetailCellAttributes(grid, options),
    header: (grid, reference, _nativeHeader, idPrefix) => getTabularGridColumnHeaderAttributes(grid, { ...reference, idPrefix }),
    row: (grid, options) => getTabularGridRowAttributes(grid, options),
    cell: (grid, { cell, disabled, idPrefix }) => getTabularGridCellAttributes(grid, { cell, disabled, errorDescriptionID: getTabularCellErrorElementID(cell, idPrefix) }),
    cellSpan: (grid, cell) => getTabularCellSpan(grid.projection.spans, cell),
    omitsCovered: (grid) => grid.projection.spanSemantics === 'merged',
    sortTrigger: (grid, columnID) => getTabularGridSortTriggerAttributes(grid, { columnID }),
    ...(profile === 'data-tree-grid' ? {
      disclosure: (grid: TabularGridAttributeContext, options: { readonly rowID: TabularRowID; readonly disabled: boolean }) => getTabularGridRowDisclosureAttributes(grid, options),
      groupTrigger: (grid: TabularGridAttributeContext, columnID: TabularColumnID) => getTabularGridGroupTriggerAttributes(grid, { columnID }),
    } : {}),
    editor: (grid, cell) => getTabularGridEditorAttributes(grid, { cell }),
    editorError: (grid, { cell, idPrefix }) => {
      const edit = grid.snapshot.edit
      const failed = edit.kind === 'editing' && edit.cell.rowID === cell.rowID && edit.cell.columnID === cell.columnID && (edit.error != null || edit.conflict != null)
      return { id: getTabularEditorErrorElementID(cell, idPrefix), ...(failed ? {} : { hidden: true }) }
    },
  }
}

type TabularAutomaticBodySlotProps = Readonly<Record<string, unknown>> & {
  readonly row: TabularRow
  readonly rowIndex: number
  readonly isGroup: boolean
}

const virtualBodyKey: InjectionKey<TabularVirtualBody> = Symbol('SectileTabularVirtualBody')

/** Measures the element a component ref points at under `key` while both exist; `stop` ends it. */
function trackVirtualRow(body: TabularVirtualBody | null, key: () => string | undefined): { readonly ref: (instance: unknown) => void; readonly stop: () => void } {
  let element: HTMLElement | null = null
  let release: (() => void) | undefined
  const stop = (): void => { release?.(); release = undefined; element = null }
  return {
    stop,
    ref: (instance) => {
      const root = instance !== null && typeof instance === 'object' ? (instance as { readonly $el?: unknown }).$el : null
      const next = root instanceof HTMLElement ? root : null
      if (next === element) return
      release?.()
      release = undefined
      element = next
      const id = key()
      if (next !== null && body !== null && id !== undefined) release = body.registerRow(next, id)
    },
  }
}

const COLUMN_LAYOUT_PREFIX = '--sectile-column'

/** The column layout a connection wrote on its root, for a render that must leave it as it is. */
function writtenColumnLayout(element: HTMLElement): PartAttributes {
  const style: Record<string, string> = {}
  for (let index = 0; index < element.style.length; index += 1) {
    const name = element.style.item(index)
    if (name.startsWith(COLUMN_LAYOUT_PREFIX)) style[name] = element.style.getPropertyValue(name)
  }
  return { style, 'data-column-sizing': element.getAttribute('data-column-sizing') ?? undefined }
}

/**
 * Makes the column layout in the style of a root what the connection last wrote, once `owner` returns the connected
 * element. The element also renders without its root, as when only the slot changes, and then states the style of the
 * root's last render again, which is older than what the user resized since.
 */
function followColumnLayout(style: Record<string, unknown>, owner: () => HTMLElement | null): void {
  for (const [name, stated] of Object.entries(style)) {
    if (!name.startsWith(COLUMN_LAYOUT_PREFIX)) continue
    Object.defineProperty(style, name, { enumerable: true, get: () => owner()?.style.getPropertyValue(name) ?? stated })
  }
}

/** The keys of the notices of a body. The key of a row is a string, so no row has one of these. */
const noticeKeys = { loading: Symbol('loading'), empty: Symbol('empty'), error: Symbol('error') } as const

/**
 * The content of a notice under a key of its kind. The slots of two kinds are two templates, and Vue takes one for
 * the other where both start with the same element: it then updates the markup of the first with the plan of the
 * second, and fails on the children that hydration left without an element.
 */
function noticeOf(kind: keyof typeof noticeKeys, content: VNodeChild): VNodeChild {
  return content === undefined ? undefined : h(Fragment, { key: noticeKeys[kind] }, Array.isArray(content) ? content : [content])
}

const asProp = { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }
const asChildProp = { type: Boolean, default: false }
const identityProps = {
  rowId: { type: String, default: undefined },
  column: { type: String, required: true },
}

export function createTabularParts<State, Event, Command, Source extends object>(
  config: PartConfig<State, Event, Command> & { readonly attributes: TabularPartAttributes<Source> },
): Readonly<Record<string, Component>> {
  const rowKey: InjectionKey<ComputedRef<TabularRow>> = Symbol(`Sectile${config.prefix}Row`)
  const usePrivate = (name: string) => useProfile(config.privateKey, `${config.prefix}${name}`)
  const projection = config.attributes
  // Parts seed the DOM-owned accessibility projection from the current
  // immutable snapshot without subscribing to it; the mounted connection then
  // publishes later state. One source per snapshot shares one projection and
  // the DOM-owned row and column indexes across every part render.
  const attributeSources = new WeakMap<object, Source>()
  const attributeSource = (controller: VueProfileController<State, Event, Command>): Source => {
    const snapshot = controller.getSnapshot() as unknown as object
    let source = attributeSources.get(snapshot)
    if (source === undefined) {
      source = projection.source(snapshot, controller)
      attributeSources.set(snapshot, source)
    }
    return source
  }
  const structural = (suffix: string, part: string, tag: string): Component => defineComponent({
    name: `Sectile${config.prefix}${suffix}`,
    inheritAttrs: false,
    props: { as: { ...asProp, default: tag }, asChild: asChildProp },
    setup(props, { attrs, slots }) {
      const context = usePrivate(suffix)
      return (): VNodeChild => {
        const element = h(Primitive, mergeProps(attrs, {
          ...(part === 'header' ? projection.headerGroup?.(attributeSource(context.controller)) : undefined),
          as: props.as,
          asChild: props.asChild,
          'data-scope': config.profile,
          'data-part': part,
          role: config.profile === 'data-table' ? undefined : part === 'header' || part === 'body' ? 'rowgroup' : undefined,
        }), { default: () => slots['default']?.(context.slots.root()) })
        // The columns of a table come after its caption and before its header, so the header brings them along.
        return part === 'header' && props.as === 'thead' && !props.asChild ? [h(Columns), element] : element
      }
    },
  })
  const Columns = defineComponent({
    name: `Sectile${config.prefix}Columns`,
    inheritAttrs: false,
    setup() {
      const context = usePrivate('Header')
      // The elements follow the visible columns and the schema that numbers them, not every snapshot.
      const schema = computed(() => {
        const view = context.acceptedViewState.value
        return view.kind === 'none' ? null : view.view.columnSchema
      })
      const columns = computed(() => {
        void context.columnState.value
        void schema.value
        return projection.columns?.(attributeSource(context.controller)) ?? []
      })
      return (): VNodeChild => columns.value.length === 0 ? null : h('colgroup', { 'data-scope': config.profile, 'data-part': 'columns' },
        columns.value.map(({ id, attributes }) => h('col', { key: id, 'data-scope': config.profile, 'data-part': 'column', ...attributes })))
    },
  })
  const boundPart = (
    suffix: string,
    part: string,
    tag: string,
    props: Record<string, unknown>,
    bind: (connection: HostConnection, element: HTMLElement, values: Readonly<Record<string, unknown>>, idPrefix: string) => (() => void) | undefined,
    rowAware = false,
    seedAttributes?: (values: Readonly<Record<string, unknown>>, snapshot: TabularSnapshot, as: PrimitiveAs | undefined, rules: TabularSelectionRules) => Readonly<Record<string, unknown>>,
    projectedAttributes?: (source: Source, values: Readonly<Record<string, unknown>>, idPrefix: string) => Readonly<Record<string, unknown>> | undefined,
    slotState?: (values: () => Readonly<Record<string, unknown>>, context: ReturnType<typeof usePrivate>) => () => Readonly<Record<string, unknown>>,
    /** Attributes the host adds to the element, read while rendering; called once in setup. */
    hostAttributes?: (values: () => Readonly<Record<string, unknown>>, context: ReturnType<typeof usePrivate>) => () => Readonly<Record<string, unknown>> | undefined,
  ): Component => defineComponent({
    name: `Sectile${config.prefix}${suffix}`,
    inheritAttrs: false,
    props: { ...props, as: { ...asProp, default: tag }, asChild: asChildProp },
    setup(runtimeProps, { attrs, slots }) {
      const context = usePrivate(suffix)
      const inheritedRow = rowAware ? inject(rowKey, null) : null
      const authored = (key: string): unknown => (runtimeProps as Readonly<Record<string, unknown>>)[key]
      // A function written in a template is another one at every render. The connection holds one that calls the
      // latest, so a render binds nothing again and an open editor keeps what it holds.
      const calls = Object.keys(props).filter(key => (props[key] as { readonly type?: unknown } | null)?.type === Function)
      const latest = Object.fromEntries(calls.map(key => [key, (...values: unknown[]) => (authored(key) as (...values: unknown[]) => unknown)(...values)]))
      const bound = (): Readonly<Record<string, unknown>> => calls.length === 0 ? values()
        : { ...values(), ...Object.fromEntries(calls.filter(key => typeof authored(key) === 'function').map(key => [key, latest[key]])) }
      const values = (): Readonly<Record<string, unknown>> => {
        const resolved = runtimeProps as unknown as Readonly<Record<string, unknown>>
        if (!rowAware || resolved['rowId'] !== undefined) return resolved
        const row = inheritedRow?.value
        if (row === undefined) throw new TypeError(`${config.prefix}${suffix} requires rowId outside automatic ${config.prefix}Body.`)
        return Object.freeze({ ...resolved, rowId: row.id })
      }
      const readSlotState = slotState?.(values, context)
      const readHost = hostAttributes?.(values, context)
      let release: (() => void) | undefined
      let element: HTMLElement | null = null
      // The first projected tab index of this cell (always a number, so undefined means none yet).
      let firstTabindex: unknown
      const rebind = (): void => {
        release?.()
        release = undefined
        if (element === null || context.connection.value === null) return
        release = bind(context.connection.value, element, bound(), context.idPrefix)
      }
      const elementRef = (value: unknown): void => {
        const next = value instanceof HTMLElement ? value : null
        if (element === next) return
        element = next
        rebind()
      }
      // Children mount before Root connects. Reconfigure only when the host,
      // identity or authored binding options change, not on every row snapshot.
      const reads = suffix === 'BulkSelectionControl'
        ? [() => { const target = values()['target'] as BulkTarget; return target.kind === 'group-leaves' ? target.groupID : target.kind },
          () => values()['disabled'], () => values()['groupSelection'] === undefined]
        : Object.keys(props).map(key => calls.includes(key) ? () => typeof authored(key) === 'function' : () => authored(key))
      // Getters only: a shallow ref among the sources runs the callback although no source changed.
      watch([() => context.connection.value, ...reads,
        ...(rowAware ? [() => inheritedRow?.value.id] : []),
        ...(suffix === 'ColumnHeader' ? [
          () => context.columnState.value,
          () => context.query.value.sort,
          () => {
            const view = context.acceptedViewState.value
            return view.kind === 'none' ? null : view.view.columnSchema
          },
        ] : []),
      ], rebind, { flush: 'post' })
      if (suffix === 'BulkSelectionControl') {
        watch(() => values()['groupSelection'], () => context.connection.value?.refresh(), { flush: 'post' })
      }
      onBeforeUnmount(() => { element = null; release?.(); release = undefined })
      // Seed SSR/hydration semantics without per-row selection subscriptions.
      // The existing DOM connection publishes live control state.
      return (): VNodeChild => {
        const profile = seedAttributes && (suffix === 'BulkSelectionControl' || suffix === 'Editor' || runtimeProps.as === 'input' && !runtimeProps.asChild)
          ? context.controller.getSnapshot() : undefined
        // A row-aware part without row identity reports its misuse when it binds.
        let projected = projectedAttributes === undefined || (rowAware && (runtimeProps as Readonly<Record<string, unknown>>)['rowId'] === undefined && inheritedRow === null)
          ? undefined : projectedAttributes(attributeSource(context.controller), values(), context.idPrefix)
        // A cell's tab index is the connection's after the first render: it moves the stop for what only registration
        // shows (a disabled entry cell, a cursor on an unmounted cell), so a later render must not patch it back to the projection.
        // The first value is the server's and the hydrated one; the same value on every render leaves the attribute untouched.
        if ((part === 'cell' || part === 'detail') && projected !== undefined && 'tabindex' in projected) {
          firstTabindex ??= projected['tabindex']
          if (projected['tabindex'] !== firstTabindex) projected = { ...projected, tabindex: firstTabindex }
        }
        // Read before the slot so a part re-renders when its own state changes and not on every snapshot.
        const extra = readSlotState?.()
        // A merged cell stands for the cells it covers, so the table or merged grid renders none of them.
        if (extra !== undefined && (extra as Readonly<Record<symbol, boolean>>)[OMITTED_CELL] === true) return null
        const host = readHost?.()
        return h(Primitive, mergeProps(attrs, {
          ...(seedAttributes && profile !== undefined
            ? seedAttributes(values(), snapshotOf(profile), runtimeProps.asChild ? undefined : runtimeProps.as, selectionRulesOf(context.controller)) : undefined),
          ...projected,
          ...host,
          // A host that states a style (a virtualized cell's offsets) keeps the server's layout beside its own.
          ...(host?.['style'] !== undefined && projected?.['style'] !== undefined ? { style: [projected['style'], host['style']] } : undefined),
          as: runtimeProps.as,
          asChild: runtimeProps.asChild,
          elementRef,
          'data-scope': config.profile,
          'data-part': part,
          role: suffix === 'BulkSelectionControl' ? 'checkbox' : config.profile === 'data-table' ? undefined : part === 'row' || part === 'detail-row' ? 'row' : part === 'column-header' ? 'columnheader' : part === 'cell' || part === 'detail' ? 'gridcell' : undefined,
        }), { default: () => {
          if (slots['default'] === undefined) return undefined
          if (inheritedRow === null) return slots['default'](extra === undefined ? context.slots.root() : extendSlotScope(context.slots.root(), extra))
          const row = inheritedRow.value
          const scope = context.slots.row({ row, isGroup: row.kind === 'group' })
          return slots['default'](extra === undefined ? scope : extendSlotScope(scope, extra))
        } })
      }
    },
  })

  const Provider = defineComponent({
    name: `Sectile${config.prefix}Provider`,
    props: { controller: { type: Object as PropType<VueProfileController<State, Event, Command>>, required: true } },
    setup(props, { slots }) {
      const context = provideProfile(config.publicKey, config.privateKey, props.controller)
      return (): VNodeChild => slots['default']?.(context.slots.root())
    },
  })
  const rootTag = config.profile === 'data-table' ? 'table' : 'div'
  const Root = defineComponent({
    name: `Sectile${config.prefix}Root`,
    inheritAttrs: false,
    props: {
      onCommand: { type: Function as PropType<(command: unknown) => void>, default: undefined },
      onError: { type: Function as PropType<(error: unknown) => void>, default: undefined },
      announce: { type: Function as PropType<(announcement: TabularDOMLoadAnnouncement) => string | null>, default: undefined },
      announceColumnMove: { type: Function as PropType<(announcement: TabularDOMColumnMoveAnnouncement) => string | null>, default: undefined },
      announceSelection: { type: Function as PropType<(announcement: TabularDOMSelectionAnnouncement) => string | null>, default: undefined },
      announceCommitFailure: { type: Function as PropType<(announcement: TabularDOMCommitFailureAnnouncement) => string | null>, default: undefined },
      announceEditReverted: { type: Function as PropType<(announcement: TabularDOMEditRevertAnnouncement) => string | null>, default: undefined },
      // Read when the root connects: copy and paste of the cell range through the system clipboard. A table has no cell range.
      clipboard: { type: Object as PropType<TabularDOMClipboardOptions>, default: undefined },
      as: { ...asProp, default: rootTag },
      asChild: asChildProp,
    },
    setup(props, { attrs, expose, slots }) {
      const context = usePrivate('Root')
      let element: HTMLElement | null = null
      let mounted = false
      // Read while rendering, so it does not subscribe the root to its own connection.
      let connected = false
      let applied: { readonly connection: HostConnection; readonly snapshot: State } | null = null
      // External controlled values and accepted source responses publish through
      // Vue; refresh registered DOM recipients after their render has committed.
      watch(context.snapshot, (snapshot) => {
        const connection = context.connection.value
        if (connection !== null && (applied?.connection !== connection || applied.snapshot !== snapshot)) {
          connection.refresh(false)
        }
        applied = null
      }, { flush: 'post' })
      const connect = (): void => {
        applied = null
        config.connectionChanged?.(context.controller, null)
        context.connection.value?.disconnect()
        context.connection.value = null
        connected = false
        if (element === null) return
        try {
          context.connection.value = config.connect(element, context.controller, {
            onCommand: (command: unknown) => props.onCommand?.(command),
            ...(props.clipboard === undefined || config.profile === 'data-table' ? {} : { clipboard: props.clipboard }),
            ...(props.announce === undefined && props.announceColumnMove === undefined && props.announceSelection === undefined && props.announceCommitFailure === undefined && props.announceEditReverted === undefined ? {} : {
              liveRegion: {
                message: (announcement: TabularDOMLoadAnnouncement) => props.announce?.(announcement) ?? null,
                columnMoved: (announcement: TabularDOMColumnMoveAnnouncement) => props.announceColumnMove?.(announcement) ?? null,
                selectionChanged: (announcement: TabularDOMSelectionAnnouncement) => props.announceSelection?.(announcement) ?? null,
                commitFailed: (announcement: TabularDOMCommitFailureAnnouncement) => props.announceCommitFailure?.(announcement) ?? null,
                editReverted: (announcement: TabularDOMEditRevertAnnouncement) => props.announceEditReverted?.(announcement) ?? null,
              },
            }),
            idPrefix: context.idPrefix,
            onSnapshotChange: () => {
              const connection = context.connection.value
              if (connection !== null) applied = { connection, snapshot: context.controller.getSnapshot() }
              config.connectionChanged?.(context.controller, context.connection.value)
              refreshVueProfileController(context.controller)
            },
          })
          connected = true
          config.connectionChanged?.(context.controller, context.connection.value)
        } catch (error: unknown) {
          props.onError?.(error)
          if (props.onError === undefined) throw error
        }
      }
      onMounted(() => { mounted = true; connect() })
      onBeforeUnmount(() => { applied = null; config.connectionChanged?.(context.controller, null); context.connection.value?.disconnect(); context.connection.value = null })
      // The DOM names, so a host reaches focus and reveal through the Root the way it would through a connection.
      expose({
        controller: context.controller,
        refresh: () => context.connection.value?.refresh(),
        // A table has no cursor, so only the grids expose the cursor methods.
        ...(config.profile === 'data-table' ? {} : {
          focusCurrent: () => { context.connection.value?.focusCurrent?.() },
          requestRevealCell: (cell: TabularCellAddress) => context.connection.value?.requestRevealCell?.(cell) ?? false,
        }),
        ...(config.profile === 'data-tree-grid' ? { requestRevealRow: (rowID: TabularRowID) => context.connection.value?.requestRevealRow?.(rowID) ?? false } : {}),
      })
      // Like a cell, the root's tab index is the connection's after the first render (server and hydrated value): the
      // connection makes the root the stop where no cell can be, which the projection cannot know, so a later render
      // must not patch it back.
      let rootTabindex: unknown
      return (): VNodeChild => {
        let projected = projection.root(attributeSource(context.controller), config.startingColumnSizes(context.controller))
        if ('tabindex' in projected) {
          rootTabindex ??= projected['tabindex']
          if (projected['tabindex'] !== rootTabindex) projected = { ...projected, tabindex: rootTabindex }
        }
        // So is the column layout, which holds the measured widths and what the user resized.
        if (element !== null && connected) projected = { ...projected, ...writtenColumnLayout(element) }
        const attributes = mergeProps(attrs, {
          ...projected,
          as: props.as,
          asChild: props.asChild,
          // A root that renders as another element (`as` or `asChild` changed) takes the connection with it, so the
          // listeners and the registered parts follow the element the page shows.
          elementRef: (value: unknown) => {
            const next = value instanceof HTMLElement ? value : null
            if (next === element) return
            element = next
            if (mounted && next !== null) connect()
          },
          'data-scope': config.profile,
          'data-part': 'root',
          role: config.profile === 'data-grid' ? 'grid' : config.profile === 'data-tree-grid' ? 'treegrid' : undefined,
        })
        // `mergeProps` makes a style object of its own.
        if (attributes['style'] !== undefined) followColumnLayout(attributes['style'] as Record<string, unknown>, () => connected ? element : null)
        return h(Primitive, attributes, { default: () => slots['default']?.(context.slots.root()) })
      }
    },
  })

  const table = config.profile === 'data-table'
  const Caption = structural('Caption', 'caption', 'caption')
  const Header = structural('Header', 'header', table ? 'thead' : 'div')
  const HeaderRow = defineComponent({
    name: `Sectile${config.prefix}HeaderRow`, inheritAttrs: false,
    props: { as: { ...asProp, default: table ? 'tr' : 'div' }, asChild: asChildProp },
    setup(props, { attrs, slots }) { const context = usePrivate('HeaderRow'); return () => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, role: table ? undefined : 'row', 'data-scope': config.profile, 'data-part': 'header-row' }), { default: () => slots['default']?.(context.slots.root()) }) },
  })
  const ColumnHeader = boundPart('ColumnHeader', 'column-header', table ? 'th' : 'div', {
    column: { type: String, default: undefined },
    header: { type: String, default: undefined },
    reorderable: { type: Boolean, default: false },
  }, (connection, element, props) => {
    const column = props['column']
    const header = props['header']
    if ((column === undefined) === (header === undefined)) {
      throw new TypeError(`${config.prefix}ColumnHeader requires exactly one of column or header.`)
    }
    const reference: HeaderReference = column === undefined
      ? { headerNodeID: String(header) }
      : { columnID: String(column) }
    if (table && element instanceof HTMLTableCellElement) connection.setHeaderCellAttributes?.(element, reference)
    else connection.setColumnHeaderAttributes?.(element, reference)
    if (props['reorderable'] !== true) return undefined
    if (column === undefined) throw new TypeError(`${config.prefix}ColumnHeader reorders a column, not a header group; pass column.`)
    return connection.bindColumnReorder?.(element, { columnID: String(column) })
  }, false, undefined, (source, props, idPrefix) => {
    const column = props['column']
    const header = props['header']
    if ((column === undefined) === (header === undefined)) return undefined
    const reference: HeaderReference = column === undefined ? { headerNodeID: String(header) } : { columnID: String(column) }
    return projection.header(source, reference, props['asChild'] === true || props['as'] === 'th', idPrefix)
  })
  const Row = boundPart('Row', 'row', table ? 'tr' : 'div', { rowId: { type: String, required: true }, disabled: { type: Boolean, default: false } }, (connection, element, props) => {
    const result = connection.registerRow(element, { rowID: String(props['rowId']), disabled: props['disabled'] === true, expectedProjectionGeneration: connection.getProjection().generation })
    return result.ok ? result.value : undefined
  }, false, undefined, (source, props) => projection.row(source, { rowID: String(props['rowId']), disabled: props['disabled'] === true }))
  const AutomaticRow = defineComponent({
    name: `Sectile${config.prefix}AutomaticRow`,
    inheritAttrs: false,
    props: {
      row: { type: Object as PropType<TabularRow>, required: true },
      rowIndex: { type: Number, required: true },
      rowAttributes: { type: Object as PropType<Readonly<Record<string, unknown>>>, default: undefined },
      renderRow: { type: Function as PropType<(props: TabularAutomaticBodySlotProps) => VNodeChild>, default: undefined },
      /** The layout key a virtualizing body measures the row under. */
      virtualKey: { type: String, default: undefined },
    },
    setup(props) {
      const context = usePrivate('Body')
      provide(rowKey, computed(() => props.row))
      const virtualBody = inject(virtualBodyKey, null)
      const track = trackVirtualRow(virtualBody, () => props.virtualKey)
      onBeforeUnmount(track.stop)
      // A group row renders again when its own status changes, not on every snapshot.
      const groupStatus = computed(() => props.row.kind === 'group'
        ? getTabularGroupStatuses(snapshotOf(context.controller.snapshot.value))?.get(props.row.id) ?? null
        : null)
      const retry = (): void => { context.controller.requestView() }
      const render = () => {
        const row = props.row
        // A virtualizing body renders the columns of its window, so the row's own columns are those.
        const columns = virtualBody?.columns
        return props.renderRow?.(extendSlotScope(
          context.slots.row({ row, rowIndex: props.rowIndex, isGroup: row.kind === 'group' }),
          Object.defineProperties({}, {
            groupStatus: { enumerable: true, get: () => groupStatus.value },
            retry: { enumerable: true, value: retry },
            ...(columns == null ? {} : { columns: { enumerable: true, value: columns } }),
          }),
        ))
      }
      return (): VNodeChild => h(Row, mergeProps(props.rowAttributes ?? {}, {
        ref: track.ref,
        as: table ? 'tr' : 'div',
        asChild: false,
        rowId: props.row.id,
        'data-row-id': props.row.id,
        'data-row-kind': props.row.kind,
        'data-context-only': props.row.kind === 'group' && props.row.contextOnly === true ? '' : undefined,
      }), { default: render })
    },
  })
  const DetailDisclosure = boundPart('DetailDisclosure', 'detail-disclosure', 'button', {
    rowId: { type: String, default: undefined }, disabled: { type: Boolean, default: false },
  }, (connection, element, props) => connection.bindDetailDisclosure?.(element, { rowID: String(props['rowId']), disabled: props['disabled'] === true }), true,
  undefined, (source, props, idPrefix) => projection.detailDisclosure(source, { rowID: String(props['rowId']), disabled: props['disabled'] === true, idPrefix }))
  const DetailRow = boundPart('DetailRow', 'detail-row', table ? 'tr' : 'div', { rowId: { type: String, default: undefined } }, (connection, element, props) => {
    const result = connection.registerDetailRow?.(element, { rowID: String(props['rowId']), expectedProjectionGeneration: connection.getProjection().generation })
    return result?.ok === true ? result.value : undefined
  }, true, undefined, (source, props, idPrefix) => projection.detailRow(source, { rowID: String(props['rowId']), idPrefix }))
  const DetailCell = boundPart('DetailCell', 'detail', table ? 'td' : 'div', { rowId: { type: String, default: undefined } }, (connection, element, props) => {
    const result = connection.registerDetailCell?.(element, { rowID: String(props['rowId']), expectedProjectionGeneration: connection.getProjection().generation })
    return result?.ok === true ? result.value : undefined
  }, true, undefined, (source, props) => projection.detailCell(source, { rowID: String(props['rowId']) }))
  // The detail of an open leaf row: its row and its one cell around the consumer's content. The parent row
  // is the slot's `row`, so the content reads the same row the leaf row rendered.
  const AutomaticDetail = defineComponent({
    name: `Sectile${config.prefix}AutomaticDetail`,
    inheritAttrs: false,
    props: {
      row: { type: Object as PropType<TabularRow>, required: true },
      rowIndex: { type: Number, required: true },
      renderDetail: { type: Function as PropType<(props: TabularAutomaticBodySlotProps) => VNodeChild>, required: true },
      virtualKey: { type: String, default: undefined },
    },
    setup(props) {
      const context = usePrivate('Body')
      provide(rowKey, computed(() => props.row))
      const track = trackVirtualRow(inject(virtualBodyKey, null), () => props.virtualKey)
      onBeforeUnmount(track.stop)
      const retry = (): void => { context.controller.requestView() }
      return (): VNodeChild => h(DetailRow, { rowId: props.row.id, ref: track.ref }, {
        default: () => h(DetailCell, { rowId: props.row.id }, {
          default: () => props.renderDetail(extendSlotScope(
            context.slots.row({ row: props.row, rowIndex: props.rowIndex, isGroup: false }),
            Object.defineProperties({}, { groupStatus: { enumerable: true, value: null }, retry: { enumerable: true, value: retry } }),
          )),
        }),
      })
    },
  })
  const Body = defineComponent({
    name: `Sectile${config.prefix}Body`,
    inheritAttrs: false,
    props: {
      manual: { type: Boolean, default: false },
      rowAttributes: { type: Object as PropType<Readonly<Record<string, unknown>>>, default: undefined },
      /** From `useTabularVirtual`: the body then renders only the entries of its window, with room for the rest. */
      virtual: { type: Object as PropType<TabularVirtualBody>, default: undefined },
      as: { ...asProp, default: table ? 'tbody' : 'div' },
      asChild: asChildProp,
    },
    slots: Object as SlotsType<{
      default: (props: TabularAutomaticBodySlotProps) => VNodeChild
      loading: (props: Readonly<Record<string, unknown>>) => VNodeChild
      empty: (props: Readonly<Record<string, unknown>>) => VNodeChild
      error: (props: Readonly<Record<string, unknown>>) => VNodeChild
      gap: (props: { readonly start: number; readonly count: number | null }) => VNodeChild
      detail: (props: TabularAutomaticBodySlotProps) => VNodeChild
    }>,
    setup(props, { attrs, slots }) {
      const context = usePrivate('Body')
      // Rows and cells read the window from here; the binding itself is read while rendering.
      provide(virtualBodyKey, {
        get window() { return props.virtual!.window },
        get columns() { return props.virtual?.columns ?? null },
        keyOf: (entry) => props.virtual!.keyOf(entry),
        registerRow: (element, key) => props.virtual!.registerRow(element, key),
        leadOf: (columnID) => props.virtual?.leadOf(columnID) ?? 0,
        spanOf: (rowID, rows) => props.virtual?.spanOf(rowID, rows) ?? null,
      })
      // Retrying is the same event as any reload: the current revisions under a new request.
      const retry = (): void => { context.controller.requestView() }
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        'data-scope': config.profile,
        'data-part': 'body',
        role: table ? undefined : 'rowgroup',
      }), { default: () => {
        if (props.manual) return (slots['default'] as ((props: Readonly<Record<string, unknown>>) => VNodeChild) | undefined)?.(context.slots.root())
        const rows = context.slots.rows
        const state = stateOf(context.controller.snapshot.value)
        const status = getTabularLoadStatus({ state })
        const scope = { ...context.slots.root(), status }
        // A failure shows its notice in place of the rows when nothing is loaded and above the kept rows
        // otherwise; Tabular keeps the last accepted view, so the rows stay operable.
        const failed = state.requestState.kind === 'failed' ? state.requestState : null
        const notice = failed === null ? undefined : noticeOf('error', slots['error']?.({ ...scope, error: failed.error, retryable: failed.retryable, retry }))
        if (rows.length === 0) {
          if (failed !== null) return notice
          return status === 'loading-initial' || status === 'refetching' ? noticeOf('loading', slots['loading']?.(scope)) : noticeOf('empty', slots['empty']?.(scope))
        }
        const renderRow = slots['default']
        const rowAttributes = props.rowAttributes
        // A window keeps the blocks it has loaded; each unloaded range between them is one gap entry
        // that stands for `count` rows (null while the total is unknown) and carries no cells.
        const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
        const entries = view === null ? rows : projectTabularRows(view.rows === rows ? view : { ...view, rows }, state.detailExpansion)
        const { start, center, end } = projectTabularColumnPartitions(state.columnState)
        const columnCount = Math.max(1, start.length + center.length + end.length)
        const renderDetail = slots['detail']
        let rowIndex = 0
        // A detail follows the row that owns it, so the row just rendered is its parent.
        let parent: TabularRow | null = null
        let parentIndex = 0
        const virtual = props.virtual
        // The layout key and block size of an entry of a virtualizing body; a gap fills the extent of the rows it stands for.
        const render = (entry: (typeof entries)[number], key: string | undefined, extent: number | undefined): VNodeChild => {
          if (entry.kind === 'gap') {
            const size = extent === undefined ? undefined : `${extent}px`
            return h(table ? 'tr' : 'div', {
              key: key ?? `gap:${entry.start}`,
              'data-scope': config.profile,
              'data-part': 'gap',
              'data-start': String(entry.start),
              ...(entry.count === null ? {} : { 'data-count': String(entry.count) }),
              'aria-hidden': 'true',
              ...(size === undefined || table ? {} : { style: { blockSize: size } }),
            }, table
              ? [h('td', { colspan: columnCount, ...(size === undefined ? {} : { style: { blockSize: size, padding: 0 } }) }, slots['gap']?.({ start: entry.start, count: entry.count }) ?? undefined)]
              : [slots['gap']?.({ start: entry.start, count: entry.count })])
          }
          if (entry.kind === 'detail') {
            return renderDetail === undefined || parent === null ? null : h(AutomaticDetail, { key: `detail:${entry.parentRowID}`, row: parent, rowIndex: parentIndex, renderDetail, ...(key === undefined ? {} : { virtualKey: key }) })
          }
          parent = entry
          parentIndex = rowIndex
          return h(AutomaticRow, {
            key: getTabularRowKey(entry.id), row: entry, rowIndex: rowIndex++, renderRow,
            ...(rowAttributes === undefined ? {} : { rowAttributes }),
            ...(key === undefined ? {} : { virtualKey: key }),
          })
        }
        let automatic: VNodeChild[]
        if (virtual === undefined) {
          automatic = entries.map((entry) => render(entry, undefined, undefined))
        } else {
          // Walk the entries once to keep the row index and parent right, and render only those of the window.
          const window = virtual.window
          const space = (size: number, key: string): VNodeChild => h(table ? 'tr' : 'div', {
            key, 'aria-hidden': 'true', 'data-scope': config.profile, 'data-part': 'spacer',
            ...(table ? {} : { style: { blockSize: `${size}px` } }),
          }, table ? [h('td', { colspan: columnCount, style: { blockSize: `${size}px`, padding: 0, border: 0 } })] : undefined)
          automatic = []
          let position = 0
          // Each slot names its entry, so the window is read by index: the row index of an entry is its
          // index less the gaps and details before it, found by a search over those few entries.
          const specials = specialEntriesOf(entries)
          for (const slot of window.rows) {
            const entry = entries[slot.index]
            // A slot of a layout the projection has since left is skipped; the window follows with the next plan.
            if (entry === undefined || virtual.keyOf(entry) !== slot.key) continue
            if (entry.kind === 'detail') {
              // A detail follows the row that owns it.
              const owner = entries[slot.index - 1]
              parent = owner !== undefined && (owner.kind === 'leaf' || owner.kind === 'group') ? owner : null
              parentIndex = rowsBefore(specials, slot.index - 1)
            } else if (entry.kind !== 'gap') rowIndex = rowsBefore(specials, slot.index)
            if (slot.offset > position) automatic.push(space(slot.offset - position, `spacer:${slot.index}`))
            const node = render(entry, slot.key, slot.extent)
            if (node !== null) automatic.push(node)
            position = slot.offset + slot.extent
          }
          if (window.tail > 0) automatic.push(space(window.tail, 'spacer:end'))
        }
        return notice === undefined ? automatic : [notice, ...automatic]
      } })
    },
  })
  const Cell = boundPart('Cell', 'cell', table ? 'td' : 'div', { ...identityProps, disabled: { type: Boolean, default: false } }, (connection, element, props, idPrefix) => {
    const cell = { rowID: String(props['rowId']), columnID: String(props['column']) }
    const result = connection.registerCell(element, { cell, disabled: props['disabled'] === true, expectedProjectionGeneration: connection.getProjection().generation, errorDescriptionID: getTabularCellErrorElementID(cell, idPrefix) })
    return result.ok ? result.value : undefined
  }, true, undefined, (source, props, idPrefix) => projection.cell(source, { cell: { rowID: String(props['rowId']), columnID: String(props['column']) }, disabled: props['disabled'] === true, idPrefix }),
  (values, context) => {
    const address = (): TabularCellAddress => ({ rowID: String(values()['rowId']), columnID: String(values()['column']) })
    // One computed per cell: a snapshot change re-evaluates it, and only a change of this cell's own
    // status re-renders the part. While no status exists each evaluation is a single comparison.
    const entry = computed(() => getTabularCellStatus(snapshotOf(context.controller.snapshot.value), address()))
    const state = computed(() => getTabularCellDisplayState(snapshotOf(context.controller.snapshot.value), address()))
    const reload = (): void => { (context.controller.dispatch as (event: unknown) => unknown)({ type: 'request-cell-reload', cell: address() }) }
    // The merged cell this cell owns or is covered by. The projection keeps one object per merge, so
    // the computed changes, and the part re-renders, only when this cell's own merge does.
    const merged = computed(() => {
      snapshotOf(context.controller.snapshot.value)
      return projection.cellSpan(attributeSource(context.controller), address())
    })
    const covered = (): boolean => { const span = merged.value; return span !== null && isTabularCellCovered(span, address()) }
    // Getters, so a slot that reads only the value subscribes to no status at all.
    return () => Object.defineProperties({}, {
      span: { enumerable: true, get: () => { const span = merged.value; return span === null || covered() ? null : { rows: span.rows, columns: span.columns } } },
      covered: { enumerable: true, get: covered },
      [OMITTED_CELL]: { enumerable: false, get: () => covered() && projection.omitsCovered(attributeSource(context.controller)) },
      cellState: { enumerable: true, get: () => state.value },
      // The host's account of a failed load, or the source's account of a failed save.
      cellError: { enumerable: true, get: () => state.value === 'save-failed' ? getTabularCellCommit(snapshotOf(context.controller.snapshot.value), address())?.error : entry.value?.error },
      errorID: { enumerable: true, get: () => getTabularCellErrorElementID(address(), context.idPrefix) },
      reload: { enumerable: true, value: reload },
    })
  },
  (values, context) => {
    const body = inject(virtualBodyKey, null)
    return () => {
      if (body === null) return undefined
      const cell = values()
      const address = { rowID: String(cell['rowId']), columnID: String(cell['column']) }
      // The first cell of a virtualized row after columns that are not rendered leaves their room.
      const lead = body.leadOf(address.columnID)
      // Rows have measured heights, so a merged cell takes the extents of the rows it covers; the rows below keep their own.
      const span = projection.cellSpan(attributeSource(context.controller), address)
      const owned = span !== null && span.rows > 1 && !isTabularCellCovered(span, address) ? body.spanOf(address.rowID, span.rows) : null
      // Always an object: Vue clears the whole style attribute, and with it the sizes the DOM connection wrote, when the prop goes away.
      return {
        style: {
          ...(lead > 0 ? { marginInlineStart: `${lead}px` } : {}),
          ...(owned === null ? {} : { blockSize: `${owned.size}px`, marginBlockEnd: `${owned.own - owned.size}px` }),
        },
      }
    }
  })
  const SortTrigger = boundPart('SortTrigger', 'sort-trigger', 'button', {
    column: { type: String, required: true },
  }, (connection, element, props) => connection.bindSortTrigger(element, { columnID: String(props['column']) }),
  false, undefined, (source, props) => projection.sortTrigger(source, String(props['column'])))
  const GroupTrigger = boundPart('GroupTrigger', 'group-trigger', 'button', {
    column: { type: String, required: true },
  }, (connection, element, props) => connection.bindGroupTrigger?.(element, { columnID: String(props['column']) }),
  false, undefined, projection.groupTrigger === undefined ? undefined : (source, props) => projection.groupTrigger?.(source, String(props['column'])))
  const FilterControl = boundPart('FilterControl', 'filter-control', 'input', {
    scope: { type: String as PropType<'global' | 'column'>, required: true }, column: { type: String, default: undefined }, id: { type: String, required: true }, predicate: { type: String, required: true },
    parse: { type: Function as PropType<TabularFilterControlConversion['parse']>, default: undefined },
    format: { type: Function as PropType<TabularFilterControlConversion['format']>, default: undefined },
    debounce: { type: Number, default: undefined },
  }, (connection, element, props) => {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement)) return undefined
    const conversion = {
      ...(typeof props['parse'] === 'function' ? { parse: props['parse'] as NonNullable<TabularFilterControlConversion['parse']> } : {}),
      ...(typeof props['format'] === 'function' ? { format: props['format'] as NonNullable<TabularFilterControlConversion['format']> } : {}),
      ...(typeof props['debounce'] === 'number' ? { debounce: props['debounce'] } : {}),
    }
    const base = { id: String(props['id']), predicate: String(props['predicate']), ...conversion }
    return connection.bindFilterControl(element, props['scope'] === 'column' ? { scope: 'column', columnID: String(props['column']), ...base } : { scope: 'global', ...base })
  })
  const ColumnResizeHandle = boundPart('ColumnResizeHandle', 'column-resize-handle', 'button', {
    column: { type: String, required: true }, step: { type: Number, default: undefined }, autoSize: { type: Boolean, default: undefined },
  }, (connection, element, props) => connection.bindColumnResizeHandle(element, { columnID: String(props['column']), ...(typeof props['step'] === 'number' ? { step: props['step'] } : {}), ...(typeof props['autoSize'] === 'boolean' ? { autoSize: props['autoSize'] } : {}) }))
  const SelectionControl = boundPart(table ? 'SelectionControl' : 'RowSelectionControl', 'selection-control', 'input', {
    rowId: { type: String, default: undefined }, disabled: { type: Boolean, default: false },
  }, (connection, element, props) => {
    const options = { rowID: String(props['rowId']), disabled: props['disabled'] === true }
    return table ? connection.bindSelectionControl?.(element, options) : connection.bindRowSelectionControl?.(element, options)
  }, true, (props, snapshot, _as, rules) => ({
    type: rules.mode === 'single' ? 'radio' : 'checkbox', checked: rowSelectionContains(snapshot.state.rowSelection, String(props['rowId'])),
    disabled: isTabularRowSelectionDisabled(rules, String(props['rowId']), props['disabled'] === true),
  }))
  const BulkSelectionControl = boundPart('BulkSelectionControl', 'bulk-selection-control', 'button', {
    target: { type: Object as PropType<BulkTarget>, required: true },
    groupSelection: { type: Object as PropType<TabularGroupSelectionAggregate | null>, default: undefined },
    disabled: { type: Boolean, default: false },
  }, (connection, element, props) => connection.bindBulkSelectionControl(element, {
    target: props['target'], disabled: props['disabled'] === true,
    ...(props['groupSelection'] === undefined ? {} : { groupSelection: () => (props['groupSelection'] ?? null) as TabularGroupSelectionAggregate | null }),
  }), false,
  (props, snapshot, as, rules) => {
    const target = props['target'] as BulkTarget
    const aggregate = props['groupSelection'] as TabularGroupSelectionAggregate | null | undefined
    const group = target.kind === 'group-leaves' && aggregate !== undefined ? getGroupSelectionState(snapshot, target.groupID, aggregate) : null
    const state = target.kind === 'all-matching' ? getAllMatchingSelectionState(snapshot)
      : target.kind === 'visible-rows' ? getVisibleRowsSelectionState(snapshot, rules.isRowSelectable) : group?.state ?? 'unchecked'
    // A mode that holds one row or none has no bulk gesture.
    const disabled = props['disabled'] === true || group?.disabled === true || rules.mode !== 'multiple'
    // A request in flight refuses another gesture (`aria-disabled`), but only the control's own state disables it
    // natively: a disabled element drops the focus of the reader who pressed it or tabbed into it.
    return { role: 'checkbox', 'aria-checked': state === 'unavailable' ? undefined : state === 'indeterminate' ? 'mixed' : String(state === 'checked'),
      'aria-disabled': String(disabled || group?.blocked === true), 'aria-busy': group?.pending ? 'true' : undefined, 'data-state': state,
      ...(as === 'input' ? { type: 'checkbox', checked: state === 'checked', indeterminate: state === 'indeterminate', disabled }
        : as === 'button' ? { type: 'button', disabled } : as === undefined ? { disabled } : { tabindex: disabled ? -1 : 0 }),
    }
  })
  const treeGrid = config.profile === 'data-tree-grid'
  const Disclosure = boundPart(treeGrid ? 'RowDisclosure' : 'Disclosure', treeGrid ? 'row-disclosure' : 'disclosure', 'button', {
    rowId: { type: String, default: undefined }, disabled: { type: Boolean, default: false },
  }, (connection, element, props) => treeGrid ? connection.bindRowDisclosure?.(element, { rowID: String(props['rowId']), disabled: props['disabled'] === true }) : connection.bindDisclosure?.(element, { rowID: String(props['rowId']), disabled: props['disabled'] === true }), true,
  undefined, projection.disclosure === undefined ? undefined
    : (source, props) => projection.disclosure?.(source, { rowID: String(props['rowId']), disabled: props['disabled'] === true }))
  // What an editor and its error part tell a slot: the error and conflict of this cell's edit, and the ways to settle it.
  const editorSlotState = (values: () => Readonly<Record<string, unknown>>, context: ReturnType<typeof usePrivate>): () => Readonly<Record<string, unknown>> => {
    const address = (): TabularCellAddress => ({ rowID: String(values()['rowId']), columnID: String(values()['column']) })
    type EditView = { readonly kind: string; readonly cell?: TabularCellAddress; readonly error?: unknown; readonly conflict?: { readonly sourceValue: unknown } | null }
    const editing = (): EditView | null => {
      const edit = (context.controller.snapshot.value as { readonly edit?: EditView }).edit
      const cell = address()
      return edit?.kind === 'editing' && edit.cell?.rowID === cell.rowID && edit.cell.columnID === cell.columnID ? edit : null
    }
    // The edit's own error while this cell is being edited, otherwise the failure of its last commit.
    const error = computed(() => {
      const edit = editing()
      if (edit !== null) return edit.error ?? null
      const commit = getTabularCellCommit(snapshotOf(context.controller.snapshot.value), address())
      return commit?.status === 'failed' ? commit.error ?? null : null
    })
    const conflict = computed(() => editing()?.conflict ?? null)
    return () => Object.defineProperties({}, {
      editError: { enumerable: true, get: () => error.value },
      editConflict: { enumerable: true, get: () => conflict.value },
      commit: { enumerable: true, value: (): boolean => context.connection.value?.commitEditor?.(address()) === true },
      cancel: { enumerable: true, value: (): boolean => context.connection.value?.cancelEditor?.(address()) === true },
    })
  }
  const Editor = boundPart('Editor', 'editor', 'input', {
    ...identityProps,
    parseValue: { type: Function as PropType<(value: string) => unknown>, default: undefined },
    readValue: { type: Function as PropType<(element: TabularDOMEditorElement) => unknown>, default: undefined },
    ownsFocus: { type: Function as PropType<(node: Node) => boolean>, default: undefined },
    blur: { type: String as PropType<TabularDOMEditorBlur>, default: undefined },
    commitOn: { type: String as PropType<TabularDOMEditorCommitOn>, default: undefined },
  }, (connection, element, props) => element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement ? connection.bindEditor(element, {
    cell: { rowID: String(props['rowId']), columnID: String(props['column']) },
    ...(typeof props['parseValue'] === 'function' ? { parseValue: props['parseValue'] } : {}),
    ...(typeof props['readValue'] === 'function' ? { readValue: props['readValue'] } : {}),
    ...(typeof props['ownsFocus'] === 'function' ? { ownsFocus: props['ownsFocus'] } : {}),
    ...(typeof props['blur'] === 'string' ? { blur: props['blur'] } : {}),
    ...(typeof props['commitOn'] === 'string' ? { commitOn: props['commitOn'] } : {}),
  }) : undefined, true,
  undefined, projection.editor === undefined ? undefined
    : (source, props) => projection.editor?.(source, { rowID: String(props['rowId']), columnID: String(props['column']) }),
  editorSlotState)
  // The message that explains why an edit cannot commit, or that the source changed under it. It shows only
  // while the edit has an error or a conflict and the editor points at it, so the page needs no wiring
  // beyond rendering the text; its slot has the same state as the editor's.
  const EditorError = table ? undefined : boundPart('EditorError', 'editor-error', 'div', identityProps,
    (connection, element, props) => connection.bindEditorError?.(element, { cell: { rowID: String(props['rowId']), columnID: String(props['column']) } }), true,
    undefined,
    (source, props, idPrefix) => projection.editorError?.(source, { cell: { rowID: String(props['rowId']), columnID: String(props['column']) }, idPrefix }),
    editorSlotState)

  return Object.freeze({ Provider, Root, Caption, Header, HeaderRow, ColumnHeader, SortTrigger, GroupTrigger, FilterControl, ColumnResizeHandle, Body, Row, SelectionControl, BulkSelectionControl, Disclosure, DetailDisclosure, DetailRow, DetailCell, Cell, Editor, ...(EditorError === undefined ? {} : { EditorError }) })
}
