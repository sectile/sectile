import type { StableID } from '@sectile/core'
import { batchRevision, colorStrokes, decorateExactBatch, invalidProjection } from '../batches.js'
import { projectBoxParts } from '../box-parts.js'
import { type ChartCartesianLayerSource, type ChartLayerProjector, exactLayer, layerBounds, selectVisible } from '../layer-projection.js'
import type { ChartProjectionBatch } from '../project.js'
import { measureRanges } from '../ranges.js'

export const boxProjector: ChartLayerProjector = {
  measure: measureRanges,
  project(source: ChartCartesianLayerSource<StableID>, { quota }) {
    const { model, layer, layerIndex, columns, axes } = source
    const visible = selectVisible(source, layerBounds(axes), quota)
    if (!visible.ok) return visible
    if (columns?.summaries === undefined) return invalidProjection('Box summaries must be available before projection.')
    const { indices, visited } = visible.value
    const geometry = projectBoxParts(layer, columns.summaries, layerIndex, indices, axes.x, axes.y)
    if (!geometry.ok) return geometry
    const revision = batchRevision(layer, 0)
    const body = decorateExactBatch(model, geometry.value.body, revision, geometry.value.body.identityIndices)
    const faint = body.colors?.slice()
    if (faint !== undefined) for (let offset = 3; offset < faint.length; offset += 4) faint[offset] = 64
    const strokes = decorateExactBatch(model, geometry.value.strokes, revision, geometry.value.strokes.identityIndices)
    const parts: ChartProjectionBatch[] = []
    if (body.identityIndices.length > 0) parts.push(Object.freeze({ ...body, ...(faint === undefined ? {} : { colors: faint }) }))
    if (strokes.draw !== undefined && strokes.identityIndices.length > 0) parts.push(colorStrokes(strokes, strokes.draw))
    return exactLayer({ parts, count: indices.length, visited, revision })
  },
}
