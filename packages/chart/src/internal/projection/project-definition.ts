import type { StableID } from '@sectile/core'
import type { ChartViewState } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartDefinitionState } from '../definition/definition.contracts.js'
import type { ChartAxisLayout } from '../layout/layout.contracts.js'
import { tryCreateChartPlotLayout } from '../layout/plot.js'
import { getChartModelData } from '../model/model.store.js'
import { exactCeiling, invalidProjection } from './batches.js'
import { filledVertexLimit } from './filled-path.js'
import {
  type ChartCartesianLayerSource, type ChartFilledDemand, type ChartLayerDemand, type ChartLayerProjectionSource, type ChartLayerProjector,
  type ChartLayerProjectorSet, representativeDemandQuotas,
} from './layer-projection.js'
import type {
  ChartDataBatch, ChartProjection, ChartProjectionBatch, ChartProjectionInput, ChartProjectionLayerRevision,
} from './project.js'
import { maximumRepresentatives, validViewport } from './projection.input.js'
import { projectionDelta } from './projection-delta.js'

/** Projects a definition whose layers are of the kinds that `kinds` has projectors for. The input is captured by the caller. */
export function projectChartDefinition<ID extends StableID>(
  kinds: ChartLayerProjectorSet,
  source: ChartDefinitionState<ID>,
  input: ChartProjectionInput,
): ChartResult<ChartProjection<ID>> {
  if (!validViewport(input.viewport)) {
    return invalidProjection('Chart projection viewport must have finite positive dimensions and device pixel ratio.')
  }
  const model = source.model
  const maximum = maximumRepresentatives(input, model.size)
  if (!maximum.ok) return maximum
  if (input.viewTransform !== undefined && (input.viewTransform.xScale !== 1 || input.viewTransform.xOffset !== 0
    || input.viewTransform.yScale !== 1 || input.viewTransform.yOffset !== 0)) {
    return invalidProjection('Declarative chart projection accepts axis-domain view state instead of a renderer-pixel transform.')
  }
  if (source.coordinate.kind === 'radial' && (input.view?.axes.length ?? 0) > 0) {
    return invalidProjection('Radial chart projection does not accept Cartesian axis view state.')
  }
  const layoutResult = source.coordinate.kind === 'cartesian'
    ? tryCreateChartPlotLayout(source.axes, input.viewport, input.insets, input.view as ChartViewState<ID> | undefined)
    : chartOK(undefined)
  if (!layoutResult.ok) return layoutResult
  const data = getChartModelData<ID>(model)
  const axisLayouts = new Map<ID, ChartAxisLayout<ID>>()
  if (layoutResult.value !== undefined) for (const axis of layoutResult.value.axes) axisLayouts.set(axis.axis.id, axis)
  const layers: Array<LayerInProjection<ID>> = []
  for (let layerIndex = 0; layerIndex < source.layers.length; layerIndex += 1) {
    const semantics = source.layers[layerIndex]
    const layer = data.layers[layerIndex]
    if (semantics === undefined || layer === undefined) return invalidProjection('Chart layers and their data must match.')
    const { kind } = semantics
    const projector = Object.hasOwn(kinds, kind) ? kinds[kind] : undefined
    if (projector === undefined) return invalidProjection(`This chart has no feature for layers of kind "${String(kind)}".`)
    const columns = data.datumSemantics.get(layer.id)?.columns
    const shared: ChartLayerProjectionSource<ID> = { model, layer, semantics, layerIndex, columns, viewport: input.viewport }
    if (kind === 'pie' || kind === 'donut') {
      layers.push({ projector, source: shared })
      continue
    }
    const x = semantics.xAxis === undefined ? undefined : axisLayouts.get(semantics.xAxis)
    const y = semantics.yAxis === undefined ? undefined : axisLayouts.get(semantics.yAxis)
    if (x === undefined || y === undefined) return invalidProjection('Cartesian layer axes are unavailable in the plot layout.')
    const cartesian: ChartCartesianLayerSource<ID> = { ...shared, axes: { x, y } }
    layers.push({ projector, source: cartesian })
  }
  const quotaPlan = planRepresentativeQuotas(layers, maximum.value)
  if (!quotaPlan.ok) return quotaPlan
  const filled: Array<ChartFilledDemand | undefined> = []
  let filledVertices = 0
  let filledIndices = 0
  const vertexLimit = filledVertexLimit(maximum.value)
  for (let index = 0; index < layers.length; index += 1) {
    const { projector, source: layerSource } = layers[index] as LayerInProjection<ID>
    const count = projector.fill?.(layerSource, quotaPlan.value.demands[index] as ChartLayerDemand)
    if (count === undefined) continue
    if (!count.ok) return count
    filledVertices += count.value.vertices
    filledIndices += count.value.triangles * 3
    if (filledVertices > vertexLimit || filledIndices > vertexLimit * 3) {
      return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Chart filled geometry exceeds its projection vertex ceiling.',
        { filledVertices, filledIndices, maximumVertices: vertexLimit, maximumIndices: vertexLimit * 3 })
    }
    filled[index] = count.value
  }
  const batches: ChartProjectionBatch[] = []
  const dataBatches: ChartDataBatch[] = []
  const layerRevisions: ChartProjectionLayerRevision<ID>[] = []
  let representedDatums = 0
  let emittedPrimitives = 0
  let aggregateRepresentatives = 0
  let visitedIndexNodes = quotaPlan.value.visitedIndexNodes
  let carriedQuota = 0
  for (let index = 0; index < layers.length; index += 1) {
    const { projector, source: layerSource } = layers[index] as LayerInProjection<ID>
    const demand = quotaPlan.value.demands[index] as ChartLayerDemand
    const baseQuota = quotaPlan.value.quotas[index] as number
    const availableQuota = demand.reducible ? baseQuota + carriedQuota : baseQuota
    const quota = demand.reducible ? Math.min(demand.visibleDatums, availableQuota) : availableQuota
    const fill = filled[index]
    const projected = projector.project(layerSource, { ...demand, quota, ...(fill === undefined ? {} : { filled: fill }) })
    if (!projected.ok) return projected
    if (projected.value.dataBatch !== null) {
      const batch = projected.value.dataBatch
      dataBatches.push(batches.length === dataBatches.length ? batch : Object.freeze({ ...batch, screenBatchIndex: batches.length }))
    }
    if (projected.value.batch !== null) batches.push(projected.value.batch)
    for (const part of projected.value.parts ?? []) batches.push(part)
    representedDatums += projected.value.representedDatums
    emittedPrimitives += projected.value.emittedPrimitives
    aggregateRepresentatives += projected.value.aggregateRepresentatives
    visitedIndexNodes += projected.value.visitedIndexNodes
    if (demand.reducible) carriedQuota = availableQuota - projected.value.emittedPrimitives
    const layerID = layerSource.semantics.id
    const semantic = data.datumSemantics.get(layerID)?.revision
    layerRevisions.push(Object.freeze({ layerID, ...projected.value.revision, ...(semantic === undefined ? {} : { semantic }) }))
  }
  const previous = input.previous as ChartProjection<ID> | undefined
  const previousGeometry = new Map(previous?.dataBatches?.map((batch) => [dataPartKey(batch), batch.geometry]) ?? [])
  const reusedBatches = dataBatches.reduce((count, batch) => (
    previousGeometry.get(dataPartKey(batch)) === batch.geometry ? count + 1 : count
  ), 0)
  const marks = {
    identities: model.identities,
    batches: Object.freeze(batches),
    dataBatches: Object.freeze(dataBatches),
    layerRevisions: Object.freeze(layerRevisions),
  }
  const projection: ChartProjection<ID> = Object.freeze({
    generation: model.generation,
    profile: source.layers.length === 1 ? (source.layers[0]?.profile ?? 'layered') : 'layered',
    viewport: Object.freeze({ ...input.viewport }),
    coordinate: source.coordinate.kind,
    ...(layoutResult.value === undefined ? {} : { layout: layoutResult.value }),
    ...marks,
    delta: projectionDelta(marks, previous),
    diagnostics: Object.freeze({
      sourceDatums: model.size,
      representedDatums,
      emittedPrimitives,
      aggregateRepresentatives,
      visitedIndexNodes,
      fullSourceScans: 0,
      reusedBatches,
      ...(filled.length === 0 ? {} : { filledVertices, filledIndices }),
    }),
  })
  return chartOK(projection)
}

function dataPartKey(batch: ChartDataBatch): string {
  return `${batch.layerIndex}:${batch.part ?? 0}`
}

interface LayerInProjection<ID extends StableID> {
  readonly projector: ChartLayerProjector
  readonly source: ChartLayerProjectionSource<ID>
}

interface RepresentativeQuotaPlan {
  readonly demands: readonly ChartLayerDemand[]
  readonly quotas: Uint32Array
  readonly visitedIndexNodes: number
}

function planRepresentativeQuotas<ID extends StableID>(
  layers: readonly LayerInProjection<ID>[], maximum: number,
): ChartResult<RepresentativeQuotaPlan> {
  const demands: ChartLayerDemand[] = []
  const reducibleDemands = new Uint32Array(layers.length)
  let exactDatums = 0
  let reducibleDatums = 0
  let visitedIndexNodes = 0
  for (let index = 0; index < layers.length; index += 1) {
    const { projector, source } = layers[index] as LayerInProjection<ID>
    const measured = projector.measure(source, maximum)
    if (!measured.ok) return measured
    demands.push(measured.value)
    visitedIndexNodes += measured.value.visitedIndexNodes
    if (measured.value.reducible) {
      const required = measured.value.lineRuns?.minimumDatums ?? 0
      if (required > maximum - exactDatums) return exactCeiling(source.semantics.id, required, maximum - exactDatums)
      exactDatums += required
      reducibleDemands[index] = measured.value.visibleDatums - required
      reducibleDatums += measured.value.visibleDatums - required
      continue
    }
    const remaining = maximum - exactDatums
    if (measured.value.visibleDatums > remaining) {
      return exactCeiling(source.semantics.id, measured.value.visibleDatums, remaining)
    }
    exactDatums += measured.value.visibleDatums
  }
  const quotas = representativeDemandQuotas(reducibleDemands, reducibleDatums, maximum - exactDatums)
  for (let index = 0; index < demands.length; index += 1) {
    const demand = demands[index] as ChartLayerDemand
    if (!demand.reducible) quotas[index] = demand.visibleDatums
    else quotas[index] = (quotas[index] as number) + (demand.lineRuns?.minimumDatums ?? 0)
  }
  return chartOK({ demands, quotas, visitedIndexNodes })
}
