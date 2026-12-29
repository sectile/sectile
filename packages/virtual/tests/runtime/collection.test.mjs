import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createEstimatedVirtualExtent,
  createExactVirtualExtent,
  createVirtualCollection,
  createVirtualCollectionPatch,
  createVirtualExtent,
  getVirtualCollectionItemID,
  reconcileVirtualCollectionExtents,
  reconcileVirtualCollectionValueExtents,
  replaceVirtualCollection,
  resolveVirtualLaneGeometry,
  tryCreateVirtualCollection,
  updateVirtualCollection,
  virtualSizePolicyRequiresMeasurement,
} from '../../.verification-dist/collection/projection.js'
import { createExtentIndex } from '../../.verification-dist/indexes/extent-index.js'

const item = (id, label = String(id)) => Object.freeze({ id, label })
const getID = (value) => value.id

function rejectsWithCode(operation, code) {
  assert.throws(operation, (error) => error?.cause?.code === code)
}

test('an item says its own ID by its id, or is the ID itself', () => {
  assert.deepEqual([item('a'), item(0), 'b', 7, ''].map(getVirtualCollectionItemID), ['a', 0, 'b', 7, ''])
  assert.deepEqual(createVirtualCollection([item('a'), item('b')], getVirtualCollectionItemID).domain.ids, ['a', 'b'])
  for (const nameless of [{ label: 'a' }, { id: null }, null, undefined]) {
    rejectsWithCode(() => getVirtualCollectionItemID(nameless), 'virtual-collection-input-invalid')
  }
  // What stands there is no ID at all, which the collection refuses as it does from any other function.
  assert.throws(() => createVirtualCollection([{ id: { nested: 1 } }], getVirtualCollectionItemID))
})

test('ISSUE-189: collection owns array slots across create, replace, and trusted patch', () => {
  const original = [item('a'), item('b')]
  const previous = createVirtualCollection(original, getID)
  original[0] = item('changed')
  original.push(item('extra'))
  assert.deepEqual(previous.items.map(getID), previous.domain.ids)
  const replacement = [item('a', 'updated'), item('b')]
  const next = replaceVirtualCollection(previous, replacement)
  replacement[0] = item('changed')
  assert.deepEqual(next.items.map(getID), next.domain.ids)
  const patchedItems = [next.items[0], item('x'), next.items[1]]
  const token = createVirtualCollectionPatch(next, { items: patchedItems, index: 1, deleteCount: 0, inserted: ['x'] })
  patchedItems[1] = item('changed')
  const patched = updateVirtualCollection(next, token)
  assert.deepEqual(patched.items.map(getID), patched.domain.ids)
  assert.equal(Object.isFrozen(patched.items), true)
})

test('ISSUE-190: trusted patch reads each field once and ignores array iterators', () => {
  const previous = createVirtualCollection([item('a'), item('b')], getID)
  const items = [previous.items[0], item('x'), previous.items[1]]
  const inserted = ['x']
  inserted[Symbol.iterator] = () => { throw new Error('custom iterator') }
  const reads = {}
  const input = {}
  for (const [key, value] of Object.entries({ items, inserted, index: 1, deleteCount: 0, valueChange: null })) {
    Object.defineProperty(input, key, { get() {
      reads[key] = (reads[key] ?? 0) + 1
      if (reads[key] !== 1) throw new Error('reread ' + key)
      return value
    } })
  }
  const next = updateVirtualCollection(previous, createVirtualCollectionPatch(previous, input))
  assert.deepEqual(next.domain.ids, ['a', 'x', 'b'])
  assert.deepEqual(reads, { items: 1, index: 1, deleteCount: 1, inserted: 1, valueChange: 1 })
})

test('ISSUE-189: external patch captures each slot once while owner arrays are reused', () => {
  for (const size of [1_000, 10_000]) {
    let calls = 0
    const previous = createVirtualCollection(Array.from({ length: size }, (_, id) => item(id)), (value) => {
      calls += 1
      return value.id
    })
    let reads = 0
    const items = new Array(size)
    for (let index = 0; index < size; index += 1) {
      const value = index === 0 ? item(0, 'updated') : previous.items[index]
      Object.defineProperty(items, index, { get() {
        reads += 1
        return value
      } })
    }
    calls = 0
    const next = updateVirtualCollection(previous, createVirtualCollectionPatch(previous, {
      items, index: 0, deleteCount: 0, inserted: [], valueChange: { index: 0, count: 1 },
    }))
    assert.equal(reads, size)
    assert.equal(calls, 1)
    calls = 0
    const reused = updateVirtualCollection(next, createVirtualCollectionPatch(next, {
      items: next.items, index: 0, deleteCount: 0, inserted: [], valueChange: { index: 0, count: 1 },
    }))
    assert.equal(reused.items, next.items)
    assert.equal(calls, 1)
    assert.equal(reads, size)
  }
})

test('COL-01: raw projection preserves StableID distinctions and enforces ceilings before resolution', () => {
  const projection = createVirtualCollection(
    Object.freeze([item(1), item('1'), item(-1), item('-1')]),
    getID,
    { maxItems: 4 },
  )
  assert.deepEqual(projection.domain.ids, [1, '1', -1, '-1'])
  assert.equal(projection.domain.indexOf(1), 0)
  assert.equal(projection.domain.indexOf('1'), 1)

  rejectsWithCode(
    () => createVirtualCollection(
      Object.freeze([item('a'), item('a')]),
      getID,
    ),
    'duplicate-id',
  )
  rejectsWithCode(
    () => createVirtualCollection(
      Object.freeze([item(-0)]),
      getID,
    ),
    'invalid-id-type',
  )

  let calls = 0
  rejectsWithCode(
    () => createVirtualCollection(
      Object.freeze([item('a'), item('b')]),
      (value) => {
        calls += 1
        return value.id
      },
      { maxItems: 1 },
    ),
    'item-ceiling-exceeded',
  )
  assert.equal(calls, 0)
})

test('ISSUE-098: raw resolvers cannot move the preflight cardinality boundary', () => {
  const growing = [item('a')]
  let calls = 0
  const created = tryCreateVirtualCollection(
    growing,
    (...input) => {
      calls += 1
      assert.equal(input.length, 1, 'a name belongs to the value and not to its place')
      const [value] = input
      growing.push(item('appended'))
      return value.id
    },
    { maxItems: 1 },
  )
  assert.equal(created.ok, false)
  assert.equal(created.error.code, 'virtual-collection-input-invalid')
  assert.equal(calls, 1)
  assert.equal(growing.length, 2)

  const stable = [item('a'), item('b'), item('c')]
  calls = 0
  const stableResult = tryCreateVirtualCollection(stable, (value) => {
    calls += 1
    return value.id
  }, { maxItems: 3 })
  assert.equal(stableResult.ok, true)
  assert.equal(calls, stable.length)
  assert.deepEqual(stableResult.value.domain.ids, ['a', 'b', 'c'])
})

test('COL-01: raw replacements resolve only the changed value window and reuse semantic no-ops', () => {
  const source = Object.freeze([item('a'), item('b'), item('c')])
  let calls = 0
  const resolver = (value) => {
    calls += 1
    return value.id
  }
  const previous = createVirtualCollection(source, resolver, { maxItems: 10 })
  calls = 0
  const inserted = item('x')
  const items = Object.freeze([source[0], inserted, source[1], source[2]])
  const next = replaceVirtualCollection(previous, items, resolver)

  assert.equal(calls, 1)
  assert.deepEqual(next.change, {
    index: 1,
    deleteCount: 0,
    inserted: ['x'],
  })
  assert.deepEqual(next.domain.ids, ['a', 'x', 'b', 'c'])
  assert.deepEqual(previous.domain.ids, ['a', 'b', 'c'])

  const equivalentArray = Object.freeze([...items])
  const settled = replaceVirtualCollection(next, equivalentArray, resolver)
  assert.equal(settled.domain, next.domain)
  assert.deepEqual([settled.change, settled.valueChange], [null, null], 'a change is told once')
  assert.equal(replaceVirtualCollection(settled, [...items], resolver), settled)
})

test('COL-01: a replacement that also changes a kept value tells both changes', () => {
  const source = [item('a'), item('b'), item('c'), item('d')]
  const next = replaceVirtualCollection(
    createVirtualCollection(source, getID),
    [source[0], item('x'), item('b', 'longer'), source[2], source[3]],
    getID,
  )
  assert.deepEqual(next.domain.ids, ['a', 'x', 'b', 'c', 'd'])
  assert.notEqual(next.change, null)
  const { index, count } = next.valueChange
  assert.ok(index <= 2 && index + count > 2, 'the window of the values reaches the changed one')
})

test('COL-01: value-only replacements retain the identity owner and expose a bounded value window', () => {
  const source = Object.freeze([
    item('a', 'before'),
    item('b', 'stable'),
  ])
  const previous = createVirtualCollection(source, getID)
  const next = replaceVirtualCollection(
    previous,
    Object.freeze([item('a', 'after'), source[1]]),
    getID,
  )

  assert.equal(next.domain, previous.domain)
  assert.equal(next.change, null)
  assert.deepEqual(next.valueChange, { index: 0, count: 1 })
})

test('COL-01: value-dependent extent repair is bounded to the changed value window', () => {
  const source = Object.freeze([
    item('a', 'aa'),
    item('b', 'bbb'),
    item('c', 'cccc'),
  ])
  const previous = createVirtualCollection(source, getID)
  const next = replaceVirtualCollection(
    previous,
    Object.freeze([source[0], item('b', 'bbbbbb'), source[2]]),
    getID,
  )
  const state = {
    domain: previous.domain,
    extents: createExtentIndex([
      createEstimatedVirtualExtent(2, source[0], 0),
      createEstimatedVirtualExtent(3, source[1], 1),
      createEstimatedVirtualExtent(4, source[2], 2),
    ]),
  }
  const measured = {
    domain: previous.domain,
    extents: createExtentIndex([createExactVirtualExtent(2), createExactVirtualExtent(3), createExactVirtualExtent(4)]),
  }
  assert.deepEqual(
    reconcileVirtualCollectionValueExtents(measured, next, { kind: 'estimated', estimate: (value) => value.label.length }),
    [],
    'a measured extent stays until it is measured again',
  )
  const updates = reconcileVirtualCollectionValueExtents(
    state,
    next,
    { kind: 'estimated', estimate: (value) => value.label.length },
  )
  assert.deepEqual(updates, [
    { index: 1, extent: { kind: 'unknown', fallback: 6 } },
  ])
  assert.deepEqual(
    reconcileVirtualCollectionValueExtents(
      state,
      next,
      { kind: 'fixed', extent: 20 },
    ),
    [],
  )
})

test('COL-02: trusted patches match raw replacement while resolving only declared identities', () => {
  const source = Object.freeze([item('a'), item('b'), item('c')])
  let calls = 0
  const resolver = (value) => {
    calls += 1
    return value.id
  }
  const previous = createVirtualCollection(source, resolver, { maxItems: 10 })
  const inserted = item('x')
  const items = Object.freeze([source[0], inserted, source[1], source[2]])
  const raw = replaceVirtualCollection(previous, items, resolver)

  calls = 0
  const patch = createVirtualCollectionPatch(previous, {
    items,
    index: 1,
    deleteCount: 0,
    inserted: ['x'],
  })
  const trusted = updateVirtualCollection(previous, patch)

  assert.equal(calls, 1)
  assert.deepEqual(trusted.change, raw.change)
  assert.deepEqual(trusted.domain.ids, raw.domain.ids)
  assert.deepEqual(trusted.items, items)

  rejectsWithCode(
    () => updateVirtualCollection(previous, { kind: 'trusted-patch' }),
    'virtual-collection-patch-invalid',
  )
  const forgedProjection = Object.freeze({
    items: previous.items,
    domain: previous.domain,
    getID: previous.getID,
    change: null,
    valueChange: null,
  })
  rejectsWithCode(
    () => updateVirtualCollection(forgedProjection, { kind: 'raw', items }),
    'virtual-collection-input-invalid',
  )
  rejectsWithCode(
    () => createVirtualCollectionPatch(previous, {
      items,
      index: 1,
      deleteCount: 0,
      inserted: ['wrong'],
    }),
    'virtual-collection-patch-invalid',
  )
})

test('ISSUE-083: trusted patch scalar preflight rejects before inserted identity reads', () => {
  let resolverCalls = 0
  const resolver = (value) => { resolverCalls += 1; return value.id }
  const previous = createVirtualCollection([item('a')], resolver, { maxItems: 1 })
  resolverCalls = 0

  const insertedWithReads = () => {
    let reads = 0
    const inserted = new Array(2)
    Object.defineProperty(inserted, 0, { enumerable: true, get() { reads += 1; return 'b' } })
    Object.defineProperty(inserted, 1, { enumerable: true, get() { reads += 1; return 'c' } })
    return { inserted, reads: () => reads }
  }

  const oversized = insertedWithReads()
  rejectsWithCode(
    () => createVirtualCollectionPatch(previous, {
      items: previous.items,
      index: 1,
      deleteCount: 0,
      inserted: oversized.inserted,
    }),
    'item-ceiling-exceeded',
  )
  assert.equal(oversized.reads(), 0)
  assert.equal(resolverCalls, 0)

  const outOfRange = insertedWithReads()
  rejectsWithCode(
    () => createVirtualCollectionPatch(previous, {
      items: previous.items,
      index: 2,
      deleteCount: 0,
      inserted: outOfRange.inserted,
    }),
    'sequence-patch-invalid',
  )
  assert.equal(outOfRange.reads(), 0)
  assert.equal(resolverCalls, 0)
})

test('COL-02: extent reconciliation preserves surviving measurements by stable identity', () => {
  const source = Object.freeze([item('a'), item('b'), item('c')])
  const previous = createVirtualCollection(source, getID)
  const next = replaceVirtualCollection(
    previous,
    Object.freeze([source[0], source[2], source[1], item('x')]),
    getID,
  )
  const extents = createExtentIndex([
    createExactVirtualExtent(10),
    createExactVirtualExtent(20),
    createExactVirtualExtent(30),
  ])
  const patch = reconcileVirtualCollectionExtents(
    { domain: previous.domain, extents },
    next,
    { kind: 'estimated', estimate: 7 },
  )

  assert.deepEqual(patch?.patch, {
    type: 'splice',
    index: 1,
    deleteCount: 2,
    inserted: ['c', 'b', 'x'],
  })
  assert.deepEqual(patch?.insertedExtents, [
    { kind: 'exact', value: 30 },
    { kind: 'exact', value: 20 },
    { kind: 'unknown', fallback: 7 },
  ])
  rejectsWithCode(
    () => reconcileVirtualCollectionExtents(
      {
        domain: previous.domain,
        extents: createExtentIndex([createExactVirtualExtent(10)]),
      },
      next,
      { kind: 'estimated', estimate: 7 },
    ),
    'virtual-layout-domain-mismatch',
  )
})

test('COL-03: size and lane policies resolve finite canonical geometry', () => {
  assert.deepEqual(
    createVirtualExtent({ kind: 'fixed', extent: 24 }, item('a'), 0),
    { kind: 'exact', value: 24 },
  )
  assert.deepEqual(
    createVirtualExtent(
      { kind: 'estimated', estimate: (value, index) => value.label.length + index },
      item('a', 'four'),
      2,
    ),
    { kind: 'unknown', fallback: 6 },
  )
  assert.deepEqual(
    createVirtualExtent({ kind: 'measured' }, item('a'), 0, 18),
    { kind: 'unknown', fallback: 18 },
  )
  assert.equal(
    virtualSizePolicyRequiresMeasurement({ kind: 'measured' }),
    true,
  )
  assert.equal(
    virtualSizePolicyRequiresMeasurement({ kind: 'fixed', extent: 10 }),
    false,
  )
  rejectsWithCode(
    () => createVirtualExtent({ kind: 'measured' }, item('a'), 0),
    'virtual-size-policy-invalid',
  )

  assert.deepEqual(
    resolveVirtualLaneGeometry(500, {
      kind: 'responsive',
      minExtent: 200,
      maxCount: 4,
      gap: 10,
    }),
    { count: 2, extent: 245, gap: 10 },
  )
  assert.deepEqual(
    resolveVirtualLaneGeometry(500, {
      kind: 'fixed',
      count: 3,
      gap: 10,
    }),
    { count: 3, extent: 160, gap: 10 },
  )
  assert.deepEqual(
    resolveVirtualLaneGeometry(0, {
      kind: 'responsive',
      minExtent: 200,
      maxCount: 4,
    }),
    { count: 1, extent: 0, gap: 0 },
  )
  rejectsWithCode(
    () => resolveVirtualLaneGeometry(-1, {
      kind: 'fixed',
      count: 1,
    }),
    'virtual-lane-policy-invalid',
  )
  for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, -1, '10', undefined]) {
    for (const policy of [{ kind: 'fixed', extent: invalid }, { kind: 'estimated', estimate: invalid }, { kind: 'estimated', estimate: () => invalid }]) {
      rejectsWithCode(() => createVirtualExtent(policy, item('a'), 0), 'virtual-size-policy-invalid')
    }
    rejectsWithCode(() => resolveVirtualLaneGeometry(invalid, { kind: 'fixed', count: 1 }), 'virtual-lane-policy-invalid')
    rejectsWithCode(() => resolveVirtualLaneGeometry(500, { kind: 'fixed', count: invalid }), 'virtual-lane-policy-invalid')
    rejectsWithCode(() => resolveVirtualLaneGeometry(500, { kind: 'responsive', minExtent: invalid, maxCount: 4 }), 'virtual-lane-policy-invalid')
    if (invalid !== undefined) rejectsWithCode(() => resolveVirtualLaneGeometry(500, { kind: 'fixed', count: 2, gap: invalid }), 'virtual-lane-policy-invalid')
  }

  assert.deepEqual(
    createEstimatedVirtualExtent(5, item('a'), 0),
    { kind: 'unknown', fallback: 5 },
  )
})
