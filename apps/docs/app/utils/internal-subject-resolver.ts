import {
  createClientTabularResolver,
  createTabularAggregations,
  createTabularComparators,
  createTabularGroupings,
  createTabularPredicates,
  type TabularClientSourceOptions,
} from '@sectile/opus'
import type { InternalSubjectColumn, InternalSubjectColumnKind } from '~/data/internal-subject-column'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingRooms, internalLodgingColumns, type InternalLodgingRoom } from '~/data/internal-subject-lodging'

/**
 * What a documentation preview needs to answer Tabular requests over a subject: the column schema the subject
 * declares and a resolver that sorts, filters, groups, aggregates and pages its records with the built-in
 * policies, as a server would. Documentation-only; the copyable source receives the resolver as a prop.
 */
type ColumnDefinition = TabularClientSourceOptions<unknown>['columnSchema']['columns'][number]

type QueryValue = ReturnType<TabularClientSourceOptions<unknown>['getValue']>
export type InternalColumnOverrides = Readonly<Record<string, Partial<ColumnDefinition>>>

const comparators: Readonly<Record<InternalSubjectColumnKind, string>> = {
  text: 'text', select: 'text', number: 'number', date: 'date', datetime: 'date', boolean: 'boolean',
}

/** Column definitions for a subject; `overrides` adds sizes, pins or other fields to single columns. */
export function internalColumnDefinitions(
  columns: readonly InternalSubjectColumn[],
  overrides: InternalColumnOverrides = {},
): readonly ColumnDefinition[] {
  return columns.map(column => ({
    id: column.id,
    // The label is the header an export writes.
    label: column.label,
    capabilities: column.capabilities ?? [],
    sortComparator: comparators[column.kind],
    ...overrides[column.id],
  }))
}

/** The ID a built-in grouping gives the group at the end of a path of `[column, value]` pairs. */
export const internalGroupID = (...path: readonly (readonly [column: string, value: string])[]) =>
  path.reduce((id, [column, value]) => `${id}/${column}=${encodeURIComponent(value)}`, 'group')

/** The first page every tree grid example starts on. */
export const internalPageAccess = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

/** Lodging rooms grouped by region and property, each group carrying its lowest rate, free rooms and average rating. */
export const internalLodgingQuery = {
  sort: [], filters: [], pivots: [],
  groups: [{ id: 'region', columnID: 'region', policy: 'equals' }, { id: 'property', columnID: 'property', policy: 'equals' }],
  aggregates: [
    { id: 'rate', columnID: 'nightlyRate', policy: 'min' },
    { id: 'rooms', columnID: 'availableRooms', policy: 'sum' },
    { id: 'rating', columnID: 'rating', policy: 'average' },
  ],
}

/** Lodging rooms grouped by the given columns, outermost first, with the rate summarized by `rate`. */
export function internalRegionQuery(rate: 'min' | 'average' | 'max' = 'average', ...grouped: readonly string[]): typeof internalLodgingQuery {
  const columns = grouped.length === 0 ? ['region'] : grouped
  return {
    sort: [], filters: [], pivots: [],
    groups: columns.map(column => ({ id: column, columnID: column, policy: 'equals' })),
    aggregates: [
      { id: 'rate', columnID: 'nightlyRate', policy: rate },
      { id: 'rooms', columnID: 'availableRooms', policy: 'sum' },
      { id: 'occupancy', columnID: 'occupancy', policy: 'average' },
      { id: 'rating', columnID: 'rating', policy: 'average' },
    ],
  }
}

/** The empty answer of a view response: no rows and no matches. Pass it as the harness's `empty`. */
export function internalEmptyView<Result extends object>(_request: unknown, result: Result): Result {
  return { ...result, rows: [], matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 } }
}

export interface InternalLodgingTreeOptions {
  readonly rooms?: readonly InternalLodgingRoom[]
  readonly query?: typeof internalLodgingQuery
  /** The groups that start open: none, the first region, or the first region and its first property. */
  readonly open?: 'none' | 'region' | 'property'
  readonly overrides?: InternalColumnOverrides
  /** Columns that come before the subject's own, such as a selection column; they are always shown. */
  readonly leading?: readonly InternalSubjectColumn[]
  /** The access of the first view; a page of fifty rows unless a window is asked for. */
  readonly access?: Parameters<ReturnType<typeof createInternalResolver>['initialView']>[0]['access']
  /** The columns the example shows, in schema order; the rest start hidden. */
  readonly visible?: readonly string[]
}

/** Everything a tree grid example over the lodging inventory needs from its preview. */
export function createInternalLodgingTree({ rooms = createInternalLodgingRooms(), query = internalLodgingQuery, open = 'property', overrides, access = internalPageAccess, leading = [], visible = ['roomType', 'nightlyRate', 'availableRooms', 'rating'] }: InternalLodgingTreeOptions = {}) {
  // Keyboard navigation walks every column of the schema, so the columns an example does not show start hidden.
  const columns: readonly InternalSubjectColumn[] = [...leading, ...internalLodgingColumns]
  const hidden = Object.fromEntries(columns.filter(column => !visible.includes(column.id) && !leading.includes(column)).map(column => [column.id, { initialVisible: false }]))
  const build = () => createInternalResolver(rooms, columns, { ...hidden, ...overrides })
  const initial = build()
  // The resolver snapshots its rooms, so a preview that edits them calls `publish` to make the next read see the change.
  let current = initial
  const resolve = Object.assign((request: Parameters<typeof initial>[0]) => current(request), { initialView: initial.initialView })
  const publish = () => { current = build() }
  // The first room's own groups, outermost first, open as many levels as asked.
  const first = rooms[0]! as unknown as Readonly<Record<string, string>>
  const path = query.groups.map(group => [group.columnID, first[group.columnID]!] as const)
  const levels = open === 'none' ? 0 : open === 'region' ? 1 : path.length
  const defaultExpansion = Array.from({ length: levels }, (_, depth) => internalGroupID(...path.slice(0, depth + 1)))
  return { rooms, resolve, publish, query, defaultExpansion, initialView: resolve.initialView({ access, query, expansion: defaultExpansion }) }
}

/** The query of a flat table or grid that starts unsorted, unfiltered and ungrouped. */
export const internalFlatQuery = { sort: [], filters: [], pivots: [], groups: [], aggregates: [] }

export interface InternalFlatViewOptions {
  /** The columns shown, in schema order; the rest of the subject's columns start hidden. */
  readonly visible?: readonly string[]
  readonly overrides?: InternalColumnOverrides
  readonly access?: Parameters<ReturnType<typeof createInternalResolver>['initialView']>[0]['access']
  readonly query?: typeof internalFlatQuery
  /**
   * Keeps the `edit` capability the subject declares. A grid begins an edit on Enter in any column that declares it
   * and holds the arrow keys until the edit ends, so an example that mounts no editor must not declare it.
   */
  readonly editable?: boolean
}

/** The resolver and the first view of a flat table or grid over a subject's records. */
export function createInternalFlatView<Item extends { readonly id: string }>(
  records: readonly Item[],
  columns: readonly InternalSubjectColumn[],
  { visible, overrides, access = internalPageAccess, query = internalFlatQuery, editable = false }: InternalFlatViewOptions = {},
) {
  const hidden = visible === undefined ? {} : Object.fromEntries(columns.filter(column => !visible.includes(column.id)).map(column => [column.id, { initialVisible: false }]))
  const declared = editable ? columns : columns.map(column => column.capabilities?.includes('edit') === true ? { ...column, capabilities: column.capabilities.filter(capability => capability !== 'edit') } : column)
  const resolve = createInternalResolver(records, declared, { ...hidden, ...overrides })
  return { resolve, query, initialView: resolve.initialView({ access, query }) }
}

/** One value a service is asked to save. */
export interface InternalCommit {
  readonly rowID: string
  readonly columnID: string
  readonly value: unknown
}

export interface InternalEditableOptions extends InternalFlatViewOptions {
  readonly delayMs?: number
  /** A reason the service refuses a value with, or null to accept it. */
  readonly refuse?: (columnID: string, value: unknown) => string | null
}

/**
 * A flat view over a copy of the records plus the `commit` a service would answer: the preview harness delays,
 * fails or empties the answer, and an accepted value is written into the copy so the next read shows it.
 * The resolver snapshots its records, so an accepted value replaces the resolver behind the stable `resolve`.
 */
export function createInternalEditableView<Item extends { readonly id: string }>(
  records: readonly Item[],
  columns: readonly InternalSubjectColumn[],
  { delayMs = 600, refuse, ...options }: InternalEditableOptions = {},
) {
  const view = { ...options, editable: true }
  const rows = records.map(record => ({ ...record })) as Record<string, unknown>[]
  const flat = createInternalFlatView(rows as unknown as readonly Item[], columns, view)
  let current = flat.resolve
  const resolve = Object.assign((request: Parameters<typeof current>[0]) => current(request), { initialView: flat.resolve.initialView })
  /** Makes the service's current values the ones the next read answers with; a change made behind the grid calls it too. */
  const publish = () => { current = createInternalFlatView(rows as unknown as readonly Item[], columns, view).resolve }
  // One request carries every change of a save, and the service takes all of them or none.
  const harness = createInternalPreviewHarness<readonly InternalCommit[], void>(changes => {
    for (const { columnID, value } of changes) {
      const reason = refuse?.(columnID, value) ?? null
      if (reason !== null) throw new Error(reason)
    }
    for (const { rowID, columnID, value } of changes) {
      const row = rows.find(candidate => candidate.id === rowID)
      if (row) row[columnID] = value
    }
    publish()
  }, { settings: { delayMs }, empty: () => undefined })
  const commit = (rowID: string, columnID: string, value: unknown) => harness.read([{ rowID, columnID, value }])
  const commitAll = (changes: readonly InternalCommit[]) => harness.read(changes)
  return { ...flat, resolve, rows: rows as unknown as readonly Item[], harness, commit, commitAll, publish }
}

export function createInternalResolver<Item extends { readonly id: string }>(
  records: readonly Item[],
  columns: readonly InternalSubjectColumn[],
  overrides: InternalColumnOverrides = {},
) {
  return createClientTabularResolver<Item>({
    records,
    columnSchema: { revision: 0, headers: [], columns: internalColumnDefinitions(columns, overrides) },
    getRowID: record => record.id,
    getValue: (record, columnID) => (record as unknown as Readonly<Record<string, QueryValue>>)[columnID] ?? null,
    policies: {
      comparators: createTabularComparators(),
      predicates: createTabularPredicates(),
      grouping: createTabularGroupings(),
      aggregation: createTabularAggregations(),
    },
  })
}
