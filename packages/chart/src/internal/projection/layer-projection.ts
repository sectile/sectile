import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import { IDENTITY_CHART_VIEW_TRANSFORM } from '../../scale.js'
import { chartOK } from '../chart.result.js'
import type { ChartAxisLayout, ChartPlotRect, ChartViewport } from '../layout/layout.contracts.js'
import { measurePackedVisibleDemand, type measurePackedLineRuns, type PackedSelectionBounds, selectPackedVisibleIndices } from '../model/layer-owner.js'
import type { ChartDatumColumns, ChartLayerKind } from '../model/model.contracts.js'
import { type ChartBatchSource, type ChartLayerScales, exactCeiling } from './batches.js'
import type { ChartBatchRevision, ChartDataBatch, ChartProjectionBatch } from './project.js'

export interface ChartLayerProjectionSource<ID extends StableID = StableID> extends ChartBatchSource<ID> {
  readonly layerIndex: number
  readonly columns: ChartDatumColumns | undefined
  readonly viewport: ChartViewport
}

export interface ChartCartesianLayerSource<ID extends StableID = StableID> extends ChartLayerProjectionSource<ID> {
  readonly axes: ChartLayerAxisLayouts
}

export interface ChartLayerAxisLayouts {
  readonly x: ChartAxisLayout
  readonly y: ChartAxisLayout
}

export interface ChartLayerDemand {
  readonly visibleDatums: number
  readonly visitedIndexNodes: number
  /** Whether fewer marks than visible datums can show the layer. */
  readonly reducible: boolean
  readonly lineRuns?: ReturnType<typeof measurePackedLineRuns>
  readonly sizedPoints?: ReturnType<typeof selectPackedVisibleIndices>
}

export interface ChartFilledDemand {
  readonly vertices: number
  readonly triangles: number
}

export interface ChartLayerProjectionResult {
  readonly batch: ChartProjectionBatch | null
  readonly dataBatch: ChartDataBatch | null
  readonly parts?: readonly ChartProjectionBatch[]
  readonly representedDatums: number
  readonly emittedPrimitives: number
  readonly aggregateRepresentatives: number
  readonly visitedIndexNodes: number
  readonly revision: ChartBatchRevision
}

/** How the layers of one kind become marks on the screen. Cartesian kinds always receive a source with axes. */
export interface ChartLayerProjector {
  measure(source: ChartLayerProjectionSource, maximum: number): ChartResult<ChartLayerDemand>
  /** Counts the vertices of filled shapes, which have a ceiling of their own. */
  fill?(source: ChartLayerProjectionSource, demand: ChartLayerDemand): ChartResult<ChartFilledDemand>
  project(
    source: ChartLayerProjectionSource, demand: ChartLayerDemand & { readonly quota: number; readonly filled?: ChartFilledDemand },
  ): ChartResult<ChartLayerProjectionResult>
}

/** The kinds of layer that a projection may show. */
export type ChartLayerProjectorSet = { readonly [Kind in ChartLayerKind]?: ChartLayerProjector }

/** A layer whose marks each stand for one datum. */
export function exactLayer(
  { batch = null, dataBatch = null, parts, count, visited, revision }: {
    readonly batch?: ChartProjectionBatch | null
    readonly dataBatch?: ChartDataBatch | null
    readonly parts?: readonly ChartProjectionBatch[]
    readonly count: number
    readonly visited: number
    readonly revision: ChartBatchRevision
  },
): ChartResult<ChartLayerProjectionResult> {
  return chartOK({
    batch, dataBatch, ...(parts === undefined ? {} : { parts }), representedDatums: count, emittedPrimitives: count,
    aggregateRepresentatives: 0, visitedIndexNodes: visited, revision,
  })
}

export function layerScales({ x, y }: ChartLayerAxisLayouts): ChartLayerScales {
  return { x: x.geometryScale, y: y.geometryScale, transform: IDENTITY_CHART_VIEW_TRANSFORM }
}

export function layerBounds({ x, y }: ChartLayerAxisLayouts): PackedSelectionBounds {
  return Object.freeze({
    minimumX: x.descriptor.geometryDomain.minimum,
    maximumX: x.descriptor.geometryDomain.maximum,
    minimumY: y.descriptor.geometryDomain.minimum,
    maximumY: y.descriptor.geometryDomain.maximum,
  })
}

export function layerPlot({ x, y }: ChartLayerAxisLayouts): ChartPlotRect {
  return {
    x: x.descriptor.range.start, y: y.descriptor.range.end,
    width: x.descriptor.range.end - x.descriptor.range.start, height: y.descriptor.range.start - y.descriptor.range.end,
  }
}

export function measureVisible<ID extends StableID>(
  { layer }: ChartLayerProjectionSource<ID>, bounds: PackedSelectionBounds, reducible = false,
): ChartResult<ChartLayerDemand> {
  const measured = measurePackedVisibleDemand(layer.owner, bounds)
  return chartOK(Object.freeze({ visibleDatums: measured.visibleDatums, visitedIndexNodes: measured.visitedNodes, reducible }))
}

/** The datums within the bounds, all of which have a mark. */
export function selectVisible<ID extends StableID>(
  { layer, semantics }: ChartLayerProjectionSource<ID>, bounds: PackedSelectionBounds, quota: number,
): ChartResult<{ readonly indices: Uint32Array; readonly visited: number }> {
  const visible = selectPackedVisibleIndices(layer.owner, bounds, quota)
  return visible.overflow ? exactCeiling(semantics.id, visible.visibleDatums, quota)
    : chartOK({ indices: visible.indices, visited: visible.visitedNodes })
}

export function representativeDemandQuotas(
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
