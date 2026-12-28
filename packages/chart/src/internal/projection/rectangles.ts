import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import { chartOK } from '../chart.result.js'
import { type PackedSelectionBounds, readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import {
  CHART_RECTANGLE_STRIDE, type ChartGeometryReader, type ChartLayerScales, finitePackedScalars, invalidProjection, projectedAxis,
} from './batches.js'
import type { ChartRectangleBatch } from './project.js'

export function projectRectangles<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  { x: xScale, y: yScale, transform, clip, hit }: ChartLayerScales & {
    readonly clip?: PackedSelectionBounds | undefined
    readonly hit?: ChartRectangleBatch['hit']
  },
): ChartResult<ChartRectangleBatch> {
  const rectangles = new Float32Array(selected.length * CHART_RECTANGLE_STRIDE)
  const identities = new Uint32Array(selected.length)
  const projectX = (value: number): number | null => projectedAxis(clip === undefined ? value
    : Math.max(clip.minimumX, Math.min(clip.maximumX, value)), xScale, transform.xScale, transform.xOffset)
  const projectY = (value: number): number | null => projectedAxis(clip === undefined ? value
    : Math.max(clip.minimumY, Math.min(clip.maximumY, value)), yScale, transform.yScale, transform.yOffset)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const x1 = projectX(readPackedLayerValue(layer.owner, source, 0))
    const y1 = projectY(readPackedLayerValue(layer.owner, source, 1))
    const x2 = projectX(readPackedLayerValue(layer.owner, source, 2))
    const y2 = projectY(readPackedLayerValue(layer.owner, source, 3))
    if (x1 === null || y1 === null || x2 === null || y2 === null) return invalidProjection('Rectangle cannot be represented by the selected scales.')
    const target = output * 4
    let left = Math.min(x1, x2)
    let width = Math.abs(x2 - x1)
    if (clip !== undefined && hit === 'exact' && readPackedLayerValue(layer.owner, source, 0) === readPackedLayerValue(layer.owner, source, 2)) {
      const minimum = projectX(clip.minimumX) as number
      const maximum = projectX(clip.maximumX) as number
      width = Math.min(1, maximum - minimum)
      left = Math.max(minimum, Math.min(maximum - width, left - width / 2))
    }
    rectangles[target] = left; rectangles[target + 1] = Math.min(y1, y2)
    rectangles[target + 2] = width; rectangles[target + 3] = Math.abs(y2 - y1)
    if (!finitePackedScalars(rectangles, target + 2, 2)) return invalidProjection('Rectangle exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'rectangle', layerIndex, rectangles, identityIndices: identities, ...(hit === undefined ? {} : { hit }) })
}

export const readRectangleGeometry: ChartGeometryReader<ChartRectangleBatch> = ({ layer }, batch) => {
  const segments = new Float64Array(batch.identityIndices.length * 4)
  for (let index = 0; index < batch.identityIndices.length; index += 1) {
    const source = (batch.identityIndices[index] as number) - layer.identityOffset
    for (let component = 0; component < 4; component += 1) {
      segments[index * 4 + component] = readPackedLayerValue(layer.owner, source, component)
    }
  }
  return Object.freeze({ type: 'rectangle', segments })
}
