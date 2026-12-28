import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import {
  measurePackedLineRuns, measurePackedOrderedVisibleDemand, readPackedLayerValue, selectPackedLineRun, selectPackedOrderedEnvelope,
} from '../../model/layer-owner.js'
import { batchRevision, decorateExactBatch, exactBatch, exactCeiling, projectedAxis } from '../batches.js'
import {
  type ChartCartesianLayerSource, type ChartLayerDemand, type ChartLayerProjectionResult, type ChartLayerProjector, exactLayer, layerPlot,
  layerScales, representativeDemandQuotas,
} from '../layer-projection.js'
import { packClippedLineSegments } from '../line-segments.js'
import { projectPoints, projectPolyline, readPointGeometry } from '../points.js'
import type { ChartProjectionBatch } from '../project.js'

export const lineProjector: ChartLayerProjector = {
  measure({ layer, semantics, axes }: ChartCartesianLayerSource<StableID>, maximum) {
    const { minimum: from, maximum: to } = axes.x.descriptor.geometryDomain
    const reducible = semantics.interpolation !== 'step-after'
    if (semantics.lineRuns !== undefined) {
      const lineRuns = measurePackedLineRuns(layer.owner, semantics.lineRuns, from, to, maximum)
      return chartOK({ visibleDatums: lineRuns.visibleDatums, visitedIndexNodes: lineRuns.visitedNodes, reducible, lineRuns })
    }
    const measured = measurePackedOrderedVisibleDemand(layer.owner, from, to)
    return chartOK(Object.freeze({ visibleDatums: measured.visibleDatums, visitedIndexNodes: measured.visitedNodes, reducible }))
  },
  project(source: ChartCartesianLayerSource<StableID>, { quota, lineRuns, visibleDatums }) {
    if (lineRuns !== undefined) return projectLineRuns(source, lineRuns, quota)
    const { layer, layerIndex, semantics, axes } = source
    const { geometryDomain, range } = axes.x.descriptor
    const selected = selectPackedOrderedEnvelope(layer.owner, geometryDomain.minimum, geometryDomain.maximum,
      Math.max(1, Math.floor(range.end - range.start)), quota)
    const count = selected.indices.length
    if (count === 0 && visibleDatums > 0) return exactCeiling(semantics.id, visibleDatums, quota)
    const batch = projectPolyline(layer, layerIndex, selected.indices, layerScales(axes))
    if (!batch.ok) return batch
    const revision = batchRevision(layer, selected.aggregated ? count : 0)
    return exactLayer({ ...exactBatch(source, batch.value, revision, readPointGeometry), count, visited: selected.visitedNodes, revision })
  },
}

/** Projects each run between two gaps as a line of its own, and a run of a single observation as a point. */
function projectLineRuns<ID extends StableID>(
  { model, layer, layerIndex, semantics, axes }: ChartCartesianLayerSource<ID>, planned: NonNullable<ChartLayerDemand['lineRuns']>, quota: number,
): ChartResult<ChartLayerProjectionResult> {
  if (planned.minimumDatums > quota) return exactCeiling(layer.id, planned.minimumDatums, quota)
  const scales = layerScales(axes)
  const plot = layerPlot(axes)
  const extras = Uint32Array.from(planned.runs, ({ start, end }) => Math.max(0, end - start - 2))
  const extraBudgets = representativeDemandQuotas(extras, planned.visibleDatums - planned.minimumDatums, quota - planned.minimumDatums)
  const singles: number[] = []
  const connected: number[] = []
  const offsets = [0]
  let visited = 0
  for (let index = 0; index < planned.runs.length; index++) {
    const run = planned.runs[index]
    if (run === undefined) continue
    if (run.end - run.start === 1) {
      const y = projectedAxis(readPackedLayerValue(layer.owner, run.start, 1), scales.y, 1, 0)
      if (y !== null && y >= plot.y && y <= plot.y + plot.height) singles.push(run.start)
      continue
    }
    const selected = selectPackedLineRun(layer.owner, run, 2 + (extraBudgets[index] as number))
    for (const row of selected.indices) connected.push(row)
    offsets.push(connected.length)
    visited += selected.visitedNodes
  }
  const revision = batchRevision(layer, 0)
  const parts: ChartProjectionBatch[] = []
  if (connected.length > 0) {
    const points = projectPoints(layer, layerIndex, Uint32Array.from(connected), scales)
    if (!points.ok) return points
    const positions = points.value.positions
    const runs = Uint32Array.from(offsets)
    const line = decorateExactBatch(model, { ...points.value, type: 'polyline' as const, hit: 'segment' as const, positions, offsets: runs }, revision, positions)
    const draw = packClippedLineSegments(positions, runs, plot, line.colors, semantics.interpolation === 'step-after')
    if (draw.segments.length > 0) parts.push(Object.freeze({ ...line, draw }))
  }
  if (singles.length > 0) {
    const points = projectPoints(layer, layerIndex, Uint32Array.from(singles), scales)
    if (!points.ok) return points
    parts.push(decorateExactBatch(model, { ...points.value, part: 1 }, revision, points.value.positions))
  }
  return exactLayer({ parts, count: connected.length + singles.length, visited, revision })
}
