import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../result.js'
import { createLinearScale, IDENTITY_CHART_VIEW_TRANSFORM, tryCreateChartViewTransform } from '../../scale.js'
import { chartOK } from '../chart.result.js'
import type { ChartViewport } from '../layout/layout.contracts.js'
import type { ChartModelState } from '../model/model.contracts.js'
import { type ChartModelData, getChartModelData, type PackedChartLayer } from '../model/model.store.js'
import { projectArcs } from './arcs.js'
import { type ChartLayerScales, invalidProjection } from './batches.js'
import { projectCells } from './cells.js'
import { projectPoints, projectPolyline } from './points.js'
import type { ChartProjection, ChartProjectionBatch, ChartProjectionInput } from './project.js'
import { maximumRepresentatives, validViewport } from './projection.input.js'
import { projectRectangles } from './rectangles.js'

/** Projects a model that has no definition: every layer on the same two scales. The input is captured by the caller. */
export function projectChartModel<ID extends StableID>(
  model: ChartModelState<ID>, input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  if (!validViewport(input.viewport)) {
    return invalidProjection('Chart projection viewport must have finite positive dimensions and device pixel ratio.')
  }
  const maximum = maximumRepresentatives(input, model.size)
  if (!maximum.ok) return maximum
  const transform = tryCreateChartViewTransform(input.viewTransform ?? IDENTITY_CHART_VIEW_TRANSFORM)
  if (!transform.ok) return transform
  const data = getChartModelData<ID>(model)
  const bounds = projectionBounds(data.cartesianBounds)
  const scales: ChartLayerScales = {
    x: input.xScale ?? createLinearScale(bounds.x, { start: 0, end: input.viewport.width }),
    y: input.yScale ?? createLinearScale(bounds.y, { start: input.viewport.height, end: 0 }),
    transform: transform.value,
  }
  const quotas = representativeQuotas(data.layers, model.size, maximum.value)
  const batches: ChartProjectionBatch[] = []
  let representedDatums = 0
  let emittedPrimitives = 0
  for (let layerIndex = 0; layerIndex < data.layers.length; layerIndex += 1) {
    const layer = data.layers[layerIndex] as PackedChartLayer<ID>
    const quota = quotas[layerIndex] ?? 0
    const selected = selectRepresentativeIndices(layer.identityIndices.length, quota)
    representedDatums += selected.length
    emittedPrimitives += selected.length
    const batch = projectLayer(layer, layerIndex, selected, { ...scales, viewport: input.viewport })
    if (!batch.ok) return batch
    if (selected.length > 0) batches.push(batch.value)
  }
  const profiles = new Set(data.layers.map((layer) => layer.profile))
  return chartOK(Object.freeze({
    generation: model.generation,
    profile: profiles.size === 1 ? (data.layers[0]?.profile ?? 'layered') : 'layered',
    viewport: Object.freeze({
      width: input.viewport.width,
      height: input.viewport.height,
      ...(input.viewport.devicePixelRatio === undefined ? {} : { devicePixelRatio: input.viewport.devicePixelRatio }),
    }),
    identities: model.identities,
    batches: Object.freeze(batches),
    diagnostics: Object.freeze({ sourceDatums: model.size, representedDatums, emittedPrimitives, fullSourceScans: 0 }),
  }))
}

interface Bounds { readonly x: { minimum: number; maximum: number }; readonly y: { minimum: number; maximum: number } }

function projectionBounds(bounds: ChartModelData['cartesianBounds']): Bounds {
  if (!bounds.hasValues) return { x: { minimum: 0, maximum: 1 }, y: { minimum: 0, maximum: 1 } }
  let minimumX = bounds.minimumX
  let maximumX = bounds.maximumX
  let minimumY = bounds.minimumY
  let maximumY = bounds.maximumY
  if (minimumX === maximumX) { minimumX -= 0.5; maximumX += 0.5 }
  if (minimumY === maximumY) { minimumY -= 0.5; maximumY += 0.5 }
  return { x: { minimum: minimumX, maximum: maximumX }, y: { minimum: minimumY, maximum: maximumY } }
}

function representativeQuotas(
  layers: readonly PackedChartLayer[],
  total: number,
  maximum: number,
): Uint32Array {
  const quotas = new Uint32Array(layers.length)
  if (total === 0 || maximum === 0) return quotas
  if (maximum >= total) {
    for (let index = 0; index < layers.length; index += 1) quotas[index] = layers[index]?.identityIndices.length ?? 0
    return quotas
  }
  let assigned = 0
  for (let index = 0; index < layers.length; index += 1) {
    const size = layers[index]?.identityIndices.length ?? 0
    const quota = Math.min(size, Math.floor(maximum * size / total))
    quotas[index] = quota
    assigned += quota
  }
  for (let index = 0; assigned < maximum && index < layers.length; index += 1) {
    const size = layers[index]?.identityIndices.length ?? 0
    if ((quotas[index] as number) < size) { quotas[index] = (quotas[index] as number) + 1; assigned += 1 }
  }
  return quotas
}

function selectRepresentativeIndices(size: number, maximum: number): Uint32Array {
  if (maximum <= 0 || size === 0) return new Uint32Array(0)
  if (maximum >= size) return Uint32Array.from({ length: size }, (_, index) => index)
  if (maximum === 1) return Uint32Array.of(0)
  const selected = new Uint32Array(maximum)
  const denominator = maximum - 1
  for (let index = 0; index < maximum; index += 1) {
    selected[index] = Math.floor(index * (size - 1) / denominator)
  }
  return selected
}

function projectLayer<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array, scales: ChartLayerScales & { readonly viewport: ChartViewport },
): ChartResult<ChartProjectionBatch> {
  if (layer.profile === 'point') return projectPoints(layer, layerIndex, selected, scales)
  if (layer.profile === 'ordered-series') return projectPolyline(layer, layerIndex, selected, scales)
  if (layer.profile === 'cartesian-segment') return projectRectangles(layer, layerIndex, selected, scales)
  if (layer.profile === 'grid-cell') return projectCells(layer, layerIndex, selected, scales)
  return projectArcs(layer, layerIndex, selected, scales)
}
