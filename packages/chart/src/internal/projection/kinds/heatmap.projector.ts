import type { StableID } from '@sectile/core'
import { chartOK } from '../../chart.result.js'
import type { ChartHeatmapGeometry } from '../../definition/definition.contracts.js'
import { type PackedAggregateSelectionEntry, type PackedSelectionBounds, selectPackedAggregateFrontier } from '../../model/layer-owner.js'
import { aggregateBatch, batchRevision, exactBatch, exactCeiling } from '../batches.js'
import { projectAggregateCells, projectCells, projectHeatmapCells, readCellGeometry } from '../cells.js'
import {
  type ChartCartesianLayerSource, type ChartLayerProjector, exactLayer, layerBounds, layerScales, measureVisible, selectVisible,
} from '../layer-projection.js'

export const heatmapProjector: ChartLayerProjector = {
  measure: (source: ChartCartesianLayerSource<StableID>) => measureVisible(source, slotBounds(source), source.semantics.projection !== 'exact'),
  project(source: ChartCartesianLayerSource<StableID>, { quota }) {
    const { layer, layerIndex, semantics: { id, heatmap, projection, reduction = 'sum' }, axes } = source
    const scales = layerScales(axes)
    if (projection === 'heatmap-aggregate') {
      const selected = selectPackedAggregateFrontier(layer.owner, quota, slotBounds(source))
      if (selected.overflow) return exactCeiling(id, selected.visibleDatums, quota)
      const count = selected.entries.length
      const entries = heatmap === undefined ? selected.entries : selected.entries.map((entry) => atEdges(entry, heatmap))
      const cells = projectAggregateCells(layerIndex, entries, { ...scales, reduction })
      if (!cells.ok) return cells
      const revision = batchRevision(layer, count)
      return chartOK({ ...aggregateBatch(source, cells.value, revision, readCellGeometry), representedDatums: selected.visibleDatums,
        emittedPrimitives: count, aggregateRepresentatives: count, visitedIndexNodes: selected.visitedNodes, revision })
    }
    const visible = selectVisible(source, slotBounds(source), quota)
    if (!visible.ok) return visible
    const { indices, visited } = visible.value
    const cells = heatmap === undefined ? projectCells(layer, layerIndex, indices, scales)
      : projectHeatmapCells(layer, layerIndex, indices, { ...scales, heatmap })
    if (!cells.ok) return cells
    const revision = batchRevision(layer, 0)
    return exactLayer({ ...exactBatch(source, cells.value, revision, readCellGeometry), count: indices.length, visited, revision })
  },
}

function atEdges(entry: PackedAggregateSelectionEntry, { xEdges, yEdges }: ChartHeatmapGeometry): PackedAggregateSelectionEntry {
  return Object.freeze({
    ...entry,
    minimumX: xEdges[Math.max(0, Math.floor(entry.minimumX))] as number,
    maximumX: xEdges[Math.min(xEdges.length - 1, Math.ceil(entry.maximumX))] as number,
    minimumY: yEdges[Math.max(0, Math.floor(entry.minimumY))] as number,
    maximumY: yEdges[Math.min(yEdges.length - 1, Math.ceil(entry.maximumY))] as number,
  })
}

/** The columns and rows whose cells the plot shows. */
function slotBounds<ID extends StableID>({ semantics: { heatmap }, axes }: ChartCartesianLayerSource<ID>): PackedSelectionBounds {
  const bounds = layerBounds(axes)
  if (heatmap === undefined) return bounds
  const x = edgeSlotRange(heatmap.xEdges, bounds.minimumX, bounds.maximumX)
  const y = edgeSlotRange(heatmap.yEdges, bounds.minimumY, bounds.maximumY)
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
