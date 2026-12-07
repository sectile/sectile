import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type AllowedComponentProps, type ComponentCustomProps, type PropType, type ShallowUnwrapRef, type SlotsType, type VNodeChild, type VNodeProps } from 'vue';
import type { StableID } from '@sectile/core';
import type { VirtualCollectionPartAttributes } from './virtual-collection.js';
import {
  createExactVirtualExtent,
  createVirtualExtent,
  reconcileVirtualCollectionExtents,
  reconcileVirtualCollectionValueExtents,
  resolveVirtualLaneGeometry,
  virtualSizePolicyRequiresMeasurement,
  type VirtualLaneGeometry,
  type VirtualLanePolicy,
  type VirtualSizePolicy,
} from '@sectile/virtual/collection';
import { createExtentIndex, createUniformExtentIndex } from '@sectile/virtual/extent-index';
import { createMasonryLayout, masonryLayoutStrategy, type MasonryLayoutState, type MasonryMeasurement, type MasonryMeasurementPolicy, type MasonryMutation, type MasonryPlacement, type MasonryPlacementPolicy } from '@sectile/virtual/masonry-layout';
import { createAxisMeasurementResolver, type VirtualInsets, type VirtualLayoutPlan, type VirtualLayoutMutation, type VirtualLayoutStrategy, type VirtualMeasurementResolver, type VirtualRect, type VirtualizerErrorHandler } from '@sectile/dom/virtual';
import { asHTMLElement, virtualizerNotConnected, VirtualizerFooter, VirtualizerHeader, VirtualizerRoot, VirtualizerSurface, type VirtualizerOperationResult, type VirtualizerRootExpose, type VirtualizerRootSlotProps } from './virtual-core.js';
import { constrainPreparedVirtualCollection, createVirtualCollectionExpose, nearlyEqual, prepareVirtualCollection, renderCollectionBootstrapItems, renderHighLevelItems, updatePreparedVirtualCollection, virtualCollectionRootStyle, type PreparedVirtualCollection, type VirtualCollectionBaseProps, type VirtualCollectionIDResolver, type VirtualCollectionItemAttributes, type VirtualCollectionItemSlotProps } from './virtual-collection.js';

export interface VirtualMasonryProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionBaseProps<Value, ID> {
  readonly sizePolicy: VirtualSizePolicy<Value>;
  readonly lanePolicy: VirtualLanePolicy;
  readonly itemGap?: number;
  readonly placementPolicy?: MasonryPlacementPolicy;
  readonly measurementPolicy?: MasonryMeasurementPolicy;
}

export type VirtualMasonryPublicProps<Value = unknown, ID extends StableID = StableID> =
  VirtualMasonryProps<Value, ID>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly onStateChange?: (state: MasonryLayoutState<ID>) => unknown;
    readonly onPlanChange?: (plan: VirtualLayoutPlan<ID>) => unknown;
    readonly onError?: VirtualizerErrorHandler;
  };

export interface VirtualMasonrySlotProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionItemSlotProps<Value, ID> {
  readonly placement: MasonryPlacement<ID>;
  readonly lane: number;
}

export interface VirtualMasonryComponent {
  new <Value = unknown, ID extends StableID = StableID>(props: VirtualMasonryPublicProps<Value, ID>): {
    $props: VirtualMasonryPublicProps<Value, ID>;
    $slots: {
      header?: () => VNodeChild;
      item?: (props: VirtualMasonrySlotProps<Value, ID>) => VNodeChild;
      empty?: () => VNodeChild;
      footer?: () => VNodeChild;
    };
    repack(): VirtualizerOperationResult<VirtualLayoutMutation<MasonryLayoutState<ID>>>;
  } & ShallowUnwrapRef<import('./virtual-collection.js').VirtualCollectionExpose<MasonryLayoutState<ID>, ID>>;
}


const VirtualMasonryRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualMasonry',
  inheritAttrs: false,
  props: {
    items: { type: Array as unknown as PropType<readonly unknown[]>, required: true },
    getID: { type: Function as PropType<VirtualCollectionIDResolver<unknown, StableID>>, required: true },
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
    header: () => VNodeChild;
    item: (props: VirtualMasonrySlotProps<unknown>) => VNodeChild;
    empty: () => VNodeChild;
    footer: () => VNodeChild;
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    const measurementPolicy = props.measurementPolicy;
    let policyWarningShown = false;
    watch(() => props.measurementPolicy, (value) => {
      if (policyWarningShown || value === measurementPolicy) return;
      policyWarningShown = true;
      console.warn('[Sectile] Remount VirtualMasonry to change measurementPolicy.');
    }, { flush: 'sync' });
    const initialViewport = props.initialViewport === undefined
      ? undefined
      : Object.freeze({ ...props.initialViewport });
    const initialGeometry = resolveVirtualLaneGeometry(
      initialViewport?.width ?? 0,
      props.lanePolicy,
    );
    const waitingForGeometry = shallowRef(initialGeometry.extent === 0);
    const prepared = shallowRef(prepareVirtualCollection(
      waitingForGeometry.value ? [] : props.items,
      props.getID,
      props.maxItems,
    ));
    const automaticEstimate = shallowRef<number>();
    const initialState = waitingForGeometry.value
      ? createVirtualMasonryState(prepared.value, [], props, measurementPolicy, { count: 1, extent: 1, gap: 0 }, 0)
      : virtualSizePolicyRequiresMeasurement(props.sizePolicy)
      ? createVirtualMasonryState(
          prepareVirtualCollection([], props.getID, props.maxItems),
          [],
          props,
          measurementPolicy,
          initialGeometry,
          0,
        )
      : createVirtualMasonryState(prepared.value, props.items, props, measurementPolicy, initialGeometry);
    const activeState = shallowRef(initialState);
    // An empty canonical state lets the existing host measure its viewport.
    // Its synthetic lane is never projected into the waiting surface.
    const strategy = waitingForGeometry.value
      ? {
          ...masonryLayoutStrategy,
          tryQuery: ((state, input) => {
            const result = masonryLayoutStrategy.tryQuery(state, input);
            return state !== initialState || !result.ok ? result : {
              ok: true,
              value: Object.freeze({ ...result.value, contentSize: Object.freeze({ width: 0, height: 0 }) }),
            };
          }) satisfies typeof masonryLayoutStrategy.tryQuery,
        }
      : masonryLayoutStrategy;
    const root = shallowRef<VirtualizerRootExpose>();
    const viewportWidth = shallowRef(initialViewport?.width ?? 0);
    const bootstrapElements = new Map<number, HTMLElement>();
    let bootstrapScheduled = false;
    let disposed = false;
    const isBootstrapping = (): boolean => !waitingForGeometry.value
      && virtualSizePolicyRequiresMeasurement(props.sizePolicy)
      && automaticEstimate.value === undefined
      && prepared.value.domain.size > 0;
    const bootstrapItemRef = (index: number, value: unknown): void => {
      const element = asHTMLElement(value);
      if (element === null) bootstrapElements.delete(index);
      else {
        bootstrapElements.set(index, element);
        scheduleBootstrap();
      }
    };
    const completeBootstrap = (): void => {
      if (!isBootstrapping()) return;
      const geometry = resolveVirtualLaneGeometry(
        viewportWidth.value,
        props.lanePolicy,
      );
      if (geometry.extent === 0) return;
      const count = Math.min(geometry.count, prepared.value.domain.size);
      let total = 0;
      for (let index = 0; index < count; index += 1) {
        const element = bootstrapElements.get(index);
        if (element === undefined) return;
        const height = element.getBoundingClientRect().height;
        if (!Number.isFinite(height) || height <= 0) return;
        total += height;
      }
      const estimate = total / count;
      automaticEstimate.value = estimate;
      bootstrapElements.clear();
      activeState.value = createVirtualMasonryState(
        prepared.value,
        props.items,
        props,
        measurementPolicy,
        geometry,
        estimate,
      );
    };
    function scheduleBootstrap(): void {
      if (
        disposed
        || waitingForGeometry.value
        || bootstrapScheduled
        || automaticEstimate.value !== undefined
        || prepared.value.domain.size === 0
      ) return;
      bootstrapScheduled = true;
      void nextTick(() => {
        bootstrapScheduled = false;
        if (!disposed) completeBootstrap();
      });
    }
    onMounted(scheduleBootstrap);
    onBeforeUnmount(() => {
      disposed = true;
      bootstrapElements.clear();
    });
    const measure = props.sizePolicy.kind === 'fixed'
      ? undefined
      : createAxisMeasurementResolver<MasonryLayoutState<StableID>, StableID>('vertical');

    watch(
      () => [props.items, props.getID] as const,
      () => {
        if (waitingForGeometry.value) return;
        if (
          virtualSizePolicyRequiresMeasurement(props.sizePolicy)
          && automaticEstimate.value === undefined
        ) {
          prepared.value = updatePreparedVirtualCollection(
            prepared.value,
            props.items,
            props.getID,
          );
          scheduleBootstrap();
          return;
        }
        const exposed = root.value;
        if (exposed === undefined) return;
        const next = updatePreparedVirtualCollection(
          prepared.value,
          props.items,
          props.getID,
        );
        let state = exposed.state as MasonryLayoutState<StableID>;
        const patch = reconcileVirtualCollectionExtents(
          state,
          next,
          props.sizePolicy,
          automaticEstimate.value,
        );
        if (patch !== null) {
          const result = exposed.mutate(Object.freeze({
            type: 'items',
            ...patch,
          }) satisfies MasonryMutation<StableID>);
          if (!result.ok) return;
          state = result.value.state as MasonryLayoutState<StableID>;
        }
        const valueUpdates = reconcileVirtualCollectionValueExtents(
          state,
          next,
          props.sizePolicy,
          automaticEstimate.value,
        );
        if (valueUpdates.length > 0) {
          const result = exposed.measure(valueUpdates as readonly MasonryMeasurement[]);
          if (!result.ok) return;
        }
        prepared.value = next;
      },
      { flush: 'post' },
    );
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
        );
        if (geometry.extent === 0) return;
        if (waitingForGeometry.value) {
          const next = prepareVirtualCollection(props.items, props.getID, props.maxItems);
          const nextState = virtualSizePolicyRequiresMeasurement(props.sizePolicy)
            ? createVirtualMasonryState(prepared.value, [], props, measurementPolicy, geometry, 0)
            : createVirtualMasonryState(next, props.items, props, measurementPolicy, geometry);
          prepared.value = next;
          activeState.value = nextState;
          waitingForGeometry.value = false;
          scheduleBootstrap();
          return;
        }
        const exposed = root.value;
        if (exposed === undefined) return;
        scheduleBootstrap();
        const state = exposed.state as MasonryLayoutState<StableID>;
        const widthChanged = !nearlyEqual(state.laneExtent, geometry.extent);
        if (
          state.laneCount === geometry.count
          && !widthChanged
          && state.laneGap === geometry.gap
          && state.itemGap === props.itemGap
          && state.placementPolicy === props.placementPolicy
        ) return;
        const invalidateMeasurements = props.sizePolicy.kind !== 'fixed' && widthChanged;
        const result = exposed.mutate(Object.freeze({
          type: 'geometry',
          laneCount: geometry.count,
          laneExtent: geometry.extent,
          laneGap: geometry.gap,
          itemGap: props.itemGap,
          placementPolicy: props.placementPolicy,
          invalidateMeasurements,
        }) satisfies MasonryMutation<StableID>);
        if (result.ok && invalidateMeasurements) exposed.refreshItemMeasurements();
      },
      { flush: 'post' },
    );
    const phase = () => (waitingForGeometry.value ? props.items.length : prepared.value.domain.size) === 0
      ? 'empty' as const
      : waitingForGeometry.value || isBootstrapping()
        ? 'bootstrap' as const
        : 'ready' as const;
    expose(Object.assign(createVirtualCollectionExpose(root, initialState, phase, () => !waitingForGeometry.value), {
      repack: () => waitingForGeometry.value
        ? virtualizerNotConnected()
        : root.value?.mutate({ type: 'repack' } satisfies MasonryMutation<StableID>) ?? virtualizerNotConnected(),
    }));

    return (): VNodeChild => h(VirtualizerRoot, {
      ...attrs,
      style: virtualCollectionRootStyle(attrs),
      ref: root,
      defaultState: activeState.value,
      strategy: strategy as unknown as VirtualLayoutStrategy<object, StableID, unknown, unknown>,
      overscan: props.overscan,
      ...(props.viewportInsets === undefined ? {} : { viewportInsets: props.viewportInsets }),
      ...(initialViewport === undefined ? {} : { initialViewport }),
      ...(measure === undefined ? {} : {
        measure: measure as unknown as VirtualMeasurementResolver<object, StableID, unknown>,
      }),
      as: props.as,
      'data-virtual-layout': 'virtual-masonry',
      'data-phase': phase(),
      onStateChange: (state: object) => {
        if (!waitingForGeometry.value) emit('stateChange', state as MasonryLayoutState<StableID>);
      },
      onPlanChange: (plan: VirtualLayoutPlan<StableID>) => {
        viewportWidth.value = plan.viewport.width;
        if (!waitingForGeometry.value) emit('planChange', plan);
      },
      onError: (error: Parameters<VirtualizerErrorHandler>[0]) => emit('error', error),
    }, {
      default: ({ placements, state }: VirtualizerRootSlotProps) => [
        slots['header'] === undefined
          ? null
          : h(VirtualizerHeader, props.partAttributes?.header ?? {}, { default: () => slots['header']?.() }),
        h(VirtualizerSurface, { ...props.partAttributes?.surface, as: props.contentAs }, {
          default: () => {
            if (waitingForGeometry.value) return props.items.length === 0 ? slots['empty']?.() : undefined;
            if (isBootstrapping()) {
              const { laneCount, laneExtent } = state as MasonryLayoutState<StableID>;
              return renderCollectionBootstrapItems(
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
              );
            }
            return renderHighLevelItems(
              'virtual-masonry',
              placements,
              prepared.value,
              props.items,
              props.itemAs,
              props.itemAttributes,
              props.sizePolicy.kind === 'fixed' ? 'both' : 'width',
              (value, id, index, placement) => {
                const masonryPlacement = placement as MasonryPlacement<StableID>;
                return slots['item']?.({
                  value,
                  id,
                  index,
                  placement: masonryPlacement,
                  lane: masonryPlacement.lane,
                });
              },
              slots['empty'],
            );
          },
        }),
        slots['footer'] === undefined
          ? null
          : h(VirtualizerFooter, props.partAttributes?.footer ?? {}, { default: () => slots['footer']?.() }),
      ],
    });
  },
});

export const VirtualMasonry = VirtualMasonryRuntime as typeof VirtualMasonryRuntime & VirtualMasonryComponent;


function createVirtualMasonryState(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
    itemGap: number;
    placementPolicy: MasonryPlacementPolicy;
    maxItems: number;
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
  );
}

function createCollectionExtents(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
    maxItems: number;
  }>,
  automaticEstimate?: number,
) {
  if (prepared.domain.size === 0) {
    return createUniformExtentIndex(0, createExactVirtualExtent(0), {
      maxItems: props.maxItems,
    });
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
    : null;
  return shared === null
    ? createExtentIndex(
        Array.from(
          { length: prepared.domain.size },
          (_unused, index) => createVirtualExtent(
            props.sizePolicy,
            items[index],
            index,
            automaticEstimate,
          ),
        ),
        { maxItems: props.maxItems },
      )
    : createUniformExtentIndex(prepared.domain.size, shared, {
        maxItems: props.maxItems,
      });
}
