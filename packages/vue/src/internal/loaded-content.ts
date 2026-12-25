import { watch } from 'vue'
import { isRetryableError, type ContentState, type DataSnapshot } from '@sectile/dom/data-source'

type Fields = Readonly<Record<string, unknown>>

const isPlain = (value: unknown): value is Fields => {
  if (typeof value !== 'object' || value === null) return false
  if (Array.isArray(value)) return true
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** What a query says now: a copy of its plain objects and lists, which a later change of them does not reach. */
export function copyQuery<Query>(query: Query): Query {
  if (!isPlain(query)) return query
  if (Array.isArray(query)) return query.map(copyQuery) as Query
  return Object.fromEntries(Object.entries(query).map(([key, value]) => [key, copyQuery(value)])) as Query
}

/** Whether two queries ask for the same. A template that writes a query in place makes a new object each time. */
export function sameQuery(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime()
  if (!isPlain(left) || !isPlain(right) || Array.isArray(left) !== Array.isArray(right)) return false
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && sameQuery(left[key], right[key]))
}

/**
 * Hears once when an owner reads from another source, asks it for something else, or both at the same time. A query
 * that is written into the same reactive object counts too.
 */
export function watchSource<Source, Query>(
  source: () => Source, query: () => Query, changed: (change: { readonly source: Source; readonly query: Query; readonly replaced: boolean }) => void,
): void {
  watch(() => [source(), copyQuery(query())] as const, ([next, asked], [former, before]) => {
    const replaced = next !== former
    if (replaced || !sameQuery(asked, before)) changed({ source: next, query: asked, replaced })
  })
}

export interface LoadedContentOptions<Value, Data> {
  /** Whether the first request is still to come, so that a wait for it is shown already. */
  readonly awaited: boolean
  readonly retry: () => void
  readonly select: (value: Value) => Data
}

/** What a page shows of a source that reads by itself. */
export function contentOf<Query, Value, Data>(
  snapshot: DataSnapshot<Query, Value>, { awaited, retry, select }: LoadedContentOptions<Value, Data>,
): ContentState<Data> {
  const { status, data } = snapshot
  return {
    status: status === 'idle' && awaited ? 'pending' : status,
    loaded: data !== undefined,
    ...(data === undefined ? {} : { data: select(data.result) }),
    ...(status === 'failed' ? { error: snapshot.error, ...(isRetryableError(snapshot.error) ? { retry } : {}) } : {}),
  }
}
