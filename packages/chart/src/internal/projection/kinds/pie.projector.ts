import { IDENTITY_CHART_VIEW_TRANSFORM } from '../../../scale.js'
import { chartOK } from '../../chart.result.js'
import { projectArcs, readArcGeometry } from '../arcs.js'
import { batchRevision, exactBatch, exactCeiling, invalidProjection } from '../batches.js'
import { type ChartLayerProjector, exactLayer } from '../layer-projection.js'

export const pieProjector: ChartLayerProjector = {
  measure({ layer }) {
    if (layer.index.kind !== 'radial') return invalidProjection('Radial layer index is unavailable.')
    return chartOK(Object.freeze({ visibleDatums: layer.index.total === 0 ? 0 : layer.owner.size, visitedIndexNodes: 1, reducible: false }))
  },
  project(source, { quota, visibleDatums }) {
    const { layer, layerIndex, semantics, viewport } = source
    const revision = batchRevision(layer, 0)
    if (visibleDatums === 0) return exactLayer({ count: 0, visited: 1, revision })
    if (quota < visibleDatums) return exactCeiling(semantics.id, visibleDatums, quota)
    const selected = Uint32Array.from({ length: layer.owner.size }, (_, index) => index)
    const arcs = projectArcs(layer, layerIndex, selected, { viewport, transform: IDENTITY_CHART_VIEW_TRANSFORM })
    if (!arcs.ok) return arcs
    return exactLayer({ ...exactBatch(source, arcs.value, revision, readArcGeometry), count: selected.length, visited: 1, revision })
  },
}
