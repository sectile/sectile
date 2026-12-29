import { defineComponent, h, nextTick, shallowRef, watch, type AllowedComponentProps, type ComponentCustomProps, type PropType, type ShallowUnwrapRef, type SlotsType, type VNodeChild, type VNodeProps } from 'vue'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import type { VirtualCollectionPartAttributes } from './virtual-collection.js'
import {
  createExactVirtualExtent,
  createVirtualExtent,
  getVirtualCollectionItemID,
  reconcileVirtualCollectionExtents,
  reconcileVirtualCollectionValueExtents,
  resolveVirtualLaneGeometry,
  virtualSizePolicyRequiresMeasurement,
  type VirtualCollectionItemID,
  type VirtualLaneGeometry,
  type VirtualLanePolicy,
  type VirtualSizePolicy,
} from '@sectile/virtual/collection'
import { createExtentIndex, createUniformExtentIndex, type ExtentIndex } from '@sectile/virtual/extent-index'
import { createMasonryLayout, masonryLayoutStrategy, type MasonryLayoutState, type MasonryMeasurement, type MasonryMeasurementPolicy, type MasonryMutation, type MasonryPlacement, type MasonryPlacementPolicy } from '@sectile/virtual/masonry-layout'
import { createAxisMeasurementResolver, readLayoutSize, type VirtualInsets, type VirtualLayoutPlan, type VirtualLayoutMutation, type VirtualLayoutStrategy, type VirtualMeasurementResolver, type VirtualRect, type VirtualizerErrorHandler } from '@sectile/dom/virtual'
import { virtualizerNotConnected, VirtualizerFooter, VirtualizerHeader, VirtualizerRoot, VirtualizerSurface, type VirtualizerOperationResult, type VirtualizerRootExpose, type VirtualizerRootSlotProps } from './virtual-core.runtime.js'
import { constrainPreparedVirtualCollection, createVirtualCollectionExpose, nearlyEqual, prepareVirtualCollection, renderCollectionBootstrapItems, renderHighLevelItems, updatePreparedVirtualCollection, useVirtualCollectionBootstrap, useVirtualCollectionSizing, virtualCollectionRootStyle, type PreparedVirtualCollection, type VirtualCollectionBaseProps, type VirtualCollectionIDRequirement, type VirtualCollectionIDResolver, type VirtualCollectionItemAttributes, type VirtualCollectionItemRenderer, type VirtualCollectionItemSlotProps } from './virtual-collection.js'

export interface VirtualMasonryProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionBaseProps<Value, ID> {
  readonly sizePolicy: VirtualSizePolicy<Value>
  readonly lanePolicy: VirtualLanePolicy
  readonly itemGap?: number
  readonly placementPolicy?: MasonryPlacementPolicy
  readonly measurementPolicy?: MasonryMeasurementPolicy
}

export type VirtualMasonryPublicProps<Value = unknown, ID extends StableID = StableID> =
  VirtualMasonryProps<Value, ID>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly onStateChange?: (state: MasonryLayoutState<ID>) => unknown
    readonly onPlanChange?: (plan: VirtualLayoutPlan<ID>) => unknown
    readonly onError?: VirtualizerErrorHandler
  }

export interface VirtualMasonrySlotProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionItemSlotProps<Value, ID> {
  readonly placement: MasonryPlacement<ID>
  readonly lane: number
}

export interface VirtualMasonryComponent {
  new <Value = unknown, ID extends StableID = VirtualCollectionItemID<Value>>(
    props: VirtualMasonryPublicProps<Value, ID> & VirtualCollectionIDRequirement<Value, ID>,
  ): {
    $props: VirtualMasonryPublicProps<Value, ID> & VirtualCollectionIDRequirement<Value, ID>
    $slots: {
      header?: () => VNodeChild
      item?: (props: VirtualMasonrySlotProps<Value, ID>) => VNodeChild
      empty?: () => VNodeChild
      footer?: () => VNodeChild
    }
    repack(): VirtualizerOperationResult<VirtualLayoutMutation<MasonryLayoutState<ID>>>
  } & ShallowUnwrapRef<import('./virtual-collection.js').VirtualCollectionExpose<MasonryLayoutState<ID>, ID>>
}

const renderVirtualMasonryItem: VirtualCollectionItemRenderer<VirtualMasonrySlotProps> = (slot, { value, placement }) => {
  const masonryPlacement = placement as MasonryPlacement<StableID>
  return slot?.({ value, id: placement.id, index: placement.index, placement: masonryPlacement, lane: masonryPlacement.lane })
}

const VirtualMasonryRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualMasonry',
  inheritAttrs: false,
  props: {
    items: { type: Array as unknown as PropType<readonly unknown[]>, required: true },
    getId: { type: Function as PropType<VirtualCollectionIDResolver<unknown, StableID>>, default: getVirtualCollectionItemID },
    sizePolicy: { type: Object as PropType<VirtualSizePolicy<unknown>>, required: true },
    lanePolicy: { type: Object as PropType<VirtualLanePolicy>, required: true },
    itemGap: { type: Number, default: 0 },
    placementPolicy: { type: String as PropType<MasonryPlacementPolicy>, default: 'shortest' },
    measurementPolicy: { type: String as PropType<MasonryMeasurementPolicy>, default: 'preserve-lanes' },
    overscan: { type: [Number, Object] as PropType<number | Partial<VirtualInsets>>, default: 240 },
    viewportInsets: { type: [Number, Object] as PropType<number | Partial<VirtualInsets>>, default: undefined },
    maxItems: { type: Number, default: 1_000_000 },
    initialViewport: { type: Object as PropType<VirtualRect>, default: undefined },
    as: { type: String, default: 'div' },
    contentAs: { type: String, default: 'div' },
    itemAs: { type: String, default: 'div' },
    itemAttributes: { type: Function as PropType<VirtualCollectionItemAttributes<unknown>>, default: undefined },
    partAttributes: { type: Object as PropType<VirtualCollectionPartAttributes>, default: undefined },
  },
  emits: {
    stateChange: (_state: MasonryLayoutState<StableID>): boolean => true,
    planChange: (_plan: VirtualLayoutPlan<StableID>): boolean => true,
    error: (_error: Parameters<VirtualizerErrorHandler>[0]): boolean => true,
  },
  slots: Object as SlotsType<{
    header: () => VNodeChild
    item: (props: VirtualMasonrySlotProps<unknown>) => VNodeChild
    empty: () => VNodeChild
    footer: () => VNodeChild
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    const measurementPolicy = props.measurementPolicy
    let policyWarningShown = false
    watch(() => props.measurementPolicy, (value) => {
      if (policyWarningShown || value === measurementPolicy) return
      policyWarningShown = true
      console.warn('[Sectile] Remount VirtualMasonry to change measurementPolicy.')
    }, { flush: 'sync' })
    const initialViewport = props.initialViewport === undefined
      ? undefined
      : Object.freeze({ ...props.initialViewport })
    const initialGeometry = resolveVirtualLaneGeometry(
      initialViewport?.width ?? 0,
      props.lanePolicy,
    )
    const waitingForGeometry = shallowRef(initialGeometry.extent === 0)
    const prepared = shallowRef(prepareVirtualCollection(
      waitingForGeometry.value ? [] : props.items,
      props.getId,
      props.maxItems,
    ))
    const initialState = waitingForGeometry.value
      ? createVirtualMasonryState(prepared.value, [], props, measurementPolicy, { count: 1, extent: 1, gap: 0 }, 0)
      : virtualSizePolicyRequiresMeasurement(props.sizePolicy)
      ? createVirtualMasonryState(
          prepareVirtualCollection([], props.getId, props.maxItems),
          [],
          props,
          measurementPolicy,
          initialGeometry,
          0,
        )
      : createVirtualMasonryState(prepared.value, props.items, props, measurementPolicy, initialGeometry)
    const activeState = shallowRef(initialState)
    // An empty canonical state lets the existing host measure its viewport.
    // Its synthetic lane is never projected into the waiting surface.
    const strategy = waitingForGeometry.value
      ? {
          ...masonryLayoutStrategy,
          tryQuery: ((state, input) => {
            const result = masonryLayoutStrategy.tryQuery(state, input)
            return state !== initialState || !result.ok ? result : {
              ok: true,
              value: Object.freeze({ ...result.value, contentSize: Object.freeze({ width: 0, height: 0 }) }),
            }
          }) satisfies typeof masonryLayoutStrategy.tryQuery,
        }
      : masonryLayoutStrategy
    const root = shallowRef<VirtualizerRootExpose>()
    const viewportWidth = shallowRef(initialViewport?.width ?? 0)
    const hasItems = (): boolean => prepared.value.domain.size > 0
    const laneGeometry = (): VirtualLaneGeometry => resolveVirtualLaneGeometry(viewportWidth.value, props.lanePolicy)
    const { request, policy, automaticEstimate, sampling, publish, syncPolicy, retryPolicy, finishSample } = useVirtualCollectionSizing(
      () => props.sizePolicy, root, (error) => emit('error', error), (sizePolicy, estimate) => {
        const state = root.value?.state as MasonryLayoutState<StableID> | undefined
        if (waitingForGeometry.value || state === undefined) return
        const sizing = { ...props, sizePolicy }
        if (isBootstrapping()) {
          const next = createVirtualMasonryState(prepared.value, props.items, sizing, measurementPolicy, laneGeometry(), estimate)
          return { mutation: { type: 'replace-extents', extents: state.extents } satisfies MasonryMutation<StableID>,
            initialize: () => { activeState.value = next } }
        }
        const previous = policy.value.kind !== 'fixed' && sizePolicy.kind === 'estimated' ? state.extents : undefined
        const extents = createCollectionExtents(prepared.value, props.items, sizing, estimate, previous)
        return { mutation: { type: 'replace-extents', extents } satisfies MasonryMutation<StableID> }
      },
    )
    const isBootstrapping = (): boolean => !waitingForGeometry.value
      && virtualSizePolicyRequiresMeasurement(policy.value)
      && automaticEstimate.value === undefined && hasItems()
    const { itemRef: bootstrapItemRef, schedule: scheduleBootstrap } = useVirtualCollectionBootstrap(
      () => !waitingForGeometry.value && hasItems() && (isBootstrapping() || sampling.value),
      (elements) => {
        const geometry = laneGeometry()
        if (geometry.extent === 0) return
        const count = Math.min(geometry.count, prepared.value.domain.size)
        let total = 0
        for (let index = 0; index < count; index += 1) {
          const element = elements.get(index)
          const height = element === undefined ? 0 : readLayoutSize(element).height
          if (!Number.isFinite(height) || height <= 0) return
          total += height
        }
        const estimate = total / count
        if (sampling.value) finishSample(estimate)
        else {
          automaticEstimate.value = estimate
          activeState.value = createVirtualMasonryState(prepared.value, props.items,
            { ...props, sizePolicy: policy.value }, measurementPolicy, geometry, estimate)
        }
      },
    )
    const measure = createAxisMeasurementResolver<MasonryLayoutState<StableID>, StableID>('vertical')

    watch(
      () => [props.items, props.getId] as const,
      () => {
        if (waitingForGeometry.value) return
        if (
          virtualSizePolicyRequiresMeasurement(policy.value)
          && automaticEstimate.value === undefined
        ) {
          prepared.value = updatePreparedVirtualCollection(
            prepared.value,
            props.items,
            props.getId,
          )
          scheduleBootstrap()
          return
        }
        const exposed = root.value
        if (exposed === undefined) return
        const next = updatePreparedVirtualCollection(
          prepared.value,
          props.items,
          props.getId,
        )
        let state = exposed.state as MasonryLayoutState<StableID>
        const patch = reconcileVirtualCollectionExtents(
          state,
          next,
          policy.value,
          automaticEstimate.value,
        )
        if (patch !== null) {
          const result = exposed.mutate(Object.freeze({
            type: 'items',
            ...patch,
          }) satisfies MasonryMutation<StableID>)
          if (!result.ok) return
          state = result.value.state as MasonryLayoutState<StableID>
        }
        const valueUpdates = reconcileVirtualCollectionValueExtents(
          state,
          next,
          policy.value,
          automaticEstimate.value,
        )
        if (valueUpdates.length > 0) {
          const result = exposed.measure(valueUpdates as readonly MasonryMeasurement[])
          if (!result.ok) return
        }
        prepared.value = next
      },
      { flush: 'post' },
    )
    watch(
      () => [
        props.lanePolicy,
        props.itemGap,
        props.placementPolicy,
        viewportWidth.value,
      ] as const,
      () => {
        const geometry = resolveVirtualLaneGeometry(
          viewportWidth.value,
          props.lanePolicy,
        )
        if (geometry.extent === 0) return
        if (waitingForGeometry.value) {
          const next = prepareVirtualCollection(props.items, props.getId, props.maxItems)
          const sizing = { ...props, sizePolicy: policy.value }
          const nextState = virtualSizePolicyRequiresMeasurement(policy.value)
            ? createVirtualMasonryState(prepared.value, [], sizing, measurementPolicy, geometry, 0)
            : createVirtualMasonryState(next, props.items, sizing, measurementPolicy, geometry)
          prepared.value = next
          activeState.value = nextState
          waitingForGeometry.value = false
          scheduleBootstrap()
          return
        }
        const exposed = root.value
        if (exposed === undefined) return
        scheduleBootstrap()
        const state = exposed.state as MasonryLayoutState<StableID>
        const widthChanged = !nearlyEqual(state.laneExtent, geometry.extent)
        if (
          state.laneCount === geometry.count
          && !widthChanged
          && state.laneGap === geometry.gap
          && state.itemGap === props.itemGap
          && state.placementPolicy === props.placementPolicy
        ) return
        const invalidateMeasurements = policy.value.kind !== 'fixed' && widthChanged
        const result = exposed.mutate(Object.freeze({
          type: 'geometry',
          laneCount: geometry.count,
          laneExtent: geometry.extent,
          laneGap: geometry.gap,
          itemGap: props.itemGap,
          placementPolicy: props.placementPolicy,
          invalidateMeasurements,
        }) satisfies MasonryMutation<StableID>)
        if (result.ok && invalidateMeasurements) exposed.refreshItemMeasurements()
      },
      { flush: 'post' },
    )
    watch(() => [request.value, waitingForGeometry.value, hasItems()] as const,
      () => { void nextTick(() => syncPolicy(hasItems())) }, { flush: 'post' })
    const phase = () => (waitingForGeometry.value ? props.items.length : prepared.value.domain.size) === 0
      ? 'empty' as const
      : waitingForGeometry.value || isBootstrapping()
        ? 'bootstrap' as const
        : 'ready' as const
    expose(Object.assign(createVirtualCollectionExpose(root, initialState, phase, () => !waitingForGeometry.value), {
      repack: () => waitingForGeometry.value
        ? virtualizerNotConnected()
        : root.value?.mutate({ type: 'repack' } satisfies MasonryMutation<StableID>) ?? virtualizerNotConnected(),
    }))

    return (): VNodeChild => h(VirtualizerRoot, {
      ...attrs,
      style: virtualCollectionRootStyle(attrs),
      ref: root,
      defaultState: activeState.value,
      strategy: strategy as unknown as VirtualLayoutStrategy<object, StableID, unknown, unknown>,
      overscan: props.overscan,
      ...(props.viewportInsets === undefined ? {} : { viewportInsets: props.viewportInsets }),
      ...(initialViewport === undefined ? {} : { initialViewport }),
      measure: measure as unknown as VirtualMeasurementResolver<object, StableID, unknown>,
      measureItems: policy.value.kind !== 'fixed',
      as: props.as,
      'data-virtual-layout': 'virtual-masonry',
      'data-phase': phase(),
      onStateChange: (state: object) => {
        publish()
        if (!waitingForGeometry.value) emit('stateChange', state as MasonryLayoutState<StableID>)
      },
      onPlanChange: (plan: VirtualLayoutPlan<StableID>) => {
        viewportWidth.value = plan.viewport.width
        scheduleBootstrap()
        retryPolicy(hasItems)
        if (!waitingForGeometry.value) emit('planChange', plan)
      },
      onError: (error: Parameters<VirtualizerErrorHandler>[0]) => emit('error', error),
    }, {
      default: ({ placements, state }: VirtualizerRootSlotProps) => [
        slots['header'] === undefined
          ? null
          : h(VirtualizerHeader, props.partAttributes?.header ?? {}, { default: () => slots['header']?.() }),
        h(VirtualizerSurface, { ...props.partAttributes?.surface, as: props.contentAs }, {
          default: () => {
            if (waitingForGeometry.value) return props.items.length === 0 ? slots['empty']?.() : undefined
            const bootstrapping = isBootstrapping()
            const { laneCount, laneExtent } = state as MasonryLayoutState<StableID>
            const samples = bootstrapping || sampling.value
              ? renderCollectionBootstrapItems(
                'virtual-masonry',
                prepared.value,
                props.items,
                Math.min(laneCount, prepared.value.domain.size),
                laneExtent,
                props.itemAs,
                props.itemAttributes,
                (value, id, index, placement) => slots['item']?.({
                  value,
                  id,
                  index,
                  placement: Object.freeze({ ...placement, lane: index }),
                  lane: index,
                }),
                bootstrapItemRef,
                sampling.value && !bootstrapping,
              ) : []
            if (bootstrapping) return samples
            const visible = renderHighLevelItems(
              'virtual-masonry',
              placements,
              prepared.value,
              props.items,
              props.itemAs,
              props.itemAttributes,
              policy.value.kind === 'fixed' ? 'both' : 'width',
              renderVirtualMasonryItem,
              slots['item'],
              slots['empty'],
            )
            return samples.length === 0 ? visible : [...visible, ...samples]
          },
        }),
        slots['footer'] === undefined
          ? null
          : h(VirtualizerFooter, props.partAttributes?.footer ?? {}, { default: () => slots['footer']?.() }),
      ],
    })
  },
})

export const VirtualMasonry = VirtualMasonryRuntime as unknown as VirtualMasonryComponent


function createVirtualMasonryState(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>
    itemGap: number
    placementPolicy: MasonryPlacementPolicy
    maxItems: number
  }>,
  measurementPolicy: MasonryMeasurementPolicy,
  geometry: VirtualLaneGeometry,
  automaticEstimate?: number,
): MasonryLayoutState<StableID> {
  return createMasonryLayout(
    constrainPreparedVirtualCollection(prepared, props.maxItems),
    createCollectionExtents(prepared, items, props, automaticEstimate),
    {
      laneCount: geometry.count,
      laneExtent: geometry.extent,
      laneGap: geometry.gap,
      itemGap: props.itemGap,
      placementPolicy: props.placementPolicy,
      measurementPolicy,
      maxLanes: Math.max(geometry.count, 1_024),
    },
  )
}

function createCollectionExtents(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>
    maxItems: number
  }>,
  automaticEstimate?: number,
  previous?: ExtentIndex,
) {
  if (prepared.domain.size === 0) {
    return createUniformExtentIndex(0, createExactVirtualExtent(0), {
      maxItems: props.maxItems,
    })
  }
  const shared = props.sizePolicy.kind === 'fixed'
    || props.sizePolicy.kind === 'measured'
    || (
      props.sizePolicy.kind === 'estimated'
      && typeof props.sizePolicy.estimate === 'number'
    )
    ? createVirtualExtent(
        props.sizePolicy,
        items[0],
        0,
        automaticEstimate,
      )
    : null
  const samples = previous?.slice(0, previous.size)
  const options = { maxItems: props.maxItems }
  if (shared === null) {
    return createExtentIndex(Array.from({ length: prepared.domain.size }, (_, index) => {
      const fallback = createVirtualExtent(props.sizePolicy, items[index], index, automaticEstimate)
      const sample = samples?.[index]
      return sample?.kind === 'exact' ? sample : fallback
    }), options)
  }
  const uniform = createUniformExtentIndex(prepared.domain.size, shared, options)
  if (samples == null) return uniform
  const exact = []
  for (let index = 0; index < samples.length; index += 1) {
    const extent = samples[index]!
    if (extent.kind === 'exact') exact.push({ index, extent })
  }
  return exact.length === 0 ? uniform : unwrap(uniform.update(exact))
}
