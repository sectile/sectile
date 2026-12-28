import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import type { ChartViewTransform } from '../../scale.js'
import { chartOK } from '../chart.result.js'
import type { ChartViewport } from '../layout/layout.contracts.js'
import { readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import { CHART_ARC_STRIDE, type ChartGeometryReader, finitePackedScalars, invalidProjection } from './batches.js'
import type { ChartArcBatch } from './project.js'

export function projectArcs<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  { viewport, transform }: { readonly viewport: ChartViewport; readonly transform: ChartViewTransform },
): ChartResult<ChartArcBatch> {
  if (layer.index.kind !== 'radial') return invalidProjection('Radial layer index is unavailable.')
  const arcs = new Float32Array(selected.length * CHART_ARC_STRIDE)
  const identities = new Uint32Array(selected.length)
  const total = layer.index.total
  const radius = Math.min(viewport.width, viewport.height) / 2
  const radialScale = Math.min(transform.xScale, transform.yScale)
  const centerX = viewport.width / 2 * transform.xScale + transform.xOffset
  const centerY = viewport.height / 2 * transform.yScale + transform.yOffset
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const target = output * 6
    arcs[target] = centerX
    arcs[target + 1] = centerY
    arcs[target + 2] = readPackedLayerValue(layer.owner, source, 1) * radius * radialScale
    arcs[target + 3] = readPackedLayerValue(layer.owner, source, 2) * radius * radialScale
    arcs[target + 4] = total === 0 ? 0 : (layer.index.prefix[source] as number) / total * Math.PI * 2
    arcs[target + 5] = total === 0 ? 0 : (layer.index.prefix[source + 1] as number) / total * Math.PI * 2
    if (!finitePackedScalars(arcs, target, CHART_ARC_STRIDE)) return invalidProjection('Arc exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'arc', layerIndex, arcs, identityIndices: identities })
}

export const readArcGeometry: ChartGeometryReader<ChartArcBatch> = ({ layer }, batch) => {
  const arcs = new Float64Array(batch.identityIndices.length * 4)
  const total = layer.index.kind === 'radial' ? layer.index.total : 0
  let cumulative = 0
  let output = 0
  for (let source = 0; source < layer.owner.size && output < batch.identityIndices.length; source += 1) {
    const value = readPackedLayerValue(layer.owner, source, 0)
    const start = total === 0 ? 0 : cumulative / total * Math.PI * 2
    cumulative += value
    if ((batch.identityIndices[output] as number) !== layer.identityOffset + source) continue
    arcs[output * 4] = readPackedLayerValue(layer.owner, source, 1)
    arcs[output * 4 + 1] = readPackedLayerValue(layer.owner, source, 2)
    arcs[output * 4 + 2] = start
    arcs[output * 4 + 3] = total === 0 ? 0 : cumulative / total * Math.PI * 2
    output += 1
  }
  return Object.freeze({ type: 'arc', arcs })
}
