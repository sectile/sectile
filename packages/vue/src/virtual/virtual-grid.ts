import { defineComponent, h, nextTick, shallowRef, watch, type AllowedComponentProps, type ComponentCustomProps, type PropType, type ShallowUnwrapRef, type SlotsType, type VNodeChild, type VNodeProps } from 'vue';
import type { StableID } from '@sectile/core';
import { unwrap } from '@sectile/core/result';
import type { VirtualCollectionPartAttributes } from './virtual-collection.js';
import {
  createExactVirtualExtent,
  createVirtualExtent,
  resolveVirtualLaneGeometry,
  virtualSizePolicyRequiresMeasurement,
  type VirtualLaneGeometry,
  type VirtualLanePolicy,
  type VirtualSizePolicy,
} from '@sectile/virtual/collection';
import { createExtentIndex, createUniformExtentIndex, type Extent, type ExtentIndex } from '@sectile/virtual/extent-index';
import { createDenseTrackGridLayout, trackGridLayoutStrategy, type GridTrackMeasurement, type TrackGridLayoutState, type TrackGridMutation } from '@sectile/virtual/track-grid-layout';
import { type VirtualInsets, type VirtualLayoutPlan, type VirtualLayoutStrategy, type VirtualMeasurementBatchResolver, type VirtualRect, type VirtualizerErrorHandler } from '@sectile/dom/virtual';
import { VirtualizerFooter, VirtualizerHeader, VirtualizerRoot, VirtualizerSurface, type VirtualizerRootExpose, type VirtualizerRootSlotProps } from './virtual-core.runtime.js';
import { createVirtualCollectionExpose, nearlyEqual, prepareVirtualCollection, renderCollectionBootstrapItems, renderHighLevelItems, updatePreparedVirtualCollection, useVirtualCollectionBootstrap, useVirtualCollectionInitialization, useVirtualCollectionSizing, virtualCollectionRootStyle, type PreparedVirtualCollection, type VirtualCollectionBaseProps, type VirtualCollectionIDResolver, type VirtualCollectionItemAttributes, type VirtualCollectionItemSlotProps } from './virtual-collection.js';

export interface VirtualGridProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionBaseProps<Value, ID> {
  readonly sizePolicy: VirtualSizePolicy<Value>;
  readonly lanePolicy: VirtualLanePolicy;
  readonly rowGap?: number;
  /** Initialize after mount when no initial viewport or measurement bootstrap is needed. */
  readonly deferInitialLayout?: boolean;
}

export type VirtualGridPublicProps<Value = unknown, ID extends StableID = StableID> =
  VirtualGridProps<Value, ID>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly onStateChange?: (state: TrackGridLayoutState<ID>) => unknown;
    readonly onPlanChange?: (plan: VirtualLayoutPlan<ID>) => unknown;
    readonly onError?: VirtualizerErrorHandler;
  };

export interface VirtualGridSlotProps<Value = unknown, ID extends StableID = StableID>
  extends VirtualCollectionItemSlotProps<Value, ID> {
  readonly row: number;
  readonly column: number;
}

export interface VirtualGridComponent {
  new <Value = unknown, ID extends StableID = StableID>(props: VirtualGridPublicProps<Value, ID>): {
    $props: VirtualGridPublicProps<Value, ID>;
    $slots: {
      header?: () => VNodeChild;
      item?: (props: VirtualGridSlotProps<Value, ID>) => VNodeChild;
      empty?: () => VNodeChild;
      footer?: () => VNodeChild;
    };
  } & ShallowUnwrapRef<import('./virtual-collection.js').VirtualCollectionExpose<TrackGridLayoutState<ID>, ID>>;
}


const VirtualGridRuntime = /* @__PURE__ */ defineComponent({
  name: 'SectileVirtualGrid',
  inheritAttrs: false,
  props: {
    items: { type: Array as unknown as PropType<readonly unknown[]>, required: true },
    getID: { type: Function as PropType<VirtualCollectionIDResolver<unknown, StableID>>, required: true },
    sizePolicy: { type: Object as PropType<VirtualSizePolicy<unknown>>, required: true },
    lanePolicy: { type: Object as PropType<VirtualLanePolicy>, required: true },
    rowGap: { type: Number, default: 0 },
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
    stateChange: (_state: TrackGridLayoutState<StableID>): boolean => true,
    planChange: (_plan: VirtualLayoutPlan<StableID>): boolean => true,
    error: (_error: Parameters<VirtualizerErrorHandler>[0]): boolean => true,
  },
  slots: Object as SlotsType<{
    header: () => VNodeChild;
    item: (props: VirtualGridSlotProps<unknown>) => VNodeChild;
    empty: () => VNodeChild;
    footer: () => VNodeChild;
  }>,
  setup(props, { attrs, emit, expose, slots }) {
    const initialViewport = props.initialViewport === undefined
      ? undefined
      : Object.freeze({ ...props.initialViewport });
    const measured = virtualSizePolicyRequiresMeasurement(props.sizePolicy);
    const { pending, prepared, initialState, activeState } = useVirtualCollectionInitialization(
      props,
      props.deferInitialLayout && initialViewport === undefined && !measured,
      (collection, items) => {
        const geometry = resolveVirtualLaneGeometry(initialViewport?.width ?? 0, props.lanePolicy);
        return measured
          ? createVirtualGridState(prepareVirtualCollection([], props.getID, props.maxItems), [], props, geometry, 0)
          : createVirtualGridState(collection, items, props, geometry);
      },
    );
    const root = shallowRef<VirtualizerRootExpose>();
    const viewportWidth = shallowRef(initialViewport?.width ?? 0);
    let measuredHeights = new Map<StableID, number>();
    const hasItems = (): boolean => prepared.value.domain.size > 0;
    const laneGeometry = (): VirtualLaneGeometry => resolveVirtualLaneGeometry(viewportWidth.value, props.lanePolicy);
    const { request, policy, automaticEstimate, sampling, publish, syncPolicy, retryPolicy, finishSample } = useVirtualCollectionSizing(
      () => props.sizePolicy, root, (error) => emit('error', error), (sizePolicy, estimate) => {
        const state = root.value?.state as TrackGridLayoutState<StableID> | undefined;
        if (pending.value || state === undefined) return;
        const sizing = { sizePolicy, maxItems: props.maxItems, rowGap: props.rowGap };
        if (isBootstrapping()) {
          const next = createVirtualGridState(prepared.value, props.items, sizing, laneGeometry(), estimate);
          return { mutation: { type: 'reconfigure-dense' } satisfies TrackGridMutation<StableID>,
            initialize: () => { activeState.value = next; } };
        }
        const samples = policy.value.kind !== 'fixed' && sizePolicy.kind === 'estimated'
          ? measuredHeights : new Map<StableID, number>();
        const maxItems = state.rows.maxItems;
        const rowCount = state.rows.size;
        const columns = state.columns.size;
        let rowExtents: ExtentIndex;
        if (samples.size > 0 && sizePolicy.kind === 'estimated' && typeof sizePolicy.estimate === 'function') {
          rowExtents = createExtentIndex(createResolvedGridRowExtents(rowCount, columns,
            prepared.value, props.items, sizing, samples, estimate, 0, true), { maxItems });
        } else {
          rowExtents = createGridRowExtentIndex(rowCount, columns, props.items, { sizePolicy, maxItems }, estimate ?? 0);
          if (samples.size > 0) {
            const measuredRows = new Set<number>();
            for (const id of samples.keys()) {
              const index = prepared.value.domain.indexOf(id);
              if (index !== null) measuredRows.add(Math.floor(index / columns));
            }
            rowExtents = unwrap(rowExtents.update(Array.from(measuredRows, (index) => ({
              index, extent: gridMeasuredRowExtent(index, columns, prepared.value, props.items, sizePolicy, samples),
            }))));
          }
        }
        return { mutation: { type: 'reconfigure-dense', rowExtents } satisfies TrackGridMutation<StableID>,
          commit: () => { measuredHeights = samples; } };
      },
    );
    const isBootstrapping = (): boolean => virtualSizePolicyRequiresMeasurement(policy.value)
      && automaticEstimate.value === undefined && hasItems();
    const { itemRef: bootstrapItemRef, schedule: scheduleBootstrap } = useVirtualCollectionBootstrap(
      () => !pending.value && hasItems() && (isBootstrapping() || sampling.value),
      (elements) => {
        const geometry = laneGeometry();
        if (geometry.extent === 0) return;
        const count = Math.min(geometry.count, prepared.value.domain.size);
        let maximum = 0;
        for (let index = 0; index < count; index += 1) {
          const height = elements.get(index)?.getBoundingClientRect().height ?? 0;
          if (!Number.isFinite(height) || height <= 0) return;
          maximum = Math.max(maximum, height);
        }
        if (sampling.value) finishSample(maximum);
        else {
          automaticEstimate.value = maximum;
          activeState.value = createVirtualGridState(prepared.value, props.items,
            { sizePolicy: policy.value, maxItems: props.maxItems, rowGap: props.rowGap }, geometry, maximum);
        }
      },
    );
    const measureBatch = ((grid, entries) => {
          const incoming = new Map<StableID, number>();
          const rows = new Set<number>();
          for (const { element, placement } of entries) {
            const region = grid.regions.at(placement.index);
            const height = element.getBoundingClientRect().height;
            if (region === undefined || !Number.isFinite(height) || height <= 0) continue;
            incoming.set(placement.id, height);
            rows.add(region.row);
          }
          const updates: GridTrackMeasurement[] = [];
          for (const row of rows) {
            const extent = gridMeasuredRowExtent(row, grid.columns.size, prepared.value,
              props.items, policy.value, measuredHeights, automaticEstimate.value, incoming);
            const current = grid.rows.extentAt(row);
            if (current?.kind !== extent.kind || !nearlyEqual(extentValue(current), extentValue(extent))) {
              updates.push({ axis: 'row', index: row, extent });
            }
          }
          for (const [id, height] of incoming) measuredHeights.set(id, height);
          return updates;
        }) satisfies VirtualMeasurementBatchResolver<TrackGridLayoutState<StableID>, StableID, GridTrackMeasurement>;

    const sync = (): void => {
      if (pending.value) return;
      if (virtualSizePolicyRequiresMeasurement(policy.value) && automaticEstimate.value === undefined) {
        prepared.value = updatePreparedVirtualCollection(prepared.value, props.items, props.getID);
        scheduleBootstrap();
        return;
      }
      const exposed = root.value;
      if (exposed === undefined) return;
      const next = updatePreparedVirtualCollection(prepared.value, props.items, props.getID);
      const geometry = resolveVirtualLaneGeometry(viewportWidth.value, props.lanePolicy);
      const state = exposed.state as TrackGridLayoutState<StableID>;
      const previousColumn = state.columns.extentAt(0);
      const invalidateMeasurements = policy.value.kind !== 'fixed'
        && (previousColumn?.kind !== 'exact' || !nearlyEqual(previousColumn.value, geometry.extent));
      const measurements = invalidateMeasurements ? new Map<StableID, number>() : measuredHeights;
      if (next.valueChange !== null && policy.value.kind !== 'fixed') {
        const end = next.valueChange.index + next.valueChange.count;
        for (let index = next.valueChange.index; index < end; index += 1) {
          const id = next.domain.at(index);
          if (id !== null) measuredHeights.delete(id);
        }
      }
      if (measuredHeights.size > 2_048) {
        for (const id of measuredHeights.keys()) {
          if (!next.domain.contains(id)) measuredHeights.delete(id);
        }
      }
      if (syncVirtualGrid(
        exposed,
        prepared.value,
        next,
        props.items,
        { sizePolicy: policy.value, maxItems: props.maxItems, rowGap: props.rowGap },
        geometry,
        measurements,
        automaticEstimate.value,
        invalidateMeasurements,
      )) {
        prepared.value = next;
        if (invalidateMeasurements) {
          measuredHeights = measurements;
          exposed.refreshItemMeasurements();
        }
      }
    };
    watch(
      () => [
        props.items,
        props.getID,
        props.lanePolicy,
        props.rowGap,
        viewportWidth.value,
      ] as const,
      sync,
      { flush: 'post' },
    );
    watch(() => [request.value, pending.value, hasItems()] as const,
      () => { void nextTick(() => syncPolicy(hasItems())); }, { flush: 'post' });
    const phase = () => (pending.value ? props.items.length : prepared.value.domain.size) === 0
      ? 'empty' as const
      : pending.value || isBootstrapping()
        ? 'bootstrap' as const
        : 'ready' as const;
    expose(createVirtualCollectionExpose(root, initialState, phase));

    return (): VNodeChild => h(VirtualizerRoot, {
      ...attrs,
      style: virtualCollectionRootStyle(attrs),
      ref: root,
      defaultState: activeState.value,
      ...(pending.value ? { scrollport: null } : {}),
      strategy: trackGridLayoutStrategy as unknown as VirtualLayoutStrategy<object, StableID, unknown, unknown>,
      overscan: props.overscan,
      ...(props.viewportInsets === undefined ? {} : { viewportInsets: props.viewportInsets }),
      ...(initialViewport === undefined ? {} : { initialViewport }),
      measureBatch: measureBatch as unknown as VirtualMeasurementBatchResolver<object, StableID, unknown>,
      measureItems: policy.value.kind !== 'fixed',
      as: props.as,
      'data-virtual-layout': 'virtual-grid',
      'data-phase': phase(),
      onStateChange: (state: object) => {
        publish();
        emit('stateChange', state as TrackGridLayoutState<StableID>);
      },
      onPlanChange: (plan: VirtualLayoutPlan<StableID>) => {
        viewportWidth.value = plan.viewport.width;
        scheduleBootstrap();
        retryPolicy(hasItems);
        emit('planChange', plan);
      },
      onError: (error: Parameters<VirtualizerErrorHandler>[0]) => emit('error', error),
    }, {
      default: ({ placements }: VirtualizerRootSlotProps) => [
        slots['header'] === undefined
          ? null
          : h(VirtualizerHeader, props.partAttributes?.header ?? {}, { default: () => slots['header']?.() }),
        h(VirtualizerSurface, { ...props.partAttributes?.surface, as: props.contentAs }, {
          default: () => {
            if (pending.value) return props.items.length === 0 ? slots['empty']?.() : undefined;
            const bootstrapping = isBootstrapping();
            const samples = bootstrapping || sampling.value
              ? renderCollectionBootstrapItems(
                'virtual-grid',
                prepared.value,
                props.items,
                Math.min(
                  laneGeometry().count,
                  prepared.value.domain.size,
                ),
                laneGeometry().extent,
                props.itemAs,
                props.itemAttributes,
                (value, id, index, placement) => slots['item']?.({
                  value,
                  id,
                  index,
                  placement,
                  row: 0,
                  column: index,
                }),
                bootstrapItemRef,
                sampling.value && !bootstrapping,
              ) : [];
            if (bootstrapping) return samples;
            const visible = renderHighLevelItems(
                'virtual-grid',
                placements,
                prepared.value,
                props.items,
                props.itemAs,
                props.itemAttributes,
                policy.value.kind === 'fixed' ? 'both' : 'width',
                (value, id, index, placement) => {
                  const grid = root.value?.state as TrackGridLayoutState<StableID> | undefined;
                  const region = grid?.regions.at(placement.index);
                  return slots['item']?.({
                    value,
                    id,
                    index,
                    placement,
                    row: region?.row ?? 0,
                    column: region?.column ?? 0,
                  });
                },
                slots['empty'],
              );
            return samples.length === 0 ? visible : [...visible, ...samples];
          },
        }),
        slots['footer'] === undefined
          ? null
          : h(VirtualizerFooter, props.partAttributes?.footer ?? {}, { default: () => slots['footer']?.() }),
      ],
    });
  },
});

export const VirtualGrid = VirtualGridRuntime as typeof VirtualGridRuntime & VirtualGridComponent;


function createVirtualGridState(
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
    rowGap: number;
    maxItems: number;
  }>,
  geometry: VirtualLaneGeometry,
  automaticEstimate?: number,
): TrackGridLayoutState<StableID> {
  const rowCount = Math.ceil(prepared.domain.size / geometry.count);
  return createDenseTrackGridLayout(
    createGridRowExtentIndex(rowCount, geometry.count, items, props, automaticEstimate),
    createUniformExtentIndex(
      geometry.count,
      createExactVirtualExtent(geometry.extent),
      { maxItems: props.maxItems },
    ),
    prepared.domain.ids,
    {
      rowGap: props.rowGap,
      columnGap: geometry.gap,
      maxRegions: props.maxItems,
    },
  );
}

function createGridRowExtentIndex(
  rowCount: number,
  columnCount: number,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
    maxItems: number;
  }>,
  automaticEstimate?: number,
): ExtentIndex {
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
        createGridRowExtents(
          rowCount,
          columnCount,
          items,
          props,
          automaticEstimate,
        ),
        { maxItems: props.maxItems },
      )
    : createUniformExtentIndex(rowCount, shared, { maxItems: props.maxItems });
}

function createGridRowExtents(
  rowCount: number,
  columnCount: number,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
  }>,
  automaticEstimate?: number,
  startRow = 0,
): readonly Extent[] {
  return Object.freeze(Array.from({ length: rowCount }, (_unused, localRow) => {
    const row = startRow + localRow;
    if (props.sizePolicy.kind === 'fixed') {
      return createExactVirtualExtent(props.sizePolicy.extent);
    }
    const start = row * columnCount;
    const end = Math.min(items.length, start + columnCount);
    let maximum = 0;
    for (let index = start; index < end; index += 1) {
      maximum = Math.max(
        maximum,
        extentValue(createVirtualExtent(
          props.sizePolicy,
          items[index],
          index,
          automaticEstimate,
        )),
      );
    }
    return Object.freeze({ kind: 'unknown' as const, fallback: maximum });
  }));
}

function gridMeasuredRowExtent(
  row: number,
  columnCount: number,
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  sizePolicy: VirtualSizePolicy<unknown>,
  measured: ReadonlyMap<StableID, number>,
  automaticEstimate?: number,
  pending?: ReadonlyMap<StableID, number>,
  validateFallback = false,
): Extent {
  const start = row * columnCount;
  const end = Math.min(prepared.domain.size, start + columnCount);
  let maximum = 0;
  let exact = true;
  let hasSample = false;
  for (let index = start; index < end; index += 1) {
    const id = prepared.domain.at(index)!;
    const height = pending?.get(id) ?? measured.get(id);
    const fallback = height === undefined || validateFallback
      ? extentValue(createVirtualExtent(sizePolicy, items[index], index, automaticEstimate)) : 0;
    if (height === undefined) {
      exact = false;
      maximum = Math.max(maximum, fallback);
    } else {
      hasSample = true;
      maximum = Math.max(maximum, height);
    }
  }
  if (exact) return createExactVirtualExtent(maximum);
  return hasSample ? Object.freeze({ kind: 'estimated', value: maximum })
    : Object.freeze({ kind: 'unknown', fallback: maximum });
}

function extentValue(extent: Extent): number {
  return extent.kind === 'unknown' ? extent.fallback : extent.value;
}

function createResolvedGridRowExtents(
  rowCount: number,
  columnCount: number,
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{ sizePolicy: VirtualSizePolicy<unknown> }>,
  measured: ReadonlyMap<StableID, number>,
  automaticEstimate?: number,
  startRow = 0,
  validateFallback = false,
): readonly Extent[] {
  if (props.sizePolicy.kind === 'fixed') return createGridRowExtents(rowCount, columnCount, items, props, automaticEstimate, startRow);
  return Object.freeze(Array.from({ length: rowCount }, (_, row) => gridMeasuredRowExtent(
    startRow + row, columnCount, prepared, items, props.sizePolicy, measured, automaticEstimate, undefined, validateFallback,
  )));
}

function syncVirtualGrid(
  exposed: VirtualizerRootExpose,
  _previous: PreparedVirtualCollection<unknown, StableID>,
  prepared: PreparedVirtualCollection<unknown, StableID>,
  items: readonly unknown[],
  props: Readonly<{
    sizePolicy: VirtualSizePolicy<unknown>;
    rowGap: number;
    maxItems: number;
  }>,
  geometry: VirtualLaneGeometry,
  measured: ReadonlyMap<StableID, number>,
  automaticEstimate?: number,
  invalidateMeasurements = false,
): boolean {
  const state = exposed.state as TrackGridLayoutState<StableID>;
  const rowCount = Math.ceil(prepared.domain.size / geometry.count);
  const currentColumn = state.columns.extentAt(0);
  const geometryUnchanged = (
    state.columns.size === geometry.count
    && state.rowGap === props.rowGap
    && state.columnGap === geometry.gap
    && currentColumn?.kind === 'exact'
    && nearlyEqual(currentColumn.value, geometry.extent)
  );

  if (geometryUnchanged && prepared.change === null && prepared.valueChange === null) {
    return state.regions.size === prepared.domain.size && state.rows.size === rowCount;
  }

  if (state.columns.size === geometry.count && prepared.change === null && prepared.valueChange === null) {
    return exposed.mutate({
      type: 'reconfigure-dense',
      rowGap: props.rowGap,
      columnGap: geometry.gap,
      invalidateMeasurements,
      columnExtent: createExactVirtualExtent(geometry.extent),
    } satisfies TrackGridMutation<StableID>).ok;
  }

  if (geometryUnchanged && prepared.change === null && prepared.valueChange !== null) {
    if (props.sizePolicy.kind === 'fixed') return true;
    const startRow = Math.floor(prepared.valueChange.index / geometry.count);
    const endRow = Math.min(
      rowCount,
      Math.ceil(
        (prepared.valueChange.index + prepared.valueChange.count) / geometry.count,
      ),
    );
    if (endRow <= startRow) return true;
    const result = exposed.mutate(Object.freeze({
      type: 'reconfigure-dense',
      rowPatch: Object.freeze({
        index: startRow,
        deleteCount: endRow - startRow,
        inserted: createResolvedGridRowExtents(
          endRow - startRow,
          geometry.count,
          prepared,
          items,
          props,
          measured,
          automaticEstimate,
          startRow,
        ),
      }),
    }) satisfies TrackGridMutation<StableID>);
    return result.ok;
  }

  if (geometryUnchanged && prepared.change !== null) {
    const rowPatch = props.sizePolicy.kind === 'fixed'
      ? rowCount === state.rows.size
        ? undefined
        : rowCount < state.rows.size
          ? Object.freeze({
              index: rowCount,
              deleteCount: state.rows.size - rowCount,
              inserted: Object.freeze([]),
            })
          : Object.freeze({
              index: state.rows.size,
              deleteCount: 0,
              inserted: createGridRowExtents(
                rowCount - state.rows.size,
                geometry.count,
                items,
                props,
                automaticEstimate,
                state.rows.size,
              ),
            })
      : (() => {
          const startRow = Math.floor(prepared.change!.index / geometry.count);
          return Object.freeze({
            index: startRow,
            deleteCount: Math.max(0, state.rows.size - startRow),
            inserted: createResolvedGridRowExtents(
              Math.max(0, rowCount - startRow),
              geometry.count,
              prepared,
              items,
              props,
              measured,
              automaticEstimate,
              startRow,
            ),
          });
        })();
    const result = exposed.mutate(Object.freeze({
      type: 'reconfigure-dense',
      ...(rowPatch === undefined ? {} : { rowPatch }),
      regionPatch: Object.freeze({
        type: 'splice',
        index: prepared.change.index,
        deleteCount: prepared.change.deleteCount,
        inserted: prepared.change.inserted,
      }),
    }) satisfies TrackGridMutation<StableID>);
    return result.ok;
  }

  const rowExtents = createResolvedGridRowExtents(
    rowCount,
    geometry.count,
    prepared,
    items,
    props,
    measured,
    automaticEstimate,
  );
  const result = exposed.mutate(Object.freeze({
    type: 'reconfigure-dense',
    rowGap: props.rowGap,
    columnGap: geometry.gap,
    rowPatch: Object.freeze({
      index: 0,
      deleteCount: state.rows.size,
      inserted: rowExtents,
    }),
    columnPatch: Object.freeze({
      index: 0,
      deleteCount: state.columns.size,
      inserted: Object.freeze(Array.from(
        { length: geometry.count },
        () => createExactVirtualExtent(geometry.extent),
      )),
    }),
    ...(prepared.change === null
      ? {}
      : {
          regionPatch: Object.freeze({
            type: 'splice' as const,
            index: prepared.change.index,
            deleteCount: prepared.change.deleteCount,
            inserted: prepared.change.inserted,
          }),
        }),
  }) satisfies TrackGridMutation<StableID>);
  return result.ok;
}
