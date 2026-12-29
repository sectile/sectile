import {
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowReactive,
  shallowRef,
  type PropType,
  type ShallowRef,
  type SlotsType,
  type VNodeArrayChildren,
  type VNodeChild,
} from 'vue'
import type { StableID } from '@sectile/core'
import type { Sequence } from '@sectile/core/sequence'
import {
  constrainVirtualCollectionDomain,
  createVirtualCollection,
  createVirtualExtent,
  replaceVirtualCollection,
  type VirtualCollectionIDResolver as OwnerVirtualCollectionIDResolver,
  type VirtualCollectionIdentifiedItem,
  type VirtualCollectionProjection,
  type VirtualLanePolicy,
  type VirtualSizePolicy,
} from '@sectile/virtual/collection'
import {
  virtualItemStyle,
  type VirtualInsets,
  type VirtualItemStyleOptions,
  type VirtualLayoutPlan,
  type VirtualPlacement,
  type VirtualPoint,
  type VirtualRect,
  type VirtualScrollAlignment,
  type VirtualScrollport,
  type VirtualizerErrorHandler,
} from '@sectile/dom/virtual'
import {
  asHTMLElement,
  useVirtualizerSurfaceRegistration,
  virtualizerNotConnected,
  type VirtualizerItemSize,
  type VirtualizerOperationResult,
  type VirtualizerRootExpose,
  type VirtualizerScrollportTarget,
} from './virtual-core.runtime.js'

const rootScrollportStyle = { overflow: 'auto' } as const

export function sameVirtualSizePolicy(
  left: VirtualSizePolicy<unknown>,
  right: VirtualSizePolicy<unknown>,
): boolean {
  if (left.kind === 'measured') return right?.kind === 'measured'
  if (left.kind === 'fixed') return right?.kind === 'fixed' && left.extent === right.extent
  return right?.kind === 'estimated' && Object.is(left.estimate, right.estimate)
}

interface SizePolicyCandidate {
  readonly mutation: unknown
  readonly initialize?: () => void
  readonly commit?: () => void
}

export function useVirtualCollectionSizing(
  requested: () => VirtualSizePolicy<unknown>,
  root: ShallowRef<VirtualizerRootExpose | undefined>,
  onError: VirtualizerErrorHandler,
  prepare: (policy: VirtualSizePolicy<unknown>, estimate: number | undefined) => SizePolicyCandidate | undefined,
) {
  const request = computed(() => {
    const next = requested()
    if (next?.kind === 'fixed') return { kind: 'fixed', extent: next.extent } as const
    if (next?.kind === 'estimated') return { kind: 'estimated', estimate: next.estimate } as const
    if (next?.kind === 'measured') return { kind: 'measured' } as const
    return next
  })
  const policy = shallowRef(request.value)
  const automaticEstimate = shallowRef<number>()
  const sampling = shallowRef(false)
  let disposed = false
  let deferred = false
  onBeforeUnmount(() => { disposed = true })
  let commitCandidate: (() => void) | undefined
  const publish = (): void => {
    const commit = commitCandidate
    commitCandidate = undefined
    commit?.()
  }
  const replace = (next: VirtualSizePolicy<unknown>, estimate?: number): void => {
    deferred = false
    let candidate: SizePolicyCandidate | undefined
    try {
      // Validate numeric policies even when the layout has no items.
      if (next?.kind !== 'estimated' || typeof next.estimate !== 'function') {
        createVirtualExtent(next, undefined, 0, estimate ?? 0)
      }
      candidate = prepare(next, estimate)
    } catch (error) {
      sampling.value = false
      onError({ class: 'transition-rejection', code: 'virtual-size-policy-invalid',
        message: error instanceof Error ? error.message : String(error) })
      return
    }
    const host = root.value
    if (candidate === undefined || host === undefined) {
      deferred = true
      return
    }
    const accept = (): void => {
      policy.value = next
      automaticEstimate.value = estimate
      sampling.value = false
    }
    const ready = candidate
    const wasMeasuring = policy.value.kind !== 'fixed'
    commitCandidate = () => {
      accept()
      ready.commit?.()
    }
    try {
      const result = host.mutate(candidate.mutation, { measureItems: next.kind !== 'fixed' })
      if (result.ok) {
        publish()
        ready.initialize?.()
        if (wasMeasuring && next.kind !== 'fixed') host.refreshItemMeasurements()
      }
      sampling.value = false
    } finally {
      commitCandidate = undefined
    }
  }
  const syncPolicy = (hasItems: boolean): void => {
    if (disposed) return
    deferred = false
    const next = request.value
    if (sameVirtualSizePolicy(policy.value, next)) sampling.value = false
    else if (next?.kind === 'measured' && hasItems) sampling.value = true
    else {
      sampling.value = false
      replace(next)
    }
  }
  const retryPolicy = (hasItems: () => boolean): void => {
    if (deferred) void nextTick(() => {
      if (deferred) syncPolicy(hasItems())
    })
  }
  const finishSample = (estimate: number): void => {
    const next = request.value
    if (!disposed && sampling.value && next?.kind === 'measured') replace(next, estimate)
  }
  return { request, policy, automaticEstimate, sampling, publish, syncPolicy, retryPolicy, finishSample }
}

export function useVirtualCollectionBootstrap(needed: () => boolean, sample: (elements: ReadonlyMap<number, HTMLElement>) => void) {
  const elements = new Map<number, HTMLElement>()
  let scheduled = false
  let disposed = false
  let observer: ResizeObserver | undefined
  const schedule = (): void => {
    if (disposed || scheduled || !needed()) return
    scheduled = true
    void nextTick(() => {
      scheduled = false
      if (!disposed && needed()) sample(elements)
    })
  }
  const itemRef = (index: number, value: unknown): void => {
    const element = asHTMLElement(value)
    const previous = elements.get(index)
    if (previous === element) return
    if (previous !== undefined) {
      observer?.unobserve(previous)
      elements.delete(index)
    }
    if (element !== null && !disposed) {
      elements.set(index, element)
      const Observer = element.ownerDocument.defaultView?.ResizeObserver
      if (observer === undefined && Observer !== undefined) observer = new Observer(schedule)
      observer?.observe(element)
      schedule()
    } else if (elements.size === 0) {
      observer?.disconnect()
      observer = undefined
    }
  }
  onMounted(schedule)
  onBeforeUnmount(() => {
    disposed = true
    observer?.disconnect()
    elements.clear()
  })
  return { itemRef, schedule }
}

export function virtualCollectionRootStyle({
  scrollport = 'root',
  style,
}: Readonly<Record<string, unknown>>): unknown {
  return scrollport === 'root'
    ? style == null ? rootScrollportStyle : [rootScrollportStyle, style]
    : style
}

export type VirtualCollectionIDResolver<
  Value,
  ID extends StableID = StableID,
> = OwnerVirtualCollectionIDResolver<Value, ID>

export type VirtualCollectionItemAttributes<Value> = {
  bivarianceHack(
    value: Value,
    index: number,
  ): Readonly<Record<string, unknown>>
}['bivarianceHack']
export type VirtualCollectionPartAttributes = Readonly<Partial<Record<'header' | 'surface' | 'footer', Readonly<Record<string, unknown>>>>>

export type PreparedVirtualCollection<
  Value = unknown,
  ID extends StableID = StableID,
> = VirtualCollectionProjection<Value, ID>

export interface VirtualCollectionBaseProps<
  Value,
  ID extends StableID = StableID,
> {
  readonly items: readonly Value[]
  /**
   * The ID of an item. Defaults to its `id`, or to the item itself when it is a string or a number, and is required for
   * other items. It belongs to the item and not to its place, so an index is no ID.
   */
  readonly getId?: VirtualCollectionIDResolver<Value, ID>
  readonly overscan?: number | Partial<VirtualInsets>
  readonly viewportInsets?: number | Partial<VirtualInsets>
  readonly scrollport?: VirtualizerScrollportTarget | null
  readonly maxItems?: number
  readonly initialViewport?: VirtualRect
  readonly as?: string
  readonly contentAs?: string
  readonly itemAs?: string
  readonly itemAttributes?: VirtualCollectionItemAttributes<Value>
  readonly partAttributes?: VirtualCollectionPartAttributes
}

/** Asks for `getId` when the items do not have an ID by themselves. */
export type VirtualCollectionIDRequirement<Value, ID extends StableID = StableID> =
  [Value] extends [VirtualCollectionIdentifiedItem] ? unknown : { readonly getId: VirtualCollectionIDResolver<Value, ID> }

export interface VirtualCollectionSizePolicyProps<Value> {
  readonly sizePolicy?: VirtualSizePolicy<Value>
}

export interface VirtualCollectionLanePolicyProps {
  readonly lanePolicy?: VirtualLanePolicy
}

export type VirtualCollectionPhase = 'bootstrap' | 'ready' | 'empty'

export interface VirtualCollectionItemSlotProps<
  Value = unknown,
  ID extends StableID = StableID,
> {
  readonly value: Value
  readonly id: ID
  readonly index: number
  readonly placement: VirtualPlacement<ID>
}

export interface VirtualCollectionSlots<
  Value = unknown,
  ID extends StableID = StableID,
> {
  readonly header?: () => VNodeChild
  readonly item?: (props: VirtualCollectionItemSlotProps<Value, ID>) => VNodeChild
  readonly empty?: () => VNodeChild
  readonly footer?: () => VNodeChild
}

export interface VirtualCollectionExpose<
  State,
  ID extends StableID = StableID,
> {
  readonly scrollport: ShallowRef<VirtualScrollport | null | undefined>
  readonly surface: ShallowRef<HTMLElement | null | undefined>
  readonly state: State
  readonly plan: VirtualLayoutPlan<ID> | null
  readonly phase: VirtualCollectionPhase
  scrollToID(
    id: ID,
    alignment?: VirtualScrollAlignment,
  ): VirtualizerOperationResult<VirtualPoint>
  refresh(): void
  flush(): VirtualizerOperationResult<VirtualLayoutPlan<ID>>
}

export function prepareVirtualCollection<
  Value,
  ID extends StableID,
>(
  items: readonly Value[],
  getID: VirtualCollectionIDResolver<Value, ID>,
  maxItems = 1_000_000,
): PreparedVirtualCollection<Value, ID> {
  return createVirtualCollection(items, getID, {
    maxItems,
    maxIDCodeUnits: 1_024,
  })
}

/**
 * The placeholder owns an empty canonical state. Publish the replacement
 * collection and layout together before the caller attaches a scrollport.
 */
export function useVirtualCollectionInitialization<State>(
  props: Readonly<Required<Pick<VirtualCollectionBaseProps<unknown, StableID>, 'items' | 'getId' | 'maxItems'>>>,
  defer: boolean,
  createState: (collection: PreparedVirtualCollection, items: readonly unknown[]) => State,
): {
  readonly pending: ShallowRef<boolean>
  readonly prepared: ShallowRef<PreparedVirtualCollection>
  readonly initialState: State
  readonly activeState: ShallowRef<State>
} {
  const pending = shallowRef(defer)
  const initialItems = defer ? [] : props.items
  const prepared = shallowRef(prepareVirtualCollection(initialItems, props.getId, props.maxItems))
  const initialState = createState(prepared.value, initialItems)
  const activeState: ShallowRef<State> = shallowRef(initialState)
  if (defer) onMounted(() => {
    const items = props.items
    const next = prepareVirtualCollection(items, props.getId, props.maxItems)
    const state = createState(next, items)
    prepared.value = next
    activeState.value = state
    pending.value = false
  })
  return { pending, prepared, initialState, activeState }
}

export function updatePreparedVirtualCollection<
  Value,
  ID extends StableID,
>(
  previous: PreparedVirtualCollection<Value, ID>,
  items: readonly Value[],
  getID: VirtualCollectionIDResolver<Value, ID>,
): PreparedVirtualCollection<Value, ID> {
  return replaceVirtualCollection(previous, items, getID)
}

export function constrainPreparedVirtualCollection<
  Value,
  ID extends StableID,
>(
  prepared: PreparedVirtualCollection<Value, ID>,
  maxItems: number,
): Sequence<ID> {
  return constrainVirtualCollectionDomain(prepared, maxItems)
}

/** The item-local inputs a layout adapter turns into its public item slot props. */
export interface VirtualCollectionItemInput {
  readonly value: unknown
  readonly placement: VirtualPlacement<StableID>
  readonly row: number
  readonly column: number
}

export type VirtualCollectionItemSlot<
  Props = VirtualCollectionItemSlotProps<unknown, StableID>,
> = {
  bivarianceHack(props: Props): VNodeChild
}['bivarianceHack']

/** Module-level per layout, so its identity never invalidates a mounted item. */
export type VirtualCollectionItemRenderer<
  Props = VirtualCollectionItemSlotProps<unknown, StableID>,
> = {
  bivarianceHack(
    slot: VirtualCollectionItemSlot<Props> | undefined,
    item: VirtualCollectionItemInput,
  ): VNodeChild
}['bivarianceHack']

export type VirtualCollectionCellResolver = (
  index: number,
) => { readonly row: number; readonly column: number } | undefined

// An item placed by an unobserved width fills its container instead of the guessed width.
const fluidItemWidth = Object.freeze({ width: '100%' })

const itemSizings: Readonly<Record<VirtualizerItemSize, VirtualItemStyleOptions>> = Object.freeze({
  none: Object.freeze({ width: false, height: false }),
  width: Object.freeze({ width: true, height: false }),
  height: Object.freeze({ width: false, height: true }),
  both: Object.freeze({ width: true, height: true }),
})

/**
 * One instance per rendered identity is the update boundary: a scroll frame that
 * keeps an identity's placement, value, attributes, slot, and collection leaves it
 * unpatched, and reactive reads made by its slot invalidate only that item.
 */
const VirtualCollectionItemRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualCollectionItem',
  inheritAttrs: false,
  props: {
    scope: { type: String, required: true },
    itemAs: { type: String, required: true },
    sizing: { type: Object as PropType<VirtualItemStyleOptions>, required: true },
    // Optional inputs stay as keys holding `undefined`, so no per-item spread is allocated.
    itemAttributes: {
      type: Function as PropType<VirtualCollectionItemAttributes<unknown> | undefined>,
      default: undefined,
    },
    itemRef: { type: Function as PropType<(value: unknown) => void>, required: true },
    renderItem: { type: Function as PropType<VirtualCollectionItemRenderer>, required: true },
    itemSlot: { type: Function as PropType<VirtualCollectionItemSlot | undefined>, default: undefined },
    placement: { type: Object as PropType<VirtualPlacement<StableID>>, required: true },
    value: { type: null as unknown as PropType<unknown>, required: true },
    // A replaced collection renders every identity again, because an object may have changed in place.
    source: { type: null as unknown as PropType<readonly unknown[]>, required: true },
    row: { type: Number, default: 0 },
    column: { type: Number, default: 0 },
    fluid: { type: Boolean, default: false },
  },
  setup(props) {
    return (): VNodeChild => {
      const placement = props.placement
      const attributes = props.itemAttributes?.(props.value, placement.index) ?? {}
      return h(props.itemAs, {
        ...attributes,
        ref: props.itemRef,
        style: [attributes['style'], virtualItemStyle(placement, props.sizing), props.fluid ? fluidItemWidth : undefined],
        'data-scope': props.scope,
        'data-virtual-layout': props.scope,
        'data-part': 'item',
        'data-index': placement.index,
        'data-visible': placement.visible ? '' : undefined,
      }, props.renderItem(props.itemSlot, props) as VNodeArrayChildren)
    }
  },
})

const VirtualCollectionProjectionRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualCollectionProjection',
  inheritAttrs: false,
  props: {
    scope: { type: String, required: true },
    placements: {
      type: Array as unknown as PropType<readonly VirtualPlacement<StableID>[]>,
      required: true,
    },
    prepared: {
      type: Object as PropType<PreparedVirtualCollection<unknown, StableID>>,
      required: true,
    },
    items: {
      type: Array as unknown as PropType<readonly unknown[]>,
      required: true,
    },
    itemAs: { type: String, required: true },
    itemAttributes: {
      type: Function as PropType<VirtualCollectionItemAttributes<unknown>>,
      default: undefined,
    },
    size: { type: String as PropType<VirtualizerItemSize>, required: true },
    renderItem: { type: Function as PropType<VirtualCollectionItemRenderer>, required: true },
    itemSlot: { type: Function as PropType<VirtualCollectionItemSlot>, default: undefined },
    cell: { type: Function as PropType<VirtualCollectionCellResolver>, default: undefined },
  },
  setup(props) {
    const surface = useVirtualizerSurfaceRegistration('VirtualCollectionProjection')
    const refs = new Map<StableID, (value: unknown) => void>()
    // Each plan allocates fresh placements; the previous frame's equal placement
    // keeps its identity so an unchanged item's props compare equal.
    let retained = new Map<StableID, VirtualPlacement<StableID>>()
    let spare = new Map<StableID, VirtualPlacement<StableID>>()

    const itemRef = (id: StableID): ((value: unknown) => void) => {
      const existing = refs.get(id)
      if (existing !== undefined) return existing
      let mounted: HTMLElement | null = null
      let unregister: (() => void) | undefined
      const callback = (value: unknown): void => {
        const element = asHTMLElement(value)
        if (element !== null && mounted === element) return
        unregister?.()
        unregister = undefined
        mounted = element
        if (element === null) {
          if (refs.get(id) === callback) refs.delete(id)
          return
        }
        unregister = surface.registerItem(element, id)
      }
      refs.set(id, callback)
      return callback
    }

    onBeforeUnmount(() => {
      for (const callback of refs.values()) callback(null)
      refs.clear()
      retained.clear()
      spare.clear()
    })

    return (): VNodeArrayChildren => {
      const sizing = itemSizings[props.size]
      const fluid = sizing.width === true && surface.fluidWidth()
      const { cell, items, prepared } = props
      const children: VNodeArrayChildren = []
      const next = spare
      for (const current of props.placements) {
        const index = current.index
        const id = current.id
        if (index >= items.length || prepared.domain.at(index) !== id) continue
        const previous = retained.get(id)
        const placement = previous !== undefined && samePlacement(previous, current) ? previous : current
        next.set(id, placement)
        const region = cell?.(index)
        children.push(h(VirtualCollectionItemRuntime, {
          key: id,
          scope: props.scope,
          itemAs: props.itemAs,
          sizing,
          itemAttributes: props.itemAttributes,
          itemRef: itemRef(id),
          renderItem: props.renderItem,
          itemSlot: props.itemSlot,
          placement,
          value: items[index],
          source: items,
          row: region?.row ?? 0,
          column: region?.column ?? 0,
          fluid,
        }))
      }
      retained.clear()
      spare = retained
      retained = next
      return children
    }
  },
})

function samePlacement(
  left: VirtualPlacement<StableID>,
  right: VirtualPlacement<StableID>,
): boolean {
  if (left.index !== right.index || left.visible !== right.visible) return false
  const a = left.rect
  const b = right.rect
  if (a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height) return false
  // Layout-specific fields such as a masonry lane or a spatial z-index.
  let keys = 0
  for (const key in right) {
    keys += 1
    if (key !== 'rect' && !Object.is(
      (left as unknown as Record<string, unknown>)[key],
      (right as unknown as Record<string, unknown>)[key],
    )) return false
  }
  for (const _key in left) keys -= 1
  return keys === 0
}

const VirtualCollectionBootstrapProjectionRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualCollectionBootstrapProjection',
  inheritAttrs: false,
  props: {
    scope: { type: String, required: true },
    prepared: {
      type: Object as PropType<PreparedVirtualCollection<unknown, StableID>>,
      required: true,
    },
    items: {
      type: Array as unknown as PropType<readonly unknown[]>,
      required: true,
    },
    count: { type: Number, required: true },
    width: { type: Number, required: true },
    itemAs: { type: String, required: true },
    itemAttributes: {
      type: Function as PropType<VirtualCollectionItemAttributes<unknown>>,
      default: undefined,
    },
    itemRef: {
      type: Function as PropType<(index: number, value: unknown) => void>,
      required: true,
    },
    background: Boolean,
  },
  slots: Object as SlotsType<{
    default: (props: VirtualCollectionItemSlotProps<unknown, StableID>) => VNodeArrayChildren
  }>,
  setup(props, { slots }) {
    const refs = new Map<number, (value: unknown) => void>()
    const bootstrapRef = (index: number): ((value: unknown) => void) => {
      const existing = refs.get(index)
      if (existing !== undefined) return existing
      const callback = (value: unknown): void => {
        props.itemRef(index, value)
        if (value === null && refs.get(index) === callback) refs.delete(index)
      }
      refs.set(index, callback)
      return callback
    }
    onBeforeUnmount(() => refs.clear())

    return (): VNodeArrayChildren => {
      const children: VNodeArrayChildren = []
      const count = Math.min(props.count, props.prepared.domain.size)
      for (let index = 0; index < count; index += 1) {
        const id = props.prepared.domain.at(index)!
        const value = props.items[index]
        const attributes = props.itemAttributes?.(value, index) ?? {}
        const placement = Object.freeze({
          id,
          index,
          rect: Object.freeze({
            x: index * props.width,
            y: 0,
            width: props.width,
            height: 0,
          }),
          visible: true,
        })
        children.push(h(props.itemAs, {
          ...attributes,
          key: id,
          ref: bootstrapRef(index),
          style: [attributes['style'], { width: `${props.width}px` }, props.background ? {
            position: 'absolute', left: 0, top: 0, visibility: 'hidden', opacity: 0, pointerEvents: 'none',
          } : undefined],
          ...(props.background ? { 'aria-hidden': 'true', inert: true } : {}),
          'data-scope': props.scope,
          'data-virtual-layout': props.scope,
          'data-part': 'item',
          'data-index': index,
          'data-bootstrap': '',
        }, slots['default']?.({
          value,
          id,
          index,
          placement,
        })))
      }
      return children
    }
  },
})

export function renderHighLevelItems(
  scope: string,
  placements: readonly VirtualPlacement<StableID>[],
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  itemAs: string,
  itemAttributes: VirtualCollectionItemAttributes<unknown> | undefined,
  size: VirtualizerItemSize,
  renderItem: VirtualCollectionItemRenderer,
  itemSlot: VirtualCollectionItemSlot | undefined,
  empty: (() => VNodeChild) | undefined,
  cell?: VirtualCollectionCellResolver,
): VNodeArrayChildren {
  if (prepared.domain.size === 0) {
    const child = empty?.()
    return child === undefined || child === null ? [] : [child]
  }
  return [h(VirtualCollectionProjectionRuntime, {
    scope,
    placements,
    prepared,
    items,
    itemAs,
    ...(itemAttributes === undefined ? {} : { itemAttributes }),
    size,
    renderItem,
    ...(itemSlot === undefined ? {} : { itemSlot }),
    ...(cell === undefined ? {} : { cell }),
  })]
}

export function renderCollectionBootstrapItems(
  scope: string,
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  count: number,
  width: number,
  itemAs: string,
  itemAttributes: VirtualCollectionItemAttributes<unknown> | undefined,
  render: (
    value: unknown,
    id: StableID,
    index: number,
    placement: VirtualPlacement<StableID>,
  ) => VNodeChild,
  itemRef: (index: number, value: unknown) => void,
  background = false,
): VNodeArrayChildren {
  return [h(VirtualCollectionBootstrapProjectionRuntime, {
    scope,
    prepared,
    items,
    count,
    width,
    itemAs,
    ...(itemAttributes === undefined ? {} : { itemAttributes }),
    itemRef,
    background,
  }, {
    default: ({ value, id, index, placement }: VirtualCollectionItemSlotProps<unknown, StableID>) =>
      render(value, id, index, placement),
  })]
}

export function createVirtualCollectionExpose<State>(
  root: ShallowRef<VirtualizerRootExpose | undefined>,
  initialState: State,
  phase: () => VirtualCollectionPhase,
  available: (() => boolean) | undefined = undefined,
): VirtualCollectionExpose<State, StableID> {
  const emptyScrollport = shallowRef<VirtualScrollport | null>(null)
  const emptySurface = shallowRef<HTMLElement | null>(null)
  return shallowReactive({
    get scrollport() { return root.value?.scrollport ?? emptyScrollport },
    get surface() { return root.value?.surface ?? emptySurface },
    get state() { return (root.value?.state as State | undefined) ?? initialState },
    get plan() { return available?.() === false ? null : root.value?.plan ?? null },
    get phase() { return phase() },
    scrollToID: (id: StableID, alignment?: VirtualScrollAlignment) =>
      (available?.() === false ? undefined : root.value?.scrollTo(id, alignment)) ?? virtualizerNotConnected(),
    refresh: () => root.value?.refresh(),
    flush: () => (available?.() === false ? undefined : root.value?.flush()) ?? virtualizerNotConnected(),
  })
}

export function nearlyEqual(left: number, right: number): boolean {
  return Math.abs(left - right) < 0.01
}
