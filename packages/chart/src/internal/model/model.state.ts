import type { ChartResult } from '../../result.js'
import { chartFail, chartOK } from '../chart.result.js'
import type {
  ChartDatum,
  ChartDatumColumns,
  ChartDatumInfo,
  ChartLayer,
  ChartLayerSummary,
  ChartLimits,
  ChartModel,
  ChartModelDiagnostics,
  ChartModelState,
  ChartPatch,
  ChartPatchOperation,
  ChartProfile,
} from './model.contracts.js'
import {
  type ChartLayerWork,
  createPackedChartLayerOwner,
  materializePackedLayer,
  type PackedChartLayerOwner,
  type PackedLayerInput,
  patchPackedChartLayerOwner,
  readPackedLayerValue,
} from './layer-owner.js'
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from './model.limits.js'
import {
  bindChartModelData,
  chartCartesianBounds,
  type ChartModelData,
  type ChartLayerDatumSemantics,
  createPackedChartLayerView,
  getChartModelData,
  hasChartModelData,
  reconcileChartDatumColumns,
  type PackedChartLayer,
} from './model.store.js'
import type { StableID } from '@sectile/core'
import { validateStableID } from '@sectile/core/identity'
import { asTransitionRejection, unwrap } from '@sectile/core/result'
import { applySequencePatch, createSequence, tryCreateSequence, type Sequence } from '@sectile/core/sequence'

class ImmutableChartModel<ID extends StableID> implements ChartModelState<ID> {
  public readonly generation: number
  public readonly size: number
  public readonly layerCount: number
  public readonly limits: Readonly<Required<ChartLimits>>
  public readonly diagnostics: ChartModelDiagnostics

  public constructor(generation: number, data: ChartModelData<ID>, diagnostics: ChartModelDiagnostics) {
    this.generation = generation
    this.size = data.identities.size
    this.layerCount = data.layers.length
    this.limits = data.limits
    this.diagnostics = Object.freeze(diagnostics)
    bindChartModelData(this, data)
    Object.freeze(this)
  }

  public get identities(): readonly ID[] {
    return getChartModelData<ID>(this).identities.ids
  }

  public identityAt(index: number): ID | null {
    return getChartModelData<ID>(this).identities.at(index)
  }

  public indexOf(id: ID): number {
    return getChartModelData<ID>(this).identities.indexOf(id) ?? -1
  }

  public layerAt(index: number): ChartLayerSummary<ID> | null {
    if (!Number.isSafeInteger(index) || index < 0) return null
    const layer = getChartModelData<ID>(this).layers[index]
    return layer === undefined ? null : Object.freeze({
      id: layer.id,
      profile: layer.profile,
      size: layer.identityIndices.length,
      revisions: layer.owner.revisions,
    })
  }

  public toModel(): ChartModel<ID> {
    return materializeModel(this, getChartModelData<ID>(this))
  }
}

export function createChartModel<ID extends StableID>(
  input: ChartModel<ID>,
  limits: ChartLimits = {},
): ChartModelState<ID> {
  return unwrap(tryCreateChartModel(input, limits))
}

export function tryCreateChartModel<ID extends StableID>(
  input: ChartModel<ID>,
  limits: ChartLimits = {},
): ChartResult<ChartModelState<ID>> {
  return normalizeChartModel(input, limits, 0)
}

export function getChartDatumInfo<ID extends StableID>(model: ChartModelState<ID>, id: ID): ChartDatumInfo<ID> | null {
  const data = getChartModelData<ID>(model)
  const index = data.identities.indexOf(id)
  if (index === null) return null
  // Layers form disjoint contiguous spans in the canonical identity sequence.
  const layer = data.layers.find((candidate) => index >= candidate.identityOffset && index < candidate.identityOffset + candidate.owner.size)
  if (layer === undefined) return null
  const columns = data.datumSemantics.get(layer.id)?.columns
  if (columns === undefined) return null
  const offset = index - layer.identityOffset
  const x = columns.x?.[offset]
  const y = columns.y?.[offset]
  const candidate = columns.value?.[offset] ?? (columns.valueAxis === 'x' ? x : columns.valueAxis === 'y' ? y : undefined)
  const end = columns.end?.[offset] ?? (columns.kind === 'waterfall' && typeof y === 'number' ? y : undefined)
  const start = columns.start?.[offset] ?? (columns.kind === 'interval' && typeof x === 'number' ? x : undefined)
  const role = columns.role?.[offset]
  const delta = role === 'change' ? columns.delta?.[offset] : undefined
  const upper = columns.upper?.[offset]
  const size = columns.size?.[offset]
  const values = columns.summaries
  const at = offset * 5
  const summary = values === undefined ? undefined : Object.freeze([values[at] as number, values[at + 1] as number,
    values[at + 2] as number, values[at + 3] as number, values[at + 4] as number] as const)
  const candles = columns.prices
  const prices = candles === undefined ? undefined : Object.freeze([candles[offset * 4] as number, candles[offset * 4 + 1] as number,
    candles[offset * 4 + 2] as number, candles[offset * 4 + 3] as number] as const)
  return Object.freeze({ id, layerID: layer.id, kind: columns.kind,
    ...(x === undefined ? {} : { x }), ...(y === undefined ? {} : { y }),
    ...(typeof candidate === 'number' ? { value: candidate } : {}),
    ...(start === undefined || end === undefined ? {} : { start, end }),
    ...(role === undefined ? {} : { role, ...(end === undefined ? {} : { balance: end }) }),
    ...(delta === undefined ? {} : { delta }),
    ...(upper === undefined || typeof y !== 'number' ? {} : { lower: y, upper }),
    ...(summary === undefined ? {} : { summary }),
    ...(prices === undefined ? {} : { prices }),
    ...(size === undefined ? {} : { size }),
  })
}

export function tryCommitChartDefinitionModel<ID extends StableID>(
  input: ChartModel<ID>,
  limits: Required<ChartLimits>,
  columns: ReadonlyMap<ID, ChartDatumColumns>,
  previous?: ChartModelState<ID>,
): ChartResult<ChartModelState<ID>> {
  if (previous?.generation === Number.MAX_SAFE_INTEGER) {
    return chartFail('resource-rejection', 'chart-generation-exhausted', 'Chart generation is exhausted.')
  }
  const next = normalizeChartModel(input, previous?.limits ?? limits, previous === undefined ? 0 : previous.generation + 1, previous, columns)
  if (previous !== undefined && next.ok && sameModel(previous, next.value)) return chartOK(previous)
  return next
}

export function tryCreateLayoutIdentityModel<ID extends StableID>(
  ids: readonly ID[], limits: Readonly<Required<ChartLimits>>, previous?: ChartModelState<ID>,
): ChartResult<ChartModelState<ID>> {
  if (previous?.generation === Number.MAX_SAFE_INTEGER) {
    return chartFail('resource-rejection', 'chart-generation-exhausted', 'Chart generation is exhausted.')
  }
  const prior = previous === undefined ? undefined : getChartModelData(previous).identities
  const identities = prior?.size === ids.length && ids.every((id, index) => prior.at(index) === id)
    ? chartOK(prior) : tryCreateSequence(ids, { maxItems: limits.maxDatums, maxIDCodeUnits: limits.maxIDCodeUnits })
  if (!identities.ok) return identities
  return chartOK(assembleChartModel(previous === undefined ? 0 : previous.generation + 1, [], identities.value, limits, {
    normalizedLayers: 0, normalizedDatums: ids.length, reusedLayers: 0, rebuiltLayers: 0, repairedLayers: 0,
    copiedValueBlocks: 0, repairedIndexEntries: 0, rebuiltIndexEntries: 0,
  }, new Map()))
}

export function replaceChartModel<ID extends StableID>(
  state: ChartModelState<ID>,
  input: ChartModel<ID>,
  expectedGeneration?: number,
): ChartModelState<ID> {
  return unwrap(tryReplaceChartModel(state, input, expectedGeneration))
}

export function tryReplaceChartModel<ID extends StableID>(
  state: ChartModelState<ID>,
  input: ChartModel<ID>,
  expectedGeneration?: number,
): ChartResult<ChartModelState<ID>> {
  const refused = refusedModel(state, expectedGeneration)
  if (refused !== null) return refused
  if (state.generation === Number.MAX_SAFE_INTEGER) {
    return chartFail('resource-rejection', 'chart-generation-exhausted', 'Chart generation is exhausted.')
  }
  const next = normalizeChartModel(input, state.limits, state.generation + 1, state)
  if (!next.ok) return asTransitionRejection(next)
  return sameModel(state, next.value) ? chartOK(state) : next
}

export function replaceChartLayer<ID extends StableID>(
  state: ChartModelState<ID>,
  layer: ChartLayer<ID>,
  expectedGeneration?: number,
): ChartModelState<ID> {
  return unwrap(tryReplaceChartLayer(state, layer, expectedGeneration))
}

export function tryReplaceChartLayer<ID extends StableID>(
  state: ChartModelState<ID>,
  layer: ChartLayer<ID>,
  expectedGeneration?: number,
): ChartResult<ChartModelState<ID>> {
  return asTransitionRejection(replaceLayer(state, layer, expectedGeneration))
}

function replaceLayer<ID extends StableID>(state: ChartModelState<ID>, layer: ChartLayer<ID>, expectedGeneration: number | undefined): ChartResult<ChartModelState<ID>> {
  const refused = refusedModel(state, expectedGeneration)
  if (refused !== null) return refused
  if (state.generation === Number.MAX_SAFE_INTEGER) {
    return chartFail('resource-rejection', 'chart-generation-exhausted', 'Chart generation is exhausted.')
  }
  if (layer === null || typeof layer !== 'object' || !Array.isArray(layer.data)) {
    return chartFail('construction', 'chart-model-invalid', 'Chart layer data must be an array.')
  }
  const layerID = layer.id
  const profile = layer.profile
  const layerData = layer.data
  const layerSize = layerData.length
  const data = getChartModelData<ID>(state)
  const layerPosition = data.layerIndex.get(layerID)
  if (layerPosition === undefined) {
    return chartFail('transition-rejection', 'chart-layer-missing', 'Chart layer does not exist.', { layerID })
  }
  const previous = data.layers[layerPosition] as PackedChartLayer<ID>
  const retainedSize = data.identities.size - previous.owner.size
  if (layerSize > state.limits.maxDatums - retainedSize) {
    return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart datum count exceeds its ceiling.', {
      actual: retainedSize + layerSize,
      ceiling: state.limits.maxDatums,
    })
  }
  const packed = packLayerInput(
    { id: layerID, profile, data: layerData } as ChartLayer<ID>,
    layerPosition,
    state.limits,
    layerSize,
  )
  if (!packed.ok) return packed
  for (const id of packed.value.identities) {
    const existing = data.identities.indexOf(id)
    if (existing !== null && !previous.owner.identities.contains(id)) {
      return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id })
    }
  }
  const mutation = createPackedChartLayerOwner(
    packed.value,
    state.limits.maxDatums,
    state.limits.maxIDCodeUnits,
    previous.owner,
  )
  if (!mutation.changed) return chartOK(state)
  const identities = applySequencePatch(data.identities, {
    type: 'splice',
    index: previous.identityOffset,
    deleteCount: previous.owner.size,
    inserted: packed.value.identities,
  })
  const owners = data.layers.map((candidate, index) => index === layerPosition ? mutation.owner : candidate.owner)
  return chartOK(assembleChartModel(
    state.generation + 1,
    owners,
    identities,
    state.limits,
    diagnosticsForMutation(owners.length, mutation.work, 'rebuild'),
    retainDatumSemantics(data, owners),
  ))
}

export function applyChartPatch<ID extends StableID>(
  state: ChartModelState<ID>,
  patch: ChartPatch<ID>,
): ChartModelState<ID> {
  return unwrap(tryApplyChartPatch(state, patch))
}

export function tryApplyChartPatch<ID extends StableID>(
  state: ChartModelState<ID>,
  patch: ChartPatch<ID>,
): ChartResult<ChartModelState<ID>> {
  return asTransitionRejection(patchModel(state, patch))
}

function patchModel<ID extends StableID>(state: ChartModelState<ID>, patch: ChartPatch<ID>): ChartResult<ChartModelState<ID>> {
  if (patch === null || typeof patch !== 'object') {
    return chartFail('construction', 'chart-patch-invalid', 'Chart patch operations must be an array.')
  }
  const operations = patch.operations
  if (!Array.isArray(operations)) {
    return chartFail('construction', 'chart-patch-invalid', 'Chart patch operations must be an array.')
  }
  const refused = refusedModel(state, patch.expectedGeneration)
  if (refused !== null) return refused
  const operationCount = operations.length
  if (operationCount > state.limits.maxPatchOperations) {
    return chartFail('resource-rejection', 'chart-patch-ceiling-exceeded', 'Chart patch operation count exceeds its ceiling.', {
      actual: operationCount,
      ceiling: state.limits.maxPatchOperations,
    })
  }
  if (operationCount === 0) return chartOK(state)
  if (state.generation === Number.MAX_SAFE_INTEGER) {
    return chartFail('resource-rejection', 'chart-generation-exhausted', 'Chart generation is exhausted.')
  }

  const data = getChartModelData<ID>(state)
  const prepared = preflightChartPatch(data, operations, operationCount, state.limits)
  if (!prepared.ok) return prepared
  if (prepared.value.length === 0) return chartOK(state)
  const owners = data.layers.map((layer) => layer.owner)
  let identities: Sequence<ID> = data.identities
  let changed = false
  let scannedDatums = 0
  let copiedValueBlocks = 0
  let repairedIndexEntries = 0
  let rebuiltIndexEntries = 0
  let repairedLayers = 0
  let rebuiltLayers = 0
  for (let position = 0; position < prepared.value.length; position += 1) {
    const operation = prepared.value[position] as PreparedChartPatchOperation<ID>
    const targetIndex = operation.layerIndex
    const owner = owners[targetIndex] as PackedChartLayerOwner<ID>
    if (operation.type === 'replace') {
      const packed = packLayerPatch(
        owner,
        operation.data,
        targetIndex,
        operation.index,
        state.limits,
        operation.dataLength,
      )
      if (!packed.ok) return packed
      const localDuplicate = duplicateOutsideReplacedRange(
        owner,
        operation.index,
        operation.dataLength,
        packed.value.identities,
      )
      if (localDuplicate !== null) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be unique within a layer.', { id: localDuplicate })
      const duplicate = duplicateOutsideLayer(identities, owner.identities, packed.value.identities)
      if (duplicate !== null) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: duplicate })
      const mutation = patchPackedChartLayerOwner(owner, packed.value)
      if (!mutation.changed) continue
      const identityOffset = ownerOffset(owners, targetIndex) + operation.index
      identities = applySequencePatch(identities, {
        type: 'splice', index: identityOffset, deleteCount: operation.dataLength, inserted: packed.value.identities,
      })
      owners[targetIndex] = mutation.owner
      changed = true
      repairedLayers += 1
      scannedDatums += mutation.work.scannedDatums
      copiedValueBlocks += mutation.work.copiedValueBlocks
      repairedIndexEntries += mutation.work.repairedIndexEntries
      rebuiltIndexEntries += mutation.work.rebuiltIndexEntries
      continue
    }
    const datums = materializePackedLayer(owner)
    changeCardinality(datums, operation)
    // Several changes of one layer rebuild it once. A run ends before a removal that follows an insertion: up to there
    // whatever is wrong with a step is still wrong after the last one, so no invalid step goes unnoticed.
    let inserting = operation.type === 'insert'
    for (let next = prepared.value[position + 1]; next !== undefined; next = prepared.value[position + 1]) {
      if (next.type === 'replace' || next.layerIndex !== targetIndex || (inserting && next.type === 'remove')) break
      inserting ||= next.type === 'insert'
      changeCardinality(datums, next)
      position += 1
    }
    const rebuilt = packLayerInput(
      { id: owner.id, profile: owner.profile, data: datums } as ChartLayer<ID>,
      targetIndex,
      state.limits,
      datums.length,
    )
    if (!rebuilt.ok) return rebuilt
    const duplicate = duplicateOutsideLayer(identities, owner.identities, rebuilt.value.identities)
    if (duplicate !== null) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: duplicate })
    const mutation = createPackedChartLayerOwner(
      rebuilt.value, state.limits.maxDatums, state.limits.maxIDCodeUnits, owner,
    )
    const identityOffset = ownerOffset(owners, targetIndex)
    identities = applySequencePatch(identities, {
      type: 'splice', index: identityOffset, deleteCount: owner.size, inserted: rebuilt.value.identities,
    })
    owners[targetIndex] = mutation.owner
    changed = true
    rebuiltLayers += 1
    scannedDatums += mutation.work.scannedDatums
    copiedValueBlocks += mutation.work.copiedValueBlocks
    repairedIndexEntries += mutation.work.repairedIndexEntries
    rebuiltIndexEntries += mutation.work.rebuiltIndexEntries
  }
  if (!changed) return chartOK(state)
  return chartOK(assembleChartModel(
    state.generation + 1,
    owners,
    identities,
    state.limits,
    {
      normalizedLayers: rebuiltLayers,
      normalizedDatums: scannedDatums,
      reusedLayers: owners.filter((owner, index) => owner === data.layers[index]?.owner).length,
      rebuiltLayers,
      repairedLayers,
      copiedValueBlocks,
      repairedIndexEntries,
      rebuiltIndexEntries,
    },
    retainDatumSemantics(data, owners),
  ))
}

interface PreparedChartPatchBase<ID extends StableID> {
  readonly layerID: ID
  readonly layerIndex: number
  readonly index: number
}

interface PreparedChartReplaceOperation<ID extends StableID> extends PreparedChartPatchBase<ID> {
  readonly type: 'replace'
  readonly data: readonly ChartDatum<ID>[]
  readonly dataLength: number
}

interface PreparedChartInsertOperation<ID extends StableID> extends PreparedChartPatchBase<ID> {
  readonly type: 'insert'
  readonly data: readonly ChartDatum<ID>[]
  readonly dataLength: number
}

interface PreparedChartRemoveOperation<ID extends StableID> extends PreparedChartPatchBase<ID> {
  readonly type: 'remove'
  readonly count: number
}

type PreparedChartPatchOperation<ID extends StableID> =
  | PreparedChartReplaceOperation<ID>
  | PreparedChartInsertOperation<ID>
  | PreparedChartRemoveOperation<ID>

type PreparedChartCardinalityOperation<ID extends StableID> =
  | PreparedChartInsertOperation<ID>
  | PreparedChartRemoveOperation<ID>

function preflightChartPatch<ID extends StableID>(
  data: ChartModelData<ID>,
  operations: readonly ChartPatchOperation<ID>[],
  operationCount: number,
  limits: Required<ChartLimits>,
): ChartResult<readonly PreparedChartPatchOperation<ID>[]> {
  const layerSizes = data.layers.map((layer) => layer.owner.size)
  const prepared: PreparedChartPatchOperation<ID>[] = []
  let datumCount = data.identities.size
  for (let operationIndex = 0; operationIndex < operationCount; operationIndex += 1) {
    const input = operations[operationIndex]
    if (input === null || typeof input !== 'object' || !('layerID' in input)) {
      return chartFail('construction', 'chart-patch-invalid', 'Chart patch operation is invalid.')
    }
    const record = input as unknown as Record<string, unknown>
    const type = record['type']
    const layerID = record['layerID'] as ID
    const index = record['index']
    const layerIndex = data.layerIndex.get(layerID)
    if (layerIndex === undefined) {
      return chartFail('transition-rejection', 'chart-layer-missing', 'Chart patch layer does not exist.', { layerID })
    }
    const layerSize = layerSizes[layerIndex] as number
    if (!Number.isSafeInteger(index) || (index as number) < 0 || (index as number) > layerSize) {
      return chartFail('construction', 'chart-patch-invalid', 'Chart patch index is outside the target layer.', {
        index,
        size: layerSize,
      })
    }
    const normalizedIndex = index as number
    if (type === 'replace') {
      const operationData = record['data']
      if (!Array.isArray(operationData)) {
        return chartFail('construction', 'chart-patch-invalid', 'Chart patch replacement data must be an array.')
      }
      const dataLength = operationData.length
      if (dataLength > layerSize - normalizedIndex) {
        return chartFail('construction', 'chart-patch-invalid', 'Chart patch replacement is outside the target layer.')
      }
      if (dataLength > 0) prepared.push(Object.freeze({
        type,
        layerID,
        layerIndex,
        index: normalizedIndex,
        data: operationData as readonly ChartDatum<ID>[],
        dataLength,
      }))
      continue
    }
    if (type === 'insert') {
      const operationData = record['data']
      if (!Array.isArray(operationData)) {
        return chartFail('construction', 'chart-patch-invalid', 'Inserted chart data must be an array.')
      }
      const dataLength = operationData.length
      if (dataLength === 0) continue
      if (dataLength > limits.maxDatums - datumCount) {
        return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart datum count exceeds its ceiling.', {
          actual: datumCount + dataLength,
          ceiling: limits.maxDatums,
        })
      }
      datumCount += dataLength
      layerSizes[layerIndex] = layerSize + dataLength
      prepared.push(Object.freeze({
        type,
        layerID,
        layerIndex,
        index: normalizedIndex,
        data: operationData as readonly ChartDatum<ID>[],
        dataLength,
      }))
      continue
    }
    if (type === 'remove') {
      const count = record['count']
      if (!Number.isSafeInteger(count) || (count as number) < 0 || (count as number) > layerSize - normalizedIndex) {
        return chartFail('construction', 'chart-patch-invalid', 'Chart patch removal is outside the target layer.')
      }
      const normalizedCount = count as number
      if (normalizedCount === 0) continue
      datumCount -= normalizedCount
      layerSizes[layerIndex] = layerSize - normalizedCount
      prepared.push(Object.freeze({
        type,
        layerID,
        layerIndex,
        index: normalizedIndex,
        count: normalizedCount,
      }))
      continue
    }
    return chartFail('construction', 'chart-patch-invalid', 'Chart patch operation type is invalid.')
  }
  return chartOK(Object.freeze(prepared))
}

function changeCardinality<ID extends StableID>(
  datums: ChartDatum<ID>[],
  operation: PreparedChartCardinalityOperation<ID>,
): void {
  if (operation.type === 'insert') {
    const previousSize = datums.length
    datums.length = previousSize + operation.dataLength
    datums.copyWithin(operation.index + operation.dataLength, operation.index, previousSize)
    for (let offset = 0; offset < operation.dataLength; offset += 1) {
      datums[operation.index + offset] = operation.data[offset] as ChartDatum<ID>
    }
    return
  }
  datums.copyWithin(operation.index, operation.index + operation.count)
  datums.length -= operation.count
}

interface PreparedChartLayerInput<ID extends StableID> {
  readonly id: ID
  readonly profile: ChartProfile
  readonly data: readonly ChartDatum<ID>[]
  readonly dataLength: number
}

interface PreparedChartModelInput<ID extends StableID> {
  readonly layers: readonly PreparedChartLayerInput<ID>[]
  readonly datumCount: number
}

function preflightChartModel<ID extends StableID>(
  layers: readonly ChartLayer<ID>[],
  limits: Required<ChartLimits>,
): ChartResult<PreparedChartModelInput<ID>> {
  const layerCount = layers.length
  if (layerCount > limits.maxLayers) {
    return chartFail('resource-rejection', 'chart-layer-ceiling-exceeded', 'Chart layer count exceeds its ceiling.', {
      actual: layerCount,
      ceiling: limits.maxLayers,
    })
  }
  const prepared: PreparedChartLayerInput<ID>[] = []
  const layerIDs = new Set<ID>()
  let datumCount = 0
  for (let layerPosition = 0; layerPosition < layerCount; layerPosition += 1) {
    const layer = layers[layerPosition]
    if (layer === null || typeof layer !== 'object') {
      return chartFail('construction', 'chart-model-invalid', 'Chart layer data must be an array.', { layer: layerPosition })
    }
    const id = layer.id
    const profile = layer.profile
    const data = layer.data
    if (!Array.isArray(data)) {
      return chartFail('construction', 'chart-model-invalid', 'Chart layer data must be an array.', { layer: layerPosition })
    }
    if (layerIDs.has(id)) {
      return chartFail('construction', 'chart-layer-duplicate', 'Chart layer identities must be unique.', { id })
    }
    const dataLength = data.length
    if (dataLength > limits.maxDatums - datumCount) {
      return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart datum count exceeds its ceiling.', {
        actual: datumCount + dataLength,
        ceiling: limits.maxDatums,
      })
    }
    datumCount += dataLength
    layerIDs.add(id)
    prepared.push(Object.freeze({ id, profile, data, dataLength }))
  }
  return chartOK(Object.freeze({ layers: Object.freeze(prepared), datumCount }))
}

function normalizeChartModel<ID extends StableID>(
  input: ChartModel<ID>,
  limitsInput: ChartLimits,
  generation: number,
  previousState?: ChartModelState<ID>,
  columns?: ReadonlyMap<ID, ChartDatumColumns>,
): ChartResult<ChartModelState<ID>> {
  const limits = tryNormalizeChartLimits(limitsInput, DEFAULT_CHART_LIMITS)
  if (!limits.ok) return limits
  if (input === null || typeof input !== 'object' || !Array.isArray(input.layers)) {
    return chartFail('construction', 'chart-model-invalid', 'Chart model layers must be an array.')
  }
  const prepared = preflightChartModel(input.layers, limits.value)
  if (!prepared.ok) return prepared

  const identities: ID[] = []
  const identitySet = new Set<ID>()
  const owners: PackedChartLayerOwner<ID>[] = []
  const previousData = previousState === undefined ? null : getChartModelData<ID>(previousState)
  const datumSemantics = new Map<ID, ChartLayerDatumSemantics>()
  let reusedLayers = 0
  let rebuiltLayers = 0
  let copiedValueBlocks = 0
  let rebuiltIndexEntries = 0
  for (let layerPosition = 0; layerPosition < prepared.value.layers.length; layerPosition += 1) {
    const layer = prepared.value.layers[layerPosition] as PreparedChartLayerInput<ID>
    const packed = packLayerInput(
      { id: layer.id, profile: layer.profile, data: layer.data } as ChartLayer<ID>,
      layerPosition,
      limits.value,
      layer.dataLength,
    )
    if (!packed.ok) return packed
    for (const id of packed.value.identities) {
      if (identitySet.has(id)) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id })
      identitySet.add(id)
      identities.push(id)
    }
    const previousPosition = previousData?.layerIndex.get(layer.id)
    const previousOwner = previousPosition === undefined ? undefined : previousData?.layers[previousPosition]?.owner
    const mutation = createPackedChartLayerOwner(
      packed.value,
      limits.value.maxDatums,
      limits.value.maxIDCodeUnits,
      previousOwner,
    )
    owners.push(mutation.owner)
    if (mutation.changed) {
      rebuiltLayers += 1
      copiedValueBlocks += mutation.work.copiedValueBlocks
      rebuiltIndexEntries += mutation.work.rebuiltIndexEntries
    } else reusedLayers += 1
    const semanticColumns = columns?.get(layer.id)
    if (semanticColumns !== undefined) {
      datumSemantics.set(layer.id, reconcileChartDatumColumns(semanticColumns, previousData?.datumSemantics.get(layer.id)))
    }
  }
  const previousIdentities = previousData?.identities
  const sequence = previousIdentities?.size === identities.length && identities.every((id, index) => id === previousIdentities.at(index))
    ? previousIdentities : createSequence(identities, { maxItems: limits.value.maxDatums, maxIDCodeUnits: limits.value.maxIDCodeUnits })
  return chartOK(assembleChartModel(generation, owners, sequence, limits.value, {
    normalizedLayers: rebuiltLayers,
    normalizedDatums: prepared.value.datumCount,
    reusedLayers,
    rebuiltLayers,
    repairedLayers: 0,
    copiedValueBlocks,
    repairedIndexEntries: 0,
    rebuiltIndexEntries,
  }, datumSemantics))
}

function packLayerInput<ID extends StableID>(
  layer: ChartLayer<ID>,
  layerPosition: number,
  limits: Required<ChartLimits>,
  datumCount?: number,
): ChartResult<PackedLayerInput<ID>> {
  if (layer === null || typeof layer !== 'object' || !Array.isArray(layer.data)) {
    return chartFail('construction', 'chart-model-invalid', 'Chart layer data must be an array.', { layer: layerPosition })
  }
  const layerIDError = validateStableID(layer.id, limits.maxIDCodeUnits)
  if (layerIDError !== null) return { ok: false, error: layerIDError }
  if (!isChartProfile(layer.profile)) {
    return chartFail('construction', 'chart-profile-invalid', 'Chart layer profile is invalid.', { profile: layer.profile })
  }
  const data = layer.data
  const normalizedDatumCount = datumCount ?? data.length
  const stride = strideFor(layer.profile)
  const values = new Float64Array(normalizedDatumCount * stride)
  const identities: ID[] = []
  const identitySet = new Set<ID>()
  let previousX = -Infinity
  for (let datumPosition = 0; datumPosition < normalizedDatumCount; datumPosition += 1) {
    const datum = data[datumPosition]
    if (datum === null || typeof datum !== 'object' || !('id' in datum)) {
      return invalidDatum(layerPosition, datumPosition)
    }
    const id = datum.id as ID
    const idError = validateStableID(id, limits.maxIDCodeUnits)
    if (idError !== null) return { ok: false, error: idError }
    if (identitySet.has(id)) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be unique within a layer.', { id })
    identitySet.add(id)
    identities.push(id)
    const offset = datumPosition * stride
    const packed = packDatum(layer.profile, datum as ChartDatum<ID>, values, offset)
    if (!packed) return invalidDatum(layerPosition, datumPosition)
    if (layer.profile === 'ordered-series') {
      const x = values[offset] as number
      if (x < previousX) {
        return chartFail('construction', 'chart-datum-invalid', 'Ordered-series x values must be nondecreasing.', {
          layer: layerPosition,
          datum: datumPosition,
        })
      }
      previousX = x
    }
  }
  return chartOK({ id: layer.id, profile: layer.profile, identities: Object.freeze(identities), values, stride })
}

function packDatum<ID extends StableID>(
  profile: ChartProfile,
  datum: ChartDatum<ID>,
  values: Float64Array,
  offset: number,
): boolean {
  const value = datum as unknown as Record<string, unknown>
  if (profile === 'point' || profile === 'ordered-series') {
    const x = value['x']
    const y = value['y']
    if (!finite(x) || !finite(y)) return false
    values[offset] = x
    values[offset + 1] = y
    return true
  }
  if (profile === 'cartesian-segment') {
    const x1 = value['x1']
    const y1 = value['y1']
    const x2 = value['x2']
    const y2 = value['y2']
    if (!finite(x1) || !finite(y1) || !finite(x2) || !finite(y2)) return false
    values[offset] = x1
    values[offset + 1] = y1
    values[offset + 2] = x2
    values[offset + 3] = y2
    return true
  }
  if (profile === 'grid-cell') {
    const column = value['column']
    const row = value['row']
    const cellValue = value['value']
    if (!nonNegativeSafeInteger(column) || !nonNegativeSafeInteger(row) || !finite(cellValue)) return false
    values[offset] = column
    values[offset + 1] = row
    values[offset + 2] = cellValue
    return true
  }
  const radialValue = value['value']
  const innerRadius = value['innerRadius'] ?? 0
  const outerRadius = value['outerRadius'] ?? 1
  if (!finite(radialValue) || radialValue < 0
    || !finite(innerRadius) || !finite(outerRadius)
    || innerRadius < 0 || outerRadius < innerRadius) return false
  values[offset] = radialValue
  values[offset + 1] = innerRadius
  values[offset + 2] = outerRadius
  return true
}

function materializeModel<ID extends StableID>(
  _state: ChartModelState<ID>,
  data: ChartModelData<ID>,
): ChartModel<ID> {
  const layers = data.layers.map((layer) => {
    const datums = materializePackedLayer(layer.owner)
    return Object.freeze({ id: layer.id, profile: layer.profile, data: Object.freeze(datums) }) as ChartLayer<ID>
  })
  return Object.freeze({ layers: Object.freeze(layers) })
}

function packLayerPatch<ID extends StableID>(
  owner: PackedChartLayerOwner<ID>,
  datums: readonly ChartDatum<ID>[],
  layerPosition: number,
  index: number,
  limits: Required<ChartLimits>,
  datumCount: number,
): ChartResult<{ readonly index: number; readonly identities: readonly ID[]; readonly values: Float64Array }> {
  const identities: ID[] = []
  const seen = new Set<ID>()
  const values = new Float64Array(datumCount * owner.stride)
  let previousX = owner.profile === 'ordered-series' && index > 0
    ? readPackedLayerValue(owner, index - 1, 0)
    : Number.NEGATIVE_INFINITY
  for (let offset = 0; offset < datumCount; offset += 1) {
    const datum = datums[offset]
    if (datum === null || typeof datum !== 'object' || !('id' in datum)) return invalidDatum(layerPosition, index + offset)
    const id = datum.id as ID
    const idError = validateStableID(id, limits.maxIDCodeUnits)
    if (idError !== null) return { ok: false, error: idError }
    if (seen.has(id)) return chartFail('construction', 'chart-datum-duplicate', 'Chart patch identities must be unique.', { id })
    seen.add(id)
    identities.push(id)
    const valueOffset = offset * owner.stride
    if (!packDatum(owner.profile, datum as ChartDatum<ID>, values, valueOffset)) return invalidDatum(layerPosition, index + offset)
    if (owner.profile === 'ordered-series') {
      const x = values[valueOffset] as number
      if (x < previousX) return invalidDatum(layerPosition, index + offset)
      previousX = x
    }
  }
  if (owner.profile === 'ordered-series' && index + datumCount < owner.size
    && previousX > readPackedLayerValue(owner, index + datumCount, 0)) {
    return invalidDatum(layerPosition, index + datumCount - 1)
  }
  return chartOK({ index, identities: Object.freeze(identities), values })
}

function assembleChartModel<ID extends StableID>(
  generation: number,
  owners: readonly PackedChartLayerOwner<ID>[],
  identities: Sequence<ID>,
  limits: Required<ChartLimits>,
  diagnostics: ChartModelDiagnostics,
  datumSemantics: ReadonlyMap<ID, ChartLayerDatumSemantics>,
): ChartModelState<ID> {
  const layers: PackedChartLayer<ID>[] = []
  const layerIndex = new Map<ID, number>()
  let identityOffset = 0
  for (let index = 0; index < owners.length; index += 1) {
    const owner = owners[index] as PackedChartLayerOwner<ID>
    layers.push(createPackedChartLayerView(owner, identityOffset))
    layerIndex.set(owner.id, index)
    identityOffset += owner.size
  }
  const frozenLayers = Object.freeze(layers)
  const data: ChartModelData<ID> = {
    limits,
    identities,
    layerIndex,
    layers: frozenLayers,
    cartesianBounds: chartCartesianBounds(frozenLayers),
    datumSemantics,
  }
  return new ImmutableChartModel(generation, data, diagnostics)
}

function retainDatumSemantics<ID extends StableID>(data: ChartModelData<ID>, owners: readonly PackedChartLayerOwner<ID>[]): ReadonlyMap<ID, ChartLayerDatumSemantics> {
  if (data.datumSemantics.size === 0) return data.datumSemantics
  const retained = new Map<ID, ChartLayerDatumSemantics>()
  for (const owner of owners) {
    const position = data.layerIndex.get(owner.id)
    const metadata = data.datumSemantics.get(owner.id)
    if (metadata !== undefined && position !== undefined && data.layers[position]?.owner === owner) retained.set(owner.id, metadata)
  }
  return retained
}

function diagnosticsForMutation(
  layerCount: number,
  work: ChartLayerWork,
  kind: 'repair' | 'rebuild',
): ChartModelDiagnostics {
  return {
    normalizedLayers: kind === 'rebuild' ? 1 : 0,
    normalizedDatums: work.scannedDatums,
    reusedLayers: layerCount - 1,
    rebuiltLayers: kind === 'rebuild' ? 1 : 0,
    repairedLayers: kind === 'repair' ? 1 : 0,
    copiedValueBlocks: work.copiedValueBlocks,
    repairedIndexEntries: work.repairedIndexEntries,
    rebuiltIndexEntries: work.rebuiltIndexEntries,
  }
}

function ownerOffset<ID extends StableID>(owners: readonly PackedChartLayerOwner<ID>[], target: number): number {
  let offset = 0
  for (let index = 0; index < target; index += 1) offset += (owners[index] as PackedChartLayerOwner<ID>).size
  return offset
}

function duplicateOutsideLayer<ID extends StableID>(
  global: Sequence<ID>,
  previousLayer: Sequence<ID>,
  identities: readonly ID[],
): ID | null {
  for (const id of identities) if (global.contains(id) && !previousLayer.contains(id)) return id
  return null
}

function duplicateOutsideReplacedRange<ID extends StableID>(
  owner: PackedChartLayerOwner<ID>,
  index: number,
  count: number,
  identities: readonly ID[],
): ID | null {
  const end = index + count
  for (const id of identities) {
    const previousIndex = owner.identities.indexOf(id)
    if (previousIndex !== null && (previousIndex < index || previousIndex >= end)) return id
  }
  return null
}

/** Why a model cannot be changed as asked: it is not a model created here, or not the one the caller means. */
function refusedModel<ID extends StableID>(state: ChartModelState<ID>, expected: number | undefined): ChartResult<ChartModelState<ID>> | null {
  if (!hasChartModelData(state)) {
    return chartFail('construction', 'chart-model-invalid', 'Chart model must be one that createChartModel or another change returned.')
  }
  return expected === undefined || expected === state.generation
    ? null
    : chartFail('transition-rejection', 'chart-stale-generation', 'Chart generation does not match.', {
      actual: state.generation,
      expected,
    })
}

function sameModel<ID extends StableID>(left: ChartModelState<ID>, right: ChartModelState<ID>): boolean {
  if (left.size !== right.size || left.layerCount !== right.layerCount) return false
  const leftData = getChartModelData<ID>(left)
  const rightData = getChartModelData<ID>(right)
  for (let index = 0; index < leftData.layers.length; index += 1) {
    const a = leftData.layers[index] as PackedChartLayer<ID>
    const b = rightData.layers[index] as PackedChartLayer<ID>
    if (a.owner !== b.owner || leftData.datumSemantics.get(a.id) !== rightData.datumSemantics.get(b.id)) return false
  }
  return true
}

function invalidDatum<T>(layer: number, datum: number): ChartResult<T> {
  return chartFail('construction', 'chart-datum-invalid', 'Chart datum is invalid for its layer profile.', { layer, datum })
}

function isChartProfile(value: unknown): value is ChartProfile {
  return value === 'point'
    || value === 'ordered-series'
    || value === 'cartesian-segment'
    || value === 'grid-cell'
    || value === 'radial-segment'
}

function strideFor(profile: ChartProfile): number {
  if (profile === 'point' || profile === 'ordered-series') return 2
  if (profile === 'cartesian-segment') return 4
  return 3
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
