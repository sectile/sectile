import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import { type PackedSelectionBounds, readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import { batchRevision, decorateExactBatch, exactBatch } from './batches.js'
import {
  type ChartCartesianLayerSource, type ChartLayerProjectionResult, type ChartLayerProjector, exactLayer, layerBounds, layerScales,
  measureVisible, selectVisible,
} from './layer-projection.js'
import type { ChartRectangleBatch } from './project.js'
import { projectRectangles, readRectangleGeometry } from './rectangles.js'

export const measureRanges: ChartLayerProjector['measure'] = (source) => {
  const { axes } = source as ChartCartesianLayerSource<StableID>
  return measureVisible(source, layerBounds(axes))
}

/** Projects ranges as rectangles. `clips` cuts them at the edges of the plot, and `place` moves them inside their categories. */
export function projectRanges<ID extends StableID>(
  source: ChartCartesianLayerSource<ID>, quota: number,
  { hit, clips, place }: {
    readonly hit: ChartRectangleBatch['hit']
    readonly clips: boolean
    readonly place?: ((batch: ChartRectangleBatch) => ChartRectangleBatch) | undefined
  },
): ChartResult<ChartLayerProjectionResult> {
  const { model, layer, layerIndex, axes } = source
  const bounds = layerBounds(axes)
  const visible = selectVisible(source, bounds, quota)
  if (!visible.ok) return visible
  const { indices, visited } = visible.value
  const clip = clips && indices.some((index) => exceedsBounds(layer, index, bounds) || (hit === 'exact' && isMoment(layer, index))) ? bounds : undefined
  const projected = projectRectangles(layer, layerIndex, indices, { ...layerScales(axes), clip, hit })
  if (!projected.ok) return projected
  const revision = batchRevision(layer, 0)
  // Neither a cut rectangle nor a placed one, which is sized in pixels, has data geometry that can stand in for it.
  const batches = clip === undefined && place === undefined ? exactBatch(source, projected.value, revision, readRectangleGeometry)
    : { batch: decorateExactBatch(model, place === undefined ? projected.value : place(projected.value), revision, indices) }
  return exactLayer({ ...batches, count: indices.length, visited, revision })
}

/** A range whose two X values are the same. */
function isMoment(layer: PackedChartLayer, source: number): boolean {
  return readPackedLayerValue(layer.owner, source, 0) === readPackedLayerValue(layer.owner, source, 2)
}

function exceedsBounds(layer: PackedChartLayer, source: number, bounds: PackedSelectionBounds): boolean {
  const x1 = readPackedLayerValue(layer.owner, source, 0)
  const y1 = readPackedLayerValue(layer.owner, source, 1)
  const x2 = readPackedLayerValue(layer.owner, source, 2)
  const y2 = readPackedLayerValue(layer.owner, source, 3)
  return Math.min(x1, x2) < bounds.minimumX || Math.max(x1, x2) > bounds.maximumX
    || Math.min(y1, y2) < bounds.minimumY || Math.max(y1, y2) > bounds.maximumY
}
