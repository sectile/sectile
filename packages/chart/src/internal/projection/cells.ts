import type { StableID } from '@sectile/core'
import type { ChartAggregateReduction, ChartRepresentative } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { createContinuousColorScale } from '../../scale.js'
import { chartOK } from '../chart.result.js'
import type { ChartHeatmapGeometry } from '../definition/definition.contracts.js'
import { type PackedAggregateSelectionEntry, readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import {
  CHART_CELL_STRIDE, type ChartGeometryReader, type ChartLayerScales, finitePackedScalars, invalidProjection, projectedAxis,
} from './batches.js'
import type { ChartCellBatch } from './project.js'

/** Cells of a layer that has no edges of its own, each as large as one step of its axes. */
export function projectCells<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array, { x: xScale, y: yScale, transform }: ChartLayerScales,
): ChartResult<ChartCellBatch> {
  const cells = new Float32Array(selected.length * CHART_CELL_STRIDE)
  const identities = new Uint32Array(selected.length)
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const column = readPackedLayerValue(layer.owner, source, 0)
    const row = readPackedLayerValue(layer.owner, source, 1)
    const x1 = projectedAxis(column, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(row, yScale, transform.yScale, transform.yOffset)
    const x2 = projectedAxis(column + 1, xScale, transform.xScale, transform.xOffset)
    const y2 = projectedAxis(row + 1, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || y1 === null || x2 === null || y2 === null) return invalidProjection('Cell cannot be represented by the selected scales.')
    const target = output * 5
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.abs(x2 - x1); cells[target + 3] = Math.abs(y2 - y1)
    cells[target + 4] = readPackedLayerValue(layer.owner, source, 2)
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Cell exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + (layer.identityIndices[source] as number)
  }
  return chartOK({ type: 'cell', layerIndex, cells, identityIndices: identities })
}

export function projectHeatmapCells<ID extends StableID>(
  layer: PackedChartLayer<ID>, layerIndex: number, selected: Uint32Array,
  { x: xScale, y: yScale, transform, heatmap: { xEdges, yEdges } }: ChartLayerScales & { readonly heatmap: ChartHeatmapGeometry },
): ChartResult<ChartCellBatch> {
  const cells = new Float32Array(selected.length * CHART_CELL_STRIDE)
  const identities = new Uint32Array(selected.length)
  let minimumValue = Number.POSITIVE_INFINITY
  let maximumValue = Number.NEGATIVE_INFINITY
  for (let output = 0; output < selected.length; output += 1) {
    const source = selected[output] as number
    const column = readPackedLayerValue(layer.owner, source, 0)
    const row = readPackedLayerValue(layer.owner, source, 1)
    const x1 = projectedAxis(xEdges[column] as number, xScale, transform.xScale, transform.xOffset)
    const x2 = projectedAxis(xEdges[column + 1] as number, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(yEdges[row] as number, yScale, transform.yScale, transform.yOffset)
    const y2 = projectedAxis(yEdges[row + 1] as number, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || x2 === null || y1 === null || y2 === null) return invalidProjection('Heatmap cell cannot be represented by its axes.')
    const value = readPackedLayerValue(layer.owner, source, 2)
    minimumValue = Math.min(minimumValue, value)
    maximumValue = Math.max(maximumValue, value)
    const target = output * CHART_CELL_STRIDE
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.abs(x2 - x1); cells[target + 3] = Math.abs(y2 - y1); cells[target + 4] = value
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Heatmap cell exceeds finite packed geometry.')
    identities[output] = layer.identityOffset + source
  }
  return chartOK({ type: 'cell', layerIndex, cells, colors: heatmapColors(cells, minimumValue, maximumValue), identityIndices: identities })
}

/** Cells that each stand for many datums. */
export function projectAggregateCells(
  layerIndex: number, entries: readonly PackedAggregateSelectionEntry[],
  { x: xScale, y: yScale, transform, reduction }: ChartLayerScales & { readonly reduction: ChartAggregateReduction },
): ChartResult<ChartCellBatch> {
  const cells = new Float32Array(entries.length * CHART_CELL_STRIDE)
  const identityIndices = new Uint32Array(entries.length)
  identityIndices.fill(0xffff_ffff)
  const representatives: ChartRepresentative[] = []
  let minimumValue = Number.POSITIVE_INFINITY
  let maximumValue = Number.NEGATIVE_INFINITY
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index] as PackedAggregateSelectionEntry
    const x1 = projectedAxis(entry.minimumX, xScale, transform.xScale, transform.xOffset)
    const x2 = projectedAxis(entry.maximumX, xScale, transform.xScale, transform.xOffset)
    const y1 = projectedAxis(entry.minimumY, yScale, transform.yScale, transform.yOffset)
    const y2 = projectedAxis(entry.maximumY, yScale, transform.yScale, transform.yOffset)
    if (x1 === null || x2 === null || y1 === null || y2 === null) return invalidProjection('Aggregate cell cannot be represented by its axes.')
    const value = reduction === 'density' ? entry.count
      : reduction === 'sum' ? entry.sum
        : reduction === 'mean' ? entry.sum / entry.count
          : reduction === 'minimum' ? entry.minimumValue : entry.maximumValue
    minimumValue = Math.min(minimumValue, value); maximumValue = Math.max(maximumValue, value)
    const target = index * CHART_CELL_STRIDE
    cells[target] = Math.min(x1, x2); cells[target + 1] = Math.min(y1, y2)
    cells[target + 2] = Math.max(1, Math.abs(x2 - x1)); cells[target + 3] = Math.max(1, Math.abs(y2 - y1)); cells[target + 4] = value
    if (!finitePackedScalars(cells, target + 2, 3)) return invalidProjection('Aggregate cell exceeds finite packed geometry.')
    representatives.push(Object.freeze({
      kind: 'aggregate', reduction, count: entry.count,
      bounds: Object.freeze({ minimumX: entry.minimumX, maximumX: entry.maximumX, minimumY: entry.minimumY, maximumY: entry.maximumY }),
    }))
  }
  return chartOK({
    type: 'cell', layerIndex, cells, identityIndices, representatives: Object.freeze(representatives), reduction,
    colors: heatmapColors(cells, minimumValue, maximumValue),
  })
}

export const readCellGeometry: ChartGeometryReader<ChartCellBatch> = ({ layer, semantics: { heatmap } }, batch) => {
  const bounds = new Float64Array(batch.identityIndices.length * 4)
  for (let index = 0; index < batch.identityIndices.length; index += 1) {
    const representative = batch.representatives?.[index]
    if (representative?.kind === 'aggregate') {
      bounds[index * 4] = representative.bounds.minimumX
      bounds[index * 4 + 1] = representative.bounds.minimumY
      bounds[index * 4 + 2] = representative.bounds.maximumX
      bounds[index * 4 + 3] = representative.bounds.maximumY
      continue
    }
    const source = (batch.identityIndices[index] as number) - layer.identityOffset
    const column = readPackedLayerValue(layer.owner, source, 0)
    const row = readPackedLayerValue(layer.owner, source, 1)
    const x1 = heatmap?.xEdges[column] ?? column
    const x2 = heatmap?.xEdges[column + 1] ?? column + 1
    const y1 = heatmap?.yEdges[row] ?? row
    const y2 = heatmap?.yEdges[row + 1] ?? row + 1
    bounds[index * 4] = Math.min(x1, x2)
    bounds[index * 4 + 1] = Math.min(y1, y2)
    bounds[index * 4 + 2] = Math.max(x1, x2)
    bounds[index * 4 + 3] = Math.max(y1, y2)
  }
  return Object.freeze({ type: 'cell', bounds })
}

function heatmapColors(cells: Float32Array, minimumInput: number, maximumInput: number): Uint8Array {
  let minimum = minimumInput
  let maximum = maximumInput
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) { minimum = 0; maximum = 1 }
  else if (minimum === maximum) { minimum -= 0.5; maximum += 0.5 }
  const scale = createContinuousColorScale({ minimum, maximum }, [
    { offset: 0, color: [0.12, 0.31, 0.69, 1] },
    { offset: 0.5, color: [0.22, 0.72, 0.68, 1] },
    { offset: 1, color: [0.96, 0.76, 0.19, 1] },
  ])
  const colors = new Uint8Array(cells.length / CHART_CELL_STRIDE * 4)
  for (let index = 0; index < cells.length / CHART_CELL_STRIDE; index += 1) {
    const color = scale.color(cells[index * CHART_CELL_STRIDE + 4] as number) as readonly number[]
    for (let channel = 0; channel < 4; channel += 1) colors[index * 4 + channel] = Math.round((color[channel] as number) * 255)
  }
  return colors
}
