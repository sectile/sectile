import type { FormResult as Result } from '../../error.js'
import { fail, ok, unwrap } from '../form.result.js'
import { encodedSegmentsLength, encodeSegments, normalizePathWithLimits, type Path, type Segment } from './path.construction.js'
import { normalizeLimits, exceeded, type Limits } from './construction.limits.js'

export interface FormValueEntry<Value = unknown> {
  readonly path: Path
  readonly value: Value
}

export type FormValues<Shape extends object = Record<string, unknown>> = Readonly<Shape>

/**
 * Builds the structured values of the entries. A path with one entry holds its value and a path with several a list of
 * them, while each path of `lists` holds a list whatever the number of its entries, none included.
 */
export function createFormValues<Value = unknown>(
  entries: readonly FormValueEntry<Value>[],
  limits?: Partial<Limits>,
  lists?: readonly Path[],
): FormValues {
  return unwrap(tryCreateFormValues(entries, limits, lists))
}

/** Like `createFormValues`, with a refusal as a result. */
export function tryCreateFormValues<Value = unknown>(
  entries: readonly FormValueEntry<Value>[],
  limitsInput?: Partial<Limits>,
  lists: readonly Path[] = [],
): Result<FormValues> {
  const limits = normalizeLimits(limitsInput)
  if (!limits.ok) return limits
  if (!Array.isArray(entries) || !Array.isArray(lists)) {
    return fail('construction', 'form-value-entry-invalid', 'Form value entries and list paths must be arrays.')
  }
  if (entries.length + lists.length > limits.value.maxEntries) {
    return exceeded('form-entry-ceiling-exceeded', entries.length + lists.length, limits.value.maxEntries)
  }
  const root: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  // Owned structural branches; each is created once and frozen once after construction.
  const branches = new Set<object>()
  const repeated = new Set<unknown[]>()
  branches.add(root)
  let outputNodes = 1
  let pathCodeUnits = 0
  const reserveNodes = (count: number): Result<never> | null => {
    if (outputNodes > limits.value.maxOutputNodes - count) {
      return exceeded('form-output-node-ceiling-exceeded', outputNodes + count, limits.value.maxOutputNodes)
    }
    outputNodes += count
    return null
  }

  /** The segments of a path and the branch its leaf belongs in. */
  const locate = (input: Path): Result<readonly [readonly Segment[], Record<string, unknown> | unknown[]]> => {
    const path = normalizePathWithLimits(input, true, limits.value)
    if (!path.ok) return path
    pathCodeUnits += encodedSegmentsLength(path.value)
    if (pathCodeUnits > limits.value.maxPathCodeUnits) {
      return exceeded('form-path-code-unit-ceiling-exceeded', pathCodeUnits, limits.value.maxPathCodeUnits)
    }
    let container: Record<string, unknown> | unknown[] = root

    for (let index = 0; index < path.value.length - 1; index += 1) {
      const segment = path.value[index]!
      const nextSegment = path.value[index + 1]!
      const needsArray = typeof nextSegment === 'number'

      if (!hasValue(container, segment)) {
        const reserved = reserveNodes(1)
        if (reserved !== null) return reserved
        const branch: Record<string, unknown> | unknown[] = needsArray
          ? []
          : Object.create(null) as Record<string, unknown>
        branches.add(branch)
        writeValue(container, segment, branch)
        container = branch
        continue
      }
      const existing = readValue(container, segment)
      if (
        typeof existing !== 'object'
        || existing === null
        || !branches.has(existing)
        || Array.isArray(existing) !== needsArray
      ) {
        return collision(path.value)
      }
      container = existing as Record<string, unknown> | unknown[]
    }
    return ok([path.value, container])
  }

  for (const list of lists) {
    const place = locate(list)
    if (!place.ok) return place
    const [segments, container] = place.value
    const leaf = segments[segments.length - 1]!
    if (hasValue(container, leaf)) {
      if (repeated.has(readValue(container, leaf) as unknown[])) continue
      return collision(segments)
    }
    const reserved = reserveNodes(1)
    if (reserved !== null) return reserved
    const values: unknown[] = []
    repeated.add(values)
    writeValue(container, leaf, values)
  }

  for (const entry of entries) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      return fail('construction', 'form-value-entry-invalid', 'Every Form value entry must be an object.')
    }
    const pathDescriptor = Object.getOwnPropertyDescriptor(entry, 'path')
    const valueDescriptor = Object.getOwnPropertyDescriptor(entry, 'value')
    if (pathDescriptor === undefined || !('value' in pathDescriptor)
      || valueDescriptor === undefined || !('value' in valueDescriptor)) {
      return fail('construction', 'form-value-entry-invalid', 'Form value entries require data path and value properties.')
    }
    const place = locate(pathDescriptor.value as Path)
    if (!place.ok) return place
    const [segments, container] = place.value
    const entryValue = valueDescriptor.value as Value
    const leaf = segments[segments.length - 1]!
    if (!hasValue(container, leaf)) {
      const reserved = reserveNodes(1)
      if (reserved !== null) return reserved
      writeValue(container, leaf, entryValue)
      continue
    }
    const existing = readValue(container, leaf)
    if (typeof existing === 'object' && existing !== null && branches.has(existing)) {
      return collision(segments)
    }
    // A container slot has exactly one canonical path, so an owned wrapper identifies its repeated leaf.
    if (Array.isArray(existing) && repeated.has(existing)) {
      const reserved = reserveNodes(1)
      if (reserved !== null) return reserved
      existing.push(entryValue)
    } else {
      const reserved = reserveNodes(2)
      if (reserved !== null) return reserved
      const next = [existing, entryValue]
      repeated.add(next)
      writeValue(container, leaf, next)
    }
  }

  // Repeated leaves are owned wrappers, not traversable structural branches.
  for (const values of repeated) Object.freeze(values)
  for (const branch of branches) Object.freeze(branch)
  return ok(root)
}

function collision(segments: readonly Segment[]): Result<never> {
  return fail(
    'construction',
    'form-value-path-collision',
    'A Form value path cannot be both a leaf and a container.',
    { path: encodeSegments(segments) },
  )
}

function readValue(
  container: Record<string, unknown> | unknown[],
  segment: Segment,
): unknown {
  return Array.isArray(container)
    ? container[segment as number]
    : container[String(segment)]
}

function hasValue(
  container: Record<string, unknown> | unknown[],
  segment: Segment,
): boolean {
  return Object.hasOwn(container, segment)
}

function writeValue(
  container: Record<string, unknown> | unknown[],
  segment: Segment,
  value: unknown,
): void {
  if (Array.isArray(container)) container[segment as number] = value
  else container[String(segment)] = value
}
