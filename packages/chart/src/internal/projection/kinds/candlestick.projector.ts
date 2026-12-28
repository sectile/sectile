import type { StableID } from '@sectile/core'
import { batchRevision, colorStrokes, decorateExactBatch, invalidProjection } from '../batches.js'
import { projectCandlestickParts } from '../candlestick-parts.js'
import { type ChartCartesianLayerSource, type ChartLayerProjector, exactLayer, layerBounds, selectVisible } from '../layer-projection.js'
import type { ChartProjectionBatch } from '../project.js'
import { measureRanges } from '../ranges.js'

export const candlestickProjector: ChartLayerProjector = {
  measure: measureRanges,
  project(source: ChartCartesianLayerSource<StableID>, { quota }) {
    const { model, layer, layerIndex, semantics, columns, axes } = source
    const visible = selectVisible(source, layerBounds(axes), quota)
    if (!visible.ok) return visible
    if (columns?.prices === undefined || semantics.candlestickBody === undefined) return invalidProjection('Candlestick prices must be available before projection.')
    const { indices, visited } = visible.value
    const geometry = projectCandlestickParts(layer, columns.prices, layerIndex, indices, axes.x, axes.y, semantics.candlestickBody)
    if (!geometry.ok) return geometry
    const revision = batchRevision(layer, 0)
    const body = decorateExactBatch(model, geometry.value.body, revision, geometry.value.body.identityIndices)
    const wicks = decorateExactBatch(model, geometry.value.wicks, revision, geometry.value.wicks.identityIndices)
    const parts: ChartProjectionBatch[] = []
    if (body.identityIndices.length > 0) parts.push(body)
    // Candles without a single wick keep the batch, since it alone says which end of a body is the close.
    if (wicks.draw !== undefined && wicks.identityIndices.length > 0) parts.push(colorStrokes(wicks, wicks.draw))
    return exactLayer({ parts, count: indices.length, visited, revision })
  },
}
