import { computed, getCurrentInstance, onBeforeUnmount, onMounted, watch, type ComputedRef } from 'vue'
import { connectTabularSource, type TabularSourceConnection, type TabularSourceResolver, type TabularSourceTarget, type TabularValueCommitHandler } from '@sectile/dom/tabular'
import type { TabularAbandonOptions, TabularColumnSchema, TabularLoadStatus, TabularViewResponse } from '@sectile/tabular'
import { getTabularLoadStatus, getTabularPageNavigation, type TabularPageNavigation } from '@sectile/tabular/model'
import { rememberProfileResolver, snapshotOf, stateOf, type VueProfileController } from './tabular.controller.js'

export type SourceResolver = TabularSourceResolver

/**
 * The columns a controller starts with: those of its initial view, and without one those its source names. A
 * controller that only shows its initial view may have been made without a source.
 */
export function startingColumnSchema(options: { readonly source?: SourceResolver; readonly initialView?: TabularViewResponse }): Pick<TabularColumnSchema, 'columns' | 'headers'> {
  const { columns = [], headers = [] } = options.initialView?.columnSchema ?? options.source?.columnSchema ?? {}
  return { columns, headers }
}

export interface SourceOptions {
  /** Milliseconds a request may stay pending before it fails with a retryable `TimeoutError`; unset, never. */
  readonly timeoutMs?: number
  /** Called once for each failed request, with the resolver's rejection or the timeout. */
  readonly onError?: (error: unknown) => void
  readonly onStatusChange?: (status: TabularLoadStatus) => void
  /**
   * Writes the edits a person commits. Returning saves every cell; rejecting fails the request, and a
   * rejection carrying `cells` fails only those. The signal aborts when the source is replaced, the commit
   * times out or the source is disposed. Without it a commit stays pending until the host answers it.
   */
  readonly commitValue?: TabularValueCommitHandler
  /** Milliseconds a commit may stay pending before it is aborted and failed with a `TimeoutError`; unset, never. */
  readonly commitTimeoutMs?: number
  /** Called once for each failed commit, with the handler's rejection or the timeout. */
  readonly onCommitError?: (error: unknown) => void
}

export interface SourceReturn<Resolver extends SourceResolver = SourceResolver> {
  /** What the table is showing: not loaded, loading, refetching, ready, empty or failed. */
  readonly status: ComputedRef<TabularLoadStatus>
  /** The error of the failed request, or null. */
  readonly error: ComputedRef<unknown | null>
  /**
   * Where a page access stands: the page, whether a previous or next page can be requested (a next page
   * is known from the response while the total is unknown) and the page count when the total is known.
   * Null for window access.
   */
  readonly pagination: ComputedRef<TabularPageNavigation | null>
  /** Issue the current revisions again. After a failure this is the retry. */
  reload(): void
  cancel(): void
  replaceResolver(resolver: Resolver): void
  dispose(): void
}

/**
 * Reactive state over the DOM request executor. The executor starts once the component is mounted, so
 * server rendering issues no request; Tabular decides every status and the controller refreshes the
 * snapshot these computed values read.
 */
export function useProfileSource<State, Event, Command>(
  controller: VueProfileController<State, Event, Command>,
  initialResolver: SourceResolver,
  options: SourceOptions = {},
): SourceReturn {
  const status = computed(() => getTabularLoadStatus(snapshotOf(controller.snapshot.value)))
  const error = computed(() => {
    const requestState = stateOf(controller.snapshot.value).requestState
    return requestState.kind === 'failed' ? requestState.error : null
  })
  const stopStatus = options.onStatusChange === undefined
    ? undefined
    : watch(status, (value) => options.onStatusChange?.(value), { flush: 'sync' })
  let resolver = initialResolver
  rememberProfileResolver(controller, () => resolver)
  let connection: TabularSourceConnection | null = null
  let disposed = false

  const connect = (): void => {
    if (disposed || connection !== null) return
    connection = connectTabularSource(controller as unknown as TabularSourceTarget, resolver, {
      ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
      ...(options.onError === undefined ? {} : { onError: options.onError }),
      ...(options.commitValue === undefined ? {} : { commitValue: options.commitValue }),
      ...(options.commitTimeoutMs === undefined ? {} : { commitTimeoutMs: options.commitTimeoutMs }),
      ...(options.onCommitError === undefined ? {} : { onCommitError: options.onCommitError }),
    })
  }
  const abandon = (options?: TabularAbandonOptions): void => {
    const pending = controller.requestState.value.pendingRequest
    if (pending !== null) controller.abandonRequest(pending.requestID, options)
  }
  const cancel = (): void => {
    if (connection !== null) connection.cancel()
    else abandon()
  }
  const reload = (): void => {
    const requested = controller.requestView()
    if (!requested.ok) throw new TypeError(requested.error.message)
  }
  const replaceResolver = (next: SourceResolver): void => {
    resolver = next
    if (connection !== null) connection.replaceResolver(next)
    else abandon({ goBack: false })
    if (disposed) return
    const replaced = controller.dispatch({ type: 'replace-source' } as Event)
    if (!replaced.ok) throw new TypeError(replaced.error.message)
  }
  const dispose = (): void => {
    if (disposed) return
    disposed = true
    stopStatus?.()
    if (connection !== null) connection.dispose()
    else abandon({ goBack: false })
    connection = null
  }

  if (getCurrentInstance() !== null) {
    onMounted(connect)
    onBeforeUnmount(dispose)
  } else connect()
  const pagination = computed(() => getTabularPageNavigation(snapshotOf(controller.snapshot.value)))
  return Object.freeze({ status, error, pagination, reload, cancel, replaceResolver, dispose })
}
