import assert from 'node:assert/strict'
import test from 'node:test'
import { IndexedSequence, PatchedSequence } from '../../.verification-dist/internal/kernel/indexed-sequence.js'
import {
  applySequencePatch,
  createSequence,
  tryApplySequencePatch,
  tryCreateSequence,
} from '../../.verification-dist/structures/sequence.js'
import { ReferenceSequence } from '../../.verification-dist/internal/reference/structures/sequence.reference.js'
import { canonicalIDs, expectedMove, permutations, powerset, unwrap } from '../support.mjs'

/** Every class that keeps an order, the one that the comparisons take as the truth among them. */
const ORDERS = {
  reference: (ids) => new ReferenceSequence(ids),
  indexed: (ids) => createSequence(ids),
  // The first half of the order lies behind the second one until two patches bring them together.
  patched: (ids) => {
    const half = ids.length >> 1, last = ids.length - 1
    if (last < 1) return new IndexedSequence(ids, 100, 100)
    const base = new IndexedSequence([...ids.slice(half, last), ...ids.slice(0, half)], 100, 100)
    const added = new PatchedSequence(
      base, { type: 'splice', index: last - half, deleteCount: 0, inserted: [ids[last]] }, 100, 100, new Map([[ids[last], 0]]),
    )
    return new PatchedSequence(added, { type: 'move', from: last - half + 1, to: 0, count: half }, 100, 100, null)
  },
}

test('move overlays and policy changes use one accepted coordinate record', () => {
  const sequence = createSequence(['a', 'b', 'c', 'd'])
  for (const options of [{}, { maxItems: 8 }]) {
    const reads = { from: 0, to: 0, count: 0 }
    const patch = {
      type: 'move',
      get from() { return reads.from++ === 0 ? 0 : 3 },
      get to() { return reads.to++ === 0 ? 2 : 0 },
      get count() { return reads.count++ === 0 ? 1 : 0 },
    }
    const result = tryApplySequencePatch(sequence, patch, options)
    assert.equal(result.ok, true)
    assert.deepEqual(result.value.ids, ['b', 'c', 'a', 'd'])
    for (let i = 0; i < 4; i++) {
      assert.equal(result.value.at(i), result.value.ids[i])
      assert.equal(result.value.indexOf(result.value.ids[i]), i)
    }
    assert.deepEqual(reads, { from: 1, to: 1, count: 1 })
  }
})

for (const [name, create] of Object.entries(ORDERS)) test(`SEQ-01..03: a ${name} sequence is a strict total order with inverse observations`, () => {
  let models = 0
  for (let size = 0; size <= 6; size += 1) {
    for (const ids of permutations(canonicalIDs(size))) {
      const model = create(ids)
      assert.equal(model.size, size)
      ids.forEach((id, index) => {
        assert.equal(model.at(index), id)
        assert.equal(model.indexOf(id), index)
        assert.equal(model.contains(id), true)
        ids.forEach((other, place) => assert.equal(model.compare(id, other), Math.sign(index - place)))
        assert.equal(model.compare(id, 'missing'), null)
        assert.equal(model.compare('missing', id), null)
      })
      assert.equal(model.at(-1), null)
      assert.equal(model.at(size), null)
      assert.equal(model.indexOf('missing'), null)
      assert.equal(model.contains('missing'), false)
      assert.deepEqual(model.ids, ids)
      models += 1
    }
  }
  assert.equal(models, 874)
})

for (const [name, create] of Object.entries(ORDERS)) test(`SEQ-04..05: projection of a ${name} sequence has identity and composition laws`, () => {
  let cases = 0
  for (let size = 0; size <= 8; size += 1) {
    const ids = canonicalIDs(size)
    const model = create(ids)
    for (const subset of powerset(ids)) {
      const set = new Set(subset)
      const projected = model.project((id) => set.has(id))
      assert.deepEqual(projected.ids, ids.filter((id) => set.has(id)))
      assert.deepEqual(projected.project(() => true).ids, projected.ids)
      const even = projected.project((_, index) => index % 2 === 0)
      assert.deepEqual(even.ids, projected.ids.filter((_, index) => index % 2 === 0))
      cases += 1
    }
  }
  assert.equal(cases, 511)
})

for (const [name, create] of Object.entries(ORDERS)) test(`SEQ-06..08: movement in a ${name} sequence returns the first eligible candidate and obeys boundaries`, () => {
  let cases = 0
  for (let size = 0; size <= 8; size += 1) {
    const ids = canonicalIDs(size)
    const model = create(ids)
    for (const eligibleIDs of powerset(ids)) {
      const eligible = new Set(eligibleIDs)
      for (const current of ids) {
        for (const direction of [-1, 1]) {
          for (const boundary of ['stop', 'wrap']) {
            const result = model.move(current, direction, boundary, {
              eligible: (id) => eligible.has(id),
            })
            const expected = expectedMove(ids, ids.indexOf(current), direction > 0, boundary === 'wrap', eligible)
            assert.equal(result.kind, expected.kind)
            assert.equal(result.id, expected.id)
            assert.equal(result.scanned, expected.scanned)
            assert.notEqual(result.id, current)
            cases += 1
          }
        }
      }
    }
  }
  assert.equal(cases, 14_344)
})

for (const [name, create] of Object.entries(ORDERS)) test(`SEQ-09: identity renaming commutes with every observation of a ${name} sequence`, () => {
  const source = create(['a', 'b', 'c', 'd'])
  const renamed = create(['δ', 'β', 'α', 'γ'])
  const mapping = new Map(source.ids.map((id, index) => [id, renamed.ids[index]]))
  for (const id of source.ids) {
    assert.equal(renamed.indexOf(mapping.get(id)), source.indexOf(id))
    for (const other of source.ids) {
      assert.equal(renamed.compare(mapping.get(id), mapping.get(other)), source.compare(id, other))
    }
    for (const direction of [-1, 1]) for (const boundary of ['stop', 'wrap']) {
      assert.equal(
        renamed.move(mapping.get(id), direction, boundary).id,
        mapping.get(source.move(id, direction, boundary).id),
      )
    }
  }
})

test('SEQ-10: patches match array splice and post-removal move semantics', () => {
  const sequence = createSequence(['a', 'b', 'c', 'd', 'e'])
  const spliced = applySequencePatch(sequence, {
    type: 'splice', index: 1, deleteCount: 2, inserted: ['x', 'y'],
  })
  assert.deepEqual(spliced.ids, ['a', 'x', 'y', 'd', 'e'])
  assert.deepEqual(applySequencePatch(spliced, {
    type: 'move', from: 1, to: 3, count: 2,
  }).ids, ['a', 'd', 'e', 'x', 'y'])
  assert.equal(tryApplySequencePatch(sequence, {
    type: 'move', from: 4, to: 2, count: 2,
  }).error.code, 'sequence-patch-invalid')

  const movedEarlier = applySequencePatch(sequence, {
    type: 'move', from: 3, to: 1, count: 2,
  })
  assert.deepEqual(movedEarlier.ids, ['a', 'd', 'e', 'b', 'c'])
  movedEarlier.ids.forEach((id, index) => assert.equal(movedEarlier.indexOf(id), index))
  const movedLater = applySequencePatch(sequence, {
    type: 'move', from: 1, to: 3, count: 2,
  })
  assert.deepEqual(movedLater.ids, ['a', 'd', 'e', 'b', 'c'])
  movedLater.ids.forEach((id, index) => assert.equal(movedLater.indexOf(id), index))
})

test('incremental patches preserve uniqueness and observations across long chains', () => {
  let sequence = createSequence(Array.from({ length: 128 }, (_, index) => `id-${index}`), {
    maxItems: 256,
  })
  const expected = [...sequence.ids]
  for (let iteration = 0; iteration < 160; iteration += 1) {
    const inserted = `new-${iteration}`
    const index = iteration % (expected.length + 1)
    sequence = applySequencePatch(sequence, {
      type: 'splice', index, deleteCount: 0, inserted: [inserted],
    })
    expected.splice(index, 0, inserted)
    if (expected.length > 180) {
      const remove = (iteration * 7) % expected.length
      sequence = applySequencePatch(sequence, {
        type: 'splice', index: remove, deleteCount: 1, inserted: [],
      })
      expected.splice(remove, 1)
    }
  }
  assert.deepEqual(sequence.ids, expected)
  expected.forEach((id, index) => {
    assert.equal(sequence.at(index), id)
    assert.equal(sequence.indexOf(id), index)
    assert.equal(sequence.contains(id), true)
  })
  assert.equal(tryApplySequencePatch(sequence, {
    type: 'splice', index: 0, deleteCount: 0, inserted: [expected.at(-1)],
  }).error.code, 'duplicate-id')
})

test('patches revalidate retained IDs when the ID ceiling is lowered', () => {
  const sequence = createSequence(['short', 'longer-id'], { maxIDCodeUnits: 32 })
  const result = tryApplySequencePatch(sequence, {
    type: 'splice', index: 0, deleteCount: 1, inserted: ['new'],
  }, { maxIDCodeUnits: 5 })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'id-code-unit-ceiling-exceeded')
})

test('move resource ceilings are independent of density, history and no-op order', () => {
  const ids = Array.from({ length: 16 }, (_, index) => `id-${index}`)
  const source = createSequence(ids, { maxItems: 32, maxIDCodeUnits: 32 })
  const sparse = { type: 'move', from: 0, to: 15, count: 1 }
  const forward = applySequencePatch(source, sparse)
  const roundTrip = applySequencePatch(forward, { type: 'move', from: 15, to: 0, count: 1 })
  assert.deepEqual(roundTrip.ids, ids)
  const moves = [sparse, { type: 'move', from: 0, to: 12, count: 4 },
    { type: 'move', from: 0, to: 0, count: 1 }, { type: 'move', from: 16, to: 0, count: 0 }]
  for (const move of moves) {
    const expected = tryApplySequencePatch(source, move, { maxItems: 8 })
    assert.equal(expected.ok, false)
    assert.equal(expected.error.class, 'resource-rejection')
    assert.equal(expected.error.code, 'item-ceiling-exceeded')
    assert.deepEqual(expected.error.details, { size: 16, maxItems: 8 })
    assert.deepEqual(tryApplySequencePatch(roundTrip, move, { maxItems: 8 }), expected)
    const exact = applySequencePatch(source, move, { maxItems: 16 })
    assert.equal(exact.size, 16)
    assert.equal(exact.maxItems, 16)
    assert.equal(exact.maxIDCodeUnits, 32)
  }
  const unchanged = { type: 'move', from: 0, to: 0, count: 1 }
  assert.equal(applySequencePatch(source, unchanged), source)
  assert.equal(applySequencePatch(roundTrip, unchanged, { maxItems: 32, maxIDCodeUnits: 32 }), roundTrip)
  for (const maxItems of [16, 64]) {
    const next = applySequencePatch(source, { type: 'splice', index: 0, deleteCount: 0, inserted: [] }, { maxItems })
    assert.deepEqual(next.ids, ids)
    assert.equal(next.maxItems, maxItems)
  }
  const shrunk = applySequencePatch(source, { type: 'splice', index: 0, deleteCount: 8, inserted: [] }, { maxItems: 8 })
  assert.deepEqual(shrunk.ids, ids.slice(8))
  assert.equal(shrunk.maxItems, 8)
  assert.deepEqual(source.ids, ids)
  assert.deepEqual(roundTrip.ids, ids)
})

test('no-op moves validate tightened ID ceilings and expose changed policy', () => {
  const source = createSequence(['a', 'long-id'], { maxItems: 8, maxIDCodeUnits: 32 })
  for (const move of [
    { type: 'move', from: 0, to: 0, count: 1 },
    { type: 'move', from: 0, to: 2, count: 0 },
  ]) {
    const rejected = tryApplySequencePatch(source, move, { maxIDCodeUnits: 1 })
    assert.equal(rejected.ok, false)
    assert.equal(rejected.error.code, 'id-code-unit-ceiling-exceeded')
    for (const maxIDCodeUnits of [7, 64]) {
      const next = applySequencePatch(source, move, { maxIDCodeUnits })
      assert.deepEqual(next.ids, source.ids)
      assert.equal(next.maxItems, 8)
      assert.equal(next.maxIDCodeUnits, maxIDCodeUnits)
    }
  }
  assert.equal(source.maxIDCodeUnits, 32)
})

test('ISSUE-130: sequence construction consumes only the preflight-approved identity boundary', () => {
  const ids = ['a']
  let reads = 0
  Object.defineProperty(ids, 0, {
    configurable: true,
    enumerable: true,
    get() {
      reads += 1
      if (ids.length === 1) ids.push('b')
      return 'a'
    },
  })

  const result = tryCreateSequence(ids, { maxItems: 1 })
  assert.equal(result.ok, true)
  assert.equal(reads, 1)
  assert.equal(ids.length, 2)
  assert.equal(result.value.size, 1)
  assert.equal(result.value.maxItems, 1)
  assert.deepEqual(result.value.ids, ['a'])

  const oversized = ['a', 'b']
  let oversizedReads = 0
  Object.defineProperty(oversized, 0, {
    configurable: true,
    enumerable: true,
    get() { oversizedReads += 1; return 'a' },
  })
  const rejected = tryCreateSequence(oversized, { maxItems: 1 })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'item-ceiling-exceeded')
  assert.equal(oversizedReads, 0)
})

test('ISSUE-130: splice patches retain only the inserted cardinality authorized by preflight', () => {
  const base = createSequence(
    Array.from({ length: 100 }, (_, index) => `id-${index}`),
    { maxItems: 101, maxIDCodeUnits: 32 },
  )

  for (const options of [undefined, { maxItems: 102 }]) {
    const inserted = ['x']
    let reads = 0
    Object.defineProperty(inserted, 0, {
      configurable: true,
      enumerable: true,
      get() {
        reads += 1
        if (inserted.length === 1) inserted.push('y')
        return 'x'
      },
    })
    const patch = { type: 'splice', index: 100, deleteCount: 0, inserted }
    const result = options === undefined
      ? tryApplySequencePatch(base, patch)
      : tryApplySequencePatch(base, patch, options)

    assert.equal(result.ok, true)
    assert.equal(reads, 1)
    assert.equal(inserted.length, 2)
    assert.equal(result.value.size, 101)
    assert.equal(result.value.at(100), 'x')
    assert.equal(result.value.at(101), null)
    assert.equal(result.value.maxItems, options?.maxItems ?? 101)
  }

  const duplicate = tryApplySequencePatch(
    createSequence(['a', 'b'], { maxItems: 4 }),
    { type: 'splice', index: 1, deleteCount: 0, inserted: ['x', 'x'] },
    { maxItems: 5 },
  )
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-id')
  assert.deepEqual(duplicate.error.details, { id: 'x', index: 2 })
})

test('over-limit moves reject before reading or materializing identities', () => {
  for (const size of [16, 4_096, 100_000]) {
    const source = createSequence(Array.from({ length: size }, (_, index) => index))
    let reads = 0
    const boundary = {
      size, maxItems: source.maxItems, maxIDCodeUnits: source.maxIDCodeUnits,
      get ids() { reads += 1; throw new Error('must reject before identity materialization') },
      at() { reads += 1; throw new Error('must reject before identity reads') },
    }
    for (const count of [0, 1, size]) {
      const result = tryApplySequencePatch(boundary, { type: 'move', from: 0, to: 0, count }, { maxItems: size - 1 })
      assert.equal(result.error.code, 'item-ceiling-exceeded')
      assert.equal(reads, 0)
    }
  }
})

test('incremental move patches preserve every valid post-removal destination', () => {
  for (let size = 0; size <= 9; size += 1) {
    const ids = canonicalIDs(size)
    const sequence = createSequence(ids)
    for (let from = 0; from <= size; from += 1) {
      for (let count = 0; count <= size - from; count += 1) {
        for (let to = 0; to <= size - count; to += 1) {
          const expected = [...ids]
          const moved = expected.splice(from, count)
          expected.splice(to, 0, ...moved)
          const actual = applySequencePatch(sequence, {
            type: 'move', from, to, count,
          })
          assert.deepEqual(actual.ids, expected)
          expected.forEach((id, index) => {
            assert.equal(actual.at(index), id)
            assert.equal(actual.indexOf(id), index)
          })
        }
      }
    }
  }
})

test('sequence construction and scan ceilings use explicit failure classes', () => {
  assert.equal(tryCreateSequence(['a', 'a']).ok, false)
  assert.equal(tryCreateSequence(['']).ok, false)
  assert.equal(tryCreateSequence([], { maxIDCodeUnits: 0 }).error.code, 'invalid-max-id-code-units')
  assert.equal(tryCreateSequence(['\ud800']).ok, false)
  const mixed = createSequence([1, '1', -1, '-1'])
  assert.equal(mixed.indexOf(1), 0)
  assert.equal(mixed.indexOf('1'), 1)
  assert.equal(mixed.indexOf(-1), 2)
  assert.equal(mixed.indexOf('-1'), 3)
  assert.equal(tryCreateSequence([-0]).error.code, 'invalid-id-type')
  assert.equal(tryCreateSequence([1.5]).error.code, 'invalid-id-type')
  const canonicallyEquivalent = createSequence(['á', 'a\u0301'])
  assert.equal(canonicallyEquivalent.size, 2)
  assert.equal(tryCreateSequence(['a', 'b'], { maxItems: 1 }).error.class, 'resource-rejection')
  const sequence = createSequence(['a', 'b', 'c'])
  const result = sequence.move('a', 1, 'stop', { eligible: () => false, maxScan: 1 })
  assert.equal(result.kind, 'rejected')
  assert.equal(result.error.class, 'resource-rejection')
  const invalidScan = sequence.move('a', 1, 'stop', { maxScan: -1 })
  assert.equal(invalidScan.kind, 'rejected')
  assert.equal(invalidScan.error.code, 'invalid-scan-ceiling')
})

test('sequence projections and patches preserve their resource contract', () => {
  const sequence = createSequence(['alpha', 'beta'], {
    maxItems: 4,
    maxIDCodeUnits: 12,
  })
  const projected = sequence.project((id) => id === 'alpha')
  const patched = applySequencePatch(sequence, {
    type: 'splice',
    index: 2,
    deleteCount: 0,
    inserted: ['gamma'],
  })

  assert.deepEqual(
    [sequence.maxItems, sequence.maxIDCodeUnits],
    [4, 12],
  )
  assert.deepEqual(
    [projected.maxItems, projected.maxIDCodeUnits],
    [4, 12],
  )
  assert.deepEqual(
    [patched.maxItems, patched.maxIDCodeUnits],
    [4, 12],
  )
  assert.equal(tryApplySequencePatch(patched, {
    type: 'splice',
    index: 3,
    deleteCount: 0,
    inserted: ['delta', 'epsilon'],
  }).error.code, 'item-ceiling-exceeded')
})

test('patch overlays compact before lookup depth can exceed 32', () => {
  let sequence = createSequence(['base'], { maxItems: 128 })
  for (let index = 0; index < 65; index += 1) {
    sequence = applySequencePatch(sequence, {
      type: 'splice',
      index: sequence.size,
      deleteCount: 0,
      inserted: [`overlay-${index}`],
    })
    assert.ok(sequence.depth === undefined || sequence.depth <= 32)
  }
  assert.equal(sequence.size, 66)
  assert.equal(sequence.indexOf('base'), 0)
  assert.equal(sequence.at(65), 'overlay-64')
  assert.equal(sequence.move('base', 1).id, 'overlay-0')
  assert.equal(sequence.ids.length, 66)
})

test('patch overlays compact when cumulative changed cardinality exceeds one eighth', () => {
  let sequence = createSequence(Array.from({ length: 128 }, (_, index) => `base-${index}`), {
    maxItems: 256,
  })
  for (let index = 0; index < 18; index += 1) {
    sequence = applySequencePatch(sequence, {
      type: 'splice',
      index: sequence.size,
      deleteCount: 0,
      inserted: [`added-${index}`],
    })
  }
  assert.equal(sequence.depth, 18)
  sequence = applySequencePatch(sequence, {
    type: 'splice',
    index: sequence.size,
    deleteCount: 0,
    inserted: ['compacting-change'],
  })
  assert.equal(sequence.depth, undefined)
  assert.equal(sequence.size, 147)
  assert.equal(sequence.at(146), 'compacting-change')
  assert.equal(sequence.indexOf('base-127'), 127)
})

test('materialized patches support cardinalities above the engine argument limit', () => {
  const size = 150_000
  const ids = Array.from({ length: size }, (_, index) => index)
  const sequence = createSequence(ids, { maxItems: size })
  const reversed = Array.from({ length: size }, (_, index) => size - index - 1)
  const replaced = applySequencePatch(sequence, {
    type: 'splice', index: 0, deleteCount: size, inserted: reversed,
  })
  assert.equal(replaced.size, size)
  assert.equal(replaced.at(0), size - 1)
  assert.equal(replaced.at(size - 1), 0)
  assert.equal(replaced.indexOf(0), size - 1)

  const moved = applySequencePatch(replaced, {
    type: 'move', from: 0, to: size / 2, count: size / 2,
  })
  assert.equal(moved.at(0), size / 2 - 1)
  assert.equal(moved.at(size / 2), size - 1)
  assert.equal(moved.indexOf(size - 1), size / 2)
})

test('a patch that puts back what is there changes nothing, and a refusal names the place in the sequence', () => {
  const sequence = createSequence(['a', 'b', 'c', 'd'])
  for (const patch of [
    { type: 'splice', index: 1, deleteCount: 2, inserted: ['b', 'c'] },
    { type: 'splice', index: 4, deleteCount: 0, inserted: [] },
    { type: 'move', from: 1, to: 1, count: 2 },
  ]) assert.equal(applySequencePatch(sequence, patch), sequence, JSON.stringify(patch))
  assert.notEqual(applySequencePatch(sequence, { type: 'splice', index: 1, deleteCount: 2, inserted: ['c', 'b'] }), sequence)
  const refusal = (inserted) => tryApplySequencePatch(sequence, { type: 'splice', index: 2, deleteCount: 0, inserted }).error
  assert.deepEqual([refusal(['x', 'y', 'x']).code, refusal(['x', 'y', 'x']).details.index], ['duplicate-id', 4])
  assert.deepEqual([refusal(['x', '']).code, refusal(['x', '']).details.index], ['empty-id', 3])
  for (const patch of [null, undefined, {}, { type: 'other' }, 'splice', { type: 'splice', index: 0, deleteCount: 0, inserted: 'ab' }]) {
    assert.equal(tryApplySequencePatch(sequence, patch).error?.class, 'transition-rejection', JSON.stringify(patch))
  }
  for (const list of [{}, 'ab', null, undefined, { length: 2 }]) assert.equal(tryCreateSequence(list).error?.code, 'invalid-id-list')
})

test('an order that was read keeps its places, and the orders before it can be collected', () => {
  const size = 20_000
  const base = createSequence(Array.from({ length: size }, (_, index) => `base-${index}`), { maxItems: size + 64 })
  let read = base, unread = base
  for (let patch = 0; patch < 32; patch += 1) {
    const event = { type: 'move', from: patch, to: size - 1 - patch, count: 1 }
    read = applySequencePatch(read, event)
    unread = applySequencePatch(unread, event)
    assert.equal(read.ids.length, size)
  }
  for (let index = 0; index < size; index += 611) assert.equal(read.at(index), unread.at(index))
  assert.equal(read.at(size), null)
  assert.equal(read.at(-1), null)
  if (globalThis.gc === undefined) return
  const heap = () => { globalThis.gc(); globalThis.gc(); return process.memoryUsage().heapUsed }
  const before = heap()
  const kept = []
  let last = base
  for (let patch = 0; patch < 32; patch += 1) {
    last = applySequencePatch(last, { type: 'move', from: patch, to: size - 1 - patch, count: 1 })
    if (last.ids.length !== size) assert.fail()
  }
  kept.push(last)
  // One order of 20,000 places takes about 160 KB, and all 32 of them would take five megabytes.
  assert.ok(heap() - before < 1_000_000)
  assert.equal(kept[0].size, size)
})
