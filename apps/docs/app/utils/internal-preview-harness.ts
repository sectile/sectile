import { getCurrentScope, onScopeDispose, reactive } from 'vue'
import type { TabularSourceOptions, TabularSourceResult } from '@sectile/opus'

/**
 * The preview harness: what a documentation preview wraps around its data so a reader can slow the
 * answer down, make it fail or make it empty. It is documentation-only. The copyable source never
 * imports it; the preview passes `harness.read` to the example as a prop.
 *
 * ```ts
 * const harness = createInternalPreviewHarness((request, { signal }) => ({ rows }))
 * // <Example :read-rows="harness.read" /> and <InternalPreviewControls :harness="harness" />
 * ```
 *
 * A request reads its settings once, when it starts, so a change applies to the next request and never
 * rewrites one that is already waiting. Every request honors the `signal` it receives: aborting it, or
 * disposing the harness (done automatically when the creating scope unmounts), stops the timer and
 * rejects with the abort reason, so no answer arrives after the table moved on.
 */

/** The request type of an Opus tabular source; the harness itself accepts any request. */
export type InternalPreviewTabularRequest = Parameters<TabularSourceOptions['source']['read']>[0]

export type InternalPreviewFailure = 'off' | 'next' | 'every' | 'always'

export type InternalPreviewFailureKind = 'retryable' | 'permanent'

export interface InternalPreviewSettings {
  /** Milliseconds each request waits before it answers; 0 answers on the next microtask. */
  delayMs: number
  /**
   * `off` never fails, `next` fails the next request only and returns to `off` when that request fails,
   * `every` fails every `failureEvery`th request, and `always` fails every request. A `next` request that
   * is aborted before it answers leaves the failure for the request after it.
   */
  failure: InternalPreviewFailure
  /** A `retryable` failure may succeed when asked again; a `permanent` one carries `retryable: false`. */
  failureKind: InternalPreviewFailureKind
  /** For `every`: 3 fails the third, sixth and ninth request. */
  failureEvery: number
  /** Answer with no rows (see `empty`). */
  empty: boolean
}

export interface InternalPreviewCounts {
  /** Requests received, including the ones still waiting. */
  started: number
  /** Requests waiting for their delay or their data. */
  active: number
  succeeded: number
  failed: number
  /** Requests aborted by their signal or by disposing the harness. */
  aborted: number
}

export interface InternalPreviewContext {
  readonly signal?: AbortSignal
}

/** What a failed preview request rejects with. Tabular reads `retryable: false` to stop offering a retry. */
export class InternalPreviewError extends Error {
  readonly retryable: boolean
  readonly status: number

  constructor(kind: InternalPreviewFailureKind, message: string) {
    super(message)
    this.name = 'InternalPreviewError'
    this.retryable = kind === 'retryable'
    this.status = kind === 'retryable' ? 503 : 403
  }
}

export interface InternalPreviewOptions<Request, Result> {
  /** Initial settings; the rest stay at their defaults (no delay, no failure, not empty). */
  readonly settings?: Partial<InternalPreviewSettings>
  /**
   * Turns the real answer into the empty one. The default empties `rows` and the counts of a Tabular
   * source result and leaves any other result untouched, so pass this for a full view response or a
   * result with another shape.
   */
  readonly empty?: (request: Request, result: Result) => Result
  /** Korean error messages, replaced per kind. */
  readonly messages?: Partial<Record<InternalPreviewFailureKind, string>>
}

export interface InternalPreviewHarness<Request, Result> {
  /** Reactive: bind the controls to it, or assign to it to demonstrate a case. */
  readonly settings: InternalPreviewSettings
  /** Reactive counters for assertions and for the controls. */
  readonly counts: Readonly<InternalPreviewCounts>
  /** The answer function an example receives: `(request, { signal })`. */
  read(request: Request, context?: InternalPreviewContext): Promise<Result>
  /** Fail the next request that answers; an aborted request does not use the failure up. */
  failNext(kind?: InternalPreviewFailureKind): void
  /** Restore the initial settings and zero the counters. Requests still waiting keep waiting. */
  reset(): void
  /** Abort every waiting request and reject later ones. Idempotent; called when the creating scope unmounts. */
  dispose(): void
}

/** What `InternalPreviewControls` needs from any harness, whatever its request and result types. */
export type InternalPreviewControlled = Pick<InternalPreviewHarness<never, never>, 'settings' | 'counts' | 'reset'>

const defaultSettings: InternalPreviewSettings = {
  delayMs: 0, failure: 'off', failureKind: 'retryable', failureEvery: 3, empty: false,
}

const defaultMessages: Readonly<Record<InternalPreviewFailureKind, string>> = {
  retryable: '서버가 일시적으로 응답하지 못했습니다.',
  permanent: '이 자료를 볼 수 있는 권한이 없습니다.',
}

/** The Tabular source result of an empty answer; any other result is returned as it is. */
export function internalEmptyRows<Result>(_request: unknown, result: Result): Result {
  if (typeof result !== 'object' || result === null || !Array.isArray((result as { rows?: unknown }).rows)) return result
  const { pageInfo, matchingLeafCount } = result as { pageInfo?: { hasNextPage: boolean }, matchingLeafCount?: unknown }
  // A source that cannot count keeps saying so: a known total of zero would reject every page after the first.
  const count = matchingLeafCount === 'unknown' ? 'unknown' : 0
  return {
    ...result, rows: [], matchingLeafCount: count, visibleRowCount: count,
    ...(pageInfo === undefined ? {} : { pageInfo: { hasNextPage: false } }),
  }
}

export function createInternalPreviewHarness<Request, Result>(
  respond: (request: Request, context: InternalPreviewContext) => Result | PromiseLike<Result>,
  options: InternalPreviewOptions<Request, Result> = {},
): InternalPreviewHarness<Request, Result> {
  const initial: InternalPreviewSettings = { ...defaultSettings, ...options.settings }
  const messages = { ...defaultMessages, ...options.messages }
  const makeEmpty = options.empty ?? internalEmptyRows
  const settings = reactive<InternalPreviewSettings>({ ...initial })
  const counts = reactive<InternalPreviewCounts>({ started: 0, active: 0, succeeded: 0, failed: 0, aborted: 0 })
  const waiting = new Set<(reason: unknown) => void>()
  let disposed = false
  // The waiting request that holds the one-shot `next` failure. Later requests answer normally while it
  // waits; the failure returns to `off` when the holder fails and stays armed when the holder is aborted.
  let nextHolder: object | undefined

  function read(request: Request, context: InternalPreviewContext = {}): Promise<Result> {
    const { signal } = context
    counts.started += 1
    counts.active += 1
    const delayMs = Math.max(0, settings.delayMs)
    const empty = settings.empty
    const kind = settings.failureKind
    let fail = false
    let holder: object | undefined
    if (settings.failure === 'next') {
      if (nextHolder === undefined) {
        nextHolder = holder = {}
        fail = true
      }
    } else if (settings.failure === 'always') {
      fail = true
    } else if (settings.failure === 'every') {
      fail = counts.started % Math.max(1, settings.failureEvery) === 0
    }

    return new Promise<Result>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      let done = false
      const settle = (outcome: 'succeeded' | 'failed' | 'aborted', finish: () => void) => {
        if (done) return
        done = true
        clearTimeout(timer)
        signal?.removeEventListener('abort', abort)
        waiting.delete(cancel)
        counts.active -= 1
        counts[outcome] += 1
        if (holder !== undefined && holder === nextHolder) {
          nextHolder = undefined
          if (outcome === 'failed' && settings.failure === 'next') settings.failure = 'off'
        }
        finish()
      }
      const cancel = (reason: unknown) => settle('aborted', () => reject(reason))
      const abort = () => cancel(signal?.reason)
      const answer = () => {
        if (fail) {
          settle('failed', () => reject(new InternalPreviewError(kind, messages[kind])))
          return
        }
        Promise.resolve().then(() => respond(request, { signal })).then(
          result => settle('succeeded', () => resolve(empty ? makeEmpty(request, result) : result)),
          error => settle('failed', () => reject(error)),
        )
      }

      waiting.add(cancel)
      if (disposed) cancel(new DOMException('The preview was disposed.', 'AbortError'))
      else if (signal?.aborted) abort()
      else {
        signal?.addEventListener('abort', abort, { once: true })
        if (delayMs > 0) timer = setTimeout(answer, delayMs)
        else queueMicrotask(answer)
      }
    })
  }

  function dispose() {
    disposed = true
    for (const cancel of [...waiting]) cancel(new DOMException('The preview was disposed.', 'AbortError'))
  }

  if (getCurrentScope()) onScopeDispose(dispose)

  return {
    settings,
    counts,
    read,
    failNext(kind) {
      if (kind !== undefined) settings.failureKind = kind
      // Arm a new failure: a request still holding an earlier one fails without using this one up.
      nextHolder = undefined
      settings.failure = 'next'
    },
    reset() {
      nextHolder = undefined
      Object.assign(settings, initial)
      Object.assign(counts, { started: 0, active: waiting.size, succeeded: 0, failed: 0, aborted: 0 })
    },
    dispose,
  }
}

/** Opus tabular rows of a source result, which the access helper pages through. */
export type InternalPreviewRows = TabularSourceResult['rows']

/** A leaf row of a source result: the cells are a record of plain values. */
export type InternalLeafRow = Extract<InternalPreviewRows[number], { readonly kind: 'leaf' }>

/**
 * Tabular leaf rows for flat subject records: the record's `id` is the row ID and its fields are the cells,
 * so every field must be a string, number, boolean or null.
 */
export function internalLeafRows(records: readonly { readonly id: string }[]): readonly InternalLeafRow[] {
  return records.map(record => ({ kind: 'leaf' as const, id: record.id, cells: { ...record } as InternalLeafRow['cells'] }))
}

export interface InternalPreviewAccessOptions {
  /** Report the number of records (`known`, the default) or leave it out as a source that cannot count would. */
  readonly total?: 'known' | 'unknown'
  /** Answer a page with the cursors of its neighbors and read a page from its cursor. */
  readonly cursors?: boolean
}

const cursorPrefix = 'at:'

const cursorOf = (offset: number) => `${cursorPrefix}${offset}`

function offsetOf(cursor: string): number {
  const offset = cursor.startsWith(cursorPrefix) ? Number(cursor.slice(cursorPrefix.length)) : Number.NaN
  if (!Number.isInteger(offset) || offset < 0) throw new RangeError(`Unknown cursor: ${cursor}`)
  return offset
}

/**
 * Pages in-memory rows the way a server answers a Tabular request: a page, a cursor, a window or the
 * rows an export asks for by identity. Sorting and filtering stay with the caller, which passes the
 * rows its query leaves; this only cuts the slice the access asks for and reports the counts.
 */
export function internalPreviewAccess(
  records: InternalPreviewRows,
  request: InternalPreviewTabularRequest,
  { total = 'known', cursors = false }: InternalPreviewAccessOptions = {},
): TabularSourceResult {
  const count: number | 'unknown' = total === 'known' ? records.length : 'unknown'
  const { access } = request
  if (access.kind === 'rows') {
    const wanted = new Set(access.rowIDs)
    return { rows: records.filter(row => wanted.has(row.id)), matchingLeafCount: count, visibleRowCount: count }
  }
  if (access.kind === 'window') {
    return { rows: records.slice(access.start, access.start + access.count), matchingLeafCount: count, visibleRowCount: count }
  }
  const size = access.itemsPerPage
  const first = cursors && access.cursor !== null ? offsetOf(access.cursor) : (access.page - 1) * size
  const end = first + size
  const result = { rows: records.slice(first, end), matchingLeafCount: count, visibleRowCount: count }
  if (total === 'known') return result
  return {
    ...result,
    pageInfo: {
      hasNextPage: end < records.length,
      ...(cursors ? {
        nextCursor: end < records.length ? cursorOf(end) : null,
        previousCursor: first > 0 ? cursorOf(Math.max(0, first - size)) : null,
      } : {}),
    },
  }
}
