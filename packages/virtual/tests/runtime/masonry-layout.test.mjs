/* Law evidence: MRY-01 MRY-02 MRY-03 MRY-04 MRY-05 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '@sectile/core/sequence'
import { createExtentIndex, createUniformExtentIndex } from '../../.verification-dist/indexes/extent-index.js'
import { masonryInternals, masonryLayoutWork } from '../../.verification-dist/layout/masonry/internals.js'
import {
  applyMasonryMeasurements,
  applyMasonryMutation,
  createMasonryLayout,
  masonryRectAt,
  queryMasonryLayout,
  restoreMasonryLayout,
  snapshotMasonryLayout,
  tryApplyMasonryMeasurements,
  tryApplyMasonryMutation,
} from '../../.verification-dist/layout/masonry/masonry-layout.js'

const exact = (value) => ({ kind: 'exact', value })
const domain = (size) => createSequence(
  Array.from({ length: size }, (_, index) => `item-${index}`),
  { maxItems: Math.max(1, size + 16) },
)

function intersects(left, right) {
  return left.x < right.x + right.width && right.x < left.x + left.width
    && left.y < right.y + right.height && right.y < left.y + left.height
}

test('indexed Masonry prefetch preserves the base anchor and budget at fractional track boundaries', () => {
  const extents = Array.from({ length: 40 }, (_, index) => exact(index % 4 === 0 ? 0 : index % 3 === 0 ? 0.3 : 0.4))
  const prefetch = { overscan: { top: 0.5, left: 0.4, bottom: 0.2, right: 0.2 }, maxItems: 4 }
  for (const [flow, y] of [['forward', 3.5], ['reverse', 0.8999999999999994]]) {
    const state = createMasonryLayout(domain(extents.length), createExtentIndex(extents), {
      flow, laneExtent: 0.7, laneGap: 0.05, itemGap: 0.1, laneCount: 3, measurementPolicy: 'preserve-lanes',
    })
    const viewport = { x: 0, y, width: 0.8, height: 0.8 }
    const base = queryMasonryLayout(state, { viewport })
    const expanded = queryMasonryLayout(state, { viewport, prefetch })
    assert.deepEqual(expanded.placements.filter(item => item.visible), base.placements.filter(item => item.visible))
    assert.deepEqual(expanded.anchor, base.anchor)
    assert.ok(expanded.placements.length <= base.placements.length + prefetch.maxItems)
  }
})

function referenceShortestLanes(extents, laneCount, itemGap) {
  const laneEnds = Array(laneCount).fill(0)
  return extents.map((extent) => {
    let selected = 0
    for (let lane = 1; lane < laneCount; lane += 1) {
      if (laneEnds[lane] < laneEnds[selected]) selected = lane
    }
    laneEnds[selected] += extent + itemGap
    return selected
  })
}

test('MRY-01: shortest placement matches a reference scan and assigns every identity once', () => {
  const values = Array.from({ length: 257 }, (_, index) => 11 + ((index * 37) % 71))
  const state = createMasonryLayout(domain(values.length), createExtentIndex(values.map(exact)), {
    laneCount: 32,
    laneExtent: 40,
    laneGap: 3,
    itemGap: 5,
    placementPolicy: 'shortest',
  })
  const plan = queryMasonryLayout(state, {
    viewport: { x: 0, y: 0, width: 2_000, height: 100_000 },
  })
  assert.equal(plan.placements.length, values.length)
  assert.equal(new Set(plan.placements.map(({ id }) => id)).size, values.length)
  assert.deepEqual(plan.placements.map(({ lane }) => lane), referenceShortestLanes(values, 32, 5))
})

test('MRY-02: viewport queries equal a full rectangle scan and reverse flow reflects geometry', () => {
  const values = Array.from({ length: 96 }, (_, index) => 10 + ((index * 19) % 43))
  const input = { laneCount: 5, laneExtent: 30, laneGap: 4, itemGap: 3 }
  const forward = createMasonryLayout(domain(values.length), createExtentIndex(values.map(exact)), input)
  const reverse = createMasonryLayout(domain(values.length), createExtentIndex(values.map(exact)), { ...input, flow: 'reverse' })
  const full = queryMasonryLayout(forward, { viewport: { x: 0, y: 0, width: 200, height: 100_000 } })

  for (let step = 0; step < 32; step += 1) {
    const viewport = { x: (step * 17) % 120, y: (step * 73) % Math.max(1, full.contentSize.height), width: 67, height: 91 }
    const expected = full.placements.filter(({ rect }) => intersects(rect, viewport)).map(({ id }) => id)
    assert.deepEqual(queryMasonryLayout(forward, { viewport }).placements.map(({ id }) => id), expected)
  }

  for (let index = 0; index < values.length; index += 1) {
    const id = `item-${index}`
    const left = masonryRectAt(forward, id)
    const right = masonryRectAt(reverse, id)
    assert.equal(left.y + right.y + left.height, full.contentSize.height)
    assert.equal(left.x, right.x)
  }
})

test('MRY-03: round-robin lane ownership survives dynamic measurements', () => {
  const values = Array.from({ length: 48 }, (_, index) => 20 + (index % 9))
  const state = createMasonryLayout(domain(values.length), createExtentIndex(values.map(exact)), {
    laneCount: 7,
    laneExtent: 50,
    placementPolicy: 'round-robin',
  })
  const measured = applyMasonryMeasurements(state, {
    generation: state.generation,
    measurements: Array.from({ length: 16 }, (_, index) => ({ index: index * 3, extent: exact(60 + index) })),
  }).state
  const plan = queryMasonryLayout(measured, { viewport: { x: 0, y: 0, width: 400, height: 100_000 } })
  assert.deepEqual(plan.placements.map(({ index, lane }) => [index, lane]), values.map((_, index) => [index, index % 7]))
})

test('MRY-04: measurements and item mutations preserve anchors and reject stale generations', () => {
  const state = createMasonryLayout(domain(12), createExtentIndex(Array.from({ length: 12 }, () => exact(20))), {
    laneCount: 2,
    laneExtent: 40,
    itemGap: 2,
    placementPolicy: 'round-robin',
  })
  const anchor = { id: 'item-8', viewportOffset: { x: 0, y: 0 } }
  const before = masonryRectAt(state, anchor.id)
  const measured = applyMasonryMeasurements(state, {
    generation: state.generation,
    anchor,
    measurements: [{ index: 0, extent: exact(35) }],
  })
  const afterMeasurement = masonryRectAt(measured.state, anchor.id)
  assert.deepEqual(measured.scrollDelta, {
    x: afterMeasurement.x - before.x,
    y: afterMeasurement.y - before.y,
  })
  assert.equal(tryApplyMasonryMeasurements(measured.state, { generation: state.generation, measurements: [] }).ok, false)

  const inserted = applyMasonryMutation(measured.state, {
    type: 'items',
    patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['inserted'] },
    insertedExtents: [exact(10)],
  }, anchor)
  assert.equal(inserted.state.domain.at(0), 'inserted')
  assert.ok(masonryRectAt(inserted.state, anchor.id) !== null)
})

test('masonry suffix reuse stays equivalent to a fresh shortest-lane rebuild', () => {
  const values = Array.from({ length: 513 }, (_, index) => 18 + ((index * 29) % 67))
  const input = {
    laneCount: 24,
    laneExtent: 36,
    laneGap: 3,
    itemGap: 5,
    placementPolicy: 'shortest',
  }
  const state = createMasonryLayout(
    domain(values.length),
    createExtentIndex(values.map(exact)),
    input,
  )
  const measured = applyMasonryMeasurements(state, {
    generation: state.generation,
    measurements: [
      { index: 487, extent: exact(91) },
      { index: 503, extent: exact(43) },
    ],
  }).state
  const inserted = applyMasonryMutation(measured, {
    type: 'items',
    patch: {
      type: 'splice',
      index: 500,
      deleteCount: 1,
      inserted: ['replacement'],
    },
    insertedExtents: [exact(57)],
  }).state
  const moved = applyMasonryMutation(inserted, {
    type: 'items',
    patch: { type: 'move', from: 505, to: 493, count: 3 },
  }).state
  const rebuilt = createMasonryLayout(moved.domain, moved.extents, input)
  const viewport = { x: 0, y: 0, width: 1_000, height: 100_000 }
  const incrementalPlan = queryMasonryLayout(moved, { viewport })
  const rebuiltPlan = queryMasonryLayout(rebuilt, { viewport })

  assert.deepEqual(
    incrementalPlan.placements.map(({ id, index, lane, rect }) => ({ id, index, lane, rect })),
    rebuiltPlan.placements.map(({ id, index, lane, rect }) => ({ id, index, lane, rect })),
  )
  assert.deepEqual(incrementalPlan.contentSize, rebuiltPlan.contentSize)
})

test('MRY-05: uniform masonry derives placements without retaining the full layout', () => {
  const size = 100_000
  const shared = Object.freeze(exact(44))
  const input = {
    laneCount: 8,
    laneExtent: 120,
    laneGap: 4,
    itemGap: 6,
    placementPolicy: 'shortest',
  }
  const state = createMasonryLayout(
    domain(size),
    createUniformExtentIndex(size, shared, { maxItems: size + 4 }),
    input,
  )
  assert.deepEqual(masonryLayoutWork(state), {
    representation: 'uniform',
    copiedPlacements: 0,
    recomputedPlacements: 0,
    retainedPlacements: 0,
  })

  const viewport = { x: 100, y: 310_000, width: 520, height: 480 }
  const plan = queryMasonryLayout(state, { viewport, overscan: 120 })
  const reference = createMasonryLayout(
    state.domain,
    createExtentIndex(Array.from({ length: size }, () => shared), { maxItems: size + 4 }),
    input,
  )
  const referencePlan = queryMasonryLayout(reference, { viewport, overscan: 120 })
  assert.deepEqual(plan.contentSize, referencePlan.contentSize)
  assert.deepEqual(
    plan.placements.map(({ id, index, lane, rect }) => ({ id, index, lane, rect })),
    referencePlan.placements.map(({ id, index, lane, rect }) => ({ id, index, lane, rect })),
  )

  const inserted = applyMasonryMutation(state, {
    type: 'items',
    patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['inserted'] },
    insertedExtents: [shared],
  }).state
  assert.equal(masonryLayoutWork(inserted).representation, 'uniform')
  assert.equal(masonryLayoutWork(inserted).retainedPlacements, 0)
  const removed = applyMasonryMutation(inserted, {
    type: 'items',
    patch: { type: 'splice', index: 0, deleteCount: 1, inserted: [] },
  }).state
  const moved = applyMasonryMutation(removed, {
    type: 'items',
    patch: { type: 'move', from: 1, to: size - 2, count: 1 },
  }).state
  assert.equal(masonryLayoutWork(removed).representation, 'uniform')
  assert.equal(masonryLayoutWork(moved).representation, 'uniform')

  const restored = restoreMasonryLayout(snapshotMasonryLayout(state))
  assert.equal(masonryLayoutWork(restored).representation, 'uniform')
  assert.deepEqual(
    queryMasonryLayout(restored, { viewport, overscan: 120 }),
    plan,
  )

  const measured = applyMasonryMeasurements(state, {
    generation: state.generation,
    measurements: [{ index: 0, extent: exact(45) }],
  }).state
  assert.equal(masonryLayoutWork(measured).representation, 'materialized')
  assert.equal(masonryLayoutWork(measured).recomputedPlacements, size)
})

test('preserved Masonry repairs only changed lanes and round-trips typed placements', () => {
  const ids = Array.from({ length: 1_000 }, (_, index) => index + 1)
  const state = createMasonryLayout(
    createSequence(ids),
    createUniformExtentIndex(ids.length, { kind: 'estimated', value: 100 }),
    { laneCount: 4, laneExtent: 224, laneGap: 8, itemGap: 8, measurementPolicy: 'preserve-lanes' },
  )
  const exactOnly = applyMasonryMeasurements(state, {
    generation: state.generation, measurements: [{ index: 0, extent: exact(100) }],
  }).state
  assert.equal(masonryInternals(exactOnly), masonryInternals(state))
  assert.deepEqual(exactOnly.extents.extentAt(0), exact(100))
  const measured = applyMasonryMeasurements(exactOnly, {
    generation: exactOnly.generation,
    measurements: [{ index: 80, extent: exact(150) }, { index: 80, extent: exact(160) }],
  }).state
  const before = ids.map((id) => masonryRectAt(state, id))
  const after = ids.map((id) => masonryRectAt(measured, id))
  assert.equal(after.filter((rect, index) => rect.x !== before[index].x).length, 0)
  assert.equal(after.filter((rect, index) => rect.y !== before[index].y).length, 229)
  assert.deepEqual(masonryLayoutWork(measured), {
    representation: 'indexed', changedLanes: 1,
    copiedPlacements: 0, recomputedPlacements: 0, retainedPlacements: 0,
  })
  const viewport = { x: 0, y: 1_990, width: 920, height: 580 }
  const plan = queryMasonryLayout(measured, { viewport })
  assert.equal(plan.contentSize.height, 27_052)
  const snapshot = snapshotMasonryLayout(measured)
  assert.equal(snapshot.schemaVersion, 2)
  assert.equal(snapshot.assignments, null)
  assert.deepEqual(queryMasonryLayout(restoreMasonryLayout(snapshot), { viewport }), plan)
  const moved = applyMasonryMutation(measured, { type: 'items', patch: { type: 'move', from: 80, to: 3, count: 1 } }).state
  assert.equal(masonryRectAt(moved, 81).x, masonryRectAt(measured, 81).x)
  const movedSnapshot = snapshotMasonryLayout(moved)
  assert.equal(movedSnapshot.assignments[3], 0)
  assert.deepEqual(queryMasonryLayout(restoreMasonryLayout(movedSnapshot), { viewport }), queryMasonryLayout(moved, { viewport }))
  const resized = applyMasonryMutation(moved, { type: 'replace-extents', extents: createUniformExtentIndex(ids.length, exact(80)) }).state
  assert.deepEqual(snapshotMasonryLayout(resized).assignments, movedSnapshot.assignments)
  assert.equal(masonryRectAt(resized, 81).height, 80)
  assert.throws(() => restoreMasonryLayout({ ...movedSnapshot, assignments: [9] }))
  const repacked = applyMasonryMutation(measured, { type: 'repack' }).state
  assert.notDeepEqual(ids.map((id) => masonryRectAt(repacked, id).x), before.map((rect) => rect.x))
})

function preservedLaneModel(ids, sizes, lanes, input) {
  const { laneCount, laneExtent, laneGap = 0, itemGap = 0 } = input
  const ends = Array(laneCount).fill(0)
  const rects = new Map()
  ids.forEach((id, index) => {
    const lane = lanes[index]
    rects.set(id, { x: lane * (laneExtent + laneGap), y: ends[lane], width: laneExtent, height: sizes[index] })
    ends[lane] += sizes[index] + itemGap
  })
  return { rects, height: Math.max(0, ...ends.map((end) => end === 0 ? 0 : end - itemGap)) }
}

function applyPreservedLanePatch(model, patch, insertedSizes, input) {
  const { ids, sizes, lanes } = model
  const next = { ids: [...ids], sizes: [...sizes], lanes: [...lanes] }
  if (patch.type === 'move') {
    for (const key of ['ids', 'sizes', 'lanes']) {
      const moved = next[key].splice(patch.from, patch.count)
      next[key].splice(patch.to, 0, ...moved)
    }
    return next
  }
  const prior = new Map(ids.map((id, index) => [id, lanes[index]]))
  next.ids.splice(patch.index, patch.deleteCount, ...patch.inserted)
  next.sizes.splice(patch.index, patch.deleteCount, ...insertedSizes)
  next.lanes.splice(patch.index, patch.deleteCount, ...patch.inserted.map((id) => prior.get(id) ?? null))
  const ends = Array(input.laneCount).fill(0)
  next.lanes.forEach((lane, index) => { if (lane !== null) ends[lane] += next.sizes[index] + input.itemGap })
  next.lanes = next.lanes.map((lane, index) => {
    if (lane !== null) return lane
    if (input.placementPolicy === 'round-robin') return index % input.laneCount
    const selected = ends.indexOf(Math.min(...ends))
    ends[selected] += next.sizes[index] + input.itemGap
    return selected
  })
  return next
}

test('preserved Masonry item patches keep surviving lanes and place new cards without a card-wide rebuild', () => {
  for (const [placementPolicy, uniform] of [['shortest', false], ['shortest', true], ['round-robin', false]]) {
    const input = { laneCount: 5, laneExtent: 40, laneGap: 3, itemGap: 4, placementPolicy, measurementPolicy: 'preserve-lanes' }
    const size = 203
    const ids = Array.from({ length: size }, (_, index) => `item-${index}`)
    const sizes = ids.map((_, index) => uniform ? 30 : 11 + ((index * 37) % 71))
    let state = createMasonryLayout(
      createSequence(ids, { maxItems: 400 }),
      uniform ? createUniformExtentIndex(size, exact(30), { maxItems: 400 }) : createExtentIndex(sizes.map(exact), { maxItems: 400 }),
      input,
    )
    let model = { ids, sizes, lanes: ids.map((id) => (masonryRectAt(state, id).x / 43)) }
    const steps = [
      { patch: { type: 'splice', index: size, deleteCount: 0, inserted: ['tail-0', 'tail-1', 'tail-2'] }, sizes: [52, 9, 77], indexed: 3 },
      { patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['head-0', 'head-1'] }, sizes: [41, 18] },
      { patch: { type: 'splice', index: 60, deleteCount: 10, inserted: ['item-60', 'mid-0', 'item-64', 'mid-1'] }, sizes: [64, 23, 35, 48] },
      { patch: { type: 'splice', index: 100, deleteCount: 7, inserted: [] }, sizes: [] },
      { patch: { type: 'move', from: 40, to: 120, count: 5 } },
      { patch: { type: 'move', from: 150, to: 3, count: 4 } },
    ]
    for (const step of steps) {
      const insertedExtents = step.sizes?.map(exact) ?? []
      state = applyMasonryMutation(state, {
        type: 'items', patch: step.patch, ...(step.patch.type === 'splice' ? { insertedExtents } : {}),
      }).state
      model = applyPreservedLanePatch(model, step.patch, step.sizes ?? [], input)
      const expected = preservedLaneModel(model.ids, model.sizes, model.lanes, input)
      for (const id of model.ids) assert.deepEqual(masonryRectAt(state, id), expected.rects.get(id), `${placementPolicy} ${id}`)
      const plan = queryMasonryLayout(state, { viewport: { x: 0, y: 0, width: 1_000, height: 100_000 } })
      assert.equal(plan.contentSize.height, expected.height)
      assert.deepEqual(plan.placements.map(({ id }) => id), model.ids)
      if (step.indexed !== undefined) assert.equal(masonryLayoutWork(state).indexedItems, step.indexed)
    }
    const measured = applyMasonryMeasurements(state, {
      generation: state.generation, measurements: [{ index: 7, extent: exact(90) }],
    }).state
    model.sizes[7] = 90
    const expected = preservedLaneModel(model.ids, model.sizes, model.lanes, input)
    for (const id of model.ids) assert.deepEqual(masonryRectAt(measured, id), expected.rects.get(id))
    const viewport = { x: 0, y: 200, width: 220, height: 300 }
    assert.deepEqual(queryMasonryLayout(restoreMasonryLayout(snapshotMasonryLayout(measured)), { viewport }), queryMasonryLayout(measured, { viewport }))
  }
})

test('preserved Masonry breaks ties between lane ends that rounding error separates', () => {
  // Three cards of 0.1 end at 0.30000000000000004 in one lane; removing one leaves 0.2 against 0.2 in the other.
  const input = { laneCount: 2, laneExtent: 40, laneGap: 0, itemGap: 0, placementPolicy: 'shortest', measurementPolicy: 'preserve-lanes' }
  const ids = Array.from({ length: 5 }, (_, index) => `item-${index}`)
  const sizes = ids.map(() => 0.1)
  let state = createMasonryLayout(createSequence(ids, { maxItems: 16 }), createExtentIndex(sizes.map(exact), { maxItems: 16 }), input)
  let model = { ids, sizes, lanes: ids.map((id) => masonryRectAt(state, id).x / 40) }
  const steps = [
    { patch: { type: 'splice', index: 2, deleteCount: 1, inserted: [] }, sizes: [] },
    { patch: { type: 'splice', index: 4, deleteCount: 0, inserted: ['tail-0'] }, sizes: [0.1] },
  ]
  for (const step of steps) {
    state = applyMasonryMutation(state, {
      type: 'items', patch: step.patch, ...(step.patch.inserted.length > 0 ? { insertedExtents: step.sizes.map(exact) } : {}),
    }).state
    model = applyPreservedLanePatch(model, step.patch, step.sizes, input)
    const expected = preservedLaneModel(model.ids, model.sizes, model.lanes, input)
    for (const id of model.ids) assert.deepEqual(masonryRectAt(state, id), expected.rects.get(id), id)
  }
  assert.equal(masonryRectAt(state, 'tail-0').x, 0, 'the tied lanes resolve to the first lane')
})

test('uniform sizing replacement keeps arithmetic lanes without rebuilding placements', () => {
  const size = 100_000
  const previous = createMasonryLayout(domain(size), createUniformExtentIndex(size, exact(20)),
    { laneCount: 4, laneExtent: 120, measurementPolicy: 'preserve-lanes' })
  const extents = createUniformExtentIndex(size, { kind: 'unknown', fallback: 40 })
  const anchor = { id: 'item-400', viewportOffset: { x: 0, y: 0 } }
  const changed = applyMasonryMutation(previous, { type: 'replace-extents', extents }, anchor)
  assert.equal(masonryLayoutWork(changed.state).representation, 'uniform')
  assert.equal(masonryLayoutWork(changed.state).retainedPlacements, 0)
  assert.deepEqual(changed.scrollDelta, { x: 0, y: 2_000 })
  assert.equal(changed.state.domain, previous.domain)
  assert.equal(changed.state.extents, extents)
  assert.equal(tryApplyMasonryMutation(previous, { type: 'replace-extents',
    extents: createUniformExtentIndex(size - 1, exact(40)),
  }, anchor).ok, false)
})

test('legacy round-robin size corrections use compact lane indexes at scale', () => {
  const state = createMasonryLayout(
    domain(100_000), createUniformExtentIndex(100_000, exact(100)),
    { laneCount: 4, laneExtent: 120, itemGap: 8, placementPolicy: 'round-robin' },
  )
  const measured = applyMasonryMeasurements(state, {
    generation: state.generation, measurements: [{ index: 80, extent: exact(160) }],
  }).state
  assert.equal(snapshotMasonryLayout(measured).schemaVersion, 1)
  assert.equal(masonryLayoutWork(measured).changedLanes, 1)
  assert.equal(masonryLayoutWork(measured).retainedPlacements, 0)
  assert.equal(masonryRectAt(measured, 'item-84').y, masonryRectAt(state, 'item-84').y + 60)
  assert.deepEqual(masonryRectAt(measured, 'item-85'), masonryRectAt(state, 'item-85'))
})

test('ISSUE-097: geometry no-ops and projection-only changes retain logical packing', () => {
  const count = 4_096
  const values = Array.from({ length: count }, (_, index) => 20 + (index % 17))
  const input = {
    axis: 'vertical',
    flow: 'forward',
    laneCount: 8,
    laneExtent: 100,
    laneGap: 5,
    itemGap: 3,
    placementPolicy: 'shortest',
  }
  const state = createMasonryLayout(domain(count), createExtentIndex(values.map(exact)), input)
  const owner = masonryInternals(state)
  assert.ok(owner !== undefined)

  const omitted = applyMasonryMutation(state, { type: 'geometry' })
  assert.equal(omitted.state, state)
  assert.equal(omitted.state.generation, state.generation)
  assert.deepEqual(omitted.scrollDelta, { x: 0, y: 0 })
  assert.equal(masonryInternals(omitted.state), owner)

  const explicit = applyMasonryMutation(state, { type: 'geometry', ...input })
  assert.equal(explicit.state, state)
  const currentExtent = state.extents.extentAt(0)
  assert.ok(currentExtent !== null)
  assert.equal(tryApplyMasonryMeasurements(explicit.state, {
    generation: state.generation,
    measurements: [{ index: 0, extent: currentExtent }],
  }).ok, true)

  const anchor = { id: 'item-1', viewportOffset: { x: 0, y: 0 } }
  const beforeAnchor = masonryRectAt(state, anchor.id)
  const projections = [
    { mutation: { type: 'geometry', laneExtent: 101 }, input: { ...input, laneExtent: 101 } },
    { mutation: { type: 'geometry', laneGap: 7 }, input: { ...input, laneGap: 7 } },
    { mutation: { type: 'geometry', axis: 'horizontal' }, input: { ...input, axis: 'horizontal' } },
    { mutation: { type: 'geometry', flow: 'reverse' }, input: { ...input, flow: 'reverse' } },
  ]
  const viewport = { x: 0, y: 0, width: 1_000_000, height: 1_000_000 }
  for (const fixture of projections) {
    const changed = applyMasonryMutation(state, fixture.mutation, anchor)
    const nextOwner = masonryInternals(changed.state)
    assert.equal(nextOwner, owner)
    assert.equal(changed.state.generation, state.generation + 1)
    assert.deepEqual(masonryLayoutWork(changed.state), masonryLayoutWork(state))
    const afterAnchor = masonryRectAt(changed.state, anchor.id)
    assert.deepEqual(changed.scrollDelta, {
      x: afterAnchor.x - beforeAnchor.x,
      y: afterAnchor.y - beforeAnchor.y,
    })
    const reference = createMasonryLayout(state.domain, state.extents, fixture.input)
    assert.deepEqual(
      queryMasonryLayout(changed.state, { viewport }).contentSize,
      queryMasonryLayout(reference, { viewport }).contentSize,
    )
    for (const index of [0, 1, count - 1]) {
      assert.deepEqual(masonryRectAt(changed.state, `item-${index}`), masonryRectAt(reference, `item-${index}`))
    }
  }

  for (const fixture of [
    { mutation: { type: 'geometry', laneCount: 7 }, input: { ...input, laneCount: 7 } },
    { mutation: { type: 'geometry', itemGap: 4 }, input: { ...input, itemGap: 4 } },
    { mutation: { type: 'geometry', placementPolicy: 'round-robin' }, input: { ...input, placementPolicy: 'round-robin' } },
  ]) {
    const changed = applyMasonryMutation(state, fixture.mutation).state
    assert.notEqual(masonryInternals(changed), owner)
    const work = masonryLayoutWork(changed)
    assert.equal(work.recomputedPlacements + (work.indexedItems ?? 0), count)
    const reference = createMasonryLayout(state.domain, state.extents, fixture.input)
    assert.deepEqual(
      queryMasonryLayout(changed, { viewport }).placements.map(({ id, lane, rect }) => ({ id, lane, rect })),
      queryMasonryLayout(reference, { viewport }).placements.map(({ id, lane, rect }) => ({ id, lane, rect })),
    )
  }

  const uniform = createMasonryLayout(
    domain(count),
    createUniformExtentIndex(count, exact(24), { maxItems: count }),
    input,
  )
  const uniformOwner = masonryInternals(uniform)
  const uniformProjected = applyMasonryMutation(uniform, { type: 'geometry', laneExtent: 101 }).state
  assert.equal(masonryInternals(uniformProjected), uniformOwner)
  assert.equal(masonryLayoutWork(uniformProjected).representation, 'uniform')
  assert.equal(masonryLayoutWork(uniformProjected).retainedPlacements, 0)
})
