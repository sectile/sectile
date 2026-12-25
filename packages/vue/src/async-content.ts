import {
  computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, useTemplateRef, watch,
  type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  asyncContentTexts, createAsyncContent, getAsyncContentAttributes, getContentView,
  type AsyncContentConnection, type AsyncContentTexts, type ContentState, type ContentView,
} from '@sectile/dom/async-content'
import type { DataSource, DataValue } from '@sectile/dom/data-source'
import { useDataSource } from './data-source.js'
import { contentOf, copyQuery, sameQuery, watchSource } from './internal/loaded-content.js'

export { getContentView, type AsyncContentTexts, type ContentState, type ContentView } from '@sectile/dom/async-content'

export interface AsyncContentProps<Data, Query = unknown> {
  /** Reads the content, at first when the component is mounted and then for each change of `query`. */
  readonly source?: DataSource<Query, Data> | undefined
  /** What the source is asked for. */
  readonly query?: Query | undefined
  /** Content that is there from the start, such as what a server rendered. It is not read again for the same query. */
  readonly initial?: DataValue<Query, Data> | undefined
  /** Content that the application loads itself, or a composable such as `usePagedSource`. Give it in place of a source. */
  readonly state?: ContentState<Data> | undefined
  /** Whether loaded data holds nothing to show. Without it, an empty array does. */
  readonly empty?: boolean | ((data: Data) => boolean) | undefined
  /** What a screen reader is told as the content loads, is there, is empty or fails. */
  readonly texts?: AsyncContentTexts | undefined
}

export interface AsyncContentSlotProps<Data> {
  readonly data: NonNullable<Data>
  /** Other content is on its way, and this stays until it is here. */
  readonly busy: boolean
}

export interface AsyncContentErrorSlotProps {
  readonly error: unknown
  /** Whether asking again can help. */
  readonly retryable: boolean
  readonly retry: () => void
  /** Whether earlier content is still shown, so this stands beside it. */
  readonly hasContent: boolean
}

export interface AsyncContentSlots<Data> {
  default?: (props: AsyncContentSlotProps<Data>) => VNodeChild
  loading?: () => VNodeChild
  empty?: () => VNodeChild
  error?: (props: AsyncContentErrorSlotProps) => VNodeChild
}

export interface AsyncContentExpose {
  /** Reads the content again. It does nothing for a state of the application without a `retry`. */
  reload(): void
}

const implementation = defineComponent({
  name: 'SectileAsyncContent',
  inheritAttrs: false,
  props: {
    source: { type: Object as PropType<DataSource<unknown, unknown>>, default: undefined },
    query: { type: null as unknown as PropType<unknown>, default: undefined },
    initial: { type: Object as PropType<DataValue<unknown, unknown>>, default: undefined },
    state: { type: Object as PropType<ContentState<unknown>>, default: undefined },
    empty: { type: [Boolean, Function] as PropType<boolean | ((data: unknown) => boolean)>, default: undefined },
    texts: { type: Object as PropType<AsyncContentTexts>, default: undefined },
  },
  slots: Object as SlotsType<AsyncContentSlots<unknown>>,
  setup(props, { attrs, expose, slots }) {
    const reader = useDataSource<unknown, unknown>(() => props.source ?? unread, { initial: props.initial })
    const read = (): void => { if (props.source !== undefined) void reader.request(copyQuery(props.query)) }
    const state = computed<ContentState<unknown>>(() => props.source === undefined
      ? props.state ?? { status: 'idle' }
      : contentOf(reader.snapshot.value, { awaited: true, retry: read, select: (data) => data }))
    const view = computed<ContentView>(() => {
      const { data } = state.value
      return getContentView(state.value, typeof props.empty === 'function' ? data != null && props.empty(data) : props.empty)
    })
    onMounted(() => {
      const { data } = reader.snapshot.value
      if (data === undefined || !sameQuery(data.query, props.query)) read()
    })
    watchSource(() => props.source, () => props.query, read)

    const root = useTemplateRef<HTMLElement>('root')
    let connection: AsyncContentConnection | undefined
    const texts = (): AsyncContentTexts => props.texts ?? asyncContentTexts
    onMounted(() => { if (root.value !== null) connection = createAsyncContent({ root: root.value, view: view.value, texts: texts() }) })
    watch([view, texts], () => connection?.update(view.value, texts()), { flush: 'post' })
    onBeforeUnmount(() => connection?.disconnect())

    const retry = (): void => { void state.value.retry?.() }
    expose({ reload: () => { if (props.source === undefined) retry(); else void reader.reload() } } satisfies AsyncContentExpose)

    const notice = (): VNodeChild => {
      switch (view.value.notice) {
        case 'loading': return slots.loading?.()
        case 'empty': return slots.empty?.()
        case 'error': return slots.error?.({
          error: state.value.error, retryable: state.value.retry !== undefined, retry, hasContent: view.value.hasContent,
        })
        case null: return null
      }
    }
    const part = (name: string, children: VNodeChild, key: string): VNodeChild =>
      h('div', { key, 'data-scope': 'async-content', 'data-part': name, ...(name === 'notice' ? { 'data-notice': key } : {}) }, [children])
    return (): VNodeChild => h('div', mergeProps(attrs, getAsyncContentAttributes(view.value), { ref: 'root' }), [
      view.value.hasContent ? part('content', slots.default?.({ data: state.value.data!, busy: view.value.busy }), 'content') : null,
      view.value.notice === null ? null : part('notice', notice(), view.value.notice),
    ])
  },
})

const unread: DataSource<unknown, unknown> = { read: () => undefined }

/**
 * Shows content that is loaded: the wait for it, nothing to show, a failure, and the content itself, which stays
 * while it is loaded again. It reads a `source` by itself, or shows the `state` of content that is loaded elsewhere.
 */
export const AsyncContent = implementation as unknown as {
  new <Data, Query = unknown>(props: AsyncContentProps<Data, Query>): Omit<InstanceType<typeof implementation>, '$props' | '$slots'> & AsyncContentExpose & {
    readonly $props: AsyncContentProps<Data, Query>
    readonly $slots: AsyncContentSlots<Data>
  }
}
