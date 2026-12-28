import type { StableID } from '@sectile/core'
import {
  associateDataBatches, CHART_ARC_STRIDE, CHART_CELL_STRIDE, CHART_POINT_STRIDE, CHART_RECTANGLE_STRIDE,
} from './batches.js'
import type {
  ChartBatchRevision, ChartDataArcGeometry, ChartDataBatch, ChartPolygonBatch, ChartProjection, ChartProjectionBatch, ChartProjectionDelta,
  ChartProjectionLayerRevision,
} from './project.js'

/** The datums that come, change and go between two projections. */
export function projectionDelta<ID extends StableID>(
  projection: Pick<ChartProjection<ID>, 'batches' | 'identities'>
    & Required<Pick<ChartProjection<ID>, 'dataBatches' | 'layerRevisions'>>,
  previous: ChartProjection<ID> | undefined,
): ChartProjectionDelta<ID> {
  const { batches, dataBatches, layerRevisions, identities } = projection
  if (previous === undefined) return Object.freeze({ enter: Object.freeze(representativeIDs(batches, identities)), update: Object.freeze([]), exit: Object.freeze([]) })
  const current = representativeLayers(batches, dataBatches, layerRevisions, identities)
  const before = representativeLayers(previous.batches, previous.dataBatches ?? [], previous.layerRevisions ?? [], previous.identities)
  const enter: ID[] = []
  const update: ID[] = []
  const exit: ID[] = []
  for (const [id, state] of current) {
    const previousState = before.get(id)
    if (previousState === undefined) enter.push(id)
    else if (state.fingerprint !== previousState.fingerprint
      || state.revision.style !== previousState.revision.style) update.push(id)
  }
  for (const id of before.keys()) if (!current.has(id)) exit.push(id)
  return Object.freeze({ enter: Object.freeze(enter), update: Object.freeze(update), exit: Object.freeze(exit) })
}

function representativeIDs<ID extends StableID>(batches: readonly ChartProjectionBatch[], identities: readonly ID[]): ID[] {
  const ids = new Set<ID>()
  for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
    const batch = batches[batchIndex]
    if (batch?.type === 'polygon') {
      for (const identity of batch.identityIndices) {
        const id = identities[identity]
        if (id !== undefined) ids.add(id)
      }
      if (batch.otherIdentityIndices !== undefined) for (const identity of batch.otherIdentityIndices) {
        const id = identities[identity]
        if (id !== undefined) ids.add(id)
      }
      continue
    }
    const representatives = batch?.representatives
    if (representatives === undefined) continue
    for (let index = 0; index < representatives.length; index += 1) {
      const representative = representatives[index]
      if (representative?.kind === 'datum') ids.add(representative.id as ID)
    }
  }
  return [...ids]
}

function representativeLayers<ID extends StableID>(
  batches: readonly ChartProjectionBatch[],
  dataBatches: readonly ChartDataBatch[],
  revisions: readonly ChartProjectionLayerRevision<ID>[],
  identities: readonly ID[],
): Map<ID, { readonly revision: ChartBatchRevision; readonly fingerprint: string }> {
  const output = new Map<ID, { readonly revision: ChartBatchRevision; readonly fingerprint: string }>()
  const dataByBatch = new Map<ChartProjectionBatch, ChartDataBatch>()
  associateDataBatches(batches, dataBatches, (screen, data) => { dataByBatch.set(screen, data) })
  for (const batch of batches) {
    const revision = revisions[batch.layerIndex]
    if (revision === undefined) continue
    const record = (id: ID, fingerprint: string): void => {
      const previous = output.get(id)
      output.set(id, { revision, fingerprint: previous === undefined ? fingerprint : `${previous.fingerprint}|${fingerprint}` })
    }
    if (batch.type === 'polygon') {
      for (let index = 0; index < batch.identityIndices.length; index++) {
        const id = identities[batch.identityIndices[index] as number]
        const other = identities[batch.otherIdentityIndices?.[index] as number]
        const fingerprint = polygonFingerprint(batch, index)
        if (id !== undefined) record(id, fingerprint)
        if (other !== undefined && other !== id) record(other, fingerprint)
      }
      continue
    }
    const dataBatch = dataByBatch.get(batch)
    for (let index = 0; index < (batch.representatives?.length ?? 0); index += 1) {
      const representative = batch.representatives?.[index]
      if (representative?.kind !== 'datum') continue
      record(representative.id as ID, dataFingerprint(dataBatch, batch, index))
    }
    if (batch.type !== 'polyline' || batch.draw === undefined) continue
    // Whiskers, medians and wicks are segments of a single datum. The ones between two observations belong to neither.
    const { segments, endpoints } = batch.draw
    for (let segment = 0; segment < endpoints.length / 2; segment += 1) {
      const endpoint = endpoints[segment * 2] as number
      const representative = batch.representatives?.[endpoint]
      if (endpoint !== endpoints[segment * 2 + 1] || representative?.kind !== 'datum') continue
      record(representative.id as ID, `segment:${segments.subarray(segment * 4, segment * 4 + 4).join(',')}`)
    }
  }
  return output
}

function polygonFingerprint(batch: ChartPolygonBatch, index: number): string {
  const first = (batch.triangles[index * 3] as number) * 2
  const second = (batch.triangles[index * 3 + 1] as number) * 2
  const third = (batch.triangles[index * 3 + 2] as number) * 2
  return `polygon:${batch.positions[first]},${batch.positions[first + 1]},${batch.positions[second]},${batch.positions[second + 1]},${batch.positions[third]},${batch.positions[third + 1]}`
}

function dataFingerprint(dataBatch: ChartDataBatch | undefined, batch: ChartProjectionBatch, index: number): string {
  const color = batch.colors === undefined ? '' : `:${[...batch.colors.subarray(index * 4, index * 4 + 4)].join(',')}`
  if (dataBatch === undefined) {
    const values = batch.type === 'rectangle' ? batch.rectangles : batch.type === 'arc' ? batch.arcs
      : batch.type === 'cell' ? batch.cells : batch.positions
    const stride = batch.type === 'rectangle' ? CHART_RECTANGLE_STRIDE : batch.type === 'arc' ? CHART_ARC_STRIDE
      : batch.type === 'cell' ? CHART_CELL_STRIDE : CHART_POINT_STRIDE
    const radius = batch.type === 'point' && batch.radii !== undefined ? `:${batch.radii[index]}` : ''
    return `${batch.type}:${values.subarray(index * stride, (index + 1) * stride).join(',')}${radius}${color}`
  }
  const geometry = dataBatch.geometry
  if (geometry.type === 'point' || geometry.type === 'polyline') {
    return `${geometry.type}:${geometry.positions[index * 2]},${geometry.positions[index * 2 + 1]}${color}`
  }
  if (geometry.type === 'rectangle') {
    const offset = index * 4
    return `rectangle:${geometry.segments[offset]},${geometry.segments[offset + 1]},${geometry.segments[offset + 2]},${geometry.segments[offset + 3]}${color}`
  }
  if (geometry.type === 'cell') {
    const offset = index * 4
    return `cell:${geometry.bounds[offset]},${geometry.bounds[offset + 1]},${geometry.bounds[offset + 2]},${geometry.bounds[offset + 3]}:${dataBatch.values?.[index] ?? ''}${color}`
  }
  const offset = index * 4
  const arcs = (geometry as ChartDataArcGeometry).arcs
  return `arc:${arcs[offset]},${arcs[offset + 1]},${arcs[offset + 2]},${arcs[offset + 3]}${color}`
}
