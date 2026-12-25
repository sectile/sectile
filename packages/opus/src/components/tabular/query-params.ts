import { createTabularQueryParams, type TabularQueryParamName, type TabularQueryParams } from '@sectile/tabular/params'
import { filterKindOf, type TableColumn } from './table-columns'

export interface TableQueryParamsOptions<ID extends string = string> {
  /** The columns of the table. One that does not filter or sort has no parameter for it. */
  readonly columns: readonly TableColumn<ID>[]
  /** The parameter of a column's filter where it is not the id of the column, for example `{ createdAt: { min: 'from', max: 'to' } }`. */
  readonly names?: Readonly<Partial<Record<ID, TabularQueryParamName>>>
  /** The name of the sort parameter; defaults to `sort`. */
  readonly sortParam?: string
}

/**
 * Turns the filters and sort rules of a table into URL parameters and back, from the columns the table has. The page
 * is not part of a query. Parameters that do not fit their column are left out, so a changed address never throws.
 */
export function createTableQueryParams<const ID extends string>({ columns, names, sortParam }: TableQueryParamsOptions<ID>): TabularQueryParams {
  return createTabularQueryParams({
    sortParam,
    columns: columns.map(column => ({
      id: column.id,
      param: names?.[column.id],
      ...(column.filterable === false ? {} : { filter: filterKindOf(column) }),
      values: column.filterOptions?.map(option => option.value),
      ...(column.sortable === false ? {} : { sort: column.type ?? 'text' }),
    })),
  })
}
