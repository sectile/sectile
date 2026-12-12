import type {
  TabularRequest,
  TabularRequestFailure,
  TabularResolver,
  TabularResult,
  TabularViewResponse,
} from '@sectile/tabular'

/** A resolver that receives the DOM `AbortSignal`. */
export type TabularSourceResolver = TabularResolver<AbortSignal>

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
}

export interface TabularSourceOptions {
  /**
   * Milliseconds a request may stay pending before it is aborted and failed with a retryable
   * `TimeoutError`. There is no default, so a request never times out unless asked.
   */
  readonly timeoutMs?: number
  /** Called once for each request that failed, with the resolver's rejection or the timeout. */
  readonly onError?: (error: unknown) => void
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
 */
export function connectTabularSource(
  target: TabularSourceTarget,
  initialResolver: TabularSourceResolver,
  options: TabularSourceOptions = {},
): TabularSourceConnection {
  const { timeoutMs, onError } = options
  if (timeoutMs !== undefined && !(Number.isFinite(timeoutMs) && timeoutMs > 0)) {
    throw new TypeError('Tabular source timeoutMs must be a positive finite number.')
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

  const attached = target.attachRequestExecutor((command) => execute(command.request))
  if (!attached.ok) throw new TypeError(attached.error.message)
  const detach = attached.value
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
      detach()
    },
  })
}
