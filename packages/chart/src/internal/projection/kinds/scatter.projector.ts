import type { StableID } from '@sectile/core'
import { chartOK } from '../../chart.result.js'
import { selectPackedAggregateFrontier } from '../../model/layer-owner.js'
import { aggregateBatch, batchRevision, decorateExactBatch, exactBatch, exactCeiling, invalidProjection } from '../batches.js'
import { projectAggregateCells, readCellGeometry } from '../cells.js'
import {
  type ChartCartesianLayerSource, type ChartLayerProjector, exactLayer, layerBounds, layerScales, measureVisible, selectVisible,
} from '../layer-projection.js'
import { projectPoints, readPointGeometry } from '../points.js'
import { projectSizedPoints, selectSizedPoints } from '../sized-points.js'

export const scatterProjector: ChartLayerProjector = {
  measure(source: ChartCartesianLayerSource<StableID>, maximum) {
    const { layer, semantics: { sizing, projection }, columns, axes } = source
    if (sizing === undefined || columns?.size === undefined) return measureVisible(source, layerBounds(axes), projection !== 'exact')
    const sizedPoints = selectSizedPoints(layer, columns.size, sizing, axes.x, axes.y, maximum)
    return chartOK({ visibleDatums: sizedPoints.visibleDatums, visitedIndexNodes: sizedPoints.visitedNodes, sizedPoints, reducible: false })
  },
  project(source: ChartCartesianLayerSource<StableID>, { quota, sizedPoints }) {
    const { model, layer, layerIndex, semantics, columns, axes } = source
    if (sizedPoints !== undefined && semantics.sizing !== undefined) {
      if (columns?.size === undefined) return invalidProjection('Scatter size data is unavailable.')
      const { indices } = sizedPoints
      const revision = batchRevision(layer, 0)
      const points = projectSizedPoints(layer, columns.size, semantics.sizing, layerIndex, indices, axes.x, axes.y)
      return exactLayer({ batch: indices.length === 0 ? null : decorateExactBatch(model, points, revision, points.positions), count: indices.length, visited: 0, revision })
    }
    if (semantics.projection === 'density') {
      const selected = selectPackedAggregateFrontier(layer.owner, quota, layerBounds(axes))
      if (selected.overflow) return exactCeiling(semantics.id, selected.visibleDatums, quota)
      const count = selected.entries.length
      const cells = projectAggregateCells(layerIndex, selected.entries, { ...layerScales(axes), reduction: 'density' })
      if (!cells.ok) return cells
      const revision = batchRevision(layer, count)
      return chartOK({ ...aggregateBatch(source, cells.value, revision, readCellGeometry), representedDatums: selected.visibleDatums,
        emittedPrimitives: count, aggregateRepresentatives: count, visitedIndexNodes: selected.visitedNodes, revision })
    }
    const visible = selectVisible(source, layerBounds(axes), quota)
    if (!visible.ok) return visible
    const { indices, visited } = visible.value
    const points = projectPoints(layer, layerIndex, indices, layerScales(axes))
    if (!points.ok) return points
    const revision = batchRevision(layer, 0)
    return exactLayer({ ...exactBatch(source, points.value, revision, readPointGeometry), count: indices.length, visited, revision })
  },
}
