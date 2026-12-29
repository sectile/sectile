import { defineComponent, h, shallowRef, watch, type AllowedComponentProps, type ComponentCustomProps, type PropType, type ShallowUnwrapRef, type SlotsType, type VNodeChild, type VNodeProps } from 'vue'
import type { StableID } from '@sectile/core'
import type { VirtualCollectionPartAttributes } from './virtual-collection.js'
import { getVirtualCollectionItemID, type VirtualCollectionItemID } from '@sectile/virtual/collection'
import { createSpatialLayout, spatialLayoutStrategy, type SpatialItem, type SpatialLayoutState, type SpatialMeasurement, type SpatialMutation, type SpatialPlacement } from '@sectile/virtual/spatial-layout'
import { readLayoutSize, type VirtualInsets, type VirtualLayoutPlan, type VirtualLayoutStrategy, type VirtualMeasurementResolver, type VirtualRect, type VirtualizerErrorHandler } from '@sectile/dom/virtual'
import { VirtualizerFooter, VirtualizerHeader, VirtualizerRoot, VirtualizerSurface, type VirtualizerRootExpose, type VirtualizerRootSlotProps } from './virtual-core.runtime.js'
import { createVirtualCollectionExpose, renderHighLevelItems, updatePreparedVirtualCollection, useVirtualCollectionInitialization, virtualCollectionRootStyle, type PreparedVirtualCollection, type VirtualCollectionBaseProps, type VirtualCollectionIDRequirement, type VirtualCollectionIDResolver, type VirtualCollectionItemAttributes, type VirtualCollectionItemRenderer, type VirtualCollectionItemSlotProps } from './virtual-collection.js'

export type VirtualSpatialRectResolver<Value> = {
  bivarianceHack(value: Value, index: number): VirtualRect
}['bivarianceHack']
export type VirtualSpatialZIndexResolver<Value> = number | {
  bivarianceHack(value: Value, index: number): number
}['bivarianceHack']
export type VirtualSpatialSizeOwnership = 'declared' | 'mounted'

export interface VirtualSpatialProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionBaseProps<Value, ID> {
  /** Where an item stands and how large it is. Defaults to its own `x`, `y`, `width` and `height`, and is required for other items. */
  readonly getRect?: VirtualSpatialRectResolver<Value>
  readonly getZIndex?: VirtualSpatialZIndexResolver<Value>
  /** Who decides the size of an item: `declared` takes that of its rectangle, `mounted` measures the element. Default `declared`. */
  readonly sizeOwnership?: VirtualSpatialSizeOwnership
  /** Initialize after mount when no initial viewport is supplied. */
  readonly deferInitialLayout?: boolean
}

export type VirtualSpatialPublicProps<Value = unknown, ID extends StableID = StableID> =
  VirtualSpatialProps<Value, ID>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly onStateChange?: (state: SpatialLayoutState<ID>) => unknown
    readonly onPlanChange?: (plan: VirtualLayoutPlan<ID>) => unknown
    readonly onError?: VirtualizerErrorHandler
  }

/** Asks for `getId` and `getRect` when the items do not have an ID or a rectangle by themselves. */
export type VirtualSpatialItemRequirement<Value, ID extends StableID = StableID> = VirtualCollectionIDRequirement<Value, ID>
  & ([Value] extends [VirtualRect] ? unknown : { readonly getRect: VirtualSpatialRectResolver<Value> })

export interface VirtualSpatialSlotProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionItemSlotProps<Value, ID> {
  readonly placement: SpatialPlacement<ID>
  readonly zIndex: number
}

export interface VirtualSpatialComponent {
  new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(
    props: VirtualSpatialPublicProps<Value, ID> & VirtualSpatialItemRequirement<Value, ID>,
  ): {
    $props: VirtualSpatialPublicProps<Value, ID> & VirtualSpatialItemRequirement<Value, ID>
    $slots: {
      header?: () => VNodeChild
      item?: (props: VirtualSpatialSlotProps<Value, ID>) => VNodeChild
      empty?: () => VNodeChild
      footer?: () => VNodeChild
    }
  } & ShallowUnwrapRef<import('./virtual-collection.js').VirtualCollectionExpose<SpatialLayoutState<ID>, ID>>
}

const renderVirtualSpatialItem: VirtualCollectionItemRenderer<VirtualSpatialSlotProps> = (slot, { value, placement }) => {
  const spatialPlacement = placement as SpatialPlacement<StableID>
  return slot?.({ value, id: placement.id, index: placement.index, placement: spatialPlacement, zIndex: spatialPlacement.zIndex })
}

/** An item that says where it stands is its own rectangle; the layout checks it and takes only the four numbers. */
const readItemRect: VirtualSpatialRectResolver<unknown> = (item) => item as VirtualRect

const VirtualSpatialRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualSpatial',
  inheritAttrs: false,
  props: {
    items: { type: Array as unknown as PropType<readonly unknown[]>, required: true },
    getId: { type: Function as PropType<VirtualCollectionIDResolver<unknown, StableID>>, default: getVirtualCollectionItemID },
    getRect: { type: Function as PropType<VirtualSpatialRectResolver<unknown>>, default: readItemRect },
    getZIndex: { type: [Number, Function] as PropType<VirtualSpatialZIndexResolver<unknown>>, default: 0 },
    sizeOwnership: { type: String as PropType<VirtualSpatialSizeOwnership>, default: 'declared' },
    overscan: { type: [Number, Object] as PropType<number | Partial<VirtualInsets>>, default: 240 },
    viewportInsets: { type: [Number, Object] as PropType<number | Partial<VirtualInsets>>, default: undefined },
    maxItems: { type: Number, default: 1_000_000 },
    initialViewport: { type: Object as PropType<VirtualRect>, default: undefined },
    deferInitialLayout: { type: Boolean, default: false },
    as: { type: String, default: 'div' },
    contentAs: { type: String, default: 'div' },
    itemAs: { type: String, default: 'div' },
    itemAttributes: { type: Function as PropType<VirtualCollectionItemAttributes<unknown>>, default: undefined },
    partAttributes: { type: Object as PropType<VirtualCollectionPartAttributes>, default: undefined },
  },
  emits: {
    stateChange: (_state: SpatialLayoutState<StableID>): boolean => true,
    planChange: (_plan: VirtualLayoutPlan<StableID>): boolean => true,
    error: (_error: Parameters<VirtualizerErrorHandler>[0]): boolean => true,
  },
  slots: Object as SlotsType<{
    header: () => VNodeChild
    item: (props: VirtualSpatialSlotProps<unknown>) => VNodeChild
    empty: () => VNodeChild
    footer: () => VNodeChild
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    const initialViewport = props.initialViewport === undefined
      ? undefined
      : Object.freeze({ ...props.initialViewport })
    const sizeOwnership = props.sizeOwnership
    const { pending, prepared, initialState, activeState } = useVirtualCollectionInitialization(
      props,
      props.deferInitialLayout && initialViewport === undefined,
      (collection, items) => createVirtualSpatialState(collection, items, props),
    )
    const root = shallowRef<VirtualizerRootExpose>()
    const measure = sizeOwnership === 'mounted'
      ? (({ element, entry, placement, state }) => {
          const bounds = readLayoutSize(element, entry)
          if (bounds.width <= 0 || bounds.height <= 0) return null
          const current = (state as SpatialLayoutState<StableID>).items.at(placement.index)
          if (current === undefined) return null
          if (
            current.rect.width === bounds.width
            && current.rect.height === bounds.height
          ) return null
          return Object.freeze({
            id: placement.id,
            rect: Object.freeze({
              x: current.rect.x,
              y: current.rect.y,
              width: bounds.width,
              height: bounds.height,
            }),
          })
        }) satisfies VirtualMeasurementResolver<SpatialLayoutState<StableID>, StableID, SpatialMeasurement<StableID>>
      : undefined

    watch(
      () => [props.items, props.getId, props.getRect, props.getZIndex] as const,
      (current, previous) => {
        if (pending.value) return
        const exposed = root.value
        if (exposed === undefined) return
        const next = updatePreparedVirtualCollection(prepared.value, props.items, props.getId)
        const state = exposed.state as SpatialLayoutState<StableID>
        const mutation = current[2] !== previous[2] || current[3] !== previous[3]
          ? Object.freeze({
              type: 'replace',
              items: preserveMountedSpatialSizes(
                createSpatialItems(next, props.items, props),
                state,
                sizeOwnership,
              ),
            }) satisfies SpatialMutation<StableID>
          : spatialPatch(next, props.items, props, state, sizeOwnership)
        if (mutation === null || exposed.mutate(mutation).ok) prepared.value = next
      },
      { flush: 'post' },
    )

    let sizeOwnershipWarningShown = false
    watch(
      () => props.sizeOwnership,
      (value) => {
        if (sizeOwnershipWarningShown || value === sizeOwnership) return
        sizeOwnershipWarningShown = true
        console.warn(
          '[Sectile] Remount VirtualSpatial to change sizeOwnership.',
        )
      },
      { flush: 'sync' },
    )

    const phase = () => (pending.value ? props.items.length : prepared.value.domain.size) === 0
      ? 'empty' as const
      : pending.value ? 'bootstrap' as const : 'ready' as const
    expose(createVirtualCollectionExpose(root, initialState, phase))

    return (): VNodeChild => h(VirtualizerRoot, {
      ...attrs,
      style: virtualCollectionRootStyle(attrs),
      ref: root,
      defaultState: activeState.value,
      ...(pending.value ? { scrollport: null } : {}),
      strategy: spatialLayoutStrategy as unknown as VirtualLayoutStrategy<object, StableID, unknown, unknown>,
      overscan: props.overscan,
      ...(props.viewportInsets === undefined ? {} : { viewportInsets: props.viewportInsets }),
      ...(initialViewport === undefined ? {} : { initialViewport }),
      ...(measure === undefined ? {} : {
        measure: measure as unknown as VirtualMeasurementResolver<object, StableID, unknown>,
      }),
      as: props.as,
      'data-virtual-layout': 'virtual-spatial',
      'data-phase': phase(),
      onStateChange: (state: object) => emit('stateChange', state as SpatialLayoutState<StableID>),
      onPlanChange: (plan: VirtualLayoutPlan<StableID>) => emit('planChange', plan),
      onError: (error: Parameters<VirtualizerErrorHandler>[0]) => emit('error', error),
    }, {
      default: ({ placements }: VirtualizerRootSlotProps) => [
        slots['header'] === undefined
          ? null
          : h(VirtualizerHeader, props.partAttributes?.header ?? {}, { default: () => slots['header']?.() }),
        h(VirtualizerSurface, { ...props.partAttributes?.surface, as: props.contentAs }, {
          default: () => {
            if (pending.value) return props.items.length === 0 ? slots['empty']?.() : undefined
            return renderHighLevelItems(
              'virtual-spatial',
              placements,
              prepared.value,
              props.items,
              props.itemAs,
              props.itemAttributes,
              sizeOwnership === 'mounted' ? 'none' : 'both',
              renderVirtualSpatialItem,
              slots['item'],
              slots['empty'],
            )
          },
        }),
        slots['footer'] === undefined
          ? null
          : h(VirtualizerFooter, props.partAttributes?.footer ?? {}, { default: () => slots['footer']?.() }),
      ],
    })
  },
})

export const VirtualSpatial = VirtualSpatialRuntime as unknown as VirtualSpatialComponent


function createVirtualSpatialState(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    getRect: VirtualSpatialRectResolver<unknown>
    getZIndex: VirtualSpatialZIndexResolver<unknown>
    maxItems: number
  }>,
): SpatialLayoutState<StableID> {
  return createSpatialLayout(createSpatialItems(prepared, items, props), {
    maxItems: props.maxItems,
    domain: prepared.domain,
  })
}


function createSpatialItems(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    getRect: VirtualSpatialRectResolver<unknown>
    getZIndex: VirtualSpatialZIndexResolver<unknown>
  }>,
): readonly SpatialItem<StableID>[] {
  return createSpatialItemsRange(prepared, items, props, 0, prepared.domain.size)
}

function createSpatialItemsRange(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    getRect: VirtualSpatialRectResolver<unknown>
    getZIndex: VirtualSpatialZIndexResolver<unknown>
  }>,
  start: number,
  count: number,
): readonly SpatialItem<StableID>[] {
  const spatialItems = Array<SpatialItem<StableID>>(count)
  for (let localIndex = 0; localIndex < count; localIndex += 1) {
    const index = start + localIndex
    spatialItems[localIndex] = {
      id: prepared.domain.at(index)!,
      rect: props.getRect(items[index], index),
      zIndex: typeof props.getZIndex === 'number'
        ? props.getZIndex
        : props.getZIndex(items[index], index),
    }
  }
  return spatialItems
}

/**
 * Replaces the items from the first change to the last item that is placed otherwise than before; null without a
 * change. The resolvers are given the index of an item, so a change of the count asks them again for every item after
 * it: O(items from the first change), with a patch of only the part that differs.
 */
function spatialPatch(
  next: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    getRect: VirtualSpatialRectResolver<unknown>
    getZIndex: VirtualSpatialZIndexResolver<unknown>
  }>,
  state: SpatialLayoutState<StableID>,
  sizeOwnership: VirtualSpatialSizeOwnership,
): SpatialMutation<StableID> | null {
  const { change, valueChange, domain } = next
  if (change === null && valueChange === null) return null
  const index = Math.min(change?.index ?? Infinity, valueChange?.index ?? Infinity)
  const changedEnd = Math.max(
    change === null ? 0 : change.index + change.inserted.length,
    valueChange === null ? 0 : valueChange.index + valueChange.count,
  )
  const shifted = change !== null && change.deleteCount !== change.inserted.length
  const resolved = preserveMountedSpatialSizes(
    createSpatialItemsRange(next, items, props, index, (shifted ? domain.size : changedEnd) - index),
    state,
    sizeOwnership,
  )
  let end = index + resolved.length
  while (end > changedEnd && sameSpatialItem(resolved[end - index - 1]!, state)) end -= 1
  return Object.freeze({
    type: 'patch',
    patch: Object.freeze({
      type: 'splice',
      index,
      deleteCount: state.domain.size - domain.size + end - index,
      inserted: Object.freeze(domain.ids.slice(index, end)),
    }),
    inserted: resolved.slice(0, end - index),
  })
}

function sameSpatialItem(item: SpatialItem<StableID>, state: SpatialLayoutState<StableID>): boolean {
  const index = state.domain.indexOf(item.id)
  const previous = index === null ? undefined : state.items.at(index)
  return previous !== undefined
    && (previous.zIndex ?? 0) === (item.zIndex ?? 0)
    && previous.rect.x === item.rect.x
    && previous.rect.y === item.rect.y
    && previous.rect.width === item.rect.width
    && previous.rect.height === item.rect.height
}

function preserveMountedSpatialSizes(
  items: readonly SpatialItem<StableID>[],
  state: SpatialLayoutState<StableID>,
  sizeOwnership: VirtualSpatialSizeOwnership,
): readonly SpatialItem<StableID>[] {
  if (sizeOwnership !== 'mounted') return items
  return items.map((item) => {
    const previousIndex = state.domain.indexOf(item.id)
    const previous = previousIndex === null ? undefined : state.items.at(previousIndex)
    return previous === undefined
      ? item
      : {
          ...item,
          rect: {
            ...item.rect,
            width: previous.rect.width,
            height: previous.rect.height,
          },
        }
  })
}
