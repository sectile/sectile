import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import { chartOK } from '../chart.result.js'
import { readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import { CHART_POINT_STRIDE, type ChartGeometryReader, type ChartLayerScales, invalidProjection, projectedAxis } from './batches.js'
import type { ChartPointBatch, ChartPolylineBatch } from './project.js'

export function projectPoints<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array, { x: xScale, y: yScale, transform }: ChartLayerScales,
): ChartResult<ChartPointBatch> {
  const positions = new Float32Array(selected.length * CHART_POINT_STRIDE)
  const identities = new Uint32Array(selected.length)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const x = projectedAxis(readPackedLayerValue(layer.owner, source, 0), xScale, transform.xScale, transform.xOffset)
    const y = projectedAxis(readPackedLayerValue(layer.owner, source, 1), yScale, transform.yScale, transform.yOffset)
    if (x === null || y === null) return invalidProjection('Point cannot be represented by the selected scales.')
    positions[output * 2] = x; positions[output * 2 + 1] = y
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'point', layerIndex, positions, identityIndices: identities })
}

export function projectPolyline<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array, scales: ChartLayerScales,
): ChartResult<ChartPolylineBatch> {
  const point = projectPoints(layer, layerIndex, selected, scales)
  return point.ok ? chartOK({
    type: 'polyline', layerIndex, positions: point.value.positions,
    offsets: Uint32Array.of(0, selected.length), identityIndices: point.value.identityIndices,
  }) : point
}

export const readPointGeometry: ChartGeometryReader<ChartPointBatch | ChartPolylineBatch> = ({ layer }, batch) => {
  const positions = new Float64Array(batch.identityIndices.length * 2)
  for (let index = 0; index < batch.identityIndices.length; index += 1) {
    const source = (batch.identityIndices[index] as number) - layer.identityOffset
    positions[index * 2] = readPackedLayerValue(layer.owner, source, 0)
    positions[index * 2 + 1] = readPackedLayerValue(layer.owner, source, 1)
  }
  return Object.freeze({
    type: batch.type,
    positions,
    ...(batch.type === 'polyline' ? { offsets: batch.offsets } : {}),
  })
}
