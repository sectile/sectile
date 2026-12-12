import { createTextMatcher, type TextMatchSensitivity, type TextMatcher } from '@sectile/core/text-match'
import type {
  TabularAccessorPolicy,
  TabularAggregate,
  TabularComparisonPolicy,
  TabularFilter,
  TabularGroupingPolicy,
  TabularWireValue,
} from './tabular.contracts.js'

export interface TabularComparatorOptions {
  /** Collation locale. Pass it on both sides of a client and server pair so results agree. */
  readonly locale?: string | readonly string[]
  /** Replaces the default `Intl.Collator`; `locale` is then ignored. */
  readonly collator?: Intl.Collator
}

export type TabularComparatorKey = 'text' | 'number' | 'date' | 'boolean'
export type TabularComparators = Readonly<Record<TabularComparatorKey, TabularComparisonPolicy>>

export interface TabularPredicateOptions {
  /** Text predicates fold like `Intl.Collator`; defaults to `'accent'` (case-insensitive). */
  readonly sensitivity?: TextMatchSensitivity
}

export type TabularBuiltinPredicate = <RecordValue>(
  record: RecordValue,
  descriptor: TabularFilter,
  getValue: TabularAccessorPolicy<RecordValue>,
) => boolean

export type TabularPredicateKey =
  | 'equals' | 'not-equals' | 'contains' | 'starts-with' | 'one-of' | 'between' | 'empty' | 'not-empty' | 'search'
export type TabularPredicates = Readonly<Record<TabularPredicateKey, TabularBuiltinPredicate>>

/**
 * Built-in comparators. Values arrive read once per record and never null; the sort descriptor's
 * `nulls` places those. `date` reads ISO 8601 strings or epoch milliseconds, so date-time strings
 * should carry an explicit offset to compare identically in every time zone.
 */
export function createTabularComparators(options: TabularComparatorOptions = {}): TabularComparators {
  const collator = options.collator
    ?? new Intl.Collator(options.locale as string | string[] | undefined, { numeric: true, sensitivity: 'variant' })
  return Object.freeze({
    text: (left, right) => collator.compare(String(left), String(right)),
    number: (left, right) => order(toNumber(left), toNumber(right)),
    date: (left, right) => typeof left === 'string' && typeof right === 'string' && left.length === right.length
      && isUtcIso(left) && isUtcIso(right)
      // Equal-length UTC strings sort lexicographically, which spares Date.parse per comparison.
      ? left < right ? -1 : left > right ? 1 : 0
      : order(toInstant(left), toInstant(right)),
    boolean: (left, right) => order(left === true ? 1 : 0, right === true ? 1 : 0),
  })
}

// Date-only or Z-terminated ISO shapes, whose equal-length values order like their instants.
function isUtcIso(value: string): boolean {
  return value.charCodeAt(4) === 45 && value.charCodeAt(7) === 45
    && (value.length === 10 || (value.charCodeAt(10) === 84 && value.charCodeAt(value.length - 1) === 90))
}

function order(left: number, right: number): number {
  return left < right ? -1 : left > right ? 1 : 0
}

// Values that are not numbers or instants sort after every number, keeping the order total.
function toNumber(value: TabularWireValue): number {
  // Blank strings, booleans and lists are not numbers, although `Number` would coerce them to 0 or 1.
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return number === number ? number : Infinity
}

function toInstant(value: TabularWireValue): number {
  const instant = typeof value === 'number' ? value : typeof value === 'string' ? Date.parse(value) : NaN
  return instant === instant ? instant : Infinity
}

type ReadValue = (record: unknown, columnID: string) => TabularWireValue
type CompiledPredicate = (record: unknown, getValue: ReadValue) => boolean
type CellTest = (cell: TabularWireValue | undefined) => boolean

// Date-only or offset-qualified date-times; local date-times differ between time zones.
const ISO_DATE = /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/u

// Numbers and ISO dates compare by number; every other value compares as itself.
function ordinal(value: TabularWireValue | undefined): number | null {
  if (typeof value === 'number') return value
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null
  const instant = Date.parse(value)
  return instant === instant ? instant : null
}

function comparable(value: TabularWireValue | undefined): TabularWireValue {
  return ordinal(value) ?? value ?? null
}

function isEmpty(cell: TabularWireValue | undefined): boolean {
  return cell === null || cell === undefined || cell === '' || (Array.isArray(cell) && cell.length === 0)
}

function textOf(cell: TabularWireValue | undefined): string | null {
  return cell === null || cell === undefined ? null : typeof cell === 'string' ? cell : String(cell)
}

function matches(matcher: TextMatcher, cell: TabularWireValue | undefined): boolean {
  const text = textOf(cell)
  return text !== null && matcher.test(text)
}

function invalid(kind: string): TypeError {
  return new TypeError(`The ${kind} predicate received a value of the wrong shape.`)
}

/**
 * Built-in predicates. Text predicates compile their needle once per frozen descriptor, through the
 * Core text matcher, so tables, collection components and servers match text identically. Overrides
 * are object spreads over the returned set.
 */
export function createTabularPredicates(options: TabularPredicateOptions = {}): TabularPredicates {
  const matchOptions = options.sensitivity === undefined ? {} : { sensitivity: options.sensitivity }
  const predicate = (kind: TabularPredicateKey): TabularBuiltinPredicate => {
    // One cache per kind: a composite override may apply several kinds to the same descriptor.
    const compiled = new WeakMap<TabularFilter, CompiledPredicate>()
    return (record, descriptor, getValue) => {
      let test = compiled.get(descriptor)
      if (test === undefined) {
        test = compile(kind, descriptor, matchOptions)
        // An unfrozen descriptor can change after compilation, so only frozen ones are cached.
        if (Object.isFrozen(descriptor)) compiled.set(descriptor, test)
      }
      return test(record, getValue as ReadValue)
    }
  }
  return Object.freeze({
    equals: predicate('equals'),
    'not-equals': predicate('not-equals'),
    contains: predicate('contains'),
    'starts-with': predicate('starts-with'),
    'one-of': predicate('one-of'),
    between: predicate('between'),
    empty: predicate('empty'),
    'not-empty': predicate('not-empty'),
    search: predicate('search'),
  })
}

function compile(
  kind: TabularPredicateKey,
  descriptor: TabularFilter,
  matchOptions: { readonly sensitivity?: TextMatchSensitivity },
): CompiledPredicate {
  const value = descriptor.value
  if (kind === 'search') {
    const query = value as { readonly text?: unknown; readonly columnIDs?: unknown } | null
    if (query === null || typeof query !== 'object' || typeof query.text !== 'string' || !Array.isArray(query.columnIDs)) throw invalid(kind)
    const columnIDs = query.columnIDs as readonly string[]
    const matchers = query.text.split(/\s+/u).filter(Boolean).map((term) => createTextMatcher(term, matchOptions))
    // Every term must match some listed column.
    return (record, getValue) => matchers.every((matcher) => columnIDs.some((columnID) => matches(matcher, getValue(record, columnID))))
  }
  const columnID = descriptor.columnID
  if (columnID === undefined) throw invalid(kind)
  const test = compileCell(kind, value, matchOptions)
  return (record, getValue) => test(getValue(record, columnID))
}

function compileCell(
  kind: Exclude<TabularPredicateKey, 'search'>,
  value: TabularWireValue,
  matchOptions: { readonly sensitivity?: TextMatchSensitivity },
): CellTest {
  switch (kind) {
    case 'equals': return equalsTest(value)
    case 'not-equals': {
      const equals = equalsTest(value)
      return (cell) => !equals(cell)
    }
    case 'contains':
    case 'starts-with': {
      const matcher = createTextMatcher(typeof value === 'string' ? value : String(value ?? ''), {
        ...matchOptions,
        anchor: kind === 'contains' ? 'anywhere' : 'start',
      })
      return (cell) => matcher.empty || matches(matcher, cell)
    }
    case 'one-of': {
      if (!Array.isArray(value)) throw invalid(kind)
      const keys = new Set(value.map(comparable))
      const numeric = value.some((candidate) => ordinal(candidate) !== null)
      return (cell) => keys.has(numeric ? comparable(cell) : cell ?? null)
    }
    case 'between': {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) throw invalid(kind)
      const range = value as { readonly min?: TabularWireValue; readonly max?: TabularWireValue }
      const min = bound(range.min, kind)
      const max = bound(range.max, kind)
      return (cell) => {
        const at = ordinal(cell)
        return at !== null && (min === null || at >= min) && (max === null || at <= max)
      }
    }
    case 'empty': return isEmpty
    case 'not-empty': return (cell) => !isEmpty(cell)
  }
}

function equalsTest(value: TabularWireValue): CellTest {
  const target = comparable(value)
  return typeof target === 'number'
    ? (cell) => comparable(cell) === target
    : (cell) => (cell ?? null) === target
}

function bound(value: TabularWireValue | undefined, kind: string): number | null {
  if (value === undefined || value === null) return null
  const at = ordinal(value)
  if (at === null) throw invalid(kind)
  return at
}

export type TabularGroupingKey = 'equals'
export type TabularGroupings = Readonly<Record<TabularGroupingKey, TabularGroupingPolicy>>

/**
 * Built-in grouping policies. `equals` groups records that share a value, in order of first
 * appearance. The group ID is the path from the root: the parent's ID, the column and the value, so
 * the same value under two parents is two groups, which expansion and the client source require. A
 * value that is not a string or number is keyed by its JSON text.
 */
export function createTabularGroupings(): TabularGroupings {
  return Object.freeze({
    equals: (value, descriptor, details) => Object.freeze({
      groupID: `${details.parentGroupID ?? 'group'}/${encodeURIComponent(descriptor.columnID)}${keyOf(value)}`,
      label: value,
    }),
  })
}

function keyOf(value: TabularWireValue): string {
  if (value === null) return '~'
  return `=${encodeURIComponent(typeof value === 'object' ? JSON.stringify(value) : String(value))}`
}

export type TabularAggregationKey = 'sum' | 'average' | 'min' | 'max' | 'count'

export type TabularBuiltinAggregation = <RecordValue>(
  records: readonly RecordValue[],
  descriptor: TabularAggregate,
  getValue: TabularAccessorPolicy<RecordValue>,
) => TabularWireValue

export type TabularAggregations = Readonly<Record<TabularAggregationKey, TabularBuiltinAggregation>>

/**
 * Built-in aggregation policies. `sum` and `average` read numbers and skip every other value; with no
 * number they return null, so an empty column shows nothing instead of 0. `min` and `max` compare
 * numbers and ISO dates and return the value as it was stored. `count` counts the records of the
 * group, whatever the column holds. Each group is visited once per descriptor: O(records of the group).
 */
export function createTabularAggregations(): TabularAggregations {
  const numbers = <RecordValue>(records: readonly RecordValue[], descriptor: TabularAggregate, getValue: TabularAccessorPolicy<RecordValue>): number[] => {
    const found: number[] = []
    for (const record of records) {
      const value = getValue(record, descriptor.columnID)
      if (typeof value === 'number' && Number.isFinite(value)) found.push(value)
    }
    return found
  }
  const extreme = (sign: 1 | -1): TabularBuiltinAggregation => (records, descriptor, getValue) => {
    let best: TabularWireValue = null
    let bestAt = 0
    for (const record of records) {
      const value = getValue(record, descriptor.columnID)
      const at = ordinal(value)
      if (at === null) continue
      if (best === null || (at - bestAt) * sign > 0) { best = value; bestAt = at }
    }
    return best
  }
  return Object.freeze({
    sum: (records, descriptor, getValue) => {
      const found = numbers(records, descriptor, getValue)
      return found.length === 0 ? null : found.reduce((total, value) => total + value, 0)
    },
    average: (records, descriptor, getValue) => {
      const found = numbers(records, descriptor, getValue)
      return found.length === 0 ? null : found.reduce((total, value) => total + value, 0) / found.length
    },
    min: extreme(-1),
    max: extreme(1),
    count: (records) => records.length,
  })
}
