import { SectileResultError, unwrap, type Result } from '@sectile/core/result'
import {
  applyDataSourceEvent,
  createDataSourceState,
  type DataSnapshot,
  type DataSourceEvent,
  type DataSourceState,
  type DataValue,
  type LoadedContent,
} from '@sectile/core/data-source'
import {
  applyPageSourceEvent,
  createPageSourceState,
  getPageRequest,
  getPageSourcePagination,
  type PageAnswer,
  type PageRequest,
  type PageSourceEvent,
  type PageSourcePagination,
  type PageSourceState,
  type PageSourceStateInput,
} from '@sectile/core/page-source'

export { getContentView } from '@sectile/core/data-source'
export type { ContentView, DataSnapshot, DataValue, LoadedContent } from '@sectile/core/data-source'
export type { PageAnswer, PageRequest, PageSourcePagination } from '@sectile/core/page-source'

/** What a page knows of content that is loaded, whoever loads it. */
export interface ContentState<Data> extends LoadedContent<Data> {
  /** Why the last request failed. */
  readonly error?: unknown
  /** Asks again after a failure. Leave it out for a failure that would only come back. */
  readonly retry?: (() => unknown) | undefined
}

export interface AsyncWorkContext {
  /** Aborts when the work is canceled, replaced or out of time. */
  readonly signal: AbortSignal
}

export type AsyncWork<Input, Result> =
  (input: Input, context: AsyncWorkContext) => Result | PromiseLike<Result>

export type AsyncWorkOutcome<Result> =
  | { readonly status: 'succeeded'; readonly result: Result }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'canceled'; readonly reason: unknown }

export interface AsyncRun<Result> {
  readonly outcome: Promise<AsyncWorkOutcome<Result>>
  cancel(reason?: unknown): void
}

export interface StartAsyncWorkOptions<Input, Result> {
  readonly work: AsyncWork<Input, Result>
  readonly input: Input
  readonly signal?: AbortSignal
}

const aborted = (message: string): DOMException => new DOMException(message, 'AbortError')

/** Runs one piece of work. Its outcome never rejects: a throw, a rejection and a cancellation are values of it. */
export function startAsyncWork<Input, Result>({ work, input, signal }: StartAsyncWorkOptions<Input, Result>): AsyncRun<Awaited<Result>> {
  const controller = new AbortController()
  let settled = false
  let resolveOutcome!: (outcome: AsyncWorkOutcome<Awaited<Result>>) => void
  const outcome = new Promise<AsyncWorkOutcome<Awaited<Result>>>((resolve) => { resolveOutcome = resolve })

  const settle = (value: AsyncWorkOutcome<Awaited<Result>>): boolean => {
    if (settled) return false
    settled = true
    signal?.removeEventListener('abort', onAbort)
    resolveOutcome(value)
    return true
  }
  const cancel = (reason: unknown = aborted('The operation was aborted.')): void => {
    if (settle({ status: 'canceled', reason })) controller.abort(reason)
  }
  const onAbort = (): void => cancel(signal?.reason)

  if (signal?.aborted === true) onAbort()
  else {
    signal?.addEventListener('abort', onAbort, { once: true })
    let value: Result | PromiseLike<Result>
    try {
      value = work(input, { signal: controller.signal })
    } catch (error) {
      // A synchronous throw is seen as late as a rejection.
      void Promise.resolve().then(() => settle({ status: 'failed', error }))
      return { outcome, cancel }
    }
    void Promise.resolve(value).then(
      (result) => settle({ status: 'succeeded', result }),
      (error: unknown) => settle({ status: 'failed', error }),
    )
  }
  return { outcome, cancel }
}

/** Whether asking again can help. An error says that it cannot with `retryable: false`. */
export function isRetryableError(error: unknown): boolean {
  return !(typeof error === 'object' && error !== null && (error as { readonly retryable?: unknown }).retryable === false)
}

/** Where data comes from: a function that reads what a query asks for. */
export interface DataSource<Query, Value> {
  readonly read: AsyncWork<Query, Value>
}

/** Declares a source apart from where it is used. The query is typed by the parameter of `read`, and the value by its answer. */
export function defineDataSource<Query, Value>(source: DataSource<Query, Value>): DataSource<Query, Value> {
  return source
}

export interface DataSourceConnectionOptions<Query, Value> {
  /** A value that is there from the start, such as one a server rendered. */
  readonly initial?: DataValue<Query, Value> | undefined
  /** What makes two queries the same: a request joins the awaited one with the same key. Without it, the query itself. */
  readonly key?: (query: Query) => string | number
  /** Milliseconds a request may take before it is aborted and fails with a `TimeoutError`; unset, any time. */
  readonly timeoutMs?: number
  readonly onChange?: (snapshot: DataSnapshot<Query, Value>) => void
}

/**
 * Reads values from a source, one query at a time. A later query takes the place of the awaited one, whose signal
 * aborts and whose answer is dropped. The value that was read last stays until another one replaces it.
 */
export interface DataSourceConnection<Query, Value> {
  getSnapshot(): DataSnapshot<Query, Value>
  /** Asks for a value. It joins the awaited request when that asks for the same. */
  request(query: Query): Promise<AsyncWorkOutcome<Value>>
  /** Reads the last query anew, also while it is awaited, for a value that changed since. Undefined before the first one. */
  reload(): Promise<AsyncWorkOutcome<Value> | undefined>
  /** Asks again for what failed. It resolves to undefined when nothing did. */
  retry(): Promise<AsyncWorkOutcome<Value> | undefined>
  /** Gives up the awaited request and goes back to the last value. */
  cancel(reason?: unknown): void
  /** Reads from another source from now on. The values of the former one leave with it. */
  replaceSource(source: DataSource<Query, Value>): void
  disconnect(): void
}

export function createDataSource<Query, Value>(
  source: DataSource<Query, Value>,
  options: DataSourceConnectionOptions<Query, NoInfer<Value>> = {},
): DataSourceConnection<Query, Value> {
  return new DOMDataSource(source, options)
}

interface ActiveRead<Value> {
  requestID: number
  key: unknown
  readonly controller: AbortController
  readonly outcome: Promise<AsyncWorkOutcome<Value>>
  readonly resolve: (outcome: AsyncWorkOutcome<Value>) => void
  timer: ReturnType<typeof setTimeout> | null
}

interface DataSourceHooks<Query, Value> extends DataSourceConnectionOptions<Query, Value> {
  /** Looks at a value before it is shown, and names what to read in its place, if anything. */
  readonly redirect?: (query: Query, value: Value) => Query | null
}

/** Owns at most one `AbortController` and one timer, both of the awaited request, and none after it has settled. */
class DOMDataSource<Query, Value> implements DataSourceConnection<Query, Value> {
  readonly #options: DataSourceHooks<Query, Value>
  #source: DataSource<Query, Value>
  #state: DataSourceState<Query, Value>
  #told: DataSnapshot<Query, Value>
  #active: ActiveRead<Value> | null = null
  #disposed = false

  public constructor(source: DataSource<Query, Value>, options: DataSourceHooks<Query, Value>) {
    const { timeoutMs, initial } = options
    if (timeoutMs !== undefined && !(Number.isFinite(timeoutMs) && timeoutMs > 0)) {
      throw new TypeError('Data source timeoutMs must be a positive finite number.')
    }
    this.#source = source
    this.#options = options
    this.#state = createDataSourceState(initial)
    this.#told = this.#state.snapshot
  }

  public getSnapshot(): DataSnapshot<Query, Value> { return this.#state.snapshot }

  public request(query: Query): Promise<AsyncWorkOutcome<Value>> { return this.read(query, true) }

  public reload(): Promise<AsyncWorkOutcome<Value> | undefined> {
    const { snapshot } = this.#state
    return snapshot.status === 'idle' ? Promise.resolve(undefined) : this.read(snapshot.query, false)
  }

  /** Reads what a query asks for. `join` waits with an awaited request for the same instead of asking twice. */
  public read(query: Query, join: boolean): Promise<AsyncWorkOutcome<Value>> {
    if (this.#disposed) return this.#refuse()
    let key: unknown
    try {
      key = this.#keyOf(query)
    } catch (error) {
      if (this.#disposed) return this.#refuse()
      if (this.#active === null) {
        this.#apply({ type: 'request', query })
        this.#apply({ type: 'fail', requestID: this.#state.requestID, error })
        this.#tell()
      }
      return Promise.resolve({ status: 'failed', error })
    }
    if (this.#disposed) return this.#refuse()
    const previous = this.#active
    if (join && previous !== null && Object.is(previous.key, key)) return previous.outcome

    this.#apply({ type: 'request', query })
    let resolve!: ActiveRead<Value>['resolve']
    const outcome = new Promise<AsyncWorkOutcome<Value>>((done) => { resolve = done })
    const read: ActiveRead<Value> = { requestID: this.#state.requestID, key, controller: new AbortController(), outcome, resolve, timer: null }
    this.#active = read
    // Whoever hears the abort can ask for something else at once, which then takes the place of this request.
    if (previous !== null) this.#abort(previous, aborted('The request was replaced.'))
    if (this.#active === read) this.#tell()
    if (this.#active === read) this.#start(read, query)
    return outcome
  }

  public retry(): Promise<AsyncWorkOutcome<Value> | undefined> {
    const { snapshot } = this.#state
    return snapshot.status === 'failed' ? this.request(snapshot.query) : Promise.resolve(undefined)
  }

  public cancel(reason: unknown = aborted('The request was canceled.')): void {
    const read = this.#active
    if (read === null) return
    this.#active = null
    this.#apply({ type: 'cancel' })
    this.#abort(read, reason)
    this.#tell()
  }

  public replaceSource(source: DataSource<Query, Value>): void {
    const read = this.#active
    this.#source = source
    this.#active = null
    this.#apply({ type: 'replace-source' })
    if (read !== null) this.#abort(read, aborted('The source changed.'))
    this.#tell()
  }

  public disconnect(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.cancel(aborted('The source was disposed.'))
  }

  #keyOf(query: Query): unknown { return this.#options.key === undefined ? query : this.#options.key(query) }

  #refuse(): Promise<AsyncWorkOutcome<Value>> {
    return Promise.resolve({ status: 'canceled', reason: aborted('The source was disposed.') })
  }

  #start(read: ActiveRead<Value>, query: Query): void {
    const { timeoutMs } = this.#options
    if (timeoutMs !== undefined) {
      read.timer = setTimeout(() => {
        const error = new DOMException(`The request did not settle within ${timeoutMs} ms.`, 'TimeoutError')
        read.timer = null
        this.#settle(read, query, { status: 'failed', error })
        read.controller.abort(error)
      }, timeoutMs)
    }
    const source = this.#source
    void startAsyncWork<Query, Value>({
      work: (input, context) => source.read(input, context), input: query, signal: read.controller.signal,
    }).outcome.then((outcome) => this.#settle(read, query, outcome as AsyncWorkOutcome<Value>))
  }

  #settle(read: ActiveRead<Value>, query: Query, outcome: AsyncWorkOutcome<Value>): void {
    if (this.#active !== read || outcome.status === 'canceled') return
    this.#stopTimer(read)
    let settled = outcome
    if (outcome.status === 'succeeded') {
      try {
        const next = this.#options.redirect?.(query, outcome.result) ?? null
        if (next !== null) {
          // From here on the request is one for what is read in its place.
          read.key = this.#keyOf(next)
          this.#apply({ type: 'request', query: next })
          read.requestID = this.#state.requestID
          this.#start(read, next)
          this.#tell()
          return
        }
      } catch (error) {
        settled = { status: 'failed', error }
      }
    }
    this.#active = null
    this.#apply(settled.status === 'succeeded'
      ? { type: 'receive', requestID: read.requestID, result: settled.result }
      : { type: 'fail', requestID: read.requestID, error: settled.error })
    this.#tell()
    read.resolve(settled)
  }

  #abort(read: ActiveRead<Value>, reason: unknown): void {
    this.#stopTimer(read)
    read.controller.abort(reason)
    read.resolve({ status: 'canceled', reason })
  }

  #stopTimer(read: ActiveRead<Value>): void {
    if (read.timer !== null) clearTimeout(read.timer)
    read.timer = null
  }

  #apply(event: DataSourceEvent<Query, Value>): void {
    this.#state = unwrap(applyDataSourceEvent(this.#state, event)).state
  }

  #tell(): void {
    const { snapshot } = this.#state
    if (snapshot === this.#told) return
    this.#told = snapshot
    this.#options.onChange?.(snapshot)
  }
}

/** What a paged source is asked for: a page, and the query the list answers. */
export interface PagedQuery<Query = undefined> extends PageRequest {
  readonly query: Query
}

/** A page of a list, with what the server tells about the rest: a total, a cursor, or whether a page follows. */
export interface PagedResult<Item> extends Omit<PageAnswer, 'count'> {
  readonly items: readonly Item[]
}

export type PagedSource<Query, Item> = DataSource<PagedQuery<Query>, PagedResult<Item>>

export interface PagedSnapshot<Query, Item> {
  readonly content: DataSnapshot<PagedQuery<Query>, PagedResult<Item>>
  /** What the list answers. A canceled change of it is taken back. */
  readonly query: Query
  /** The page the list is on. It moves at once, while the items of the former page stay until the new ones are here. */
  readonly request: PageRequest
  /** What a pager of the list is made from. */
  readonly pagination: PageSourcePagination
}

export interface PagedSourceOptions<Query, Item> extends PageSourceStateInput {
  readonly query: Query
  /** The first page to show when it is there from the start, such as one a server rendered. */
  readonly initial?: PagedResult<Item> | undefined
  readonly timeoutMs?: number
  readonly onChange?: (snapshot: PagedSnapshot<Query, Item>) => void
}

/**
 * Walks a list page by page. It keeps the cursors that lead to the pages, so an application answers `read` and
 * remembers nothing. It reads nothing before the first `load`, unless a page was there from the start. Until then
 * a move only says where the list begins.
 */
export interface PagedSourceConnection<Query, Item> {
  getSnapshot(): PagedSnapshot<Query, Item>
  /** Reads the page the list is on, also after a failure. It joins a request that awaits the page already. */
  load(): Promise<AsyncWorkOutcome<PagedResult<Item>>>
  /** Reads the page anew, also while it is awaited, for a list that changed since. */
  reload(): Promise<AsyncWorkOutcome<PagedResult<Item>>>
  /** False when the page does not exist or no known cursor leads to it. */
  goToPage(page: number): boolean
  setItemsPerPage(itemsPerPage: number): boolean
  /**
   * Another list: it starts at its first page, with another page size when one is given, and is read once for both.
   * False when that is no page size. The query is taken either way.
   */
  setQuery(query: Query, options?: { readonly itemsPerPage?: number }): boolean
  /** Gives up the awaited page and goes back to the one that is shown. */
  cancel(): void
  /** Reads from another source at the next `load`, for the same query and page size unless others are given. */
  replaceSource(source: PagedSource<Query, Item>, options?: { readonly query?: Query; readonly itemsPerPage?: number }): boolean
  disconnect(): void
}

export function createPagedSource<Query, Item>(
  source: PagedSource<Query, Item>,
  options: PagedSourceOptions<NoInfer<Query>, NoInfer<Item>>,
): PagedSourceConnection<Query, Item> {
  return new DOMPagedSource(source, options)
}

class DOMPagedSource<Query, Item> implements PagedSourceConnection<Query, Item> {
  readonly #options: PagedSourceOptions<Query, Item>
  readonly #data: DOMDataSource<PagedQuery<Query>, PagedResult<Item>>
  #query: Query
  /** The query the last page that arrived answers, which a canceled change of the query goes back to. */
  #arrivedQuery: Query
  #pages: PageSourceState
  /** What the page is asked for with. It stays one object until the list moves, so asking again joins an awaited request. */
  #asked: PagedQuery<Query>
  /** Whether the first page was asked for, or was there from the start. */
  #started: boolean
  #told: { readonly content: PagedSnapshot<Query, Item>['content']; readonly pages: PageSourceState }

  public constructor(source: PagedSource<Query, Item>, options: PagedSourceOptions<Query, Item>) {
    this.#options = options
    this.#query = this.#arrivedQuery = options.query
    this.#pages = createPageSourceState(options)
    const { timeoutMs } = options
    const first = this.#asked = this.#pagedQuery()
    // A page the list does not have is none to start with.
    const initial = options.initial === undefined || this.#receive(options.initial) ? undefined : options.initial
    this.#started = initial !== undefined
    this.#data = new DOMDataSource(source, {
      ...(initial === undefined ? {} : { initial: { query: first, result: initial } }),
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
      redirect: (_query, answer) => this.#receive(answer) ? this.#asked : null,
      onChange: () => this.#tell(),
    })
    this.#told = { content: this.#data.getSnapshot(), pages: this.#pages }
  }

  public getSnapshot(): PagedSnapshot<Query, Item> {
    return Object.freeze({
      content: this.#data.getSnapshot(), query: this.#query,
      request: getPageRequest(this.#pages), pagination: getPageSourcePagination(this.#pages),
    })
  }

  public load(): Promise<AsyncWorkOutcome<PagedResult<Item>>> {
    this.#started = true
    return this.#data.request(this.#asked)
  }

  public reload(): Promise<AsyncWorkOutcome<PagedResult<Item>>> {
    this.#started = true
    return this.#data.read(this.#asked, false)
  }

  public goToPage(page: number): boolean { return this.#move({ type: 'go-to-page', page }) }
  public setItemsPerPage(itemsPerPage: number): boolean { return this.#move({ type: 'set-items-per-page', itemsPerPage }) }

  public setQuery(query: Query, { itemsPerPage }: { readonly itemsPerPage?: number } = {}): boolean {
    const sized = this.#resize(itemsPerPage)
    this.#query = query
    this.#move({ type: 'restart' })
    return sized
  }

  public cancel(): void {
    if (this.#data.getSnapshot().status !== 'pending') return
    // Before the first page there is none to go back to, so the list stays where it was last asked to be.
    if (this.#pages.arrived !== null) this.#query = this.#arrivedQuery
    this.#apply({ type: 'cancel' })
    this.#data.cancel()
  }

  public replaceSource(source: PagedSource<Query, Item>, options: { readonly query?: Query; readonly itemsPerPage?: number } = {}): boolean {
    const sized = this.#resize(options.itemsPerPage)
    if ('query' in options) this.#query = options.query as Query
    this.#apply({ type: 'replace-source' })
    this.#data.replaceSource(source)
    this.#tell()
    return sized
  }

  public disconnect(): void { this.#data.disconnect() }

  /** Takes a page size for the page that is asked for next. */
  #resize(itemsPerPage: number | undefined): boolean {
    return itemsPerPage === undefined || this.#apply({ type: 'set-items-per-page', itemsPerPage }).ok
  }

  #pagedQuery(): PagedQuery<Query> { return Object.freeze({ ...getPageRequest(this.#pages), query: this.#query }) }

  /** Takes in what an answer tells of the list. True when the list does not have the page and another one must be read. */
  #receive({ items, total, nextCursor, previousCursor, hasNextPage }: PagedResult<Item>): boolean {
    // Only the awaited request answers, and each move asks for its page at once, so the answer is for this generation.
    const read = this.#apply({
      type: 'receive-page', generation: this.#pages.generation,
      answer: { count: items.length, total, nextCursor, previousCursor, hasNextPage },
    })
    // An answer that cannot be one would come again. One that was counted and read at two moments may fit the next time.
    if (!read.ok) {
      const error = new SectileResultError(read.error)
      throw read.error.code === 'inconsistent-page-answer' ? error : Object.assign(error, { retryable: false })
    }
    if (!read.value) this.#arrivedQuery = this.#query
    return read.value
  }

  #move(event: PageSourceEvent): boolean {
    const moved = this.#apply(event)
    if (moved.ok && moved.value) {
      if (this.#started) void this.load()
      else this.#tell()
    }
    return moved.ok
  }

  #tell(): void {
    const content = this.#data.getSnapshot()
    if (content === this.#told.content && this.#pages === this.#told.pages) return
    this.#told = { content, pages: this.#pages }
    this.#options.onChange?.(this.getSnapshot())
  }

  /** Whether a page is to be read after the event. */
  #apply(event: PageSourceEvent): Result<boolean> {
    const update = applyPageSourceEvent(this.#pages, event)
    if (!update.ok) return update
    const { state, commands } = update.value
    const moved = state.generation !== this.#pages.generation
    this.#pages = state
    if (moved) this.#asked = this.#pagedQuery()
    return { ok: true, value: commands.length > 0 }
  }
}
