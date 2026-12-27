import {
  computed, defineComponent, h, inject, mergeProps, nextTick, provide, shallowRef, watch,
  type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectFeed, createFeedController, getFeedItemAttributes, getFeedRootAttributes,
  type FeedConnection, type FeedController, type FeedDirection, type FeedWindowRequest,
} from '@sectile/dom/feed'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { captureCollectionSlot, expect, keepIDs, projectActiveItem } from './internal/collection.js'
import { useConnectedElement, useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { followHighlight, highlightEmits, highlightProps, useOwnedHighlight, type HighlightProps } from './internal/highlight.js'

export interface FeedRootProps extends HighlightProps {
  readonly items: readonly string[]
  /** Counts the windows. Items that answer a request need a higher one, and a lower one starts another feed. */
  readonly revision?: number
  /**
   * The last request that was answered, either with items of a new revision or, when it failed, with nothing new.
   * New items leave a request open that this does not name; `null` names none.
   */
  readonly requestGeneration?: number | null
  /** The place of the first item in the whole collection. Defaults to 0. */
  readonly start?: number
  /** How many items the whole collection has, or `null` while that is unknown. A known total ends the requests. */
  readonly total?: number | null
  /** Where Tab enters first. Defaults to the first item; `null` starts at the feed itself. */
  readonly defaultHighlightedValue?: string | null
  readonly disabled?: boolean
  readonly label?: string
  /** The number of items that assistive technology hears in the place of the total. */
  readonly setSize?: number
  /** The one-based position that assistive technology hears in the place of the one in the window. */
  readonly getPosition?: (id: string) => number
  /** Kept in place after an earlier window; omitted, the nearest scrolling ancestor; `null` opts out. */
  readonly scrollport?: HTMLElement | null
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type FeedPositionResolver = NonNullable<FeedRootProps['getPosition']>
export interface FeedRootSlotProps {
  readonly highlightedValue: string | null
  readonly pending: FeedDirection | null
  readonly revision: number
  readonly requestGeneration: number
  readonly disabled: boolean
}
export interface FeedItemSlotProps extends FeedRootSlotProps { readonly value: string; readonly highlighted: boolean }
export interface FeedPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface Context {
  readonly slot: ReturnType<typeof captureCollectionSlot<FeedRootSlotProps>>
  readonly items: ElementRegistry
  isHighlighted(id: string): boolean
  itemAttributes(id: string): ReturnType<typeof getFeedItemAttributes>
  canRequest(direction: FeedDirection): boolean
  request(direction: FeedDirection): void
}
const key = Symbol('SectileFeedRoot')

export const FeedRoot = defineComponent({
  name: 'SectileFeedRoot', inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly string[]>, required: true }, revision: { type: Number, default: 0 },
    requestGeneration: { type: Number as PropType<number | null>, default: undefined },
    start: { type: Number, default: 0 }, total: { type: Number as PropType<number | null>, default: null },
    ...highlightProps, disabled: { type: Boolean, default: false },
    label: { type: String, default: undefined }, setSize: { type: Number, default: undefined }, getPosition: { type: Function as PropType<FeedPositionResolver>, default: undefined },
    scrollport: { type: Object as PropType<HTMLElement | null>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { ...highlightEmits, requestWindow: (_request: FeedWindowRequest<string>): boolean => true },
  slots: Object as SlotsType<{ default: (props: FeedRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    const items = computed<readonly string[]>((previous) => keepIDs(previous, props.items))
    const connected = useConnectedElement((root): FeedConnection<string> =>
      connectFeed({ controller: controller.value, root, ...presentation(), onUpdate: publish }))
    const disabled = computed(() => props.disabled || !connected.active.value)
    const presentation = () => ({ label: props.label, setSize: props.setSize, scrollport: props.scrollport, getPosition })

    const highlight = useOwnedHighlight('FeedRoot', props, (id) => { emit('update:highlightedValue', id) })
    const has = (id: string): boolean => items.value.includes(id)
    /** An earlier feed leaves its number of requests, so a late answer to one of them answers none of this one. */
    const create = (highlighted: string | null | undefined, requestGeneration: number): FeedController<string> =>
      expect(createFeedController<string>({
        items: items.value, revision: props.revision, requestGeneration, start: props.start, total: props.total,
        disabled: disabled.value,
        ...(highlight.controlled ? { highlightedValue: highlighted ?? null }
          : highlighted === null || (highlighted !== undefined && has(highlighted)) ? { defaultHighlightedValue: highlighted } : {}),
        onHighlightedValueChange: (value) => { publish(); highlight.tell(value) },
        onRequestWindow: (request) => { publish(); emit('requestWindow', request) },
      }))
    const { current: named } = followHighlight(highlight.held(), { has, had: () => false }, null)
    const controller = shallowRef(create(highlight.controlled ? named : highlight.initial, props.requestGeneration ?? 0))
    const snapshot = shallowRef(controller.value.getSnapshot())
    const publish = (): void => { snapshot.value = controller.value.getSnapshot() }
    const target = (): FeedConnection<string> | FeedController<string> => connected.current() ?? controller.value

    const replaceWindow = (): void => {
      const { revision, requestGeneration } = props
      const { state } = controller.value.getSnapshot(), { items: shown } = controller.value, held = highlight.held()
      const had = (id: string): boolean => shown.contains(id)
      if (revision < state.revision) {
        const { current, left } = followHighlight(held, { has, had }, items.value[0] ?? null)
        controller.value = create(highlight.controlled ? current : state.cursor.current ?? undefined, Math.max(state.requestGeneration, requestGeneration ?? 0))
        connected.reconnect()
        if (left) highlight.tell(current)
        return
      }
      const answered = state.pending !== null && requestGeneration === state.requestGeneration
      const renewed = revision > state.revision
      expect(target().syncWindow({
        items: items.value, revision, start: props.start, total: props.total,
        // Core finds what takes the place of an item that leaves. One that has not come yet shows as none.
        ...(highlight.controlled ? { highlightedValue: held !== null && (has(held) || had(held)) ? held : null } : {}),
        // Core asks for the request that new items answer while one is open, so leaving it out does not pass unnoticed.
        requestGeneration: renewed && (answered || requestGeneration === undefined) ? requestGeneration : null,
      }))
      if (answered && !renewed) target().handleEvent({ type: 'clear-request', requestGeneration: state.requestGeneration })
      void nextTick(() => { connected.current()?.restoreScrollAnchor() })
    }
    watch([items, () => props.revision, () => props.requestGeneration, () => props.start, () => props.total, highlight.held], () => {
      const { current } = controller.value.getSnapshot().state.cursor
      replaceWindow()
      publish()
      const next = snapshot.value.state.cursor.current
      if (!highlight.controlled && next !== current) highlight.tell(next)
    })
    watch([disabled, () => props.label, () => props.setSize, () => props.scrollport], () => {
      const connection = connected.current()
      expect(connection === undefined
        ? controller.value.configure({ disabled: disabled.value })
        : connection.configure({ ...presentation(), disabled: disabled.value }))
      publish()
    })

    const state = computed(() => snapshot.value.state)
    const shown = computed(() => { void snapshot.value; return controller.value.items })
    const start = computed(() => state.value.start), total = computed(() => state.value.total)
    const getPosition = (id: string): number => props.getPosition?.(id) ?? start.value + (shown.value.indexOf(id) ?? 0) + 1
    const isHighlighted = projectActiveItem(() => state.value.cursor.current)
    const vacant = computed(() => state.value.cursor.current === null)
    const pending = computed(() => state.value.pending)
    const requestable = computed(() => {
      void snapshot.value
      return { before: controller.value.canRequest('before'), after: controller.value.canRequest('after') }
    })
    const slot = captureCollectionSlot<FeedRootSlotProps>(() => ({
      highlightedValue: state.value.cursor.current, pending: state.value.pending, revision: state.value.revision,
      requestGeneration: state.value.requestGeneration, disabled: disabled.value,
    }))
    provide<Context>(key, {
      slot, isHighlighted,
      items: connected.registry((connection, element, id) => { connection.setItemAttributes(element, id) },
        (connection, element, id) => { connection.releaseItem(element, id) }),
      itemAttributes: (id) => getFeedItemAttributes({
        current: isHighlighted(id) && !disabled.value, setSize: props.setSize ?? total.value,
        ...(shown.value.contains(id) ? { position: getPosition(id) } : {}),
      }),
      canRequest: (direction) => requestable.value[direction],
      request: (direction) => { target().handleEvent(direction === 'before' ? 'request-before' : 'request-after') },
    })
    expose(connected.handle)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: connected.setElement,
      ...getFeedRootAttributes({
        disabled: disabled.value, busy: pending.value !== null, currentAvailable: !vacant.value,
        ...(props.label === undefined ? {} : { label: props.label }),
      }),
      'data-scope': 'feed', 'data-part': 'root',
    }), { default: () => slots['default']?.(slot.live) })
  },
})

export type FeedHighlightedValueChangeHandler = (value: string | null) => void
export type FeedRequestWindowHandler = (request: FeedWindowRequest<string>) => void

export const FeedItem = defineComponent({
  name: 'SectileFeedItem', inheritAttrs: false,
  props: { value: { type: String, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'article' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: FeedItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('FeedItem')
    const elementRef = useItemElement(() => props.value, root.items)
    return (): VNodeChild => {
      const highlighted = root.isHighlighted(props.value)
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef, ...root.itemAttributes(props.value),
        'data-sectile-feed-item': props.value, 'data-scope': 'feed', 'data-part': 'item', 'data-highlighted': highlighted ? '' : undefined,
      }), { default: () => slots['default']?.(root.slot.with({ value: props.value, highlighted })) })
    }
  },
})

export const FeedLoadEarlier = requestPart('SectileFeedLoadEarlier', 'before', 'load-earlier')
export const FeedLoadNewer = requestPart('SectileFeedLoadNewer', 'after', 'load-newer')

function requestPart(name: string, direction: FeedDirection, dataPart: string) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: FeedRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        // Only a disabled feed disables the button. While a request is open or nothing is left it stays, with the focus.
        disabled: root.slot.live.disabled,
        'aria-disabled': root.canRequest(direction) ? undefined : 'true',
        onClick: (event: MouseEvent) => { if (!event.defaultPrevented) root.request(direction) },
        'data-scope': 'feed', 'data-part': dataPart,
      }), { default: () => slots['default']?.(root.slot.value) })
    },
  })
}

function useRoot(part: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${part.replace(/^Sectile/u, '')} must be used inside FeedRoot.`)
  return root
}
export type { FeedDirection, FeedWindowRequest }
