import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import { measurePackedLineRuns, readPackedLayerValue } from '../../model/layer-owner.js'
import { batchRevision, invalidProjection, projectedAxis } from '../batches.js'
import { clipFilledQuadrilateral, FilledPathWriter } from '../filled-path.js'
import { type ChartCartesianLayerSource, type ChartLayerDemand, type ChartLayerProjector, exactLayer, layerPlot } from '../layer-projection.js'

export const bandProjector: ChartLayerProjector = {
  measure({ layer, semantics, axes }: ChartCartesianLayerSource<StableID>, maximum) {
    const { minimum: from, maximum: to } = axes.x.descriptor.geometryDomain
    const lineRuns = measurePackedLineRuns(layer.owner, semantics.lineRuns ?? Uint32Array.of(0, layer.owner.size), from, to, maximum)
    return chartOK({ visibleDatums: lineRuns.visibleDatums, visitedIndexNodes: lineRuns.visitedNodes, reducible: false, lineRuns })
  },
  fill(source: ChartCartesianLayerSource<StableID>, { lineRuns }) {
    let vertices = 0
    let triangles = 0
    const visited = visitBandPolygons(source, lineRuns, (_, count) => {
      vertices += count
      triangles += count - 2
    })
    return visited.ok ? chartOK({ vertices, triangles }) : visited
  },
  project(source: ChartCartesianLayerSource<StableID>, { lineRuns, visibleDatums, filled = { vertices: 0, triangles: 0 } }) {
    const { layer, layerIndex } = source
    const revision = batchRevision(layer, 0)
    const writer = new FilledPathWriter(filled.vertices, filled.triangles, 'nearest-x')
    const visited = visitBandPolygons(source, lineRuns, (points, count, { first, second, firstX, secondX }) => {
      writer.append(points, count, layer.identityOffset + first, layer.identityOffset + second, firstX, secondX)
    })
    if (!visited.ok) return visited
    return exactLayer({
      batch: filled.triangles === 0 ? null : Object.freeze({ ...writer.finish(layerIndex), opacity: 0.24, revision }),
      count: visibleDatums, visited: 0, revision,
    })
  },
}

/** The two observations a polygon lies between. One object serves a whole visit. */
interface BandSpan {
  first: number
  second: number
  firstX: number
  secondX: number
}

function visitBandPolygons<ID extends StableID>(
  { layer, columns, axes }: ChartCartesianLayerSource<ID>, lineRuns: ChartLayerDemand['lineRuns'],
  visit: (points: Float64Array, count: number, span: Readonly<BandSpan>) => void,
): ChartResult<void> {
  const upper = columns?.upper
  if (upper === undefined) return invalidProjection('Band values and axes must be available before projection.')
  const plot = layerPlot(axes)
  const points = new Float64Array(16)
  const scratch = new Float64Array(16)
  const span: BandSpan = { first: 0, second: 0, firstX: 0, secondX: 0 }
  for (const { start, end } of lineRuns?.runs ?? []) {
    let left: number | null = null
    let low: number | null = null
    let high: number | null = null
    for (let index = start; index < end; index++) {
      const x = projectedAxis(readPackedLayerValue(layer.owner, index, 0), axes.x.geometryScale, 1, 0)
      const lower = projectedAxis(readPackedLayerValue(layer.owner, index, 1), axes.y.geometryScale, 1, 0)
      const top = projectedAxis(upper[index] as number, axes.y.geometryScale, 1, 0)
      if (x === null || lower === null || top === null) return invalidProjection('Band geometry must remain finite.')
      if (left !== null && low !== null && high !== null && (low !== high || lower !== top)) {
        points[0] = left; points[1] = low
        points[2] = left; points[3] = high
        points[4] = x; points[5] = top
        points[6] = x; points[7] = lower
        const count = clipFilledQuadrilateral(points, scratch, plot)
        if (count >= 3) {
          span.first = index - 1
          span.second = index
          span.firstX = left
          span.secondX = x
          visit(points, count, span)
        }
      }
      left = x
      low = lower
      high = top
    }
  }
  return chartOK(undefined)
}
