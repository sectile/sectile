import type { StableID } from '@sectile/core'
import type { ChartRepresentative } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { type ChartScale, type ChartViewTransform, createOrdinalColorScale } from '../../scale.js'
import { chartFail } from '../chart.result.js'
import type { ResolvedChartLayer } from '../definition/definition.contracts.js'
import type { ChartModelState } from '../model/model.contracts.js'
import { getChartModelData, type PackedChartLayer } from '../model/model.store.js'
import type {
  ChartBatchRevision, ChartDataBatch, ChartDataGeometry, ChartPolygonBatch, ChartPolylineBatch, ChartProjection, ChartProjectionBatch,
} from './project.js'

/** Packed strides consumed directly by Canvas2D and WebGL2 adapters. */
export const CHART_POINT_STRIDE = 2

export const CHART_RECTANGLE_STRIDE = 4

export const CHART_CELL_STRIDE = 5

export const CHART_ARC_STRIDE = 6

export type ChartScreenDataBatch = Exclude<ChartProjectionBatch, ChartPolygonBatch>

/** Where the values of a layer lie on the screen. */
export interface ChartLayerScales {
  readonly x: ChartScale<number>
  readonly y: ChartScale<number>
  readonly transform: ChartViewTransform
}

/** The layer a batch is made of. */
export interface ChartBatchSource<ID extends StableID> {
  readonly model: ChartModelState<ID>
  readonly layer: PackedChartLayer<ID>
  readonly semantics: ResolvedChartLayer<ID>
}

/** Reads the values behind the marks of a batch, which stay as they are while the view moves. */
export type ChartGeometryReader<Batch extends ChartScreenDataBatch> = <ID extends StableID>(
  source: Pick<ChartBatchSource<ID>, 'layer' | 'semantics'>, batch: Batch,
) => ChartDataGeometry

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

export function associateDataBatches(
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

export function batchRevision(layer: PackedChartLayer, level: number): ChartBatchRevision {
  return Object.freeze({ ...layer.owner.revisions, level })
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

/** Completes a batch with a mark for each datum, and pairs it with the values behind those marks. */
export function exactBatch<ID extends StableID, Batch extends ChartScreenDataBatch>(
  source: ChartBatchSource<ID>, batch: Batch, revision: ChartBatchRevision, readGeometry: ChartGeometryReader<Batch>,
): { readonly batch: Batch; readonly dataBatch: ChartDataBatch } {
  const geometryEntry = resolveDataGeometry(source, batch, revision, readGeometry)
  const decorated = decorateExactBatch(source.model, batch, revision, geometryEntry.selectionToken)
  return { batch: decorated, dataBatch: createDataBatch(source.semantics, decorated, revision, geometryEntry) }
}

/** Pairs a batch of aggregates with the bounds they stand for. */
export function aggregateBatch<ID extends StableID, Batch extends ChartScreenDataBatch>(
  source: ChartBatchSource<ID>, batch: Batch, revision: ChartBatchRevision, readGeometry: ChartGeometryReader<Batch>,
): { readonly batch: Batch; readonly dataBatch: ChartDataBatch } {
  const decorated: Batch = Object.freeze(Object.assign({}, batch, { revision }))
  return { batch: decorated, dataBatch: createDataBatch(source.semantics, decorated, revision, resolveDataGeometry(source, decorated, revision, readGeometry)) }
}

function createDataBatch(
  semantics: ResolvedChartLayer, batch: ChartScreenDataBatch, revision: ChartBatchRevision, geometryEntry: DataGeometryCacheEntry,
): ChartDataBatch {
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
    representatives: batch.representatives ?? Object.freeze([]),
    revision,
    ...(batch.colors === undefined ? {} : { colors: batch.colors }),
  })
}

function resolveDataGeometry<ID extends StableID, Batch extends ChartScreenDataBatch>(
  source: ChartBatchSource<ID>, batch: Batch, revision: ChartBatchRevision, readGeometry: ChartGeometryReader<Batch>,
): DataGeometryCacheEntry {
  const { layer, semantics: { heatmap } } = source
  const key = dataGeometryKey(batch, revision)
  let retained = dataGeometryCache.get(layer.owner.geometryToken)
  if (retained === undefined) { retained = new Map(); dataGeometryCache.set(layer.owner.geometryToken, retained) }
  const cached = retained.get(key)
  if (cached !== undefined && sameNumbers(cached.heatmap?.xEdges, heatmap?.xEdges) && sameNumbers(cached.heatmap?.yEdges, heatmap?.yEdges)
    && sameDataGeometrySelection(cached, batch)) return cached
  const entry = dataGeometryCacheEntry(batch, readGeometry(source, batch), heatmap)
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

const keyFloat = new Float64Array(1)

const keyWords = /* @__PURE__ */ new Uint32Array(keyFloat.buffer)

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

/** Gives each drawn segment the color of its layer. A renderer reads the colors of points for the points alone. */
export function colorStrokes(batch: ChartPolylineBatch, draw: NonNullable<ChartPolylineBatch['draw']>): ChartPolylineBatch {
  const color = batch.colors?.subarray(0, 4)
  if (color === undefined) return batch
  const colors = new Uint8Array(draw.segments.length)
  for (let offset = 0; offset < colors.length; offset += 4) colors.set(color, offset)
  return Object.freeze({ ...batch, draw: Object.freeze({ ...draw, colors }) })
}

/** Names the datum behind each mark and gives the marks the colors of their layer. `selection` stands for the chosen datums. */
export function decorateExactBatch<ID extends StableID, Batch extends ChartProjectionBatch>(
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

export function finitePackedScalars(values: Float32Array, offset: number, count: number): boolean {
  for (let index = offset; index < offset + count; index += 1) {
    if (!Number.isFinite(values[index])) return false
  }
  return true
}

export function projectedAxis(value: number, scale: ChartScale<number>, factor: number, offset: number): number | null {
  const projected = scale.normalize(value)
  if (projected === null) return null
  const transformed = projected * factor + offset
  return Number.isFinite(Math.fround(transformed)) ? transformed : null
}

export function exactCeiling<ID extends StableID, T>(layerID: ID, actual: number, ceiling: number): ChartResult<T> {
  return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Exact chart projection exceeds its representative ceiling.', {
    layerID, actual, ceiling,
  })
}

export function invalidProjection<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-projection-invalid', message)
}
