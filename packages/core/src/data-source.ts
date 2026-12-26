import type { Result } from './shared.js'
import { fail } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'

/** A value that was read, and the query it answers. */
export interface DataValue<Query, Value> {
  readonly query: Query
  readonly result: Value
}

/** Where the requests of a source stand. The last value read stays while another one is awaited or after a failure. */
export type DataSnapshot<Query, Value> =
  | { readonly status: 'idle'; readonly query?: undefined; readonly data?: undefined }
  | { readonly status: 'pending'; readonly query: Query; readonly data?: DataValue<Query, Value> }
  | { readonly status: 'ready'; readonly query: Query; readonly data: DataValue<Query, Value> }
  | { readonly status: 'failed'; readonly query: Query; readonly data?: DataValue<Query, Value>; readonly error: unknown }

export interface DataSourceState<Query, Value> {
  readonly snapshot: DataSnapshot<Query, Value>
  /** The request whose answer is awaited, or null. */
  readonly awaited: number | null
  /** The id of the latest request, which counts up. */
  readonly requestID: number
}

export type DataSourceEvent<Query, Value> =
  /** Asks for a value. It takes the place of a request that is still awaited. */
  | { readonly type: 'request'; readonly query: Query }
  | { readonly type: 'receive'; readonly requestID: number; readonly result: Value }
  | { readonly type: 'fail'; readonly requestID: number; readonly error: unknown }
  /** Gives up the awaited request and goes back to the last value. */
  | { readonly type: 'cancel' }
  /** Another source: its values are other ones, so the last value goes too. */
  | { readonly type: 'replace-source' }

export type DataSourceCommand<Query> =
  | { readonly type: 'read'; readonly requestID: number; readonly query: Query }
  | { readonly type: 'abort'; readonly requestID: number }

export type DataSourceUpdate<Query, Value> = MachineUpdate<DataSourceState<Query, Value>, DataSourceCommand<Query>>

export function createDataSourceState<Query, Value>(initial?: DataValue<Query, Value>): DataSourceState<Query, Value> {
  return Object.freeze({
    snapshot: settledSnapshot(initial === undefined ? undefined : dataValue(initial.query, initial.result)), awaited: null, requestID: 0,
  })
}

export function applyDataSourceEvent<Query, Value>(
  state: DataSourceState<Query, Value>,
  event: DataSourceEvent<Query, Value>,
): Result<DataSourceUpdate<Query, Value>> {
  const { snapshot, awaited, requestID } = state
  const { data } = snapshot
  const abort: DataSourceCommand<Query>[] = awaited === null ? [] : [{ type: 'abort', requestID: awaited }]
  const kept = data === undefined ? {} : { data }
  const next = (snapshot: DataSnapshot<Query, Value>, commands: readonly DataSourceCommand<Query>[] = []) =>
    createMachineUpdate<DataSourceState<Query, Value>, DataSourceCommand<Query>>(Object.freeze({ snapshot: Object.freeze(snapshot), awaited: null, requestID }), commands)

  switch (event?.type) {
    case 'request': {
      const id = requestID + 1
      return createMachineUpdate(
        Object.freeze({ snapshot: Object.freeze({ status: 'pending' as const, query: event.query, ...kept }), awaited: id, requestID: id }),
        [...abort, { type: 'read', requestID: id, query: event.query }],
      )
    }
    case 'cancel':
      return awaited === null ? createMachineUpdate(state) : next(settledSnapshot(data), abort)
    case 'replace-source':
      return next(settledSnapshot<Query, Value>(undefined), abort)
    case 'receive':
    case 'fail':
      if (event.requestID !== awaited || snapshot.status !== 'pending') {
        return fail('transition-rejection', 'stale-data-request', 'The answer is not for the request that is awaited.', { requestID: event.requestID, awaited })
      }
      return next(event.type === 'receive'
        ? settledSnapshot(dataValue(snapshot.query, event.result))
        : { status: 'failed', query: snapshot.query, ...kept, error: event.error })
    default:
      return fail('transition-rejection', 'invalid-data-source-event', 'Unknown data source event.', { event })
  }
}

function dataValue<Query, Value>(query: Query, result: Value): DataValue<Query, Value> {
  return Object.freeze({ query, result })
}

function settledSnapshot<Query, Value>(data: DataValue<Query, Value> | undefined): DataSnapshot<Query, Value> {
  return Object.freeze(data === undefined ? { status: 'idle' } : { status: 'ready', query: data.query, data })
}

/** Content that is loaded, whoever loads it. */
export interface LoadedContent<Data> {
  /** `idle` is before the first request. */
  readonly status: DataSnapshot<unknown, unknown>['status']
  /** The content that was read last. It also stays during a reload and after a failed one. */
  readonly data?: Data | null | undefined
  /** Whether something was read, which tells a value that was read as null from none. Without it, `data` tells it. */
  readonly loaded?: boolean | undefined
}

/** What there is to show for content that is loaded. */
export interface ContentView {
  /** Whether there is content to show. */
  readonly hasContent: boolean
  /** What stands in place of the content, or beside it after a failed reload. Null when the content says it all. */
  readonly notice: 'loading' | 'empty' | 'error' | null
  /** Whether other content is on its way. */
  readonly busy: boolean
}

/**
 * Content that was loaded stays while it is loaded again and after that failed, so nothing jumps and nothing is lost.
 * An empty array holds nothing to show; `empty` decides it for other data.
 */
export function getContentView<Data>({ status, data, loaded }: LoadedContent<Data>, empty?: boolean): ContentView {
  const present = data !== undefined && data !== null
  const hasContent = present && !(empty ?? (Array.isArray(data) && data.length === 0))
  const notice = status === 'failed' ? 'error'
    : hasContent ? null
      : status === 'ready' || (loaded ?? present) ? 'empty'
        : status === 'pending' ? 'loading' : null
  return Object.freeze({ hasContent, notice, busy: status === 'pending' })
}
