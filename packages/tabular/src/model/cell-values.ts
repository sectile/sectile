import type { TabularColumnID, TabularWireValue } from '../tabular.contracts.js'

type CellRecord = Readonly<Record<string, TabularWireValue>>
export type CellPath = readonly (string | number)[]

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
