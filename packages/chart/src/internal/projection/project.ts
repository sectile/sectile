import type { ChartRepresentative, ChartViewState } from '../../contract.js'
import { captureChartProjectionInput, DEFAULT_MAXIMUM_CHART_REPRESENTATIVES, MAXIMUM_CHART_REPRESENTATIVES } from './projection.input.js'
import type { ChartResult } from '../../result.js'
import {
  type ChartScale,
  type ChartTick,
  type ChartViewTransform,
  createContinuousColorScale,
  createLinearScale,
  createOrdinalColorScale,
  IDENTITY_CHART_VIEW_TRANSFORM,
  tryCreateChartViewTransform,
} from '../../scale.js'
import type { ChartBarBodies, ChartDefinitionState, ResolvedChartLayer } from '../definition/definition.contracts.js'
import { placeBarBody } from '../definition/bar-planner.js'
import type {
  ChartAxisLayout,
  ChartPlotInsets,
  ChartPlotRect,
  ChartPlotLayout,
  ChartViewport,
} from '../layout/layout.contracts.js'
import { tryCreateChartPlotLayout } from '../layout/plot.js'
import type { ChartModelState, ChartProfile } from '../model/model.contracts.js'
import {
  measurePackedOrderedVisibleDemand,
  measurePackedVisibleDemand,
  type PackedSelectionBounds,
  readPackedLayerValue,
  selectPackedAggregateFrontier,
  selectPackedOrderedEnvelope,
  measurePackedLineRuns,
  selectPackedLineRun,
  selectPackedVisibleIndices,
} from '../model/layer-owner.js'
import { type ChartModelData, getChartModelData, type PackedChartLayer } from '../model/model.store.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { packClippedLineSegments } from './line-segments.js'
import { clipFilledQuadrilateral, FilledPathWriter, filledVertexLimit } from './filled-path.js'
import { projectBoxParts } from './box-parts.js'
import { projectCandlestickParts } from './candlestick-parts.js'
import { projectSizedPoints, selectSizedPoints } from './sized-points.js'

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

type ChartScreenDataBatch = Exclude<ChartProjectionBatch, ChartPolygonBatch>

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

const chartDataBatchAssociations = new WeakMap<ChartProjection, ReadonlyMap<ChartProjectionBatch, ChartDataBatch>>()

/** Retrieves the accelerated geometry for a screen batch from the same projection. */
export function getChartDataBatch(projection: ChartProjection, screen: ChartProjectionBatch): ChartDataBatch | undefined {
  if (projection.dataBatches === undefined || projection.dataBatches.length === 0) return undefined
  let associations = chartDataBatchAssociations.get(projection)
  if (associations === undefined) {
    const associated = new Map<ChartProjectionBatch, ChartDataBatch>()
    associateDataBatches(projection.batches, projection.dataBatches, (batch, data) => { associated.set(batch, data) })
    chartDataBatchAssociations.set(projection, associated)
    associations = associated
  }
  return associations.get(screen)
}

function associateDataBatches(
  screens: readonly ChartProjectionBatch[],
  dataBatches: readonly ChartDataBatch[],
  add: (screen: ChartProjectionBatch, data: ChartDataBatch) => void,
): void {
  const claimed = new Set<number>()
  const associate = (slot: number, data: ChartDataBatch): void => {
    const screen = screens[slot]
    if (screen?.type !== data.type || screen.layerIndex !== data.layerIndex || claimed.has(slot)
      || (data.part !== undefined && data.part !== (screen.part ?? 0))) return
    claimed.add(slot)
    add(screen, data)
  }
  for (const data of dataBatches) if (data.screenBatchIndex !== undefined) associate(data.screenBatchIndex, data)
  dataBatches.forEach((data, index) => { if (data.screenBatchIndex === undefined) associate(index, data) })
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



/** Packed strides consumed directly by Canvas2D and WebGL2 adapters. */
export const CHART_POINT_STRIDE = 2

export const CHART_RECTANGLE_STRIDE = 4

export const CHART_CELL_STRIDE = 5

export const CHART_ARC_STRIDE = 6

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
  input = captured.value
  if (isDefinitionState(source)) return tryCreateDefinitionProjection(source, input)
  const model = source
  if (input === null || typeof input !== 'object' || !validViewport(input.viewport)) {
    return invalidProjection('Chart projection viewport must have finite positive dimensions and device pixel ratio.')
  }
  const maximum = input.maximumRepresentatives ?? Math.min(model.size, DEFAULT_MAXIMUM_CHART_REPRESENTATIVES)
  if (!Number.isSafeInteger(maximum) || maximum < 0 || maximum > MAXIMUM_CHART_REPRESENTATIVES) {
    return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Chart representative maximum is invalid or exceeds its ceiling.', {
      maximum,
      ceiling: MAXIMUM_CHART_REPRESENTATIVES,
    })
  }
  const transformResult = tryCreateChartViewTransform(input.viewTransform ?? IDENTITY_CHART_VIEW_TRANSFORM)
  if (!transformResult.ok) return transformResult
  const data = getChartModelData<ID>(model)
  const bounds = projectionBounds(data.cartesianBounds)
  const xScale = input.xScale ?? createLinearScale(bounds.x, { start: 0, end: input.viewport.width })
  const yScale = input.yScale ?? createLinearScale(bounds.y, { start: input.viewport.height, end: 0 })
  const quotas = representativeQuotas(data.layers, model.size, maximum)
  const batches: ChartProjectionBatch[] = []
  let representedDatums = 0
  let emittedPrimitives = 0
  for (let layerIndex = 0; layerIndex < data.layers.length; layerIndex += 1) {
    const layer = data.layers[layerIndex] as PackedChartLayer<ID>
    const quota = quotas[layerIndex] ?? 0
    const selected = selectRepresentativeIndices(layer.identityIndices.length, quota)
    representedDatums += selected.length
    emittedPrimitives += selected.length
    const batch = projectLayer(layer, layerIndex, selected, xScale, yScale, transformResult.value, input.viewport)
    if (!batch.ok) return batch
    if (selected.length > 0) batches.push(batch.value)
  }
  const profiles = new Set(data.layers.map((layer) => layer.profile))
  return chartOK(Object.freeze({
    generation: model.generation,
    profile: profiles.size === 1 ? (data.layers[0]?.profile ?? 'layered') : 'layered',
    viewport: Object.freeze({
      width: input.viewport.width,
      height: input.viewport.height,
      ...(input.viewport.devicePixelRatio === undefined ? {} : { devicePixelRatio: input.viewport.devicePixelRatio }),
    }),
    identities: model.identities,
    batches: Object.freeze(batches),
    diagnostics: Object.freeze({ sourceDatums: model.size, representedDatums, emittedPrimitives, fullSourceScans: 0 }),
  }))
}

function isDefinitionState<ID extends StableID>(source: ChartProjectionSource<ID>): source is ChartDefinitionState<ID> {
  return source !== null && typeof source === 'object' && 'model' in source && 'coordinate' in source && 'layers' in source
}

function tryCreateDefinitionProjection<ID extends StableID>(
  source: ChartDefinitionState<ID>,
  input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  if (input === null || typeof input !== 'object' || !validViewport(input.viewport)) {
    return invalidProjection('Chart projection viewport must have finite positive dimensions and device pixel ratio.')
  }
  const model = source.model
  const maximum = input.maximumRepresentatives ?? Math.min(model.size, DEFAULT_MAXIMUM_CHART_REPRESENTATIVES)
  if (!Number.isSafeInteger(maximum) || maximum < 0 || maximum > MAXIMUM_CHART_REPRESENTATIVES) {
    return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Chart representative maximum is invalid or exceeds its ceiling.', {
      maximum,
      ceiling: MAXIMUM_CHART_REPRESENTATIVES,
    })
  }
  if (input.viewTransform !== undefined && (input.viewTransform.xScale !== 1 || input.viewTransform.xOffset !== 0
    || input.viewTransform.yScale !== 1 || input.viewTransform.yOffset !== 0)) {
    return invalidProjection('Declarative chart projection accepts axis-domain view state instead of a renderer-pixel transform.')
  }
  if (source.coordinate.kind === 'radial' && (input.view?.axes.length ?? 0) > 0) {
    return invalidProjection('Radial chart projection does not accept Cartesian axis view state.')
  }
  const transform = IDENTITY_CHART_VIEW_TRANSFORM
  const layoutResult = source.coordinate.kind === 'cartesian'
    ? tryCreateChartPlotLayout(source.axes, input.viewport, input.insets, input.view as ChartViewState<ID> | undefined)
    : chartOK(undefined)
  if (!layoutResult.ok) return layoutResult
  const data = getChartModelData<ID>(model)
  const axisLayouts = new Map<ID, ChartAxisLayout<ID>>()
  if (layoutResult.value !== undefined) for (const axis of layoutResult.value.axes) axisLayouts.set(axis.axis.id, axis)
  const quotaPlan = planDefinitionRepresentativeQuotas(source.layers, data.layers, axisLayouts, data.datumSemantics, maximum)
  if (!quotaPlan.ok) return quotaPlan
  const bandCounts: Array<{ vertices: number; triangles: number } | undefined> = []
  let filledVertices = 0
  let filledIndices = 0
  const vertexLimit = filledVertexLimit(maximum)
  for (let index = 0; index < source.layers.length; index++) {
    const semantics = source.layers[index] as ResolvedChartLayer<ID>
    if (semantics.kind !== 'band') continue
    const layer = data.layers[index] as PackedChartLayer<ID>
    const runs = quotaPlan.value.demands[index]?.lineRuns?.runs ?? []
    const count = { vertices: 0, triangles: 0 }
    const upper = data.datumSemantics.get(layer.id)?.columns.upper
    const result = visitBandPolygons(layer, upper, runs, axisLayouts, semantics, (_points, vertices) => {
      count.vertices += vertices
      count.triangles += vertices - 2
    })
    if (!result.ok) return result
    filledVertices += count.vertices
    filledIndices += count.triangles * 3
    if (filledVertices > vertexLimit || filledIndices > vertexLimit * 3) {
      return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Chart filled geometry exceeds its projection vertex ceiling.',
        { filledVertices, filledIndices, maximumVertices: vertexLimit, maximumIndices: vertexLimit * 3 })
    }
    bandCounts[index] = count
  }
  const batches: ChartProjectionBatch[] = []
  const dataBatches: ChartDataBatch[] = []
  const layerRevisions: ChartProjectionLayerRevision<ID>[] = []
  let representedDatums = 0
  let emittedPrimitives = 0
  let aggregateRepresentatives = 0
  let visitedIndexNodes = quotaPlan.value.visitedIndexNodes
  let carriedQuota = 0
  for (let index = 0; index < source.layers.length; index += 1) {
    const semantics = source.layers[index] as ResolvedChartLayer<ID>
    const layer = data.layers[index] as PackedChartLayer<ID>
    const demand = quotaPlan.value.demands[index] as DefinitionLayerDemand
    const baseQuota = quotaPlan.value.quotas[index] as number
    const availableQuota = demand.reducible ? baseQuota + carriedQuota : baseQuota
    const quota = demand.reducible ? Math.min(demand.visibleDatums, availableQuota) : availableQuota
    const projected = projectDefinitionLayer(
      model, layer, semantics, index, quota, demand, axisLayouts, input.viewport, transform, bandCounts[index],
    )
    if (!projected.ok) return projected
    if (projected.value.dataBatch !== null) {
      const batch = projected.value.dataBatch
      dataBatches.push(batches.length === dataBatches.length ? batch : Object.freeze({ ...batch, screenBatchIndex: batches.length }))
    }
    if (projected.value.batch !== null) batches.push(projected.value.batch)
    for (const part of projected.value.parts ?? []) batches.push(part)
    representedDatums += projected.value.representedDatums
    emittedPrimitives += projected.value.emittedPrimitives
    aggregateRepresentatives += projected.value.aggregateRepresentatives
    visitedIndexNodes += projected.value.visitedIndexNodes
    if (demand.reducible) carriedQuota = availableQuota - projected.value.emittedPrimitives
    const semantic = data.datumSemantics.get(semantics.id)?.revision
    layerRevisions.push(Object.freeze({ layerID: semantics.id, ...projected.value.revision, ...(semantic === undefined ? {} : { semantic }) }))
  }
  const frozenBatches = Object.freeze(batches)
  const frozenRevisions = Object.freeze(layerRevisions)
  const previous = input.previous as ChartProjection<ID> | undefined
  const previousGeometry = new Map(previous?.dataBatches?.map((batch) => [dataPartKey(batch), batch.geometry]) ?? [])
  const reusedBatches = dataBatches.reduce((count, batch) => (
    previousGeometry.get(dataPartKey(batch)) === batch.geometry ? count + 1 : count
  ), 0)
  const projection: ChartProjection<ID> = Object.freeze({
    generation: model.generation,
    profile: source.layers.length === 1 ? (source.layers[0]?.profile ?? 'layered') : 'layered',
    viewport: Object.freeze({ ...input.viewport }),
    identities: model.identities,
    batches: frozenBatches,
    dataBatches: Object.freeze(dataBatches),
    coordinate: source.coordinate.kind,
    ...(layoutResult.value === undefined ? {} : { layout: layoutResult.value }),
    layerRevisions: frozenRevisions,
    delta: projectionDelta(frozenBatches, Object.freeze(dataBatches), frozenRevisions, model.identities, previous),
    diagnostics: Object.freeze({
      sourceDatums: model.size,
      representedDatums,
      emittedPrimitives,
      aggregateRepresentatives,
      visitedIndexNodes,
      fullSourceScans: 0,
      reusedBatches,
      ...(bandCounts.length === 0 ? {} : { filledVertices, filledIndices }),
    }),
  })
  return chartOK(projection)
}

function dataPartKey(batch: ChartDataBatch): string {
  return `${batch.layerIndex}:${batch.part ?? 0}`
}

interface DefinitionLayerDemand {
  readonly visibleDatums: number
  readonly visitedIndexNodes: number
  readonly reducible: boolean
  readonly lineRuns?: ReturnType<typeof measurePackedLineRuns>
  readonly sizedPoints?: ReturnType<typeof selectSizedPoints>
}

interface DefinitionRepresentativeQuotaPlan {
  readonly demands: readonly DefinitionLayerDemand[]
  readonly quotas: Uint32Array
  readonly visitedIndexNodes: number
}

function planDefinitionRepresentativeQuotas<ID extends StableID>(
  semanticsLayers: readonly ResolvedChartLayer<ID>[],
  layers: readonly PackedChartLayer<ID>[],
  axes: ReadonlyMap<ID, ChartAxisLayout<ID>>,
  metadata: ChartModelData<ID>['datumSemantics'],
  maximum: number,
): ChartResult<DefinitionRepresentativeQuotaPlan> {
  const demands: DefinitionLayerDemand[] = []
  const reducibleDemands = new Uint32Array(layers.length)
  let exactDatums = 0
  let reducibleDatums = 0
  let visitedIndexNodes = 0
  for (let index = 0; index < layers.length; index += 1) {
    const semantics = semanticsLayers[index] as ResolvedChartLayer<ID>
    const layer = layers[index] as PackedChartLayer<ID>
    const measured = measureDefinitionLayerDemand(layer, semantics, axes, maximum, metadata.get(layer.id)?.columns.size)
    if (!measured.ok) return measured
    demands.push(measured.value)
    visitedIndexNodes += measured.value.visitedIndexNodes
    if (measured.value.reducible) {
      const required = measured.value.lineRuns?.minimumDatums ?? 0
      if (required > maximum - exactDatums) return exactCeiling(semantics.id, required, maximum - exactDatums)
      exactDatums += required
      reducibleDemands[index] = measured.value.visibleDatums - required
      reducibleDatums += measured.value.visibleDatums - required
      continue
    }
    const remaining = maximum - exactDatums
    if (measured.value.visibleDatums > remaining) {
      return exactCeiling(semantics.id, measured.value.visibleDatums, remaining)
    }
    exactDatums += measured.value.visibleDatums
  }
  const quotas = representativeDemandQuotas(reducibleDemands, reducibleDatums, maximum - exactDatums)
  for (let index = 0; index < demands.length; index += 1) {
    const demand = demands[index] as DefinitionLayerDemand
    if (!demand.reducible) quotas[index] = demand.visibleDatums
    else quotas[index] = (quotas[index] as number) + (demand.lineRuns?.minimumDatums ?? 0)
  }
  return chartOK(Object.freeze({ demands: Object.freeze(demands), quotas, visitedIndexNodes }))
}

function measureDefinitionLayerDemand<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  axes: ReadonlyMap<ID, ChartAxisLayout<ID>>,
  maximum: number,
  sizes: Float64Array | undefined,
): ChartResult<DefinitionLayerDemand> {
  const reducible = (semantics.kind === 'line' && semantics.interpolation !== 'step-after') || semantics.projection !== 'exact'
  if (semantics.kind === 'pie' || semantics.kind === 'donut') {
    if (layer.index.kind !== 'radial') return invalidProjection('Radial layer index is unavailable.')
    return chartOK(Object.freeze({
      visibleDatums: layer.index.total === 0 ? 0 : layer.owner.size,
      visitedIndexNodes: 1,
      reducible: false,
    }))
  }
  const xAxis = semantics.xAxis === undefined ? undefined : axes.get(semantics.xAxis)
  const yAxis = semantics.yAxis === undefined ? undefined : axes.get(semantics.yAxis)
  if (xAxis === undefined || yAxis === undefined) return invalidProjection('Cartesian layer axes are unavailable in the plot layout.')
  if (semantics.sizing !== undefined && sizes !== undefined) {
    const sizedPoints = selectSizedPoints(layer, sizes, semantics.sizing, xAxis, yAxis, maximum)
    return chartOK({ visibleDatums: sizedPoints.visibleDatums, visitedIndexNodes: sizedPoints.visitedNodes, sizedPoints, reducible: false })
  }
  if (semantics.kind === 'line' || semantics.kind === 'band') {
    const domain = geometryDomain(xAxis)
    if (semantics.lineRuns !== undefined) {
      const lineRuns = measurePackedLineRuns(layer.owner, semantics.lineRuns, domain.minimum, domain.maximum, maximum)
      return chartOK({ visibleDatums: lineRuns.visibleDatums, visitedIndexNodes: lineRuns.visitedNodes, reducible, lineRuns })
    }
    const measured = measurePackedOrderedVisibleDemand(layer.owner, domain.minimum, domain.maximum)
    return chartOK(Object.freeze({
      visibleDatums: measured.visibleDatums,
      visitedIndexNodes: measured.visitedNodes,
      reducible,
    }))
  }
  const bounds = cartesianSelectionBounds(xAxis, yAxis)
  const selectionBounds = semantics.kind === 'heatmap' ? heatmapSelectionBounds(semantics, bounds) : bounds
  const measured = measurePackedVisibleDemand(layer.owner, selectionBounds)
  return chartOK(Object.freeze({
    visibleDatums: measured.visibleDatums,
    visitedIndexNodes: measured.visitedNodes,
    reducible,
  }))
}

interface DefinitionLayerProjection {
  readonly batch: ChartProjectionBatch | null
  readonly dataBatch: ChartDataBatch | null
  readonly parts?: readonly ChartProjectionBatch[]
  readonly representedDatums: number
  readonly emittedPrimitives: number
  readonly aggregateRepresentatives: number
  readonly visitedIndexNodes: number
  readonly revision: ChartBatchRevision
}

function projectDefinitionLayer<ID extends StableID>(
  model: ChartModelState<ID>,
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  layerIndex: number,
  quota: number,
  demand: DefinitionLayerDemand,
  axes: ReadonlyMap<ID, ChartAxisLayout<ID>>,
  viewport: ChartViewport,
  transform: ChartViewTransform,
  filled?: { readonly vertices: number; readonly triangles: number },
): ChartResult<DefinitionLayerProjection> {
  const revision = batchRevision(layer, 0)
  const visibleDemand = demand.visibleDatums
  if (semantics.kind === 'pie' || semantics.kind === 'donut') {
    if (layer.index.kind !== 'radial') return invalidProjection('Radial layer index is unavailable.')
    if (layer.index.total === 0) return chartOK({ batch: null, dataBatch: null, representedDatums: 0, emittedPrimitives: 0, aggregateRepresentatives: 0, visitedIndexNodes: 1, revision })
    if (quota < visibleDemand) return exactCeiling(semantics.id, visibleDemand, quota)
    const selected = Uint32Array.from({ length: layer.owner.size }, (_, index) => index)
    const batch = projectArcs(layer, layerIndex, selected, viewport, transform)
    if (!batch.ok) return batch
    const exact = createExactProjectionBatch(model, layer, semantics, batch.value, revision)
    return chartOK({ batch: exact.batch, dataBatch: exact.dataBatch, representedDatums: selected.length, emittedPrimitives: selected.length, aggregateRepresentatives: 0, visitedIndexNodes: 1, revision })
  }
  const xAxis = semantics.xAxis === undefined ? undefined : axes.get(semantics.xAxis)
  const yAxis = semantics.yAxis === undefined ? undefined : axes.get(semantics.yAxis)
  if (xAxis === undefined || yAxis === undefined) return invalidProjection('Cartesian layer axes are unavailable in the plot layout.')
  if (demand.sizedPoints !== undefined && semantics.sizing !== undefined) {
    const sizes = getChartModelData<ID>(model).datumSemantics.get(layer.id)?.columns.size
    if (sizes === undefined) return invalidProjection('Scatter size data is unavailable.')
    const { indices } = demand.sizedPoints
    const points = projectSizedPoints(layer, sizes, semantics.sizing, layerIndex, indices, xAxis, yAxis)
    return chartOK({ batch: indices.length === 0 ? null : decorateExactBatch(model, points, revision, points.positions), dataBatch: null,
      representedDatums: indices.length, emittedPrimitives: indices.length, aggregateRepresentatives: 0, visitedIndexNodes: 0, revision })
  }
  if (semantics.kind === 'band' && demand.lineRuns !== undefined && filled !== undefined) {
    const upper = getChartModelData<ID>(model).datumSemantics.get(layer.id)?.columns.upper
    const builder = new FilledPathWriter(filled.vertices, filled.triangles, 'nearest-x')
    const result = visitBandPolygons(layer, upper, demand.lineRuns.runs, axes, semantics, (points, count, first, second, firstX, secondX) => {
      builder.append(points, count, layer.identityOffset + first, layer.identityOffset + second, firstX, secondX)
    })
    if (!result.ok) return result
    return chartOK({ batch: filled.triangles === 0 ? null : Object.freeze({ ...builder.finish(layerIndex), opacity: 0.24, revision }),
      dataBatch: null, representedDatums: visibleDemand, emittedPrimitives: visibleDemand, aggregateRepresentatives: 0, visitedIndexNodes: 0, revision })
  }
  const xScale = geometryScale(xAxis)
  const yScale = geometryScale(yAxis)
  const cartesianBounds = cartesianSelectionBounds(xAxis, yAxis)
  if (semantics.kind === 'line') {
    if (demand.lineRuns !== undefined) return projectLineRuns(model, layer, layerIndex, demand.lineRuns, quota, xScale, yScale, transform, {
      x: xAxis.descriptor.range.start, y: yAxis.descriptor.range.end,
      width: xAxis.descriptor.range.end - xAxis.descriptor.range.start, height: yAxis.descriptor.range.start - yAxis.descriptor.range.end,
    }, semantics.interpolation === 'step-after')
    const domain = geometryDomain(xAxis)
    const selected = selectPackedOrderedEnvelope(layer.owner, domain.minimum, domain.maximum, Math.max(1, Math.floor(xAxis.descriptor.range.end - xAxis.descriptor.range.start)), quota)
    if (selected.indices.length === 0 && visibleDemand > 0) return exactCeiling(semantics.id, visibleDemand, quota)
    const batch = projectPolyline(layer, layerIndex, selected.indices, xScale, yScale, transform)
    const lineRevision = batchRevision(layer, selected.aggregated ? selected.indices.length : 0)
    if (!batch.ok) return batch
    const exact = createExactProjectionBatch(model, layer, semantics, batch.value, lineRevision)
    return chartOK({ batch: exact.batch, dataBatch: exact.dataBatch, representedDatums: selected.indices.length, emittedPrimitives: selected.indices.length, aggregateRepresentatives: 0, visitedIndexNodes: selected.visitedNodes, revision: lineRevision })
  }
  if (semantics.kind === 'scatter' && semantics.projection === 'density') {
    const selected = selectPackedAggregateFrontier(layer.owner, quota, cartesianBounds)
    if (selected.overflow) return exactCeiling(semantics.id, selected.visibleDatums, quota)
    const batch = projectAggregateCells(layerIndex, selected.entries, xScale, yScale, transform, 'density')
    if (!batch.ok) return batch
    const aggregateRevision = batchRevision(layer, selected.entries.length)
    const decorated = Object.freeze({ ...batch.value, revision: aggregateRevision })
    return chartOK({ batch: decorated, dataBatch: createDataBatch(layer, semantics, decorated, aggregateRevision), representedDatums: selected.visibleDatums, emittedPrimitives: selected.entries.length, aggregateRepresentatives: selected.entries.length, visitedIndexNodes: selected.visitedNodes, revision: aggregateRevision })
  }
  if (semantics.kind === 'heatmap' && semantics.projection === 'heatmap-aggregate') {
    const heatBounds = heatmapSelectionBounds(semantics, cartesianBounds)
    const selected = selectPackedAggregateFrontier(layer.owner, quota, heatBounds)
    if (selected.overflow) return exactCeiling(semantics.id, selected.visibleDatums, quota)
    const reduction = semantics.reduction ?? 'sum'
    const entries = semantics.heatmap === undefined ? selected.entries : selected.entries.map((entry) => Object.freeze({
      ...entry,
      minimumX: semantics.heatmap?.xEdges[Math.max(0, Math.floor(entry.minimumX))] as number,
      maximumX: semantics.heatmap?.xEdges[Math.min(semantics.heatmap.xEdges.length - 1, Math.ceil(entry.maximumX))] as number,
      minimumY: semantics.heatmap?.yEdges[Math.max(0, Math.floor(entry.minimumY))] as number,
      maximumY: semantics.heatmap?.yEdges[Math.min(semantics.heatmap.yEdges.length - 1, Math.ceil(entry.maximumY))] as number,
    }))
    const batch = projectAggregateCells(layerIndex, entries, xScale, yScale, transform, reduction)
    if (!batch.ok) return batch
    const aggregateRevision = batchRevision(layer, selected.entries.length)
    const decorated = Object.freeze({ ...batch.value, revision: aggregateRevision })
    return chartOK({ batch: decorated, dataBatch: createDataBatch(layer, semantics, decorated, aggregateRevision), representedDatums: selected.visibleDatums, emittedPrimitives: selected.entries.length, aggregateRepresentatives: selected.entries.length, visitedIndexNodes: selected.visitedNodes, revision: aggregateRevision })
  }
  const selectionBounds = semantics.kind === 'heatmap' ? heatmapSelectionBounds(semantics, cartesianBounds) : cartesianBounds
  const visible = selectPackedVisibleIndices(layer.owner, selectionBounds, quota)
  if (visible.overflow) return exactCeiling(semantics.id, visible.visibleDatums, quota)
  const selected = visible.indices
  if (semantics.kind === 'box') {
    const summaries = getChartModelData<ID>(model).datumSemantics.get(layer.id)?.columns.summaries
    if (summaries === undefined) return invalidProjection('Box summaries must be available before projection.')
    const geometry = projectBoxParts(layer, summaries, layerIndex, selected, xAxis, yAxis)
    if (!geometry.ok) return geometry
    const body = decorateExactBatch(model, geometry.value.body, revision, geometry.value.body.identityIndices)
    const faint = body.colors?.slice()
    if (faint !== undefined) for (let offset = 3; offset < faint.length; offset += 4) faint[offset] = 64
    const strokes = decorateExactBatch(model, geometry.value.strokes, revision, geometry.value.strokes.identityIndices)
    const parts: ChartProjectionBatch[] = []
    if (body.identityIndices.length > 0) parts.push(Object.freeze({ ...body, ...(faint === undefined ? {} : { colors: faint }) }))
    if (strokes.draw !== undefined && strokes.identityIndices.length > 0) parts.push(colorStrokes(strokes, strokes.draw))
    return chartOK({ batch: null, dataBatch: null, parts, representedDatums: selected.length,
      emittedPrimitives: selected.length, aggregateRepresentatives: 0, visitedIndexNodes: visible.visitedNodes, revision })
  }
  if (semantics.kind === 'candlestick') {
    const prices = getChartModelData<ID>(model).datumSemantics.get(layer.id)?.columns.prices
    if (prices === undefined || semantics.candlestickBody === undefined) return invalidProjection('Candlestick prices must be available before projection.')
    const geometry = projectCandlestickParts(layer, prices, layerIndex, selected, xAxis, yAxis, semantics.candlestickBody)
    if (!geometry.ok) return geometry
    const body = decorateExactBatch(model, geometry.value.body, revision, geometry.value.body.identityIndices)
    const wicks = decorateExactBatch(model, geometry.value.wicks, revision, geometry.value.wicks.identityIndices)
    const parts: ChartProjectionBatch[] = []
    if (body.identityIndices.length > 0) parts.push(body)
    // Candles without a single wick keep the batch, since it alone says which end of a body is the close.
    if (wicks.draw !== undefined && wicks.identityIndices.length > 0) parts.push(colorStrokes(wicks, wicks.draw))
    return chartOK({ batch: null, dataBatch: null, parts, representedDatums: selected.length,
      emittedPrimitives: selected.length, aggregateRepresentatives: 0, visitedIndexNodes: visible.visitedNodes, revision })
  }
  let batch: ChartResult<ChartScreenDataBatch>
  const interval = semantics.kind === 'interval'
  const waterfall = semantics.kind === 'waterfall'
  const rectangle = semantics.kind === 'bar' || interval || waterfall
  const clip = (semantics.barPlacement !== undefined || interval || waterfall) && selected.some((index) =>
    rectangleExceedsBounds(layer, index, cartesianBounds) || (interval && readPackedLayerValue(layer.owner, index, 0) === readPackedLayerValue(layer.owner, index, 2)))
    ? cartesianBounds : undefined
  if (semantics.kind === 'scatter') batch = projectPoints(layer, layerIndex, selected, xScale, yScale, transform)
  else if (rectangle) batch = projectRectangles(layer, layerIndex, selected, xScale, yScale, transform, clip,
    interval ? 'exact' : xAxis.axis.scale === 'categorical' ? 'category-x' : 'category-y')
  else batch = projectDefinitionCells(layer, semantics, layerIndex, selected, xScale, yScale, transform)
  if (!batch.ok) return batch
  const bodies = semantics.barBodies
  // Bodies are sized in pixels, so no data geometry can stand in for them.
  const exact = clip === undefined && bodies === undefined ? createExactProjectionBatch(model, layer, semantics, batch.value, revision)
    : { batch: decorateExactBatch(model, bodies === undefined || batch.value.type !== 'rectangle' ? batch.value
      : placeBars(batch.value, bodies, semantics.barSlot?.index ?? 0, xAxis.axis.scale === 'categorical' ? xAxis : yAxis, transform), revision, selected), dataBatch: null }
  return chartOK({ batch: exact.batch, dataBatch: exact.dataBatch, representedDatums: selected.length, emittedPrimitives: selected.length, aggregateRepresentatives: 0, visitedIndexNodes: visible.visitedNodes, revision })
}

function visitBandPolygons<ID extends StableID>(
  layer: PackedChartLayer<ID>, upper: Float64Array | undefined, runs: ReturnType<typeof measurePackedLineRuns>['runs'],
  axes: ReadonlyMap<ID, ChartAxisLayout<ID>>, semantics: ResolvedChartLayer<ID>,
  visit: (points: Float64Array, count: number, first: number, second: number, firstX: number, secondX: number) => void,
): ChartResult<void> {
  const xAxis = semantics.xAxis === undefined ? undefined : axes.get(semantics.xAxis)
  const yAxis = semantics.yAxis === undefined ? undefined : axes.get(semantics.yAxis)
  if (upper === undefined || xAxis === undefined || yAxis === undefined) return invalidProjection('Band values and axes must be available before projection.')
  const plot = { x: xAxis.descriptor.range.start, y: yAxis.descriptor.range.end,
    width: xAxis.descriptor.range.end - xAxis.descriptor.range.start, height: yAxis.descriptor.range.start - yAxis.descriptor.range.end }
  const points = new Float64Array(16)
  const scratch = new Float64Array(16)
  for (const { start, end } of runs) {
    let left: number | null = null
    let low: number | null = null
    let high: number | null = null
    for (let index = start; index < end; index++) {
      const x = projectedAxis(readPackedLayerValue(layer.owner, index, 0), xAxis.geometryScale, 1, 0)
      const lower = projectedAxis(readPackedLayerValue(layer.owner, index, 1), yAxis.geometryScale, 1, 0)
      const top = projectedAxis(upper[index] as number, yAxis.geometryScale, 1, 0)
      if (x === null || lower === null || top === null) return invalidProjection('Band geometry must remain finite.')
      if (left !== null && low !== null && high !== null && (low !== high || lower !== top)) {
        points[0] = left; points[1] = low
        points[2] = left; points[3] = high
        points[4] = x; points[5] = top
        points[6] = x; points[7] = lower
        const count = clipFilledQuadrilateral(points, scratch, plot)
        if (count >= 3) visit(points, count, index - 1, index, left, x)
      }
      left = x
      low = lower
      high = top
    }
  }
  return chartOK(undefined)
}

function projectLineRuns<ID extends StableID>(
  model: ChartModelState<ID>, layer: PackedChartLayer<ID>, layerIndex: number, planned: ReturnType<typeof measurePackedLineRuns>, quota: number,
  xScale: ChartScale<number>, yScale: ChartScale<number>, transform: ChartViewTransform,
  plot: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  stepAfter: boolean,
): ChartResult<DefinitionLayerProjection> {
  if (planned.minimumDatums > quota) return exactCeiling(layer.id, planned.minimumDatums, quota)
  const extras = Uint32Array.from(planned.runs, ({ start, end }) => Math.max(0, end - start - 2))
  const extraBudgets = representativeDemandQuotas(extras, planned.visibleDatums - planned.minimumDatums, quota - planned.minimumDatums)
  const singles: number[] = []
  const connected: number[] = []
  const offsets = [0]
  let visitedIndexNodes = 0
  for (let index = 0; index < planned.runs.length; index++) {
    const run = planned.runs[index]
    if (run === undefined) continue
    if (run.end - run.start === 1) {
      const y = projectedAxis(readPackedLayerValue(layer.owner, run.start, 1), yScale, transform.yScale, transform.yOffset)
      if (y !== null && y >= plot.y && y <= plot.y + plot.height) singles.push(run.start)
      continue
    }
    const selected = selectPackedLineRun(layer.owner, run, 2 + (extraBudgets[index] as number))
    for (const row of selected.indices) connected.push(row)
    offsets.push(connected.length)
    visitedIndexNodes += selected.visitedNodes
  }
  const revision = batchRevision(layer, 0)
  const parts: ChartProjectionBatch[] = []
  if (connected.length > 0) {
    const points = projectPoints(layer, layerIndex, Uint32Array.from(connected), xScale, yScale, transform)
    if (!points.ok) return points
    const positions = points.value.positions
    const runs = Uint32Array.from(offsets)
    const line = decorateExactBatch(model, { ...points.value, type: 'polyline', hit: 'segment', positions, offsets: runs }, revision, positions)
    const draw = packClippedLineSegments(positions, runs, plot, line.colors, stepAfter)
    if (draw.segments.length > 0 && line.type === 'polyline') parts.push(Object.freeze({ ...line, draw }))
  }
  if (singles.length > 0) {
    const points = projectPoints(layer, layerIndex, Uint32Array.from(singles), xScale, yScale, transform)
    if (!points.ok) return points
    parts.push(decorateExactBatch(model, { ...points.value, part: 1 }, revision, points.value.positions))
  }
  const representedDatums = connected.length + singles.length
  return chartOK({ batch: null, dataBatch: null, parts, representedDatums, emittedPrimitives: representedDatums,
    aggregateRepresentatives: 0, visitedIndexNodes, revision })
}

function cartesianSelectionBounds<ID extends StableID>(
  xAxis: ChartAxisLayout<ID>,
  yAxis: ChartAxisLayout<ID>,
): PackedSelectionBounds {
  return Object.freeze({
    minimumX: xAxis.descriptor.geometryDomain.minimum,
    maximumX: xAxis.descriptor.geometryDomain.maximum,
    minimumY: yAxis.descriptor.geometryDomain.minimum,
    maximumY: yAxis.descriptor.geometryDomain.maximum,
  })
}

function heatmapSelectionBounds<ID extends StableID>(
  semantics: ResolvedChartLayer<ID>,
  bounds: PackedSelectionBounds,
): PackedSelectionBounds {
  if (semantics.heatmap === undefined) return bounds
  const x = edgeSlotRange(semantics.heatmap.xEdges, bounds.minimumX, bounds.maximumX)
  const y = edgeSlotRange(semantics.heatmap.yEdges, bounds.minimumY, bounds.maximumY)
  return Object.freeze({ minimumX: x.start, maximumX: x.end, minimumY: y.start, maximumY: y.end })
}

function edgeSlotRange(edges: Float64Array, minimum: number, maximum: number): { readonly start: number; readonly end: number } {
  let low = 0; let high = edges.length
  while (low < high) { const middle = (low + high) >>> 1; if ((edges[middle] as number) <= minimum) low = middle + 1; else high = middle }
  const start = Math.max(0, Math.min(edges.length - 1, low - 1))
  low = 0; high = edges.length
  while (low < high) { const middle = (low + high) >>> 1; if ((edges[middle] as number) < maximum) low = middle + 1; else high = middle }
  const end = Math.max(start, Math.min(edges.length - 1, low))
  return { start, end }
}

function projectDefinitionCells<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  layerIndex: number,
  selected: Uint32Array,
  xScale: ChartScale<number>,
  yScale: ChartScale<number>,
  transform: ChartViewTransform,
): ChartResult<ChartCellBatch> {
  if (semantics.heatmap === undefined) return projectCells(layer, layerIndex, selected, xScale, yScale, transform)
  const cells = new Float32Array(selected.length * CHART_CELL_STRIDE)
  const identities = new Uint32Array(selected.length)
  let minimumValue = Number.POSITIVE_INFINITY
  let maximumValue = Number.NEGATIVE_INFINITY
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const column = readPackedLayerValue(layer.owner, source, 0)
    const row = readPackedLayerValue(layer.owner, source, 1)
    const x1 = projectedAxis(semantics.heatmap.xEdges[column] as number, xScale, transform.xScale, transform.xOffset)
    const x2 = projectedAxis(semantics.heatmap.xEdges[column + 1] as number, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(semantics.heatmap.yEdges[row] as number, yScale, transform.yScale, transform.yOffset)
    const y2 = projectedAxis(semantics.heatmap.yEdges[row + 1] as number, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || x2 === null || y1 === null || y2 === null) return invalidProjection('Heatmap cell cannot be represented by its axes.')
    const value = readPackedLayerValue(layer.owner, source, 2)
    minimumValue = Math.min(minimumValue, value)
    maximumValue = Math.max(maximumValue, value)
    const target = output * CHART_CELL_STRIDE
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.abs(x2 - x1); cells[target + 3] = Math.abs(y2 - y1); cells[target + 4] = value
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Heatmap cell exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + source
  }
  const colors = heatmapColors(cells, minimumValue, maximumValue)
  return chartOK({ type: 'cell', layerIndex, cells, colors, identityIndices: identities })
}

function projectAggregateCells(
  layerIndex: number,
  entries: readonly import('../model/layer-owner.js').PackedAggregateSelectionEntry[],
  xScale: ChartScale<number>,
  yScale: ChartScale<number>,
  transform: ChartViewTransform,
  reduction: 'density' | 'sum' | 'mean' | 'minimum' | 'maximum',
): ChartResult<ChartCellBatch> {
  const cells = new Float32Array(entries.length * CHART_CELL_STRIDE)
  const identityIndices = new Uint32Array(entries.length)
  identityIndices.fill(0xffff_ffff)
  const representatives: ChartRepresentative[] = []
  let minimumValue = Number.POSITIVE_INFINITY
  let maximumValue = Number.NEGATIVE_INFINITY
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index] as import('../model/layer-owner.js').PackedAggregateSelectionEntry
    const x1 = projectedAxis(entry.minimumX, xScale, transform.xScale, transform.xOffset)
    const x2 = projectedAxis(entry.maximumX, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(entry.minimumY, yScale, transform.yScale, transform.yOffset)
    const y2 = projectedAxis(entry.maximumY, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || x2 === null || y1 === null || y2 === null) return invalidProjection('Aggregate cell cannot be represented by its axes.')
    const value = reduction === 'density' ? entry.count
      : reduction === 'sum' ? entry.sum
        : reduction === 'mean' ? entry.sum / entry.count
          : reduction === 'minimum' ? entry.minimumValue : entry.maximumValue
    minimumValue = Math.min(minimumValue, value); maximumValue = Math.max(maximumValue, value)
    const target = index * CHART_CELL_STRIDE
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.max(1, Math.abs(x2 - x1)); cells[target + 3] = Math.max(1, Math.abs(y2 - y1)); cells[target + 4] = value
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Aggregate cell exceeds finite packed geometry.')
    representatives.push(Object.freeze({
      kind: 'aggregate', reduction, count: entry.count,
      bounds: Object.freeze({ minimumX: entry.minimumX, maximumX: entry.maximumX, minimumY: entry.minimumY, maximumY: entry.maximumY }),
    }))
  }
  return chartOK({
    type: 'cell', layerIndex, cells, identityIndices, representatives: Object.freeze(representatives), reduction,
    colors: heatmapColors(cells, minimumValue, maximumValue),
  })
}

interface DataGeometryCacheEntry {
  readonly geometry: ChartDataGeometry
  readonly selectionToken: object
  readonly identityIndices: Uint32Array
  readonly aggregateBounds?: Float64Array
  /** The cell edges the geometry was read from. The packed layer knows cells only by column and row. */
  readonly heatmap?: ResolvedChartLayer['heatmap']
}

const dataGeometryCache = new WeakMap<object, Map<string, DataGeometryCacheEntry>>()

const MAX_DATA_GEOMETRIES_PER_OWNER = 8

function createDataBatch<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  batch: ChartScreenDataBatch,
  revision: ChartBatchRevision,
  geometryEntry = resolveDataGeometryCacheEntry(layer, semantics, batch, revision),
): ChartDataBatch {
  const representatives = batch.representatives ?? Object.freeze([])
  const values = batch.type === 'cell'
    ? Float64Array.from({ length: batch.cells.length / CHART_CELL_STRIDE }, (_, index) => batch.cells[index * CHART_CELL_STRIDE + 4] as number)
    : undefined
  return Object.freeze({
    type: batch.type,
    layerIndex: batch.layerIndex,
    ...(batch.part === undefined ? {} : { part: batch.part }),
    ...(semantics.xAxis === undefined ? {} : { xAxisID: semantics.xAxis }),
    ...(semantics.yAxis === undefined ? {} : { yAxisID: semantics.yAxis }),
    geometry: geometryEntry.geometry,
    ...(values === undefined ? {} : { values }),
    identityIndices: batch.identityIndices,
    representatives,
    revision,
    ...(batch.colors === undefined ? {} : { colors: batch.colors }),
  })
}

function resolveDataGeometryCacheEntry<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  batch: ChartProjectionBatch,
  revision: ChartBatchRevision,
): DataGeometryCacheEntry {
  const key = dataGeometryKey(batch, revision)
  let retained = dataGeometryCache.get(layer.owner.geometryToken)
  if (retained === undefined) { retained = new Map(); dataGeometryCache.set(layer.owner.geometryToken, retained) }
  const cached = retained.get(key)
  const { heatmap } = semantics
  if (cached !== undefined && sameNumbers(cached.heatmap?.xEdges, heatmap?.xEdges) && sameNumbers(cached.heatmap?.yEdges, heatmap?.yEdges)
    && sameDataGeometrySelection(cached, batch)) return cached
  const entry = dataGeometryCacheEntry(batch, buildDataGeometry(layer, semantics, batch), heatmap)
  if (cached === undefined && retained.size >= MAX_DATA_GEOMETRIES_PER_OWNER) retained.delete(retained.keys().next().value as string)
  retained.set(key, entry)
  return entry
}

function dataGeometryCacheEntry(
  batch: ChartProjectionBatch,
  geometry: ChartDataGeometry,
  heatmap: ResolvedChartLayer['heatmap'],
): DataGeometryCacheEntry {
  const representatives = batch.representatives ?? []
  let aggregateBounds: Float64Array | undefined
  if (representatives.some((representative) => representative.kind === 'aggregate')) {
    aggregateBounds = new Float64Array(representatives.length * 4)
    aggregateBounds.fill(Number.NaN)
    for (let index = 0; index < representatives.length; index += 1) {
      const representative = representatives[index]
      if (representative?.kind !== 'aggregate') continue
      const offset = index * 4
      aggregateBounds[offset] = representative.bounds.minimumX
      aggregateBounds[offset + 1] = representative.bounds.maximumX
      aggregateBounds[offset + 2] = representative.bounds.minimumY
      aggregateBounds[offset + 3] = representative.bounds.maximumY
    }
  }
  return Object.freeze({
    geometry,
    selectionToken: Object.freeze({}),
    identityIndices: batch.identityIndices,
    ...(aggregateBounds === undefined ? {} : { aggregateBounds }),
    ...(heatmap === undefined ? {} : { heatmap }),
  })
}

function sameNumbers(left: ArrayLike<number> | undefined, right: ArrayLike<number> | undefined): boolean {
  if (left === right) return true
  if (left === undefined || right === undefined || left.length !== right.length) return false
  for (let index = 0; index < right.length; index += 1) {
    if (left[index] !== right[index]) return false
  }
  return true
}

function sameDataGeometrySelection(
  cached: DataGeometryCacheEntry,
  batch: ChartProjectionBatch,
): boolean {
  if (!sameNumbers(cached.identityIndices, batch.identityIndices)) return false
  const representatives = batch.representatives ?? []
  if (cached.aggregateBounds === undefined) {
    return !representatives.some((representative) => representative.kind === 'aggregate')
  }
  if (cached.aggregateBounds.length !== representatives.length * 4) return false
  for (let index = 0; index < representatives.length; index += 1) {
    const representative = representatives[index]
    const offset = index * 4
    if (representative?.kind !== 'aggregate') {
      if (!Number.isNaN(cached.aggregateBounds[offset])) return false
      continue
    }
    if (cached.aggregateBounds[offset] !== representative.bounds.minimumX
      || cached.aggregateBounds[offset + 1] !== representative.bounds.maximumX
      || cached.aggregateBounds[offset + 2] !== representative.bounds.minimumY
      || cached.aggregateBounds[offset + 3] !== representative.bounds.maximumY) return false
  }
  return true
}

function buildDataGeometry<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  batch: ChartProjectionBatch,
): ChartDataGeometry {
  if (batch.type === 'point' || batch.type === 'polyline') {
    const positions = new Float64Array(batch.identityIndices.length * 2)
    for (let index = 0; index < batch.identityIndices.length; index += 1) {
      const source = (batch.identityIndices[index] as number) - layer.identityOffset
      positions[index * 2] = readPackedLayerValue(layer.owner, source, 0)
      positions[index * 2 + 1] = readPackedLayerValue(layer.owner, source, 1)
    }
    return Object.freeze({
      type: batch.type,
      positions,
      ...(batch.type === 'polyline' ? { offsets: batch.offsets } : {}),
    })
  }
  if (batch.type === 'rectangle') {
    const segments = new Float64Array(batch.identityIndices.length * 4)
    for (let index = 0; index < batch.identityIndices.length; index += 1) {
      const source = (batch.identityIndices[index] as number) - layer.identityOffset
      for (let component = 0; component < 4; component += 1) {
        segments[index * 4 + component] = readPackedLayerValue(layer.owner, source, component)
      }
    }
    return Object.freeze({ type: 'rectangle', segments })
  }
  if (batch.type === 'cell') {
    const bounds = new Float64Array(batch.identityIndices.length * 4)
    for (let index = 0; index < batch.identityIndices.length; index += 1) {
      const representative = batch.representatives?.[index]
      if (representative?.kind === 'aggregate') {
        bounds[index * 4] = representative.bounds.minimumX
        bounds[index * 4 + 1] = representative.bounds.minimumY
        bounds[index * 4 + 2] = representative.bounds.maximumX
        bounds[index * 4 + 3] = representative.bounds.maximumY
        continue
      }
      const source = (batch.identityIndices[index] as number) - layer.identityOffset
      const column = readPackedLayerValue(layer.owner, source, 0)
      const row = readPackedLayerValue(layer.owner, source, 1)
      const x1 = semantics.heatmap?.xEdges[column] ?? column
      const x2 = semantics.heatmap?.xEdges[column + 1] ?? column + 1
      const y1 = semantics.heatmap?.yEdges[row] ?? row
      const y2 = semantics.heatmap?.yEdges[row + 1] ?? row + 1
      bounds[index * 4] = Math.min(x1, x2)
      bounds[index * 4 + 1] = Math.min(y1, y2)
      bounds[index * 4 + 2] = Math.max(x1, x2)
      bounds[index * 4 + 3] = Math.max(y1, y2)
    }
    return Object.freeze({ type: 'cell', bounds })
  }
  const arcs = new Float64Array(batch.identityIndices.length * 4)
  const total = layer.index.kind === 'radial' ? layer.index.total : 0
  let cumulative = 0
  let output = 0
  for (let source = 0; source < layer.owner.size && output < batch.identityIndices.length; source += 1) {
    const value = readPackedLayerValue(layer.owner, source, 0)
    const start = total === 0 ? 0 : cumulative / total * Math.PI * 2
    cumulative += value
    if ((batch.identityIndices[output] as number) !== layer.identityOffset + source) continue
    arcs[output * 4] = readPackedLayerValue(layer.owner, source, 1)
    arcs[output * 4 + 1] = readPackedLayerValue(layer.owner, source, 2)
    arcs[output * 4 + 2] = start
    arcs[output * 4 + 3] = total === 0 ? 0 : cumulative / total * Math.PI * 2
    output += 1
  }
  return Object.freeze({ type: 'arc', arcs })
}

const keyFloat = new Float64Array(1)

const keyWords = new Uint32Array(keyFloat.buffer)

/** Folds both 32-bit halves of a float64 into an FNV-1a hash without formatting the number. */
function hashFloat(hash: number, value: number): number {
  keyFloat[0] = value
  return Math.imul(Math.imul(hash ^ (keyWords[0] as number), 16_777_619) ^ (keyWords[1] as number), 16_777_619)
}

/** A cache key only; `sameDataGeometrySelection` confirms every hit exactly. */
function dataGeometryKey(batch: ChartProjectionBatch, revision: ChartBatchRevision): string {
  let hash = 2_166_136_261
  const identityIndices = batch.identityIndices
  for (let index = 0; index < identityIndices.length; index += 1) {
    hash ^= identityIndices[index] as number
    hash = Math.imul(hash, 16_777_619)
  }
  const representatives = batch.representatives
  if (representatives !== undefined) {
    for (let index = 0; index < representatives.length; index += 1) {
      const representative = representatives[index] as ChartRepresentative
      if (representative.kind !== 'aggregate') continue
      const bounds = representative.bounds
      hash = hashFloat(hashFloat(hashFloat(hashFloat(hash, bounds.minimumX), bounds.maximumX), bounds.minimumY), bounds.maximumY)
    }
  }
  return `${batch.type}:${batch.part ?? 0}:${revision.level}:${batch.identityIndices.length}:${hash >>> 0}`
}

interface OrdinalColorCacheEntry {
  readonly colors: Uint8Array
  readonly selection: object
  readonly identityRevision: number
  readonly orderRevision: number
  readonly styleRevision: number
}

const ordinalColorCache = new WeakMap<object, OrdinalColorCacheEntry[]>()

const MAX_ORDINAL_COLORS_PER_OWNER = 8

function createExactProjectionBatch<ID extends StableID>(
  model: ChartModelState<ID>,
  layer: PackedChartLayer<ID>,
  semantics: ResolvedChartLayer<ID>,
  batch: ChartScreenDataBatch,
  revision: ChartBatchRevision,
): { readonly batch: ChartProjectionBatch; readonly dataBatch: ChartDataBatch } {
  const geometryEntry = resolveDataGeometryCacheEntry(layer, semantics, batch, revision)
  const decorated = decorateExactBatch(model, batch, revision, geometryEntry.selectionToken)
  return Object.freeze({
    batch: decorated,
    dataBatch: createDataBatch(layer, semantics, decorated, revision, geometryEntry),
  })
}

/** Gives each drawn segment the color of its layer. A renderer reads the colors of points for the points alone. */
function colorStrokes(batch: ChartPolylineBatch, draw: NonNullable<ChartPolylineBatch['draw']>): ChartPolylineBatch {
  const color = batch.colors?.subarray(0, 4)
  if (color === undefined) return batch
  const colors = new Uint8Array(draw.segments.length)
  for (let offset = 0; offset < colors.length; offset += 4) colors.set(color, offset)
  return Object.freeze({ ...batch, draw: Object.freeze({ ...draw, colors }) })
}

function decorateExactBatch<ID extends StableID, Batch extends ChartProjectionBatch>(
  model: ChartModelState<ID>,
  batch: Batch,
  revision: ChartBatchRevision,
  selection: object,
): Batch {
  const identityIndices = batch.identityIndices
  const datums: ChartRepresentative<ID>[] = []
  for (let index = 0; index < identityIndices.length; index += 1) {
    datums.push(Object.freeze({ kind: 'datum' as const, id: model.identityAt(identityIndices[index] as number) as ID }))
  }
  const representatives = Object.freeze(datums)
  return Object.freeze(Object.assign({}, batch, {
    representatives,
    revision,
    ...(batch.colors === undefined ? { colors: ordinalBatchColors(model, batch, representatives, revision, selection) } : {}),
  }))
}

function ordinalBatchColors<ID extends StableID>(
  model: ChartModelState<ID>,
  batch: ChartProjectionBatch,
  representatives: readonly ChartRepresentative<ID>[],
  revision: ChartBatchRevision,
  selection: object,
): Uint8Array {
  const layer = getChartModelData<ID>(model).layers[batch.layerIndex] as PackedChartLayer<ID>
  let retained = ordinalColorCache.get(layer.owner.geometryToken)
  if (retained === undefined) {
    retained = []
    ordinalColorCache.set(layer.owner.geometryToken, retained)
  }
  for (let index = 0; index < retained.length; index += 1) {
    const cached = retained[index] as OrdinalColorCacheEntry
    if (cached.selection === selection
      && cached.identityRevision === revision.identity
      && cached.orderRevision === revision.order
      && cached.styleRevision === revision.style) return cached.colors
  }
  const scale = createOrdinalColorScale<ID>([
    [0.12, 0.31, 0.69, 1],
    [0.82, 0.25, 0.28, 1],
    [0.16, 0.58, 0.38, 1],
    [0.55, 0.32, 0.76, 1],
    [0.91, 0.55, 0.15, 1],
    [0.10, 0.62, 0.70, 1],
  ])
  const layerID = model.layerAt(batch.layerIndex)?.id
  const colors = new Uint8Array(representatives.length * 4)
  for (let index = 0; index < representatives.length; index += 1) {
    const representative = representatives[index] as ChartRepresentative<ID>
    const key = batch.type === 'arc' && representative.kind === 'datum' ? representative.id : layerID as ID
    const color = scale.color(key)
    for (let channel = 0; channel < 4; channel += 1) colors[index * 4 + channel] = Math.round((color[channel] as number) * 255)
  }
  if (retained.length >= MAX_ORDINAL_COLORS_PER_OWNER) retained.shift()
  retained.push(Object.freeze({
    colors,
    selection,
    identityRevision: revision.identity,
    orderRevision: revision.order,
    styleRevision: revision.style,
  }))
  return colors
}

function geometryScale<ID extends StableID>(axis: ChartAxisLayout<ID>): ChartScale<number> {
  return axis.geometryScale
}

function geometryDomain<ID extends StableID>(axis: ChartAxisLayout<ID>): { readonly minimum: number; readonly maximum: number } {
  return axis.descriptor.geometryDomain
}

function heatmapColors(cells: Float32Array, minimumInput: number, maximumInput: number): Uint8Array {
  let minimum = minimumInput
  let maximum = maximumInput
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) { minimum = 0; maximum = 1 }
  else if (minimum === maximum) { minimum -= 0.5; maximum += 0.5 }
  const scale = createContinuousColorScale({ minimum, maximum }, [
    { offset: 0, color: [0.12, 0.31, 0.69, 1] },
    { offset: 0.5, color: [0.22, 0.72, 0.68, 1] },
    { offset: 1, color: [0.96, 0.76, 0.19, 1] },
  ])
  const colors = new Uint8Array(cells.length / CHART_CELL_STRIDE * 4)
  for (let index = 0; index < cells.length / CHART_CELL_STRIDE; index += 1) {
    const color = scale.color(cells[index * CHART_CELL_STRIDE + 4] as number) as readonly number[]
    for (let channel = 0; channel < 4; channel += 1) colors[index * 4 + channel] = Math.round((color[channel] as number) * 255)
  }
  return colors
}

function batchRevision(layer: PackedChartLayer, level: number): ChartBatchRevision {
  return Object.freeze({ ...layer.owner.revisions, level })
}

function projectionDelta<ID extends StableID>(
  batches: readonly ChartProjectionBatch[],
  dataBatches: readonly ChartDataBatch[],
  revisions: readonly ChartProjectionLayerRevision<ID>[],
  identities: readonly ID[],
  previous: ChartProjection<ID> | undefined,
): ChartProjectionDelta<ID> {
  if (previous === undefined) return Object.freeze({ enter: Object.freeze(representativeIDs(batches, identities)), update: Object.freeze([]), exit: Object.freeze([]) })
  const current = representativeLayers(batches, dataBatches, revisions, identities)
  const before = representativeLayers(previous.batches, previous.dataBatches ?? [], previous.layerRevisions ?? [], previous.identities)
  const enter: ID[] = []
  const update: ID[] = []
  const exit: ID[] = []
  for (const [id, state] of current) {
    const previousState = before.get(id)
    if (previousState === undefined) enter.push(id)
    else if (state.fingerprint !== previousState.fingerprint
      || state.revision.style !== previousState.revision.style) update.push(id)
  }
  for (const id of before.keys()) if (!current.has(id)) exit.push(id)
  return Object.freeze({ enter: Object.freeze(enter), update: Object.freeze(update), exit: Object.freeze(exit) })
}

function representativeIDs<ID extends StableID>(batches: readonly ChartProjectionBatch[], identities: readonly ID[]): ID[] {
  const ids = new Set<ID>()
  for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
    const batch = batches[batchIndex]
    if (batch?.type === 'polygon') {
      for (const identity of batch.identityIndices) {
        const id = identities[identity]
        if (id !== undefined) ids.add(id)
      }
      if (batch.otherIdentityIndices !== undefined) for (const identity of batch.otherIdentityIndices) {
        const id = identities[identity]
        if (id !== undefined) ids.add(id)
      }
      continue
    }
    const representatives = batch?.representatives
    if (representatives === undefined) continue
    for (let index = 0; index < representatives.length; index += 1) {
      const representative = representatives[index]
      if (representative?.kind === 'datum') ids.add(representative.id as ID)
    }
  }
  return [...ids]
}

function representativeLayers<ID extends StableID>(
  batches: readonly ChartProjectionBatch[],
  dataBatches: readonly ChartDataBatch[],
  revisions: readonly ChartProjectionLayerRevision<ID>[],
  identities: readonly ID[],
): Map<ID, { readonly revision: ChartBatchRevision; readonly fingerprint: string }> {
  const output = new Map<ID, { readonly revision: ChartBatchRevision; readonly fingerprint: string }>()
  const dataByBatch = new Map<ChartProjectionBatch, ChartDataBatch>()
  associateDataBatches(batches, dataBatches, (screen, data) => { dataByBatch.set(screen, data) })
  for (const batch of batches) {
    const revision = revisions[batch.layerIndex]
    if (revision === undefined) continue
    const record = (id: ID, fingerprint: string): void => {
      const previous = output.get(id)
      output.set(id, { revision, fingerprint: previous === undefined ? fingerprint : `${previous.fingerprint}|${fingerprint}` })
    }
    if (batch.type === 'polygon') {
      for (let index = 0; index < batch.identityIndices.length; index++) {
        const id = identities[batch.identityIndices[index] as number]
        const other = identities[batch.otherIdentityIndices?.[index] as number]
        const fingerprint = polygonFingerprint(batch, index)
        if (id !== undefined) record(id, fingerprint)
        if (other !== undefined && other !== id) record(other, fingerprint)
      }
      continue
    }
    const dataBatch = dataByBatch.get(batch)
    for (let index = 0; index < (batch.representatives?.length ?? 0); index += 1) {
      const representative = batch.representatives?.[index]
      if (representative?.kind !== 'datum') continue
      record(representative.id as ID, dataFingerprint(dataBatch, batch, index))
    }
    if (batch.type !== 'polyline' || batch.draw === undefined) continue
    // Whiskers, medians and wicks are segments of a single datum. The ones between two observations belong to neither.
    const { segments, endpoints } = batch.draw
    for (let segment = 0; segment < endpoints.length / 2; segment += 1) {
      const endpoint = endpoints[segment * 2] as number
      const representative = batch.representatives?.[endpoint]
      if (endpoint !== endpoints[segment * 2 + 1] || representative?.kind !== 'datum') continue
      record(representative.id as ID, `segment:${segments.subarray(segment * 4, segment * 4 + 4).join(',')}`)
    }
  }
  return output
}

function polygonFingerprint(batch: ChartPolygonBatch, index: number): string {
  const first = (batch.triangles[index * 3] as number) * 2
  const second = (batch.triangles[index * 3 + 1] as number) * 2
  const third = (batch.triangles[index * 3 + 2] as number) * 2
  return `polygon:${batch.positions[first]},${batch.positions[first + 1]},${batch.positions[second]},${batch.positions[second + 1]},${batch.positions[third]},${batch.positions[third + 1]}`
}

function dataFingerprint(dataBatch: ChartDataBatch | undefined, batch: ChartProjectionBatch, index: number): string {
  const color = batch.colors === undefined ? '' : `:${[...batch.colors.subarray(index * 4, index * 4 + 4)].join(',')}`
  if (dataBatch === undefined) {
    const values = batch.type === 'rectangle' ? batch.rectangles : batch.type === 'arc' ? batch.arcs
      : batch.type === 'cell' ? batch.cells : batch.positions
    const stride = batch.type === 'rectangle' ? CHART_RECTANGLE_STRIDE : batch.type === 'arc' ? CHART_ARC_STRIDE
      : batch.type === 'cell' ? CHART_CELL_STRIDE : CHART_POINT_STRIDE
    const radius = batch.type === 'point' && batch.radii !== undefined ? `:${batch.radii[index]}` : ''
    return `${batch.type}:${values.subarray(index * stride, (index + 1) * stride).join(',')}${radius}${color}`
  }
  const geometry = dataBatch.geometry
  if (geometry.type === 'point' || geometry.type === 'polyline') {
    return `${geometry.type}:${geometry.positions[index * 2]},${geometry.positions[index * 2 + 1]}${color}`
  }
  if (geometry.type === 'rectangle') {
    const offset = index * 4
    return `rectangle:${geometry.segments[offset]},${geometry.segments[offset + 1]},${geometry.segments[offset + 2]},${geometry.segments[offset + 3]}${color}`
  }
  if (geometry.type === 'cell') {
    const offset = index * 4
    return `cell:${geometry.bounds[offset]},${geometry.bounds[offset + 1]},${geometry.bounds[offset + 2]},${geometry.bounds[offset + 3]}:${dataBatch.values?.[index] ?? ''}${color}`
  }
  const offset = index * 4
  const arcs = (geometry as ChartDataArcGeometry).arcs
  return `arc:${arcs[offset]},${arcs[offset + 1]},${arcs[offset + 2]},${arcs[offset + 3]}${color}`
}

function exactCeiling<ID extends StableID, T>(layerID: ID, actual: number, ceiling: number): ChartResult<T> {
  return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Exact chart projection exceeds its representative ceiling.', {
    layerID, actual, ceiling,
  })
}

interface Bounds { readonly x: { minimum: number; maximum: number }; readonly y: { minimum: number; maximum: number } }

function projectionBounds(bounds: ChartModelData['cartesianBounds']): Bounds {
  if (!bounds.hasValues) return { x: { minimum: 0, maximum: 1 }, y: { minimum: 0, maximum: 1 } }
  let minimumX = bounds.minimumX
  let maximumX = bounds.maximumX
  let minimumY = bounds.minimumY
  let maximumY = bounds.maximumY
  if (minimumX === maximumX) { minimumX -= 0.5; maximumX += 0.5 }
  if (minimumY === maximumY) { minimumY -= 0.5; maximumY += 0.5 }
  return { x: { minimum: minimumX, maximum: maximumX }, y: { minimum: minimumY, maximum: maximumY } }
}

function representativeDemandQuotas(
  demands: Uint32Array,
  total: number,
  maximum: number,
): Uint32Array {
  const quotas = new Uint32Array(demands.length)
  if (total === 0 || maximum === 0) return quotas
  if (maximum >= total) {
    quotas.set(demands)
    return quotas
  }
  let assigned = 0
  for (let index = 0; index < demands.length; index += 1) {
    const demand = demands[index] as number
    const quota = Math.min(demand, Math.floor(maximum * demand / total))
    quotas[index] = quota
    assigned += quota
  }
  for (let index = 0; assigned < maximum && index < demands.length; index += 1) {
    const demand = demands[index] as number
    if ((quotas[index] as number) < demand) { quotas[index] = (quotas[index] as number) + 1; assigned += 1 }
  }
  return quotas
}

function representativeQuotas(
  layers: readonly PackedChartLayer[],
  total: number,
  maximum: number,
): Uint32Array {
  const quotas = new Uint32Array(layers.length)
  if (total === 0 || maximum === 0) return quotas
  if (maximum >= total) {
    for (let index = 0; index < layers.length; index += 1) quotas[index] = layers[index]?.identityIndices.length ?? 0
    return quotas
  }
  let assigned = 0
  for (let index = 0; index < layers.length; index += 1) {
    const size = layers[index]?.identityIndices.length ?? 0
    const quota = Math.min(size, Math.floor(maximum * size / total))
    quotas[index] = quota
    assigned += quota
  }
  for (let index = 0; assigned < maximum && index < layers.length; index += 1) {
    const size = layers[index]?.identityIndices.length ?? 0
    if ((quotas[index] as number) < size) { quotas[index] = (quotas[index] as number) + 1; assigned += 1 }
  }
  return quotas
}

function selectRepresentativeIndices(size: number, maximum: number): Uint32Array {
  if (maximum <= 0 || size === 0) return new Uint32Array(0)
  if (maximum >= size) return Uint32Array.from({ length: size }, (_, index) => index)
  if (maximum === 1) return Uint32Array.of(0)
  const selected = new Uint32Array(maximum)
  const denominator = maximum - 1
  for (let index = 0; index < maximum; index += 1) {
    selected[index] = Math.floor(index * (size - 1) / denominator)
  }
  return selected
}

function projectLayer<ID extends StableID>(
  layer: PackedChartLayer<ID>,
  layerIndex: number,
  selected: Uint32Array,
  xScale: ChartScale<number>,
  yScale: ChartScale<number>,
  transform: ChartViewTransform,
  viewport: ChartViewport,
): ChartResult<ChartProjectionBatch> {
  if (layer.profile === 'point') return projectPoints(layer, layerIndex, selected, xScale, yScale, transform)
  if (layer.profile === 'ordered-series') return projectPolyline(layer, layerIndex, selected, xScale, yScale, transform)
  if (layer.profile === 'cartesian-segment') return projectRectangles(layer, layerIndex, selected, xScale, yScale, transform)
  if (layer.profile === 'grid-cell') return projectCells(layer, layerIndex, selected, xScale, yScale, transform)
  return projectArcs(layer, layerIndex, selected, viewport, transform)
}

function projectPoints<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  xScale: ChartScale<number>, yScale: ChartScale<number>, transform: ChartViewTransform,
): ChartResult<ChartPointBatch> {
  const positions = new Float32Array(selected.length * CHART_POINT_STRIDE)
  const identities = new Uint32Array(selected.length)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const x = projectedAxis(readPackedLayerValue(layer.owner, source, 0), xScale, transform.xScale, transform.xOffset)
    const y = projectedAxis(readPackedLayerValue(layer.owner, source, 1), yScale, transform.yScale, transform.yOffset)
    if (x === null || y === null) return invalidProjection('Point cannot be represented by the selected scales.')
    positions[output * 2] = x; positions[output * 2 + 1] = y
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'point', layerIndex, positions, identityIndices: identities })
}

function projectPolyline<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  xScale: ChartScale<number>, yScale: ChartScale<number>, transform: ChartViewTransform,
): ChartResult<ChartPolylineBatch> {
  const point = projectPoints(layer, layerIndex, selected, xScale, yScale, transform)
  return point.ok ? chartOK({
    type: 'polyline', layerIndex, positions: point.value.positions,
    offsets: Uint32Array.of(0, selected.length), identityIndices: point.value.identityIndices,
  }) : point
}

function projectRectangles<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  xScale: ChartScale<number>, yScale: ChartScale<number>, transform: ChartViewTransform,
  clip?: PackedSelectionBounds,
  hit?: ChartRectangleBatch['hit'],
): ChartResult<ChartRectangleBatch> {
  const rectangles = new Float32Array(selected.length * CHART_RECTANGLE_STRIDE)
  const identities = new Uint32Array(selected.length)
  const projectX = (value: number): number | null => projectedAxis(clip === undefined ? value
    : Math.max(clip.minimumX, Math.min(clip.maximumX, value)), xScale, transform.xScale, transform.xOffset)
  const projectY = (value: number): number | null => projectedAxis(clip === undefined ? value
    : Math.max(clip.minimumY, Math.min(clip.maximumY, value)), yScale, transform.yScale, transform.yOffset)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const x1 = projectX(readPackedLayerValue(layer.owner, source, 0))
    const y1 = projectY(readPackedLayerValue(layer.owner, source, 1))
    const x2 = projectX(readPackedLayerValue(layer.owner, source, 2))
    const y2 = projectY(readPackedLayerValue(layer.owner, source, 3))
    if (x1 === null || y1 === null || x2 === null || y2 === null) return invalidProjection('Rectangle cannot be represented by the selected scales.')
    const target = output * 4
    let left = Math.min(x1, x2)
    let width = Math.abs(x2 - x1)
    if (clip !== undefined && hit === 'exact' && readPackedLayerValue(layer.owner, source, 0) === readPackedLayerValue(layer.owner, source, 2)) {
      const minimum = projectX(clip.minimumX) as number
      const maximum = projectX(clip.maximumX) as number
      width = Math.min(1, maximum - minimum)
      left = Math.max(minimum, Math.min(maximum - width, left - width / 2))
    }
    rectangles[target] = left; rectangles[target + 1] = Math.min(y1, y2)
    rectangles[target + 2] = width; rectangles[target + 3] = Math.abs(y2 - y1)
    if (!finitePackedScalars(rectangles, target + 2, 2)) return invalidProjection('Rectangle exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'rectangle', layerIndex, rectangles, identityIndices: identities, ...(hit === undefined ? {} : { hit }) })
}

/** Moves the bars of a batch from their slots to the bodies inside them. Category windows hold whole slots, so no bar is cut. */
function placeBars<ID extends StableID>(
  batch: ChartRectangleBatch, bodies: ChartBarBodies, slot: number, axis: ChartAxisLayout<ID>, transform: ChartViewTransform,
): ChartRectangleBatch {
  const vertical = batch.hit === 'category-x'
  const component = vertical ? 0 : 1
  const { geometryDomain, range } = axis.descriptor
  const direction = range.end - range.start
  const size = Math.abs(direction) * (vertical ? transform.xScale : transform.yScale)
    / (geometryDomain.maximum - geometryDomain.minimum) / bodies.slots.length
  const [offset, thickness] = placeBarBody(bodies, slot, size)
  // Slots run toward smaller positions on an axis that is drawn upward.
  const shift = direction > 0 ? offset - slot * size : (slot + 1) * size - offset - thickness
  const rectangles = batch.rectangles.slice()
  for (let at = component; at < rectangles.length; at += CHART_RECTANGLE_STRIDE) {
    rectangles[at] = (rectangles[at] as number) + shift
    rectangles[at + 2] = thickness
  }
  return { ...batch, rectangles }
}

function rectangleExceedsBounds(layer: PackedChartLayer, source: number, bounds: PackedSelectionBounds): boolean {
  const x1 = readPackedLayerValue(layer.owner, source, 0)
  const y1 = readPackedLayerValue(layer.owner, source, 1)
  const x2 = readPackedLayerValue(layer.owner, source, 2)
  const y2 = readPackedLayerValue(layer.owner, source, 3)
  return Math.min(x1, x2) < bounds.minimumX || Math.max(x1, x2) > bounds.maximumX
    || Math.min(y1, y2) < bounds.minimumY || Math.max(y1, y2) > bounds.maximumY
}

function projectCells<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  xScale: ChartScale<number>, yScale: ChartScale<number>, transform: ChartViewTransform,
): ChartResult<ChartCellBatch> {
  const cells = new Float32Array(selected.length * CHART_CELL_STRIDE)
  const identities = new Uint32Array(selected.length)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const column = readPackedLayerValue(layer.owner, source, 0)
    const row = readPackedLayerValue(layer.owner, source, 1)
    const x1 = projectedAxis(column, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(row, yScale, transform.yScale, transform.yOffset)
    const x2 = projectedAxis(column + 1, xScale, transform.xScale, transform.xOffset)
    const y2 = projectedAxis(row + 1, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || y1 === null || x2 === null || y2 === null) return invalidProjection('Cell cannot be represented by the selected scales.')
    const target = output * 5
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.abs(x2 - x1); cells[target + 3] = Math.abs(y2 - y1)
    cells[target + 4] = readPackedLayerValue(layer.owner, source, 2)
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Cell exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'cell', layerIndex, cells, identityIndices: identities })
}

function projectArcs<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  viewport: ChartViewport, transform: ChartViewTransform,
): ChartResult<ChartArcBatch> {
  if (layer.index.kind !== 'radial') return invalidProjection('Radial layer index is unavailable.')
  const arcs = new Float32Array(selected.length * CHART_ARC_STRIDE)
  const identities = new Uint32Array(selected.length)
  const total = layer.index.total
  const radius = Math.min(viewport.width, viewport.height) / 2
  const radialScale = Math.min(transform.xScale, transform.yScale)
  const centerX = viewport.width / 2 * transform.xScale + transform.xOffset
  const centerY = viewport.height / 2 * transform.yScale + transform.yOffset
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const target = output * 6
    arcs[target] = centerX
    arcs[target + 1] = centerY
    arcs[target + 2] = readPackedLayerValue(layer.owner, source, 1) * radius * radialScale
    arcs[target + 3] = readPackedLayerValue(layer.owner, source, 2) * radius * radialScale
    arcs[target + 4] = total === 0 ? 0 : (layer.index.prefix[source] as number) / total * Math.PI * 2
    arcs[target + 5] = total === 0 ? 0 : (layer.index.prefix[source + 1] as number) / total * Math.PI * 2
    if (!finitePackedScalars(arcs, target, CHART_ARC_STRIDE)) return invalidProjection('Arc exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'arc', layerIndex, arcs, identityIndices: identities })
}

function finitePackedScalars(values: Float32Array, offset: number, count: number): boolean {
  for (let index = offset; index < offset + count; index += 1) {
    if (!Number.isFinite(values[index])) return false
  }
  return true
}

function projectedAxis(value: number, scale: ChartScale<number>, factor: number, offset: number): number | null {
  const projected = scale.normalize(value)
  if (projected === null) return null
  const transformed = projected * factor + offset
  return Number.isFinite(Math.fround(transformed)) ? transformed : null
}

function validViewport(value: ChartViewport): boolean {
  return value !== null && typeof value === 'object'
    && finitePositive(value.width) && finitePositive(value.height)
    && (value.devicePixelRatio === undefined || finitePositive(value.devicePixelRatio))
}

function finitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function invalidProjection<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-projection-invalid', message)
}
