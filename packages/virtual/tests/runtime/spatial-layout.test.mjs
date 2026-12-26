import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '@sectile/core/sequence'
import {
  applySpatialMeasurements,
  applySpatialMutation,
  createSpatialLayout,
  querySpatialLayout,
  spatialRectAt,
  tryApplySpatialMeasurements,
  tryApplySpatialMutation,
  tryCreateSpatialLayout,
  tryQuerySpatialLayout,
} from '../../.verification-dist/layout/spatial-layout.js'
import { readRepairDiagnostics } from '../../.verification-dist/layout/repair-diagnostics.js'

function intersects(left, right) {
  return left.x < right.x + right.width && right.x < left.x + left.width
    && left.y < right.y + right.height && right.y < left.y + left.height
}

function referenceQuery(items, viewport) {
  return items
    .map((item, index) => ({ item, index, zIndex: item.zIndex ?? 0 }))
    .filter(({ item }) => intersects(item.rect, viewport))
    .sort((left, right) => left.zIndex - right.zIndex || left.index - right.index)
    .map(({ item }) => item.id)
}

test('SPA-01: packed spatial queries equal a full rectangle scan', () => {
  const items = Array.from({ length: 513 }, (_, index) => ({
    id: `item-${index}`,
    rect: {
      x: (index * 47) % 1_003,
      y: (index * 83) % 907,
      width: 5 + (index % 37),
      height: 7 + ((index * 11) % 41),
    },
    zIndex: (index % 9) - 4,
  }))
  const state = createSpatialLayout(items)
  for (let step = 0; step < 64; step += 1) {
    const viewport = { x: (step * 97) % 950, y: (step * 61) % 850, width: 113, height: 127 }
    assert.deepEqual(querySpatialLayout(state, { viewport }).placements.map(({ id }) => id), referenceQuery(items, viewport))
  }
})

test('spatial construction reuses an aligned canonical domain', () => {
  const items = [
    { id: 'a', rect: { x: 0, y: 0, width: 10, height: 10 } },
    { id: 'b', rect: { x: 20, y: 0, width: 10, height: 10 } },
  ]
  const domain = createSequence(items.map(({ id }) => id))
  const state = createSpatialLayout(items, { domain })
  assert.equal(state.domain, domain)
  assert.throws(
    () => createSpatialLayout(items, { domain: createSequence(['b', 'a']) }),
    /identities must align/u,
  )
})

test('SPA-02: z-index and declaration order produce deterministic paint order', () => {
  const rect = { x: 0, y: 0, width: 10, height: 10 }
  const state = createSpatialLayout([
    { id: 'second', rect, zIndex: 2 },
    { id: 'first-a', rect, zIndex: 1 },
    { id: 'first-b', rect, zIndex: 1 },
    { id: 'back', rect, zIndex: -1 },
  ])
  const query = () => querySpatialLayout(state, { viewport: rect }).placements.map(({ id }) => id)
  assert.deepEqual(query(), ['back', 'first-a', 'first-b', 'second'])
  assert.deepEqual(query(), query())
})

test('SPA-03: measurement, update, and removal keep domain and index observations aligned', () => {
  const state = createSpatialLayout(Array.from({ length: 40 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: index * 20, y: index * 10, width: 12, height: 12 },
  })))
  const measured = applySpatialMeasurements(state, {
    generation: 0,
    measurements: [{ id: 'item-10', rect: { x: 5, y: 7, width: 30, height: 40 } }],
  }).state
  const updated = applySpatialMutation(measured, {
    type: 'update',
    remove: ['item-0', 'item-39'],
    upsert: [
      { id: 'item-1', rect: { x: 200, y: 300, width: 20, height: 20 } },
      { id: 'added', rect: { x: 2, y: 3, width: 4, height: 5 } },
    ],
  }).state
  assert.deepEqual(updated.domain.ids, updated.items.toArray().map(({ id }) => id))
  for (const item of updated.items.iterate()) assert.deepEqual(spatialRectAt(updated, item.id), item.rect)
  assert.equal(spatialRectAt(updated, 'item-0'), null)
  assert.equal(spatialRectAt(updated, 'item-39'), null)
})

test('ISSUE-155: spatial canonical paths require finite rectangle endpoints', () => {
  const overflowX = tryCreateSpatialLayout([{
    id: 'x', rect: { x: 1e308, y: 0, width: 1e308, height: 1 },
  }])
  assert.equal(overflowX.ok, false)
  assert.equal(overflowX.error.code, 'virtual-layout-geometry-invalid')

  const overflowY = tryCreateSpatialLayout([{
    id: 'y', rect: { x: 0, y: 1e308, width: 1, height: 1e308 },
  }])
  assert.equal(overflowY.ok, false)
  assert.equal(overflowY.error.code, 'virtual-layout-geometry-invalid')

  const halfMaximum = Number.MAX_VALUE / 2
  const boundary = tryCreateSpatialLayout([{
    id: 'boundary',
    rect: { x: halfMaximum, y: halfMaximum, width: halfMaximum, height: halfMaximum },
  }])
  assert.equal(boundary.ok, true)
  const plan = tryQuerySpatialLayout(boundary.value, {
    viewport: { x: 0, y: 0, width: 1, height: 1 },
  })
  assert.equal(plan.ok, true)
  assert.equal(Number.isFinite(plan.value.contentSize.width), true)
  assert.equal(Number.isFinite(plan.value.contentSize.height), true)
  assert.equal(plan.value.contentSize.width, Number.MAX_VALUE)
  assert.equal(plan.value.contentSize.height, Number.MAX_VALUE)

  const base = createSpatialLayout([{
    id: 'base', rect: { x: 0, y: 0, width: 10, height: 10 },
  }])
  const measurement = tryApplySpatialMeasurements(base, {
    generation: base.generation,
    measurements: [{
      id: 'base', rect: { x: 1e308, y: 0, width: 1e308, height: 1 },
    }],
  })
  assert.equal(measurement.ok, false)
  assert.equal(measurement.error.code, 'virtual-layout-measurement-invalid')
  assert.deepEqual(spatialRectAt(base, 'base'), { x: 0, y: 0, width: 10, height: 10 })

  const update = tryApplySpatialMutation(base, {
    type: 'update',
    upsert: [{ id: 'base', rect: { x: 0, y: 1e308, width: 1, height: 1e308 } }],
  })
  assert.equal(update.ok, false)
  assert.equal(update.error.code, 'virtual-layout-geometry-invalid')
  assert.deepEqual(spatialRectAt(base, 'base'), { x: 0, y: 0, width: 10, height: 10 })
})

test('spatial splice patches preserve declaration order and validate inserted identities', () => {
  const rect = (x) => ({ x, y: 0, width: 10, height: 10 })
  const state = createSpatialLayout([
    { id: 'a', rect: rect(0) },
    { id: 'b', rect: rect(20) },
    { id: 'c', rect: rect(40) },
  ])
  const changed = applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 1, deleteCount: 1, inserted: ['x', 'y'] },
    inserted: [
      { id: 'x', rect: rect(10) },
      { id: 'y', rect: rect(30) },
    ],
  }).state
  assert.deepEqual(changed.domain.ids, ['a', 'x', 'y', 'c'])
  assert.deepEqual(changed.items.toArray().map(({ id }) => id), changed.domain.ids)
  assert.deepEqual(
    querySpatialLayout(changed, { viewport: { x: 0, y: 0, width: 60, height: 20 } })
      .placements.map(({ id, index }) => [id, index]),
    [['a', 0], ['x', 1], ['y', 2], ['c', 3]],
  )
  assert.throws(() => applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['wrong'] },
    inserted: [{ id: 'different', rect: rect(0) }],
  }), /inserted items must match/)
})

test('ISSUE-085: spatial splice scalar preflight rejects before inserted item reads', () => {
  const state = createSpatialLayout([
    { id: 'a', rect: { x: 0, y: 0, width: 1, height: 1 } },
  ], { maxItems: 1 })
  let itemReads = 0
  const unreadItem = (id) => ({
    get id() { itemReads += 1; return id },
    get rect() { itemReads += 1; return { x: 0, y: 0, width: 1, height: 1 } },
    get zIndex() { itemReads += 1; return 0 },
  })

  const oversized = tryApplySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 1, deleteCount: 0, inserted: ['b', 'c'] },
    inserted: [unreadItem('b'), unreadItem('c')],
  })
  assert.equal(oversized.ok, false)
  assert.equal(oversized.error.code, 'item-ceiling-exceeded')
  assert.equal(itemReads, 0)

  const outOfRange = tryApplySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 2, deleteCount: 0, inserted: ['b'] },
    inserted: [unreadItem('b')],
  })
  assert.equal(outOfRange.ok, false)
  assert.equal(outOfRange.error.code, 'sequence-patch-invalid')
  assert.equal(itemReads, 0)
})

test('ISSUE-086: spatial construction and accepted splices retain one caller-item snapshot', () => {
  let constructionIDReads = 0
  let constructionRectReads = 0
  let constructionXReads = 0
  let constructionZReads = 0
  const constructionRect = {
    get x() { constructionXReads += 1; return constructionXReads === 1 ? 10 : Number.NaN },
    y: 20, width: 30, height: 40,
  }
  const constructed = createSpatialLayout([{
    get id() { constructionIDReads += 1; return constructionIDReads === 1 ? 'canonical' : 'skewed' },
    get rect() { constructionRectReads += 1; return constructionRectReads === 1 ? constructionRect : { x: Number.NaN, y: 0, width: 1, height: 1 } },
    get zIndex() { constructionZReads += 1; return constructionZReads === 1 ? 7 : Number.MAX_SAFE_INTEGER + 1 },
  }])
  assert.deepEqual([constructionIDReads, constructionRectReads, constructionXReads, constructionZReads], [1, 1, 1, 1])
  assert.equal(constructed.domain.at(0), 'canonical')
  assert.equal(constructed.items.at(0).id, 'canonical')
  assert.deepEqual(constructed.items.at(0).rect, { x: 10, y: 20, width: 30, height: 40 })
  assert.equal(constructed.items.at(0).zIndex, 7)

  const base = createSpatialLayout([{ id: 'base', rect: { x: 0, y: 0, width: 1, height: 1 } }])
  let patchIDReads = 0
  let patchRectReads = 0
  let patchZReads = 0
  const changed = applySpatialMutation(base, {
    type: 'patch',
    patch: { type: 'splice', index: 1, deleteCount: 0, inserted: ['inserted'] },
    inserted: [{
      get id() { patchIDReads += 1; return patchIDReads === 1 ? 'inserted' : 'skewed' },
      get rect() { patchRectReads += 1; return patchRectReads === 1 ? { x: 2, y: 3, width: 4, height: 5 } : { x: Number.NaN, y: 0, width: 1, height: 1 } },
      get zIndex() { patchZReads += 1; return patchZReads === 1 ? 2 : Number.MAX_SAFE_INTEGER + 1 },
    }],
  }).state
  assert.deepEqual([patchIDReads, patchRectReads, patchZReads], [1, 1, 1])
  assert.equal(changed.domain.at(1), 'inserted')
  assert.equal(changed.items.at(1).id, 'inserted')
  assert.deepEqual(changed.items.at(1).rect, { x: 2, y: 3, width: 4, height: 5 })
  assert.equal(changed.items.at(1).zIndex, 2)
})

test('spatial move and permutation patches preserve geometry without rebuilding the packed tree', () => {
  const items = Array.from({ length: 4_096 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 64) * 11, y: Math.floor(index / 64) * 13, width: 10, height: 12 },
  }))
  const state = createSpatialLayout(items)
  const moved = applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'move', from: 1_000, to: 2_000, count: 1 },
    inserted: [],
  }).state
  assert.equal(moved.items.at(2_000), state.items.at(1_000), 'an item that moves is the same item')
  assert.equal(moved.domain.at(2_000), 'item-1000')
  assert.deepEqual(spatialRectAt(moved, 'item-1000'), items[1_000].rect)

  const replacement = [moved.items.at(1_501), moved.items.at(1_500)]
  const permuted = applySpatialMutation(moved, {
    type: 'patch',
    patch: {
      type: 'splice',
      index: 1_500,
      deleteCount: 2,
      inserted: replacement.map(({ id }) => id),
    },
    inserted: replacement,
  }).state
  assert.equal(permuted.items.at(3_000), state.items.at(3_000))
  assert.deepEqual(
    permuted.items.toArray().map(({ id }) => id),
    permuted.domain.ids,
  )
  const viewport = { x: 0, y: 0, width: 704, height: 832 }
  assert.deepEqual(
    querySpatialLayout(permuted, { viewport }).placements.map(({ id, index }) => [id, index]),
    referenceQuery(permuted.items.toArray(), viewport).map((id) => [id, permuted.domain.indexOf(id)]),
  )
})

test('dense spatial patches rebuild a previously reordered domain without geometry divergence', () => {
  const items = Array.from({ length: 1_024 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 32) * 11, y: Math.floor(index / 32) * 13, width: 10, height: 12 },
  }))
  const moved = applySpatialMutation(createSpatialLayout(items), {
    type: 'patch',
    patch: { type: 'move', from: 100, to: 800, count: 50 },
    inserted: [],
  }).state
  const inserted = Array.from({ length: 17 }, (_, index) => ({
    id: `inserted-${index}`,
    rect: { x: index * 5, y: index * 7, width: 4, height: 6 },
  }))
  const changed = applySpatialMutation(moved, {
    type: 'patch',
    patch: { type: 'splice', index: 400, deleteCount: 20, inserted: inserted.map(({ id }) => id) },
    inserted,
  }).state
  const rebuilt = createSpatialLayout(changed.items.toArray())
  const viewport = { x: 0, y: 0, width: 352, height: 416 }
  assert.equal(readRepairDiagnostics(changed)?.mode, 'rebuild')
  assert.deepEqual(changed.items.toArray().map(({ id }) => id), changed.domain.ids)
  assert.deepEqual(querySpatialLayout(changed, { viewport }).placements, querySpatialLayout(rebuilt, { viewport }).placements)
})

test('spatial structural overlays stay bounded and rebuild on boundary shrink or density', () => {
  const items = Array.from({ length: 4_096 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 64) * 11, y: Math.floor(index / 64) * 13, width: 10, height: 12 },
  }))
  const state = createSpatialLayout(items)
  const inserted = { id: 'inserted', rect: { x: 5, y: 5, width: 3, height: 3 } }
  const sparse = applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 10, deleteCount: 0, inserted: [inserted.id] },
    inserted: [inserted],
  }).state
  const sparseWork = readRepairDiagnostics(sparse)
  assert.equal(sparseWork?.mode, 'incremental')
  assert.equal(sparseWork?.rebuiltItems, 0)
  assert.ok(sparseWork.copiedEntries <= sparseWork.repairBound)
  assert.deepEqual(spatialRectAt(sparse, inserted.id), inserted.rect)
  assert.deepEqual(
    querySpatialLayout(sparse, { viewport: { x: 0, y: 0, width: 20, height: 20 } })
      .placements.find(({ id }) => id === inserted.id),
    {
      id: inserted.id,
      index: 10,
      zIndex: 0,
      rect: inserted.rect,
      visible: true,
    },
  )

  const boundary = applySpatialMutation(sparse, {
    type: 'patch',
    patch: { type: 'splice', index: sparse.domain.indexOf('item-4095'), deleteCount: 1, inserted: [] },
    inserted: [],
  }).state
  assert.equal(readRepairDiagnostics(boundary)?.mode, 'rebuild')
  assert.equal(spatialRectAt(boundary, 'item-4095'), null)

  const denseInserted = Array.from({ length: 67 }, (_, index) => ({
    id: `added-${index}`,
    rect: { x: index, y: index, width: 1, height: 1 },
  }))
  const dense = applySpatialMutation(state, {
    type: 'patch',
    patch: {
      type: 'splice',
      index: 100,
      deleteCount: 100,
      inserted: denseInserted.map(({ id }) => id),
    },
    inserted: denseInserted,
  }).state
  const denseWork = readRepairDiagnostics(dense)
  assert.equal(denseWork?.mode, 'rebuild')
  assert.equal(denseWork?.changed, 100 + denseInserted.length)
  assert.equal(denseWork?.copiedEntries, 0)
  assert.equal(denseWork?.rebuiltItems, dense.items.size)
  assert.deepEqual(dense.items.toArray().map(({ id }) => id), dense.domain.ids)
  for (const item of denseInserted) assert.deepEqual(spatialRectAt(dense, item.id), item.rect)
  for (let index = 100; index < 200; index += 1) assert.equal(spatialRectAt(dense, `item-${index}`), null)
  const rebuilt = createSpatialLayout(dense.items.toArray())
  const viewport = { x: 0, y: 0, width: 704, height: 832 }
  assert.deepEqual(querySpatialLayout(dense, { viewport }).placements, querySpatialLayout(rebuilt, { viewport }).placements)
})

test('spatial value-only patches repair touched blocks without rebuilding the domain', () => {
  const items = Array.from({ length: 4_096 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 64) * 11, y: Math.floor(index / 64) * 13, width: 10, height: 12 },
  }))
  const state = createSpatialLayout(items)
  const changedItem = {
    ...items[2_048],
    rect: { ...items[2_048].rect, width: 19 },
  }
  const changed = applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 2_048, deleteCount: 1, inserted: [changedItem.id] },
    inserted: [changedItem],
  }).state
  const work = readRepairDiagnostics(changed)
  assert.equal(changed.domain, state.domain)
  assert.equal(work?.mode, 'incremental')
  assert.equal(work?.changed, 1)
  assert.equal(work?.rebuiltItems, 0)
  assert.ok(work.copiedEntries <= work.repairBound)
  assert.ok(work.copiedNodes <= work.repairBound)
  assert.deepEqual(spatialRectAt(changed, changedItem.id), changedItem.rect)
})

test('ISSUE-120: sparse value repairs refresh packed z-index metadata', () => {
  const count = 4_096
  const items = Array.from({ length: count }, (_, index) => ({
    id: `item-${index}`,
    rect: index < 2
      ? { x: 0, y: 0, width: 10, height: 10 }
      : {
          x: 1_000 + (index % 64) * 11,
          y: 1_000 + Math.floor(index / 64) * 13,
          width: 10,
          height: 12,
        },
    ...(index === 1 ? { zIndex: 1 } : {}),
  }))
  const state = createSpatialLayout(items, { maxItems: count })
  const changedItem = { ...items[0], zIndex: 5 }
  const viewport = { x: 0, y: 0, width: 20, height: 20 }

  const assertSparseRepair = (changed) => {
    const work = readRepairDiagnostics(changed)
    assert.equal(work?.mode, 'incremental')
    assert.equal(work?.changed, 1)
    assert.equal(work?.rebuiltItems, 0)
    assert.ok(work.copiedEntries <= work.repairBound)
    assert.ok(work.copiedNodes <= work.repairBound)

    const placements = querySpatialLayout(changed, { viewport }).placements
    const rebuilt = createSpatialLayout(changed.items.toArray(), { maxItems: count })
    assert.deepEqual(placements, querySpatialLayout(rebuilt, { viewport }).placements)
    assert.deepEqual(
      placements.map(({ id, zIndex }) => [id, zIndex]),
      [['item-1', 1], ['item-0', 5]],
    )
  }

  const updated = applySpatialMutation(state, {
    type: 'update',
    upsert: [changedItem],
  }).state
  assert.equal(updated.items.at(0).zIndex, 5)
  assertSparseRepair(updated)

  const patched = applySpatialMutation(state, {
    type: 'patch',
    patch: { type: 'splice', index: 0, deleteCount: 1, inserted: [changedItem.id] },
    inserted: [changedItem],
  }).state
  assert.equal(patched.items.at(0).zIndex, 5)
  assertSparseRepair(patched)
})

test('ISSUE-095: existing-ID updates use bounded repair and retain dense rebuild crossover', () => {
  const count = 4_096
  const items = Array.from({ length: count }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 64) * 11, y: Math.floor(index / 64) * 13, width: 10, height: 12 },
  }))
  const state = createSpatialLayout(items)
  const changedItem = {
    ...items[2_048],
    rect: { ...items[2_048].rect, width: 19 },
  }
  const sparse = applySpatialMutation(state, {
    type: 'update',
    upsert: [changedItem],
  }).state
  const sparseWork = readRepairDiagnostics(sparse)
  assert.equal(sparse.domain, state.domain)
  assert.equal(sparseWork?.mode, 'incremental')
  assert.equal(sparseWork?.changed, 1)
  assert.equal(sparseWork?.rebuiltItems, 0)
  assert.ok(sparseWork.copiedEntries <= sparseWork.repairBound)
  assert.ok(sparseWork.copiedNodes <= sparseWork.repairBound)
  assert.deepEqual(spatialRectAt(sparse, changedItem.id), changedItem.rect)
  assert.deepEqual(
    querySpatialLayout(sparse, { viewport: { x: 0, y: 300, width: 800, height: 300 } }).placements.map(({ id }) => id),
    referenceQuery(sparse.items.toArray(), { x: 0, y: 300, width: 800, height: 300 }),
  )

  const same = applySpatialMutation(sparse, {
    type: 'update',
    upsert: [sparse.items.at(2_048)],
  }).state
  assert.equal(same, sparse)

  const structuralItem = {
    ...items[2_048],
    rect: { ...items[2_048].rect, width: 21 },
  }
  const added = { id: 'added', rect: { x: 5, y: 5, width: 3, height: 3 } }
  const structural = applySpatialMutation(state, {
    type: 'update',
    remove: ['item-1000'],
    upsert: [structuralItem, added],
  }).state
  const structuralWork = readRepairDiagnostics(structural)
  assert.equal(structuralWork?.mode, 'incremental')
  assert.equal(structuralWork?.changed, 3)
  assert.equal(structuralWork?.rebuiltItems, 0)
  assert.ok(structuralWork.copiedEntries <= structuralWork.repairBound)
  assert.equal(structural.domain.contains('item-1000'), false)
  assert.equal(structural.domain.at(structural.domain.size - 1), added.id)
  assert.deepEqual(spatialRectAt(structural, structuralItem.id), structuralItem.rect)
  assert.deepEqual(spatialRectAt(structural, added.id), added.rect)
  const structuralViewport = { x: 0, y: 0, width: 704, height: 832 }
  assert.deepEqual(
    querySpatialLayout(structural, { viewport: structuralViewport }).placements,
    querySpatialLayout(createSpatialLayout(structural.items.toArray()), { viewport: structuralViewport }).placements,
  )

  const denseAdded = Array.from({ length: 67 }, (_, index) => ({
    id: `dense-added-${index}`,
    rect: { x: index % 20, y: index % 20, width: 1, height: 1 },
  }))
  const denseStructural = applySpatialMutation(state, {
    type: 'update',
    upsert: denseAdded,
  }).state
  const denseStructuralWork = readRepairDiagnostics(denseStructural)
  assert.equal(denseStructuralWork?.mode, 'rebuild')
  assert.equal(denseStructuralWork?.changed, denseAdded.length)
  assert.equal(denseStructuralWork?.rebuiltItems, count + denseAdded.length)

  const denseUpserts = Array.from({ length: 1_024 }, (_, index) => ({
    ...items[index],
    rect: { ...items[index].rect, height: 14 },
  }))
  const dense = applySpatialMutation(state, {
    type: 'update',
    upsert: denseUpserts,
  }).state
  const denseWork = readRepairDiagnostics(dense)
  assert.equal(denseWork?.mode, 'rebuild')
  assert.equal(denseWork?.changed, denseUpserts.length)
  assert.equal(denseWork?.rebuiltItems, count)
  const rebuilt = createSpatialLayout(dense.items.toArray())
  const viewport = { x: 100, y: 0, width: 300, height: 500 }
  assert.deepEqual(querySpatialLayout(dense, { viewport }).placements, querySpatialLayout(rebuilt, { viewport }).placements)
})

test('ISSUE-154: cumulative sparse geometry drift repacks before query selectivity can stay degraded', () => {
  const count = 4_096
  const leafSize = 64
  const leafCount = count / leafSize
  const items = Array.from({ length: count }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: index * 2, y: 0, width: 1, height: 1 },
  }))
  let state = createSpatialLayout(items, { maxItems: count })
  const modes = []
  for (let start = 0; start < count; start += leafSize) {
    const upsert = []
    for (let index = start; index < start + leafSize; index += 1) {
      upsert.push({
        id: `item-${index}`,
        rect: {
          x: ((index % leafSize) * leafCount + Math.floor(index / leafSize)) * 2,
          y: 0,
          width: 1,
          height: 1,
        },
      })
    }
    state = applySpatialMutation(state, { type: 'update', upsert }).state
    modes.push(readRepairDiagnostics(state)?.mode)
  }

  assert.equal(modes[0], 'incremental')
  assert.ok(modes.indexOf('rebuild') > 0 && modes.indexOf('rebuild') < leafCount - 1)
  const rebuilt = createSpatialLayout(state.items.toArray(), { maxItems: count })
  const viewport = { x: count, y: 0, width: 1, height: 1 }
  const retainedPlan = querySpatialLayout(state, { viewport })
  const rebuiltPlan = querySpatialLayout(rebuilt, { viewport })
  assert.equal(retainedPlan.placements.length, 1)
  assert.deepEqual(retainedPlan.placements, rebuiltPlan.placements)
})

test('SPA-04: boundaries, zero-size rectangles, anchors, and stale generations are explicit', () => {
  const state = createSpatialLayout([
    { id: 'anchor', rect: { x: 10, y: 10, width: 20, height: 20 } },
    { id: 'touching', rect: { x: 30, y: 10, width: 20, height: 20 } },
    { id: 'zero', rect: { x: 15, y: 15, width: 0, height: 0 } },
  ])
  assert.deepEqual(
    querySpatialLayout(state, { viewport: { x: 10, y: 10, width: 20, height: 20 } }).placements.map(({ id }) => id),
    ['anchor', 'zero'],
  )
  const changed = applySpatialMeasurements(state, {
    generation: 0,
    anchor: { id: 'anchor', viewportOffset: { x: 0, y: 0 } },
    measurements: [{ id: 'anchor', rect: { x: 13, y: 17, width: 20, height: 20 } }],
  })
  assert.deepEqual(changed.scrollDelta, { x: 3, y: 7 })
  assert.equal(tryApplySpatialMeasurements(changed.state, { generation: 0, measurements: [] }).ok, false)
})

test('SPA-03: sparse measurements path-copy bounded blocks and dense batches rebuild', () => {
  const items = Array.from({ length: 4_096 }, (_, index) => ({
    id: `item-${index}`,
    rect: { x: (index % 64) * 11, y: Math.floor(index / 64) * 13, width: 10, height: 12 },
  }))
  const state = createSpatialLayout(items)
  const sparse = applySpatialMeasurements(state, {
    generation: state.generation,
    measurements: [{ id: 'item-2048', rect: { ...items[2048].rect, width: 17 } }],
  }).state
  const sparseWork = readRepairDiagnostics(sparse)
  assert.equal(sparseWork?.mode, 'incremental')
  assert.equal(sparseWork?.changed, 1)
  assert.ok(sparseWork.copiedEntries <= sparseWork.repairBound)
  assert.ok(sparseWork.copiedNodes <= sparseWork.repairBound)
  assert.equal(Object.isFrozen(sparse.items), true)
  assert.deepEqual(
    querySpatialLayout(sparse, { viewport: { x: 0, y: 300, width: 800, height: 300 } }).placements.map(({ id }) => id),
    referenceQuery(sparse.items.toArray(), { x: 0, y: 300, width: 800, height: 300 }),
  )
  const same = applySpatialMeasurements(sparse, {
    generation: sparse.generation,
    measurements: [{ id: 'item-2048', rect: sparse.items.at(2048).rect }],
  }).state
  assert.equal(same, sparse)

  const measurements = Array.from({ length: 1_024 }, (_, index) => ({
    id: `item-${index}`,
    rect: { ...sparse.items.at(index).rect, height: 14 },
  }))
  const dense = applySpatialMeasurements(sparse, { generation: sparse.generation, measurements }).state
  assert.equal(readRepairDiagnostics(dense)?.mode, 'rebuild')
  const rebuilt = createSpatialLayout(dense.items.toArray())
  const viewport = { x: 100, y: 0, width: 300, height: 500 }
  assert.deepEqual(querySpatialLayout(dense, { viewport }).placements, querySpatialLayout(rebuilt, { viewport }).placements)

  const fullMeasurements = dense.items.toArray().map((item) => ({
    id: item.id,
    rect: { ...item.rect, width: item.rect.width + 1 },
  }))
  const full = applySpatialMeasurements(dense, {
    generation: dense.generation,
    measurements: fullMeasurements,
  }).state
  assert.equal(readRepairDiagnostics(full)?.mode, 'rebuild')
  assert.deepEqual(full.items.toArray().map(({ rect }) => rect.width), fullMeasurements.map(({ rect }) => rect.width))
})

test('the same items leave a spatial layout as it is', () => {
  const items = ['a', 'b'].map((id, index) => ({ id, rect: { x: index * 10, y: 0, width: 10, height: 10 } }))
  const state = createSpatialLayout(items)
  assert.equal(applySpatialMutation(state, { type: 'replace', items: items.map((item) => ({ ...item, zIndex: 0 })) }).state, state)
  for (const changed of [[...items].reverse(), items.slice(1), items.map((item) => ({ ...item, zIndex: 1 }))]) {
    assert.equal(applySpatialMutation(state, { type: 'replace', items: changed }).state.generation, state.generation + 1)
  }
})
