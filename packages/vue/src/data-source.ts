import {
  computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, shallowRef, toValue, watch,
  type ComputedRef, type MaybeRefOrGetter, type Ref, type WritableComputedRef,
} from 'vue'
import {
  createDataSource, createPagedSource,
  type AsyncWorkOutcome, type ContentState, type DataSnapshot, type DataSource, type DataSourceConnectionOptions,
  type PagedSource, type PagedSourceOptions as PagedSourceConnectionOptions, type PageRequest, type PageSourcePagination,
} from '@sectile/dom/data-source'
import { contentOf, copyQuery, sameQuery } from './internal/loaded-content.js'

export { defineDataSource, getContentView, isRetryableError, startAsyncWork } from '@sectile/dom/data-source'
export type {
  AsyncRun, AsyncWork, AsyncWorkContext, AsyncWorkOutcome, ContentState, ContentView, DataSnapshot, DataSource, DataValue,
  PagedQuery, PagedResult, PagedSource, PageRequest, StartAsyncWorkOptions,
} from '@sectile/dom/data-source'

export type DataSourceOptions<Query, Result> = Pick<DataSourceConnectionOptions<Query, Result>, 'initial' | 'key' | 'timeoutMs'>

export interface DataController<Query, Result> {
  /** Where the requests stand. The last value stays in it while another one is awaited and after a failure. */
  readonly snapshot: Readonly<Ref<DataSnapshot<Query, Result>>>
  request(query: Query): Promise<AsyncWorkOutcome<Result>>
  /** Reads the last query anew, also while it is awaited, for a value that changed since. Undefined before the first one. */
  reload(): Promise<AsyncWorkOutcome<Result> | undefined>
  /** Asks again for the query that failed. It resolves to undefined when nothing did. */
  retry(): Promise<AsyncWorkOutcome<Result> | undefined>
  cancel(reason?: unknown): void
}

/**
 * Reads values from a source when it is asked to. The latest request wins, and a change of the source drops the
 * values of the former one. It ends with the scope it was made in.
 */
export function useDataSource<Query, Result>(
  source: MaybeRefOrGetter<DataSource<Query, Result>>,
  options: DataSourceOptions<NoInfer<Query>, NoInfer<Awaited<Result>>> = {},
): DataController<Query, Awaited<Result>> {
  type Value = Awaited<Result>
  const connection = createDataSource(toValue(source) as DataSource<Query, Value>, {
    ...options, onChange: (next) => { snapshot.value = next },
  })
  const snapshot = shallowRef(connection.getSnapshot())
  watch(() => toValue(source), (next) => connection.replaceSource(next as DataSource<Query, Value>), { flush: 'sync' })
  if (getCurrentScope() !== undefined) onScopeDispose(() => connection.disconnect())
  return {
    snapshot: computed(() => snapshot.value),
    request: (query) => connection.request(query),
    reload: () => connection.reload(),
    retry: () => connection.retry(),
    cancel: (reason) => connection.cancel(reason),
  }
}

export interface PagedSourceOptions<Query, Item> extends Omit<PagedSourceConnectionOptions<Query, Item>, 'query' | 'onChange'> {
  /** What the list answers, such as its filters and its order. A change starts at the first page. */
  readonly query?: MaybeRefOrGetter<Query>
}

/** The props of a pager, with its answers. Bind all of them with `v-bind`. */
export type PagedSourcePagination = PageSourcePagination & {
  readonly modelValue: number
  readonly loading: boolean
  readonly 'onUpdate:modelValue': (page: number) => void
  readonly 'onUpdate:itemsPerPage': (itemsPerPage: number) => void
}

export interface PagedSourceController<Item> {
  /** The items to show and how loading them goes, as `AsyncContent` takes it. */
  readonly content: ComputedRef<ContentState<readonly Item[]>>
  readonly items: ComputedRef<readonly Item[]>
  /** Set it to go to a page. A page that is not there, or that no known cursor leads to, changes nothing. */
  readonly page: WritableComputedRef<number>
  readonly itemsPerPage: WritableComputedRef<number>
  /** The cursor of the page, to keep in an address beside it. Null for the first page and without cursors. */
  readonly cursor: ComputedRef<string | null>
  readonly pagination: ComputedRef<PagedSourcePagination>
  /** Reads the page anew, also while it is awaited, for a list that changed since. */
  reload(): void
  /**
   * Gives up the awaited page and goes back to the one that is shown. When that one answers a former query, the next
   * page, page size or reload starts at the first page of the query as it stands then.
   */
  cancel(): void
}

/**
 * A list that is read page by page, by number or by cursor. The source answers one page and says what it knows about
 * the rest; the page, its size, the cursors, a changed query and a retry are kept here.
 */
export function usePagedSource<Item, Query = undefined>(
  source: MaybeRefOrGetter<PagedSource<Query, Item>>,
  options: PagedSourceOptions<Query, NoInfer<Item>> = {},
): PagedSourceController<Item> {
  const readQuery = (): Query => toValue(options.query) as Query
  /** What the owner asked for last, and of which source. A canceled change of it leaves the list on something else. */
  let reading = toValue(source), asked = copyQuery(readQuery())
  const connection = createPagedSource<Query, Item>(reading, {
    ...options, query: asked, onChange: (next) => { snapshot.value = next },
  })
  const snapshot = shallowRef(connection.getSnapshot())
  const started = shallowRef(false)
  const start = (): void => {
    started.value = true
    if (snapshot.value.content.status === 'idle') void connection.load()
  }
  /** Asks for what the owner asks now, in one step with a new page size, unless the list is about it already. */
  const follow = (size: { readonly itemsPerPage?: number } = {}): boolean => {
    const next = toValue(source), replaced = next !== reading
    reading = next
    asked = copyQuery(readQuery())
    if (replaced) {
      connection.replaceSource(next, { query: asked, ...size })
      if (started.value) void connection.load()
    } else if (sameQuery(asked, snapshot.value.query)) return false
    else connection.setQuery(asked, size)
    return true
  }
  // A move takes a change with it at once, so the question here is what was asked last, not what was watched last.
  watch(() => [toValue(source), copyQuery(readQuery())] as const, ([next, query]) => {
    if (next !== reading || !sameQuery(query, asked)) follow()
  })
  if (getCurrentScope() !== undefined) onScopeDispose(() => connection.disconnect())
  // A server renders the page it was given, or the wait for it, and reads nothing.
  if (getCurrentInstance() === null) start()
  else onMounted(start)

  const reload = (): void => { if (!follow()) void connection.reload() }
  const goToPage = (page: number): void => { if (!follow()) connection.goToPage(page) }
  const setItemsPerPage = (itemsPerPage: number): void => {
    if (!follow({ itemsPerPage })) connection.setItemsPerPage(itemsPerPage)
  }
  const request = computed<PageRequest>(() => snapshot.value.request)
  const items = computed(() => snapshot.value.content.data?.result.items ?? [])
  const content = computed(() => contentOf(snapshot.value.content, {
    awaited: !started.value, retry: reload, select: (page) => page.items,
  }))
  return {
    content,
    items,
    page: computed({ get: () => request.value.page, set: goToPage }),
    itemsPerPage: computed({ get: () => request.value.itemsPerPage, set: setItemsPerPage }),
    cursor: computed(() => request.value.cursor),
    pagination: computed(() => ({
      ...snapshot.value.pagination,
      modelValue: request.value.page,
      loading: content.value.status === 'pending',
      'onUpdate:modelValue': goToPage,
      'onUpdate:itemsPerPage': setItemsPerPage,
    })),
    reload,
    cancel: () => connection.cancel(),
  }
}
