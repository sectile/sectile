import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import type { ChartRepresentative, ChartViewState } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import type { ChartScale, ChartTick, ChartViewTransform } from '../../scale.js'
import type { ChartDefinitionState } from '../definition/definition.contracts.js'
import type { ChartPlotInsets, ChartPlotLayout, ChartPlotRect, ChartViewport } from '../layout/layout.contracts.js'
import type { ChartModelState, ChartProfile } from '../model/model.contracts.js'
import { everyLayerProjector } from './every-layer.projector.js'
import { projectChartDefinition } from './project-definition.js'
import { projectChartModel } from './project-model.js'
import { captureChartProjectionInput } from './projection.input.js'

export { CHART_ARC_STRIDE, CHART_CELL_STRIDE, CHART_POINT_STRIDE, CHART_RECTANGLE_STRIDE, getChartDataBatch } from './batches.js'
export { DEFAULT_MAXIMUM_CHART_REPRESENTATIVES, MAXIMUM_CHART_REPRESENTATIVES } from './projection.input.js'

interface ChartProjectionPart {
  readonly layerIndex: number
  /** Stable drawing part within the layer, defaulting to zero. */
  readonly part?: number
}

export interface ChartPointBatch extends ChartProjectionPart {
  readonly type: 'point'
  readonly positions: Float32Array
  readonly radii?: Float32Array
  readonly clip?: ChartPlotRect
  readonly identityIndices: Uint32Array
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly revision?: ChartBatchRevision
}

export interface ChartPolylineBatch extends ChartProjectionPart {
  readonly type: 'polyline'
  readonly hit?: 'segment' | 'radial'
  readonly positions: Float32Array
  readonly offsets: Uint32Array
  readonly draw?: ChartPolylineDraw
  readonly identityIndices: Uint32Array
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly revision?: ChartBatchRevision
}

export interface ChartPolylineDraw {
  /** Screen segments packed as x1, y1, x2, y2. */
  readonly segments: Float32Array
  /** Two indices into the batch's source positions for each segment. */
  readonly endpoints: Uint32Array
  readonly colors?: Uint8Array
  /**
   * What each segment is of its mark, where several segments draw one: 0 the median, 1 and 2 the whisker or wick
   * below and above the body, 3 and 4 the cap at the end of each.
   */
  readonly roles?: Uint8Array
}

export interface ChartRectangleBatch extends ChartProjectionPart {
  readonly type: 'rectangle'
  readonly hit?: 'exact' | 'category-x' | 'category-y'
  readonly rectangles: Float32Array
  readonly identityIndices: Uint32Array
  /** In a treemap, the identity index of the rectangle around each one, or its own where there is none. */
  readonly holders?: Uint32Array
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly revision?: ChartBatchRevision
}

export interface ChartCellBatch extends ChartProjectionPart {
  readonly type: 'cell'
  readonly cells: Float32Array
  readonly identityIndices: Uint32Array
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly reduction?: 'density' | 'sum' | 'mean' | 'minimum' | 'maximum'
  readonly revision?: ChartBatchRevision
}

export interface ChartArcBatch extends ChartProjectionPart {
  readonly type: 'arc'
  readonly hit?: 'outer-first'
  readonly arcs: Float32Array
  readonly identityIndices: Uint32Array
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly revision?: ChartBatchRevision
}

export interface ChartPolygonBatch extends ChartProjectionPart {
  readonly type: 'polygon'
  /** Fan triangles ordered center, first spoke, second spoke. */
  readonly hit?: 'radial'
  readonly positions: Float32Array
  readonly triangles: Uint32Array
  /** One source identity per triangle. */
  readonly identityIndices: Uint32Array
  readonly otherIdentityIndices?: Uint32Array
  /** Two projected source X coordinates per triangle for nearest-knot lookup. */
  readonly knotX?: Float32Array
  readonly opacity?: number
  readonly colors?: Uint8Array
  readonly representatives?: readonly ChartRepresentative[]
  readonly revision?: ChartBatchRevision
}

export type ChartProjectionBatch =
  | ChartPointBatch
  | ChartPolylineBatch
  | ChartRectangleBatch
  | ChartCellBatch
  | ChartPolygonBatch
  | ChartArcBatch

export interface ChartDataPointGeometry {
  readonly type: 'point' | 'polyline'
  readonly positions: Float64Array
  readonly offsets?: Uint32Array
}

export interface ChartDataRectangleGeometry {
  readonly type: 'rectangle'
  readonly segments: Float64Array
}

export interface ChartDataCellGeometry {
  readonly type: 'cell'
  readonly bounds: Float64Array
}

export interface ChartDataArcGeometry {
  readonly type: 'arc'
  readonly arcs: Float64Array
}

export type ChartDataGeometry = ChartDataPointGeometry | ChartDataRectangleGeometry | ChartDataCellGeometry | ChartDataArcGeometry

export interface ChartDataBatch extends ChartProjectionPart {
  readonly type: Exclude<ChartProjectionBatch['type'], 'polygon'>
  /** Screen batch slot when accelerated geometry covers only part of a projection. */
  readonly screenBatchIndex?: number
  readonly xAxisID?: StableID
  readonly yAxisID?: StableID
  readonly geometry: ChartDataGeometry
  readonly values?: Float64Array
  readonly identityIndices: Uint32Array
  readonly representatives: readonly ChartRepresentative[]
  readonly revision: ChartBatchRevision
  readonly colors?: Uint8Array
}

export interface ChartProjectionDiagnostics {
  readonly sourceDatums: number
  readonly representedDatums: number
  readonly emittedPrimitives: number
  readonly aggregateRepresentatives?: number
  readonly visitedIndexNodes?: number
  readonly fullSourceScans?: number
  readonly reusedBatches?: number
  readonly filledVertices?: number
  readonly filledIndices?: number
}

export interface ChartBatchRevision {
  readonly identity: number
  readonly order: number
  readonly value: number
  readonly geometry: number
  readonly aggregate: number
  readonly style: number
  readonly level: number
}

export interface ChartProjectionLayerRevision<ID extends StableID = StableID> extends ChartBatchRevision {
  readonly layerID: ID
  readonly semantic?: number
}

export interface ChartProjectionDelta<ID extends StableID = StableID> {
  readonly enter: readonly ID[]
  readonly update: readonly ID[]
  readonly exit: readonly ID[]
}

export interface ChartRadialGuideLayout<ID extends StableID = StableID> {
  readonly center: Readonly<{ x: number; y: number }>
  readonly radius: number
  readonly spokes: readonly Readonly<{ id: ID; label: string; x: number; y: number }>[]
  readonly ticks: readonly ChartTick<number>[]
}

/**
 * A structurally immutable projection whose typed arrays are borrowed from
 * Chart-owned caches. Consumers must not mutate, transfer, or detach those
 * buffers. Use cloneChartProjection when mutable binary storage is required.
 */
export interface ChartProjection<ID extends StableID = StableID> {
  readonly generation: number
  readonly profile: ChartProfile | 'layered'
  readonly viewport: ChartViewport
  readonly identities: readonly ID[]
  readonly batches: readonly ChartProjectionBatch[]
  readonly dataBatches?: readonly ChartDataBatch[]
  readonly diagnostics: ChartProjectionDiagnostics
  readonly coordinate?: 'cartesian' | 'radial'
  readonly layout?: ChartPlotLayout<ID>
  readonly radialGuides?: ChartRadialGuideLayout<ID>
  readonly layerRevisions?: readonly ChartProjectionLayerRevision<ID>[]
  readonly delta?: ChartProjectionDelta<ID>
}

export interface ChartProjectionInput {
  readonly viewport: ChartViewport
  readonly maximumRepresentatives?: number
  readonly xScale?: ChartScale<number>
  readonly yScale?: ChartScale<number>
  readonly viewTransform?: ChartViewTransform
  readonly view?: ChartViewState
  readonly insets?: ChartPlotInsets
  readonly previous?: ChartProjection
}

export type ChartProjectionSource<ID extends StableID = StableID> = ChartModelState<ID> | ChartDefinitionState<ID>

export function createChartProjection<ID extends StableID>(
  source: ChartProjectionSource<ID>,
  input: ChartProjectionInput,
): ChartProjection<ID> {
  return unwrap(tryCreateChartProjection(source, input))
}

export function tryCreateChartProjection<ID extends StableID>(
  source: ChartProjectionSource<ID>,
  input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  const captured = captureChartProjectionInput(input)
  if (!captured.ok) return captured
  return isDefinitionState(source) ? projectChartDefinition(everyLayerProjector, source, captured.value) : projectChartModel(source, captured.value)
}

function isDefinitionState<ID extends StableID>(source: ChartProjectionSource<ID>): source is ChartDefinitionState<ID> {
  return source !== null && typeof source === 'object' && 'model' in source && 'coordinate' in source && 'layers' in source
}

/**
 * Copies every public typed-array backing buffer into consumer-owned storage.
 * Immutable metadata remains shared, while repeated source views and backing
 * buffers preserve their alias relationships within the returned projection.
 * The operation is O(B) in the distinct borrowed backing-buffer bytes.
 */
export function cloneChartProjection<ID extends StableID>(
  projection: ChartProjection<ID>,
): ChartProjection<ID> {
  const state: ChartProjectionCloneState = {
    buffers: new Map<ArrayBufferLike, ArrayBuffer>(),
    views: new Map<object, object>(),
  }
  const batches = Object.freeze(projection.batches.map((batch) => cloneProjectionBatch(batch, state)))
  const dataBatches = projection.dataBatches === undefined
    ? undefined
    : Object.freeze(projection.dataBatches.map((batch) => cloneDataBatch(batch, state)))
  return Object.freeze({
    ...projection,
    batches,
    ...(dataBatches === undefined ? {} : { dataBatches }),
  })
}

interface ChartProjectionCloneState {
  readonly buffers: Map<ArrayBufferLike, ArrayBuffer>
  readonly views: Map<object, object>
}

function cloneProjectionBatch(
  batch: ChartProjectionBatch,
  state: ChartProjectionCloneState,
): ChartProjectionBatch {
  if (batch.type === 'polygon') return Object.freeze({ ...batch,
    positions: cloneFloat32Array(batch.positions, state), triangles: cloneUint32Array(batch.triangles, state),
    identityIndices: cloneUint32Array(batch.identityIndices, state),
    ...(batch.otherIdentityIndices === undefined ? {} : { otherIdentityIndices: cloneUint32Array(batch.otherIdentityIndices, state) }),
    ...(batch.knotX === undefined ? {} : { knotX: cloneFloat32Array(batch.knotX, state) }),
    ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
  })
  if (batch.type === 'point') {
    return Object.freeze({
      ...batch,
      positions: cloneFloat32Array(batch.positions, state),
      ...(batch.radii === undefined ? {} : { radii: cloneFloat32Array(batch.radii, state) }),
      identityIndices: cloneUint32Array(batch.identityIndices, state),
      ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
    })
  }
  if (batch.type === 'polyline') {
    return Object.freeze({
      ...batch,
      positions: cloneFloat32Array(batch.positions, state),
      offsets: cloneUint32Array(batch.offsets, state),
      ...(batch.draw === undefined ? {} : { draw: Object.freeze({
        segments: cloneFloat32Array(batch.draw.segments, state), endpoints: cloneUint32Array(batch.draw.endpoints, state),
        ...(batch.draw.colors === undefined ? {} : { colors: cloneUint8Array(batch.draw.colors, state) }),
        ...(batch.draw.roles === undefined ? {} : { roles: cloneUint8Array(batch.draw.roles, state) }),
      }) }),
      identityIndices: cloneUint32Array(batch.identityIndices, state),
      ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
    })
  }
  if (batch.type === 'rectangle') {
    return Object.freeze({
      ...batch,
      rectangles: cloneFloat32Array(batch.rectangles, state),
      identityIndices: cloneUint32Array(batch.identityIndices, state),
      ...(batch.holders === undefined ? {} : { holders: cloneUint32Array(batch.holders, state) }),
      ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
    })
  }
  if (batch.type === 'cell') {
    return Object.freeze({
      ...batch,
      cells: cloneFloat32Array(batch.cells, state),
      identityIndices: cloneUint32Array(batch.identityIndices, state),
      ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
    })
  }
  return Object.freeze({
    ...batch,
    arcs: cloneFloat32Array(batch.arcs, state),
    identityIndices: cloneUint32Array(batch.identityIndices, state),
    ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
  })
}

function cloneDataBatch(
  batch: ChartDataBatch,
  state: ChartProjectionCloneState,
): ChartDataBatch {
  return Object.freeze({
    ...batch,
    geometry: cloneDataGeometry(batch.geometry, state),
    ...(batch.values === undefined ? {} : { values: cloneFloat64Array(batch.values, state) }),
    identityIndices: cloneUint32Array(batch.identityIndices, state),
    ...(batch.colors === undefined ? {} : { colors: cloneUint8Array(batch.colors, state) }),
  })
}

function cloneDataGeometry(
  geometry: ChartDataGeometry,
  state: ChartProjectionCloneState,
): ChartDataGeometry {
  if (geometry.type === 'point' || geometry.type === 'polyline') {
    return Object.freeze({
      ...geometry,
      positions: cloneFloat64Array(geometry.positions, state),
      ...(geometry.offsets === undefined ? {} : { offsets: cloneUint32Array(geometry.offsets, state) }),
    })
  }
  if (geometry.type === 'rectangle') {
    return Object.freeze({ ...geometry, segments: cloneFloat64Array(geometry.segments, state) })
  }
  if (geometry.type === 'cell') {
    return Object.freeze({ ...geometry, bounds: cloneFloat64Array(geometry.bounds, state) })
  }
  if (geometry.type === 'arc') {
    return Object.freeze({ ...geometry, arcs: cloneFloat64Array(geometry.arcs, state) })
  }
  throw new TypeError('Chart data geometry type is invalid.')
}

function cloneFloat32Array(value: Float32Array, state: ChartProjectionCloneState): Float32Array {
  const retained = state.views.get(value)
  if (retained !== undefined) return retained as Float32Array
  const cloned = new Float32Array(cloneProjectionBuffer(value.buffer, state), value.byteOffset, value.length)
  state.views.set(value, cloned)
  return cloned
}

function cloneFloat64Array(value: Float64Array, state: ChartProjectionCloneState): Float64Array {
  const retained = state.views.get(value)
  if (retained !== undefined) return retained as Float64Array
  const cloned = new Float64Array(cloneProjectionBuffer(value.buffer, state), value.byteOffset, value.length)
  state.views.set(value, cloned)
  return cloned
}

function cloneUint32Array(value: Uint32Array, state: ChartProjectionCloneState): Uint32Array {
  const retained = state.views.get(value)
  if (retained !== undefined) return retained as Uint32Array
  const cloned = new Uint32Array(cloneProjectionBuffer(value.buffer, state), value.byteOffset, value.length)
  state.views.set(value, cloned)
  return cloned
}

function cloneUint8Array(value: Uint8Array, state: ChartProjectionCloneState): Uint8Array {
  const retained = state.views.get(value)
  if (retained !== undefined) return retained as Uint8Array
  const cloned = new Uint8Array(cloneProjectionBuffer(value.buffer, state), value.byteOffset, value.length)
  state.views.set(value, cloned)
  return cloned
}

function cloneProjectionBuffer(value: ArrayBufferLike, state: ChartProjectionCloneState): ArrayBuffer {
  const retained = state.buffers.get(value)
  if (retained !== undefined) return retained
  const cloned = new ArrayBuffer(value.byteLength)
  new Uint8Array(cloned).set(new Uint8Array(value))
  state.buffers.set(value, cloned)
  return cloned
}
