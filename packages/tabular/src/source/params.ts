import { sameQueryValue } from '../foundation.js'
import type { TabularColumnID, TabularFilter, TabularPolicyKey, TabularQuery, TabularQueryValue, TabularSort } from '../tabular.contracts.js'
import { applyTabularQueryEvent, createTabularQuery } from './query.js'

/** What a column's filter holds, which is also the control that writes it. */
export type TabularQueryParamFilter = 'text' | 'choice' | 'multiple' | 'number' | 'date' | 'toggle'

/** The name of a filter's parameter. A `number` or `date` range has two, `<name>.min` and `<name>.max` unless both are given. */
export type TabularQueryParamName = string | { readonly min: string; readonly max: string }

/** One column whose filter or sort rule lives in parameters. */
export interface TabularQueryParamColumn {
  readonly id: TabularColumnID
  /** Defaults to the id of the column. */
  readonly param?: TabularQueryParamName | undefined
  /** Without it the column has no filter parameter. */
  readonly filter?: TabularQueryParamFilter | undefined
  /** The values a `choice` or `multiple` filter accepts; without it any text is one. */
  readonly values?: readonly string[] | undefined
  /** Defaults to the predicate that fits the filter: `contains`, `equals`, `one-of`, or `between` for a range. */
  readonly predicate?: TabularPolicyKey | undefined
  /** The comparator of the column's sort rule. Without it the column has no sort parameter. */
  readonly sort?: TabularPolicyKey | undefined
}

export interface TabularQueryParamsOptions {
  readonly columns: readonly TabularQueryParamColumn[]
  /** The name of the sort parameter, which repeats once for each rule in priority order; defaults to `sort`. */
  readonly sortParam?: string | undefined
}

/** Parameters by name, as a router holds them. A list is a parameter that repeats. */
export type TabularQueryParamRecord = Record<string, string | null | undefined | (string | null)[]>
export type TabularQueryParamInput = Readonly<Record<string, string | null | undefined | readonly (string | null)[]>>

export interface TabularQueryParams {
  /**
   * The parameters of the column filters and the sort rules. What `fromParams` could not read back, such as a
   * disabled filter or one of another column, is left out. `others` are parameters to keep; the ones named here
   * are replaced.
   */
  toParams(query: TabularQuery, others?: TabularQueryParamInput): TabularQueryParamRecord
  /**
   * The query that a record or `URLSearchParams` describes. Parameters are untrusted: an unknown name, a value of the
   * wrong type, a choice that is not listed, an impossible date or a reversed range is left out, and nothing throws.
   * Groups, aggregates and pivots are empty.
   */
  fromParams(params: TabularQueryParamInput | { getAll(name: string): readonly string[] }): TabularQuery
}

const PREDICATES: Readonly<Record<TabularQueryParamFilter, TabularPolicyKey>> = Object.freeze({
  text: 'contains', choice: 'equals', multiple: 'one-of', number: 'between', date: 'between', toggle: 'equals',
})
const DIRECTIONS = Object.freeze({ asc: 'ascending', desc: 'descending' } as const)
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu
const DATE = /^\d{4}-\d\d-\d\d$/u

type ReadAll = (name: string) => readonly string[]

interface FilterParams {
  readonly names: readonly string[]
  read(all: ReadAll): TabularFilter | null
  /** One list for each name, or null for a value that has no parameters. */
  write(value: TabularQueryValue): readonly (readonly string[])[] | null
}

/**
 * Turns the column filters and sort rules of a query into URL parameters and back, from one description of the
 * columns. It reads and writes no location and needs no router. The page is not part of a query, so it has no
 * parameter here. Two parameters of the same name are a mistake in the description and throw.
 */
export function createTabularQueryParams({ columns, sortParam = 'sort' }: TabularQueryParamsOptions): TabularQueryParams {
  const filters = new Map<TabularColumnID, FilterParams>()
  const comparators = new Map<TabularColumnID, TabularPolicyKey>()
  const owned = new Set<string>()
  const own = (name: string): void => {
    if (typeof name !== 'string' || name === '' || owned.has(name)) throw new TypeError(`The query parameter "${name}" must have a name of its own.`)
    owned.add(name)
  }
  own(sortParam)
  for (const column of columns) {
    if (filters.has(column.id) || comparators.has(column.id)) throw new TypeError(`The column "${column.id}" is described twice.`)
    if (column.sort !== undefined) comparators.set(column.id, column.sort)
    if (column.filter === undefined) continue
    const params = filterParams(column, column.filter)
    params.names.forEach(own)
    filters.set(column.id, params)
  }

  const readSort = (all: ReadAll): readonly TabularSort[] => {
    const rules = new Map<TabularColumnID, TabularSort>()
    for (const text of all(sortParam)) {
      const end = text.lastIndexOf('.'), columnID = text.slice(0, end), direction = text.slice(end + 1)
      const comparator = comparators.get(columnID)
      if (end < 0 || comparator === undefined || rules.has(columnID) || !Object.hasOwn(DIRECTIONS, direction)) continue
      rules.set(columnID, { id: columnID, columnID, direction: DIRECTIONS[direction as keyof typeof DIRECTIONS], comparator, nulls: 'last' })
    }
    return [...rules.values()]
  }

  const fromParams: TabularQueryParams['fromParams'] = (params) => {
    const all = readerOf(params)
    let query = createTabularQuery()
    // Each rule is admitted on its own, so one the query refuses takes no other with it.
    for (const { read } of filters.values()) {
      const filter = read(all)
      const next = filter === null ? null : applyTabularQueryEvent(query, { type: 'set-filter', filter })
      if (next?.ok === true) query = next.value
    }
    const sorted = applyTabularQueryEvent(query, { type: 'set-sort', sort: readSort(all) })
    return sorted.ok ? sorted.value : query
  }

  const toParams: TabularQueryParams['toParams'] = (query, others = {}) => {
    const entries: [string, TabularQueryParamRecord[string]][] = []
    for (const [name, value] of Object.entries(others)) {
      if (!owned.has(name)) entries.push([name, Array.isArray(value) ? [...value] : value as string | null | undefined])
    }
    const add = (name: string, values: readonly string[]): void => {
      if (values.length > 0) entries.push([name, values.length === 1 ? values[0]! : [...values]])
    }
    for (const filter of query.filters) {
      const params = filter.scope === 'column' && filter.columnID !== undefined ? filters.get(filter.columnID) : undefined
      const lists = params?.write(filter.value) ?? null
      if (params === undefined || lists === null) continue
      const valuesOf = (name: string): readonly string[] => lists[params.names.indexOf(name)] ?? []
      if (sameQueryValue(params.read(valuesOf), { ...filter, enabled: filter.enabled ?? true })) params.names.forEach((name) => add(name, valuesOf(name)))
    }
    const rules = query.sort.flatMap((rule) => {
      const text = `${rule.columnID}.${rule.direction === 'ascending' ? 'asc' : 'desc'}`
      return sameQueryValue(readSort(() => [text])[0], { ...rule, nulls: rule.nulls ?? 'last' }) ? [text] : []
    })
    add(sortParam, rules)
    return Object.fromEntries(entries)
  }

  return Object.freeze({ toParams, fromParams })
}

function filterParams(column: TabularQueryParamColumn, kind: TabularQueryParamFilter): FilterParams {
  const { id, param = id, values, predicate = PREDICATES[kind] } = column
  const filterOf = (value: TabularQueryValue): TabularFilter => ({ id, scope: 'column', columnID: id, predicate, value, enabled: true })
  if (kind === 'number' || kind === 'date') {
    const names = typeof param === 'string' ? [`${param}.min`, `${param}.max`] as const : [param.min, param.max] as const
    const bound = kind === 'number' ? readNumber : readDate
    return {
      names,
      read(all) {
        const [min, max] = names.map((name) => bound(all(name)[0]))
        if (min == null && max == null || min != null && max != null && min > max) return null
        return filterOf({ ...(min == null ? {} : { min }), ...(max == null ? {} : { max }) })
      },
      write(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
        const { min, max } = value as { readonly min?: TabularQueryValue; readonly max?: TabularQueryValue }
        return [min, max].map((end) => end === undefined || end === null ? [] : [String(end)])
      },
    }
  }
  if (typeof param !== 'string') throw new TypeError(`Only a range has two parameters, and the filter of "${id}" is ${kind}.`)
  const listed = values === undefined ? undefined : new Set(values)
  const accepts = (text: string): boolean => text.trim() !== '' && (listed === undefined || listed.has(text))
  return {
    names: [param],
    read(all) {
      const texts = all(param)
      if (kind === 'multiple') {
        const chosen = [...new Set(texts.filter(accepts))]
        return chosen.length === 0 ? null : filterOf(chosen)
      }
      const [text] = texts
      if (text === undefined) return null
      if (kind === 'toggle') return text === 'true' ? filterOf(true) : null
      return (kind === 'text' ? text.trim() !== '' : accepts(text)) ? filterOf(text) : null
    },
    write(value) {
      if (Array.isArray(value)) return value.every((entry) => typeof entry === 'string') ? [value as readonly string[]] : null
      return typeof value === 'string' || typeof value === 'boolean' ? [[String(value)]] : null
    },
  }
}

function readNumber(text: string | undefined): number | null {
  if (text === undefined || !NUMBER.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** A date that exists: an engine may move February 30 into March, and then the text no longer matches. */
function readDate(text: string | undefined): string | null {
  if (text === undefined || !DATE.test(text)) return null
  const at = Date.parse(text)
  return at === at && new Date(at).toISOString().startsWith(text) ? text : null
}

function readerOf(params: Parameters<TabularQueryParams['fromParams']>[0]): ReadAll {
  if (typeof params.getAll === 'function') {
    const source = params as { getAll(name: string): readonly string[] }
    return (name) => source.getAll(name)
  }
  const record = params as TabularQueryParamInput
  return (name) => {
    const value = Object.hasOwn(record, name) ? record[name] : undefined
    return (Array.isArray(value) ? value : [value]).filter((entry): entry is string => typeof entry === 'string')
  }
}
