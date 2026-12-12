import type {
  TabularCellAddress,
  TabularCommand,
  TabularRequest,
  TabularRequestFailure,
  TabularResolver,
  TabularResult,
  TabularViewResponse,
} from '@sectile/tabular'

/** A resolver that receives the DOM `AbortSignal`. */
export type TabularSourceResolver = TabularResolver<AbortSignal>

/** What a source is asked to write: one request, with the changes the person made and the value each began from. */
export type TabularValueCommitRequest = Extract<TabularCommand, { readonly type: 'request-value-commit' }>

/**
 * Writes the changes of one request to the source. Returning, or resolving, saves every cell; rejecting
 * fails the request. A rejection that carries `cells`, a list of cell addresses, fails only those cells and
 * saves the others. The signal aborts when the request is replaced by a source change, times out or the
 * connection is disposed.
 */
export type TabularValueCommitHandler = (request: TabularValueCommitRequest, context: { readonly signal: AbortSignal }) => void | Promise<void>

/** What the commit executor listens to: a request to write, and the cancellation of requests a source change made stale. */
export type TabularCommitCommand =
  | TabularValueCommitRequest
  | Extract<TabularCommand, { readonly type: 'cancel-value-commits' }>

/**
 * What the executor needs from a table: a DOM connection, a Vue controller or a semantic controller.
 * Every next state is decided by Tabular; the executor only reports how a request ended.
 */
export interface TabularSourceTarget {
  synchronizeView(response: TabularViewResponse): TabularResult<unknown>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<unknown>
  abandonRequest(requestID: number): TabularResult<unknown>
  requestView(): TabularResult<unknown>
  attachRequestExecutor(listener: (command: { readonly type: 'request-view'; readonly request: TabularRequest }) => void): TabularResult<() => void>
  /** Hears value commit requests and their cancellation; any number of listeners may attach. */
  attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void
  resolveValueCommit(requestID: number): TabularResult<unknown>
  failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<unknown>
}

export interface TabularSourceOptions {
  /**
   * Milliseconds a request may stay pending before it is aborted and failed with a retryable
   * `TimeoutError`. There is no default, so a request never times out unless asked.
   */
  readonly timeoutMs?: number
  /** Called once for each request that failed, with the resolver's rejection or the timeout. */
  readonly onError?: (error: unknown) => void
  /**
   * Writes the edits a person commits. Without it, a commit stays pending until the host answers it with
   * the resolve and fail events, as the application's own transport does.
   */
  readonly commitValue?: TabularValueCommitHandler
  /** Milliseconds a commit may stay pending before it is aborted and failed with a `TimeoutError`; unset, never. */
  readonly commitTimeoutMs?: number
  /** Called once for each commit that failed, with the handler's rejection or the timeout. */
  readonly onCommitError?: (error: unknown) => void
}

export interface TabularSourceConnection {
  /**
   * Issue the current revisions again under a new request ID. This is also how a failed request is
   * retried: the failure keeps the last accepted view until the new answer replaces it.
   */
  reload(): TabularResult<unknown>
  /** Abort the pending request and report it abandoned, so the accepted view stays as it was. */
  cancel(): void
  /** Answer later requests with another resolver. The pending request is canceled. */
  replaceResolver(resolver: TabularSourceResolver): void
  /** Cancel the pending request and detach. Idempotent. */
  dispose(): void
}

interface ActiveRequest {
  readonly requestID: number
  readonly controller: AbortController
  timer: ReturnType<typeof setTimeout> | null
}

/**
 * Runs the resolver for each `request-view` command. While connected it owns at most one
 * `AbortController` and one timer, both belonging to the single pending request; settling, canceling,
 * superseding and disposing release them, so none remain after `dispose`. Answers to requests that
 * were canceled, superseded or timed out are dropped, and Tabular would reject them as stale anyway.
 *
 * With `commitValue` it also writes edits: each pending commit request owns one `AbortController` and, with
 * `commitTimeoutMs`, one timer, released when the request settles, is canceled by a source change or the
 * connection is disposed. The handler runs in a microtask, because an answer given while the command is still
 * being admitted would re-enter the controller. The number of requests is bounded by `maxCommitCells`.
 */
export function connectTabularSource(
  target: TabularSourceTarget,
  initialResolver: TabularSourceResolver,
  options: TabularSourceOptions = {},
): TabularSourceConnection {
  const { timeoutMs, onError, commitValue, commitTimeoutMs, onCommitError } = options
  if (timeoutMs !== undefined && !(Number.isFinite(timeoutMs) && timeoutMs > 0)) {
    throw new TypeError('Tabular source timeoutMs must be a positive finite number.')
  }
  if (commitTimeoutMs !== undefined && !(Number.isFinite(commitTimeoutMs) && commitTimeoutMs > 0)) {
    throw new TypeError('Tabular source commitTimeoutMs must be a positive finite number.')
  }
  let resolver = initialResolver
  let active: ActiveRequest | null = null
  let disposed = false

  // The timer and the controller leave together, so a request is never half-owned.
  const release = (request: ActiveRequest): void => {
    if (request.timer !== null) clearTimeout(request.timer)
    request.timer = null
    if (active === request) active = null
  }
  const stop = (): ActiveRequest | null => {
    const request = active
    if (request === null) return null
    release(request)
    request.controller.abort()
    return request
  }
  const execute = (request: TabularRequest): void => {
    if (disposed) return
    // A superseded request is already gone from Tabular state, so only its work stops here.
    stop()
    const current: ActiveRequest = { requestID: request.requestID, controller: new AbortController(), timer: null }
    active = current
    // A rejection says whether asking again can help through `retryable: false` on the error; a
    // response Tabular rejects as malformed would fail the same way again, so it never retries.
    const fail = (error: unknown, retryable = !(typeof error === 'object' && error !== null && (error as { retryable?: unknown }).retryable === false)): void => {
      const failed = target.failRequest(request.requestID, retryable ? { error } : { error, retryable: false })
      // The table may have ended this request itself (abandoned or disposed); nothing failed then.
      if (failed.ok) onError?.(error)
    }
    if (timeoutMs !== undefined) {
      current.timer = setTimeout(() => {
        current.timer = null
        if (active !== current) return
        release(current)
        const error = new DOMException(`The request did not settle within ${timeoutMs} ms.`, 'TimeoutError')
        current.controller.abort(error)
        fail(error)
      }, timeoutMs)
    }
    // The resolver runs after the command's emission has finished, because an answer given inside it
    // would re-enter the controller that is still admitting the request.
    Promise.resolve().then(() => active === current ? resolver(request, { signal: current.controller.signal }) : undefined).then((response) => {
      if (active !== current) return
      release(current)
      const synchronized = target.synchronizeView(response as TabularViewResponse)
      if (!synchronized.ok) fail(synchronized.error, false)
    }, (error: unknown) => {
      if (active !== current) return
      release(current)
      fail(error)
    })
  }

  const commits = new Map<number, ActiveRequest>()
  const releaseCommit = (request: ActiveRequest): void => {
    if (request.timer !== null) clearTimeout(request.timer)
    request.timer = null
    if (commits.get(request.requestID) === request) commits.delete(request.requestID)
  }
  const stopCommits = (): void => {
    for (const request of [...commits.values()]) {
      releaseCommit(request)
      request.controller.abort()
    }
  }
  const failCommit = (requestID: number, error: unknown): void => {
    const cells = typeof error === 'object' && error !== null ? (error as { readonly cells?: unknown }).cells : undefined
    const failed = target.failValueCommit(requestID, Array.isArray(cells) ? { error, cells: cells as readonly TabularCellAddress[] } : { error })
    if (failed.ok) onCommitError?.(error)
  }
  const executeCommit = (command: TabularCommitCommand): void => {
    if (disposed || commitValue === undefined) return
    if (command.type === 'cancel-value-commits') {
      for (const requestID of command.requestIDs) {
        const request = commits.get(requestID)
        if (request === undefined) continue
        releaseCommit(request)
        request.controller.abort()
      }
      return
    }
    const current: ActiveRequest = { requestID: command.requestID, controller: new AbortController(), timer: null }
    commits.set(command.requestID, current)
    if (commitTimeoutMs !== undefined) {
      current.timer = setTimeout(() => {
        current.timer = null
        if (commits.get(current.requestID) !== current) return
        releaseCommit(current)
        const error = new DOMException(`The commit did not settle within ${commitTimeoutMs} ms.`, 'TimeoutError')
        current.controller.abort(error)
        failCommit(current.requestID, error)
      }, commitTimeoutMs)
    }
    Promise.resolve().then(() => commits.get(current.requestID) === current ? commitValue(command, { signal: current.controller.signal }) : undefined).then(() => {
      if (commits.get(current.requestID) !== current) return
      releaseCommit(current)
      target.resolveValueCommit(current.requestID)
    }, (error: unknown) => {
      if (commits.get(current.requestID) !== current) return
      releaseCommit(current)
      failCommit(current.requestID, error)
    })
  }

  const attached = target.attachRequestExecutor((command) => execute(command.request))
  if (!attached.ok) throw new TypeError(attached.error.message)
  const detach = attached.value
  const detachCommits = commitValue === undefined ? null : target.attachCommitExecutor(executeCommit)
  const cancel = (): void => {
    const request = stop()
    if (request !== null) target.abandonRequest(request.requestID)
  }
  return Object.freeze({
    reload: () => target.requestView(),
    cancel,
    replaceResolver: (next: TabularSourceResolver) => {
      resolver = next
      cancel()
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      cancel()
      stopCommits()
      detachCommits?.()
      detach()
    },
  })
}
