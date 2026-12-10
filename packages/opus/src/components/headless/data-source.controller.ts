import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { startAsyncWork, type AsyncWorkOutcome } from './actions'
import { createAsyncRequestOwner } from './async-request-owner'
import type { DataSnapshot, DataSource, DataValue } from './data-source.contracts'

export interface DataController<Query, Result> {
  readonly snapshot: Readonly<Ref<DataSnapshot<Query, Result>>>
  request(query: Query): Promise<AsyncWorkOutcome<Result>>
  retry(): Promise<AsyncWorkOutcome<Result> | undefined>
  cancel(reason?: unknown): void
}

export interface DataSourceOptions<Query, Result> {
  readonly initial?: DataValue<Query, Result> | undefined
  readonly key?: (query: Query) => string | number
}

interface RequestDetails<Result> {
  readonly key: unknown
  readonly outcome: Promise<AsyncWorkOutcome<Result>>
}

export function useDataSource<Query, Result>(
  source: MaybeRefOrGetter<DataSource<Query, Result>>,
  options: DataSourceOptions<NoInfer<Query>, NoInfer<Awaited<Result>>> = {},
): DataController<Query, Awaited<Result>> {
  type ResultValue = Awaited<Result>
  let data: DataValue<Query, ResultValue> | undefined = options.initial
  const restored = (): DataSnapshot<Query, ResultValue> =>
    data ? { status: 'ready', query: data.query, data } : { status: 'idle' }
  const snapshot = shallowRef(restored())
  const requests = createAsyncRequestOwner<RequestDetails<ResultValue>>()
  let disposed = false
  let currentSource = toValue(source)
  const abortReason = (message: string) => new DOMException(message, 'AbortError')
  const disposedOutcome = () => Promise.resolve({ status: 'canceled', reason: abortReason('The source was disposed.') } as const)

  function cancel(reason: unknown = abortReason('The request was canceled.')) {
    const current = requests.current
    if (!current) return
    current.cancel(reason)
    if (!requests.current) snapshot.value = restored()
  }

  function request(query: Query): Promise<AsyncWorkOutcome<ResultValue>> {
    if (disposed) return disposedOutcome()
    let key: unknown
    try {
      key = options.key ? options.key(query) : query
    } catch (error) {
      if (disposed) return disposedOutcome()
      if (!requests.current) snapshot.value = { status: 'failed', query, ...(data === undefined ? {} : { data }), error }
      return Promise.resolve({ status: 'failed', error })
    }
    if (disposed) return disposedOutcome()
    const active = requests.current?.details
    if (active && Object.is(active.key, key)) return active.outcome
    const selected = currentSource
    let resolve!: (value: AsyncWorkOutcome<ResultValue>) => void
    const outcome = new Promise<AsyncWorkOutcome<ResultValue>>(done => { resolve = done })
    const { request: pending, previous } = requests.reserve({ key, outcome })
    previous?.cancel(abortReason('The request was replaced.'))
    if (pending.isCurrent()) snapshot.value = { status: 'pending', query, ...(data === undefined ? {} : { data }) }

    void startAsyncWork({
      work: (input, context) => selected.read(input, context),
      input: query,
      signal: pending.signal,
    }).outcome.then(result => {
      if (!pending.release()) {
        resolve({ status: 'canceled', reason: pending.signal.reason })
        return
      }
      if (result.status === 'succeeded') {
        data = { query, result: result.result }
        snapshot.value = restored()
      } else if (result.status === 'failed') {
        snapshot.value = { status: 'failed', query, ...(data === undefined ? {} : { data }), error: result.error }
      } else {
        snapshot.value = restored()
      }
      resolve(result)
    })
    return outcome
  }

  function retry() {
    return snapshot.value.status === 'failed' ? request(snapshot.value.query) : Promise.resolve(undefined)
  }

  const stop = watch(() => toValue(source), next => {
    currentSource = next
    data = undefined
    if (requests.current) cancel(abortReason('The source changed.'))
    else snapshot.value = restored()
  }, { flush: 'sync' })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      stop()
      cancel(abortReason('The source was disposed.'))
    })
  }

  return { snapshot: computed(() => snapshot.value), request, retry, cancel }
}
