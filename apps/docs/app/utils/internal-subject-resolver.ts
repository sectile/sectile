import {
  createClientTabularResolver,
  createTabularAggregations,
  createTabularComparators,
  createTabularGroupings,
  createTabularPredicates,
  type TabularClientSourceOptions,
} from '@sectile/opus'
import type { InternalSubjectColumn, InternalSubjectColumnKind } from '~/data/internal-subject-column'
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
  const resolve = createInternalResolver(rooms, columns, { ...hidden, ...overrides })
  // The first room's own groups, outermost first, open as many levels as asked.
  const first = rooms[0]! as unknown as Readonly<Record<string, string>>
  const path = query.groups.map(group => [group.columnID, first[group.columnID]!] as const)
  const levels = open === 'none' ? 0 : open === 'region' ? 1 : path.length
  const defaultExpansion = Array.from({ length: levels }, (_, depth) => internalGroupID(...path.slice(0, depth + 1)))
  return { rooms, resolve, query, defaultExpansion, initialView: resolve.initialView({ access, query, expansion: defaultExpansion }) }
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
