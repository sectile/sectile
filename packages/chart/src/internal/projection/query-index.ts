import type { ChartProjection, ChartProjectionBatch } from './project.js'

export interface ProjectionQueryIndex {
  readonly order: Uint32Array
  readonly bounds: Float32Array
  readonly batchIndices: Uint16Array
  readonly primitiveIndices: Uint32Array
  readonly kinds: Uint8Array
  readonly verticalBarOrder: Uint32Array
  readonly horizontalBarOrder: Uint32Array
  /** Packed hierarchy: four bounds per node as minimum X, minimum Y, maximum X, maximum Y. */
  readonly nodeBounds: Float32Array
  /** Two child node indices per node; a leaf stores -1 for both. */
  readonly nodeChildren: Int32Array
  /** Two order positions per leaf node as start and count; an inner node stores zeros. */
  readonly nodeRanges: Uint32Array
  readonly nodeKinds: Uint16Array
  readonly root: number
}

const indexes = new WeakMap<object, ProjectionQueryIndex>()

const LEAF_SIZE = 8

/** Morton code and record index share one exact float64 sort key below this record count. */
const MORTON_KEY_RECORDS = 2 ** 21

export function projectionQueryIndex(projection: ChartProjection): ProjectionQueryIndex {
  const retained = indexes.get(projection)
  if (retained !== undefined) return retained
  const built = buildProjectionQueryIndex(projection)
  indexes.set(projection, built)
  return built
}

function buildProjectionQueryIndex(projection: ChartProjection): ProjectionQueryIndex {
  const count = primitiveCount(projection.batches)
  const bounds = new Float32Array(count * 4)
  const batchIndices = new Uint16Array(count)
  const primitiveIndices = new Uint32Array(count)
  const kinds = new Uint8Array(count)
  const verticalBars: number[] = []
  const horizontalBars: number[] = []
  let cursor = 0
  for (let batchIndex = 0; batchIndex < projection.batches.length; batchIndex += 1) {
    const batch = projection.batches[batchIndex] as ChartProjectionBatch
    const batchCount = batchPrimitiveCount(batch)
    const barAxis = batch.type === 'rectangle' ? batch.hit : undefined
    const kind = kindOf(batch)
    const append = (primitiveIndex: number): void => {
      writePrimitiveBounds(batch, primitiveIndex, bounds, cursor * 4)
      batchIndices[cursor] = batchIndex
      primitiveIndices[cursor] = primitiveIndex
      kinds[cursor] = kind
      if (barAxis === 'category-x') verticalBars.push(cursor)
      else if (barAxis === 'category-y') horizontalBars.push(cursor)
      cursor += 1
    }
    if (batch.type === 'polyline' && batch.draw === undefined && (batch.hit !== undefined || batch.offsets.length > 2)) {
      for (let run = 0; run + 1 < batch.offsets.length; run++) {
        const end = (batch.offsets[run + 1] as number) - 1
        for (let primitive = batch.offsets[run] as number; primitive < end; primitive++) append(primitive)
      }
    } else {
      for (let primitive = 0; primitive < batchCount; primitive++) append(primitive)
    }
  }
  const order = mortonOrder(bounds, count, projection.viewport.width, projection.viewport.height)
  const nodeCount = count === 0 ? 0 : hierarchyNodeCount(count)
  const hierarchy: QueryHierarchyBuild = {
    order, bounds, kinds,
    nodeBounds: new Float32Array(nodeCount * 4),
    nodeChildren: new Int32Array(nodeCount * 2),
    nodeRanges: new Uint32Array(nodeCount * 2),
    nodeKinds: new Uint16Array(nodeCount),
    next: 0,
  }
  const root = count === 0 ? -1 : buildNode(hierarchy, 0, count)
  verticalBars.sort((left, right) => center(bounds, left, 0) - center(bounds, right, 0) || left - right)
  horizontalBars.sort((left, right) => center(bounds, left, 1) - center(bounds, right, 1) || left - right)
  return {
    order, bounds, batchIndices, primitiveIndices, kinds,
    verticalBarOrder: Uint32Array.from(verticalBars),
    horizontalBarOrder: Uint32Array.from(horizontalBars),
    nodeBounds: hierarchy.nodeBounds,
    nodeChildren: hierarchy.nodeChildren,
    nodeRanges: hierarchy.nodeRanges,
    nodeKinds: hierarchy.nodeKinds,
    root,
  }
}

/** Orders records by ascending Morton code, ties by ascending record index. */
function mortonOrder(bounds: Float32Array, count: number, width: number, height: number): Uint32Array {
  const order = new Uint32Array(count)
  if (count <= MORTON_KEY_RECORDS) {
    // A signed 32-bit code times 2^21 plus an index below 2^21 stays an exact float64 integer.
    const keys = new Float64Array(count)
    for (let record = 0; record < count; record += 1) keys[record] = mortonFor(bounds, record, width, height) * MORTON_KEY_RECORDS + record
    keys.sort()
    for (let position = 0; position < count; position += 1) {
      const remainder = (keys[position] as number) % MORTON_KEY_RECORDS
      order[position] = remainder < 0 ? remainder + MORTON_KEY_RECORDS : remainder
    }
    return order
  }
  const codes = new Int32Array(count)
  for (let record = 0; record < count; record += 1) {
    codes[record] = mortonFor(bounds, record, width, height)
    order[record] = record
  }
  order.sort((left, right) => (codes[left] as number) - (codes[right] as number) || left - right)
  return order
}

function center(bounds: Float32Array, record: number, axisOffset: 0 | 1): number {
  const offset = record * 4 + axisOffset
  return ((bounds[offset] as number) + (bounds[offset + 2] as number)) * 0.5
}

interface QueryHierarchyBuild {
  readonly order: Uint32Array
  readonly bounds: Float32Array
  readonly kinds: Uint8Array
  readonly nodeBounds: Float32Array
  readonly nodeChildren: Int32Array
  readonly nodeRanges: Uint32Array
  readonly nodeKinds: Uint16Array
  next: number
}

function hierarchyNodeCount(count: number): number {
  if (count <= LEAF_SIZE) return 1
  const leftCount = count >>> 1
  return 1 + hierarchyNodeCount(leftCount) + hierarchyNodeCount(count - leftCount)
}

/** Numbers nodes in pre-order and merges inner bounds from their children, so each record is scanned once. */
function buildNode(build: QueryHierarchyBuild, start: number, count: number): number {
  const nodeIndex = build.next
  build.next += 1
  const target = nodeIndex * 4
  const nodeBounds = build.nodeBounds
  if (count > LEAF_SIZE) {
    const leftCount = count >>> 1
    const left = buildNode(build, start, leftCount)
    const right = buildNode(build, start + leftCount, count - leftCount)
    const leftOffset = left * 4
    const rightOffset = right * 4
    nodeBounds[target] = Math.min(nodeBounds[leftOffset] as number, nodeBounds[rightOffset] as number)
    nodeBounds[target + 1] = Math.min(nodeBounds[leftOffset + 1] as number, nodeBounds[rightOffset + 1] as number)
    nodeBounds[target + 2] = Math.max(nodeBounds[leftOffset + 2] as number, nodeBounds[rightOffset + 2] as number)
    nodeBounds[target + 3] = Math.max(nodeBounds[leftOffset + 3] as number, nodeBounds[rightOffset + 3] as number)
    build.nodeKinds[nodeIndex] = (build.nodeKinds[left] as number) | (build.nodeKinds[right] as number)
    build.nodeChildren[nodeIndex * 2] = left
    build.nodeChildren[nodeIndex * 2 + 1] = right
    return nodeIndex
  }
  const { order, bounds, kinds } = build
  let minimumX = Number.POSITIVE_INFINITY
  let minimumY = Number.POSITIVE_INFINITY
  let maximumX = Number.NEGATIVE_INFINITY
  let maximumY = Number.NEGATIVE_INFINITY
  let kindMask = 0
  for (let position = start; position < start + count; position += 1) {
    const record = order[position] as number
    const offset = record * 4
    minimumX = Math.min(minimumX, bounds[offset] as number)
    minimumY = Math.min(minimumY, bounds[offset + 1] as number)
    maximumX = Math.max(maximumX, bounds[offset + 2] as number)
    maximumY = Math.max(maximumY, bounds[offset + 3] as number)
    kindMask |= 1 << (kinds[record] as number)
  }
  nodeBounds[target] = minimumX
  nodeBounds[target + 1] = minimumY
  nodeBounds[target + 2] = maximumX
  nodeBounds[target + 3] = maximumY
  build.nodeKinds[nodeIndex] = kindMask
  build.nodeChildren[nodeIndex * 2] = -1
  build.nodeChildren[nodeIndex * 2 + 1] = -1
  build.nodeRanges[nodeIndex * 2] = start
  build.nodeRanges[nodeIndex * 2 + 1] = count
  return nodeIndex
}

function primitiveCount(batches: readonly ChartProjectionBatch[]): number {
  let count = 0
  for (const batch of batches) count += batchPrimitiveCount(batch)
  return count
}

function batchPrimitiveCount(batch: ChartProjectionBatch): number {
  if (batch.type === 'point') return batch.identityIndices.length
  if (batch.type === 'polyline') {
    if (batch.draw !== undefined) return batch.draw.segments.length / 4
    if (batch.hit === undefined && batch.offsets.length <= 2) return Math.max(1, batch.identityIndices.length - 1)
    let count = 0
    for (let run = 1; run < batch.offsets.length; run++) count += Math.max(0, (batch.offsets[run] as number) - (batch.offsets[run - 1] as number) - 1)
    return count
  }
  return batch.identityIndices.length
}

function kindOf(batch: ChartProjectionBatch): number {
  if (batch.type === 'point') return batch.radii === undefined ? 0 : 7
  if (batch.type === 'polyline') return batch.hit === 'radial' ? 8 : batch.hit === 'segment' ? 5 : 1
  if (batch.type === 'rectangle') return 2
  // A density cell stands for the points inside it and may be a single pixel, so it is found like a point.
  if (batch.type === 'cell') return batch.reduction === 'density' ? 9 : 3
  if (batch.type === 'polygon') return 6
  return 4
}

function writePrimitiveBounds(batch: ChartProjectionBatch, primitive: number, output: Float32Array, target: number): void {
  if (batch.type === 'point') {
    const source = primitive * 2
    const x = batch.positions[source] as number
    const y = batch.positions[source + 1] as number
    const radius = batch.radii?.[primitive] ?? 0
    writeBounds(output, target, x - radius, y - radius, x + radius, y + radius)
  } else if (batch.type === 'polyline') {
    const positions = batch.draw?.segments ?? batch.positions
    const source = primitive * (batch.draw === undefined ? 2 : 4)
    const next = Math.min(source + 2, positions.length - 2)
    const x1 = positions[source] as number
    const y1 = positions[source + 1] as number
    const x2 = positions[next] as number
    const y2 = positions[next + 1] as number
    writeBounds(output, target, Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2))
  } else if (batch.type === 'rectangle') {
    const source = primitive * 4
    const x = batch.rectangles[source] as number
    const y = batch.rectangles[source + 1] as number
    writeBounds(output, target, x, y, x + (batch.rectangles[source + 2] as number), y + (batch.rectangles[source + 3] as number))
  } else if (batch.type === 'cell') {
    const source = primitive * 5
    const x = batch.cells[source] as number
    const y = batch.cells[source + 1] as number
    writeBounds(output, target, x, y, x + (batch.cells[source + 2] as number), y + (batch.cells[source + 3] as number))
  } else if (batch.type === 'polygon') {
    const first = (batch.triangles[primitive * 3] as number) * 2
    const second = (batch.triangles[primitive * 3 + 1] as number) * 2
    const third = (batch.triangles[primitive * 3 + 2] as number) * 2
    const x1 = batch.positions[first] as number, y1 = batch.positions[first + 1] as number
    const x2 = batch.positions[second] as number, y2 = batch.positions[second + 1] as number
    const x3 = batch.positions[third] as number, y3 = batch.positions[third + 1] as number
    writeBounds(output, target, Math.min(x1, x2, x3), Math.min(y1, y2, y3), Math.max(x1, x2, x3), Math.max(y1, y2, y3))
  } else {
    const source = primitive * 6
    const x = batch.arcs[source] as number
    const y = batch.arcs[source + 1] as number
    const radius = batch.arcs[source + 3] as number
    writeBounds(output, target, x - radius, y - radius, x + radius, y + radius)
  }
}

function writeBounds(output: Float32Array, offset: number, minX: number, minY: number, maxX: number, maxY: number): void {
  output[offset] = minX; output[offset + 1] = minY; output[offset + 2] = maxX; output[offset + 3] = maxY
}

function mortonFor(bounds: Float32Array, index: number, width: number, height: number): number {
  const offset = index * 4
  const x = Math.max(0, Math.min(65_535, Math.floor((((bounds[offset] as number) + (bounds[offset + 2] as number)) * 0.5 / width) * 65_535)))
  const y = Math.max(0, Math.min(65_535, Math.floor((((bounds[offset + 1] as number) + (bounds[offset + 3] as number)) * 0.5 / height) * 65_535)))
  return interleave16(x) | (interleave16(y) << 1)
}

function interleave16(input: number): number {
  let value = input & 0xffff
  value = (value | (value << 8)) & 0x00ff00ff
  value = (value | (value << 4)) & 0x0f0f0f0f
  value = (value | (value << 2)) & 0x33333333
  value = (value | (value << 1)) & 0x55555555
  return value
}
