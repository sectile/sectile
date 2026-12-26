import { fail, ok } from '../foundation.js'
import type { TabularCellAddress, TabularColumnID, TabularLimits, TabularResult, TabularWireValue } from '../tabular.contracts.js'

type CellRecord = Readonly<Record<string, TabularWireValue>>
export type CellPath = readonly (string | number)[]
type ValueLimits = Pick<TabularLimits, 'maxQueryValueNodes' | 'maxQueryValueDepth' | 'maxQueryValueCodeUnits'>

/** The value of an edit as a table keeps it: a frozen copy, or a refusal when it is no wire value. Cost: O(parts of the value). */
export function normalizeEditValue(value: unknown, cell: TabularCellAddress, limits: ValueLimits): TabularResult<TabularWireValue> {
  const normalized = normalizeWireValue(value, limits)
  return normalized.ok || normalized.error.class === 'resource-rejection' ? normalized
    : fail('transition-rejection', 'invalid-edit-value', 'An edit value must be a Tabular wire value.', { cell, reason: normalized.error.message })
}

/** A frozen copy of a value that a source or an edit can carry: a finite number, a text, a boolean, null, or an array or record of them. */
export function normalizeWireValue(value: unknown, limits: ValueLimits): TabularResult<TabularWireValue> {
  // A scalar within the ceilings is its own normal form; only structured values need the traversal state.
  if (limits.maxQueryValueNodes >= 1 && limits.maxQueryValueDepth >= 0) {
    if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return ok(value)
    if (typeof value === 'string' && value.length <= limits.maxQueryValueCodeUnits) return ok(value)
  }
  let nodes = 0
  let codeUnits = 0
  const stack = new WeakSet<object>()
  const visit = (current: unknown, depth: number): TabularResult<TabularWireValue> => {
    nodes += 1
    if (nodes > limits.maxQueryValueNodes) return fail('resource-rejection', 'query-value-node-ceiling-exceeded', 'Wire value exceeds its node ceiling.')
    if (depth > limits.maxQueryValueDepth) return fail('resource-rejection', 'query-value-depth-ceiling-exceeded', 'Wire value exceeds its depth ceiling.')
    if (current === null || typeof current === 'boolean') return ok(current)
    if (typeof current === 'number') return Number.isFinite(current) ? ok(current) : fail('construction', 'invalid-query-value', 'Wire numbers must be finite.')
    if (typeof current === 'string') {
      codeUnits += current.length
      return codeUnits <= limits.maxQueryValueCodeUnits ? ok(current) : fail('resource-rejection', 'query-value-code-unit-ceiling-exceeded', 'Wire value exceeds its code-unit ceiling.')
    }
    if (typeof current !== 'object' || stack.has(current)) return fail('construction', 'invalid-query-value', 'Wire value is outside the JSON-like algebra.')
    stack.add(current)
    if (Array.isArray(current)) {
      if (current.length > limits.maxQueryValueNodes - nodes) {
        stack.delete(current)
        return fail('resource-rejection', 'query-value-node-ceiling-exceeded', 'Wire value exceeds its node ceiling.')
      }
      const output: TabularWireValue[] = []
      for (let index = 0; index < current.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(current, index)
        if (descriptor === undefined) return fail('construction', 'invalid-query-value', 'Sparse wire arrays are invalid.')
        if (!('value' in descriptor)) return fail('construction', 'invalid-query-value', 'Wire arrays cannot contain accessors.')
        const item = visit(descriptor.value, depth + 1)
        if (!item.ok) return item
        output.push(item.value)
      }
      stack.delete(current)
      return ok(Object.freeze(output))
    }
    const prototype = Object.getPrototypeOf(current)
    if ((prototype !== Object.prototype && prototype !== null) || Object.getOwnPropertySymbols(current).length > 0) {
      return fail('construction', 'invalid-query-value', 'Wire records require an ordinary prototype and string keys.')
    }
    const descriptors = Object.getOwnPropertyDescriptors(current)
    const entries: [string, TabularWireValue][] = []
    for (const key of Object.keys(descriptors).sort()) {
      const descriptor = descriptors[key]
      if (descriptor === undefined || !('value' in descriptor)) return fail('construction', 'invalid-query-value', 'Wire records cannot contain accessors.')
      codeUnits += key.length
      if (codeUnits > limits.maxQueryValueCodeUnits) return fail('resource-rejection', 'query-value-code-unit-ceiling-exceeded', 'Wire value exceeds its code-unit ceiling.')
      const item = visit(descriptor.value, depth + 1)
      if (!item.ok) return item
      entries.push([key, item.value])
    }
    stack.delete(current)
    return ok(Object.freeze(Object.fromEntries(entries)) as Readonly<Record<string, TabularWireValue>>)
  }
  return visit(value, 0)
}

const MAX_KNOWN_PATHS = 1_024
const knownPaths = new Map<TabularColumnID, CellPath | null>()

/** The steps of a column id such as `address.city` or `items[0].price`, or null for an id that names no path. */
export function parseCellPath(path: string, maxDepth: number = Infinity): CellPath | null {
  if (path.length === 0) return null
  const segments: (string | number)[] = []
  let index = 0
  while (index < path.length) {
    const propertyStart = index
    while (index < path.length && path[index] !== '.' && path[index] !== '[' && path[index] !== ']') index += 1
    if (propertyStart === index) return null
    segments.push(path.slice(propertyStart, index))
    while (path[index] === '[') {
      const end = path.indexOf(']', index + 1)
      if (end < 0) return null
      const value = path.slice(index + 1, end)
      if (!/^\d+$/u.test(value)) return null
      const numeric = Number(value)
      if (!Number.isSafeInteger(numeric)) return null
      segments.push(numeric)
      index = end + 1
    }
    if (index === path.length) break
    if (path[index] !== '.') return null
    index += 1
    if (index === path.length) return null
  }
  if (segments.length > maxDepth) return null
  return Object.freeze(segments)
}

/** Whether the cells of a row hold a value for a column: under its id, or where its path leads. */
export function hasCellValue(cells: CellRecord, columnID: TabularColumnID, path: CellPath | null): boolean {
  return Object.hasOwn(cells, columnID) || (path !== null && valueAt(cells, path) !== undefined)
}

/**
 * The value that the cells of a row hold for a column. A cell under the id itself wins over the path that the id
 * spells, such as `address.city` or `items[0].price`. A row without the value reads null. Cost: O(1), and one step per
 * part of a path.
 */
export function getTabularCellValue(cells: object, columnID: TabularColumnID): TabularWireValue {
  const record = cells as CellRecord
  if (Object.hasOwn(record, columnID)) return record[columnID] ?? null
  const path = pathOf(columnID)
  return path === null ? null : valueAt(record, path) ?? null
}

/** Writes a value where `getTabularCellValue` reads it. `cells` is a copy of its own; what its path passes is copied too. */
export function writeCellValue(cells: Record<string, TabularWireValue>, columnID: TabularColumnID, value: TabularWireValue): void {
  const path = Object.hasOwn(cells, columnID) ? null : pathOf(columnID)
  if (path === null || valueAt(cells, path) === undefined) {
    cells[columnID] = value
    return
  }
  let holder = cells as Record<string | number, TabularWireValue>
  const copied: object[] = []
  for (let index = 0; index < path.length - 1; index += 1) {
    const inner = holder[path[index]!] as object
    const copy = (Array.isArray(inner) ? inner.slice() : { ...inner }) as Record<string | number, TabularWireValue>
    copied.push(copy)
    holder[path[index]!] = copy as unknown as TabularWireValue
    holder = copy
  }
  holder[path[path.length - 1]!] = value
  for (const copy of copied) Object.freeze(copy)
}

function pathOf(columnID: TabularColumnID): CellPath | null {
  let path = knownPaths.get(columnID)
  if (path !== undefined) return path
  path = parseCellPath(columnID)
  if (knownPaths.size >= MAX_KNOWN_PATHS) knownPaths.clear()
  knownPaths.set(columnID, path)
  return path
}

function valueAt(cells: CellRecord, path: CellPath): TabularWireValue | undefined {
  let current: TabularWireValue = cells as TabularWireValue
  for (const segment of path) {
    if (current === null || typeof current !== 'object') return undefined
    if (Array.isArray(current) !== (typeof segment === 'number') || !Object.hasOwn(current, segment)) return undefined
    current = (current as Readonly<Record<string | number, TabularWireValue>>)[segment]!
  }
  return current
}
