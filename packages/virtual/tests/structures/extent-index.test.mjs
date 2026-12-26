import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createExtentIndex,
  createUniformExtentIndex,
  invalidateExactExtents,
  tryCreateExtentIndex,
  tryCreateUniformExtentIndex,
} from '../../.verification-dist/indexes/extent-index.js'

const exact = (value) => ({ kind: 'exact', value })
const estimated = (value) => ({ kind: 'estimated', value })

test('width invalidation keeps offsets while exactness follows subsequent edits', () => {
  const initial = createExtentIndex(Array.from({ length: 100_000 }, (_, index) => exact(index % 31 + 1)))
  const provisional = invalidateExactExtents(initial)
  assert.equal(invalidateExactExtents(provisional), provisional)
  assert.equal(provisional.totalExtent, initial.totalExtent)
  assert.deepEqual(provisional.extentAt(81), estimated(20))
  assert.deepEqual(provisional.locateOffset(provisional.offsetAt(81)).extent, estimated(20))
  assert.deepEqual(initial.extentAt(81), exact(20))

  const confirmed = provisional.update([{ index: 81, extent: exact(20) }]).value
  assert.deepEqual(confirmed.slice(80, 83), [estimated(19), exact(20), estimated(21)])
  const moved = confirmed.move(81, 90_000, 1).value
  assert.deepEqual(moved.extentAt(90_000), exact(20))
  assert.deepEqual(moved.extentAt(81), estimated(21))
  const spliced = moved.splice(0, 70, [exact(40)]).value
  assert.deepEqual(spliced.extentAt(0), exact(40))
  assert.deepEqual(spliced.extentAt(1), estimated(9))
  assert.deepEqual(invalidateExactExtents(spliced).extentAt(89_931), estimated(20))
})

test('EXT-01, EXT-02: extent offsets are searchable prefix sums', () => {
  const index = createExtentIndex([exact(10), exact(20), exact(30)])
  assert.deepEqual([0, 1, 2, 3].map((item) => index.offsetAt(item)), [0, 10, 30, 60])
  assert.deepEqual([0, 9, 10, 29, 30, 59].map((offset) => index.indexAtOffset(offset)), [0, 0, 1, 1, 2, 2])
  assert.deepEqual(index.locateOffset(29), { index: 1, itemOffset: 10, offsetWithin: 19, extent: exact(20) })
  assert.deepEqual(index.slice(1, 3), [exact(20), exact(30)])
  assert.equal(index.indexAtOffset(60), null)
})

test('ISSUE-079: extent aggregates stay finite across construction and mutation boundaries', () => {
  const overflow = tryCreateExtentIndex([exact(1e308), exact(1e308)])
  assert.equal(overflow.ok, false)
  assert.equal(overflow.error.code, 'extent-invalid')

  const uniformOverflow = tryCreateUniformExtentIndex(2, exact(1e308), { maxItems: 2 })
  assert.equal(uniformOverflow.ok, false)
  assert.equal(uniformOverflow.error.code, 'extent-invalid')

  const halfMaximum = Number.MAX_VALUE / 2
  const boundary = tryCreateExtentIndex([exact(halfMaximum), exact(halfMaximum)])
  assert.equal(boundary.ok, true)
  assert.equal(Number.isFinite(boundary.value.totalExtent), true)
  assert.equal(Number.isFinite(boundary.value.offsetAt(2)), true)

  const base = createExtentIndex([exact(1e308), exact(1)])
  const updated = base.update([{ index: 1, extent: exact(1e308) }])
  assert.equal(updated.ok, false)
  assert.equal(updated.error.code, 'extent-invalid')
  assert.equal(Number.isFinite(base.totalExtent), true)

  const spliced = base.splice(1, 0, [exact(1e308)])
  assert.equal(spliced.ok, false)
  assert.equal(spliced.error.code, 'extent-invalid')
  assert.equal(Number.isFinite(base.totalExtent), true)
})

test('ISSUE-089: external extents and updates retain one validated observation', () => {
  let createKindReads = 0
  let createValueReads = 0
  const changingCreate = {
    get kind() { createKindReads += 1; return 'exact' },
    get value() { createValueReads += 1; return createValueReads === 1 ? 10 : Number.NaN },
  }
  const created = tryCreateExtentIndex([changingCreate])
  assert.equal(created.ok, true)
  assert.deepEqual([createKindReads, createValueReads], [1, 1])
  assert.equal(created.value.totalExtent, 10)
  assert.deepEqual(created.value.extentAt(0), exact(10))

  let uniformValueReads = 0
  const uniform = tryCreateUniformExtentIndex(2, {
    kind: 'estimated',
    get value() { uniformValueReads += 1; return uniformValueReads === 1 ? 6 : Number.NaN },
  }, { maxItems: 2 })
  assert.equal(uniform.ok, true)
  assert.equal(uniformValueReads, 1)
  assert.equal(uniform.value.totalExtent, 12)
  assert.deepEqual(uniform.value.extentAt(1), estimated(6))

  const base = createExtentIndex([exact(10), exact(20)])
  let indexReads = 0
  let updateExtentReads = 0
  const changed = base.update([{
    get index() { indexReads += 1; return indexReads === 1 ? 0 : 999 },
    get extent() { updateExtentReads += 1; return updateExtentReads === 1 ? exact(99) : exact(123) },
  }])
  assert.equal(changed.ok, true)
  assert.deepEqual([indexReads, updateExtentReads], [1, 1])
  assert.deepEqual(changed.value.extentAt(0), exact(99))
  assert.deepEqual(changed.value.extentAt(1), exact(20))

  let invalidIndexReads = 0
  const invalid = base.update([{
    get index() { invalidIndexReads += 1; return invalidIndexReads === 1 ? 999 : 0 },
    extent: exact(1),
  }])
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'extent-index-update-invalid')
  assert.equal(invalidIndexReads, 1)

  const unreadable = base.update([{
    get index() { throw new Error('index getter failed') },
    extent: exact(1),
  }])
  assert.equal(unreadable.ok, false)
  assert.equal(unreadable.error.code, 'extent-index-update-invalid')

  let spliceValueReads = 0
  const spliced = base.splice(1, 0, [{
    kind: 'exact',
    get value() { spliceValueReads += 1; return spliceValueReads === 1 ? 5 : Number.NaN },
  }])
  assert.equal(spliced.ok, true)
  assert.equal(spliceValueReads, 1)
  assert.deepEqual(spliced.value.slice(0, 3), [exact(10), exact(5), exact(20)])
})

test('EXT-03, EXT-05: measurement updates preserve untouched geometry', () => {
  const before = createExtentIndex([estimated(10), exact(20), { kind: 'unknown', fallback: 30 }])
  const after = before.update([{ index: 0, extent: exact(12) }]).value
  assert.deepEqual(after.extentAt(0), exact(12))
  assert.equal(after.extentAt(1), before.extentAt(1))
  assert.equal(before.totalExtent, 60)
  assert.equal(after.totalExtent, 62)
  const unchanged = after.update([{ index: 0, extent: exact(12) }]).value
  assert.equal(unchanged, after)
  assert.equal(unchanged.extentAt(0), after.extentAt(0))
  const duplicateNoop = after.update([
    { index: 0, extent: exact(13) },
    { index: 0, extent: exact(12) },
  ]).value
  assert.equal(duplicateNoop, after)
  const knowledgeBefore = createExtentIndex([estimated(10)])
  const knowledgeChanged = knowledgeBefore.update([{ index: 0, extent: exact(10) }]).value
  assert.notEqual(knowledgeChanged, knowledgeBefore)
  assert.equal(knowledgeChanged.extentAt(0).kind, 'exact')
  const duplicate = before.update([
    { index: 2, extent: exact(31) },
    { index: 0, extent: exact(13) },
    { index: 2, extent: exact(32) },
  ]).value
  assert.deepEqual([0, 1, 2].map((item) => duplicate.extentAt(item).value), [13, 20, 32])
  assert.equal(createExtentIndex([estimated(10), exact(10), { kind: 'unknown', fallback: 10 }]).totalExtent, 30)
})

test('EXT-04: extent splice matches ordered array semantics across chunk boundaries', () => {
  let reference = Array.from({ length: 257 }, (_, value) => value + 1)
  let index = createExtentIndex(reference.map(exact))
  reference.splice(63, 130, 7, 11, 13)
  index = index.splice(63, 130, [exact(7), exact(11), exact(13)]).value
  assert.equal(index.size, reference.length)
  assert.equal(index.totalExtent, reference.reduce((sum, value) => sum + value, 0))
  assert.deepEqual(reference.map((_value, item) => index.extentAt(item).value), reference)
})

test('EXT-06: extent moves use post-removal destinations without changing geometry', () => {
  const before = createExtentIndex([1, 2, 3, 4, 5].map(exact))
  const after = before.move(1, 3, 2).value
  assert.deepEqual(Array.from({ length: 5 }, (_, item) => after.extentAt(item).value), [1, 4, 5, 2, 3])
  assert.equal(after.totalExtent, before.totalExtent)
})

test('uniform extent indexes keep only measured differences while preserving array semantics', () => {
  const base = Object.freeze(estimated(10))
  let index = createUniformExtentIndex(100_000, base)
  assert.equal(index.size, 100_000)
  assert.equal(index.totalExtent, 1_000_000)
  assert.equal(index.extentAt(50_000), base)
  assert.equal(index.offsetAt(50_000), 500_000)

  index = index.update([
    { index: 0, extent: exact(12) },
    { index: 50_000, extent: exact(20) },
    { index: 99_999, extent: exact(8) },
  ]).value
  assert.equal(index.totalExtent, 1_000_010)
  assert.equal(index.offsetAt(50_000), 500_002)
  assert.equal(index.offsetAt(50_001), 500_022)
  assert.deepEqual(index.locateOffset(500_021), {
    index: 50_000,
    itemOffset: 500_002,
    offsetWithin: 19,
    extent: exact(20),
  })
  assert.deepEqual(index.slice(49_999, 50_002), [base, exact(20), base])

  index = index.splice(1, 2, [exact(14), base, exact(16)]).value
  assert.equal(index.size, 100_001)
  assert.deepEqual(index.slice(0, 5), [exact(12), exact(14), base, exact(16), base])
  index = index.move(0, 4, 2).value
  assert.deepEqual(index.slice(0, 6), [base, exact(16), base, base, exact(12), exact(14)])
})

test('uniform extent indexes locate offsets around zero-sized entries', () => {
  const index = createUniformExtentIndex(4, exact(0)).update([
    { index: 0, extent: exact(10) },
    { index: 3, extent: exact(20) },
  ]).value
  assert.equal(index.indexAtOffset(9), 0)
  assert.equal(index.indexAtOffset(10), 3)
  assert.equal(index.indexAtOffset(29), 3)
})

test('a uniform index stays balanced while it is measured one item after the other', () => {
  const size = 200_000
  const steps = 20_000
  // Without the balance the tree becomes a list of the measured items, and a few thousand of them exhaust the stack.
  for (const at of [(step) => step, (step) => size - 1 - step]) {
    let index = createUniformExtentIndex(size, estimated(20), { maxItems: size })
    for (let step = 0; step < steps; step += 1) index = index.update([{ index: at(step), extent: exact(21) }]).value
    assert.equal(index.totalExtent, size * 20 + steps)
    assert.deepEqual([index.extentAt(at(steps - 1)), index.extentAt(at(steps))], [exact(21), estimated(20)])
  }
})

test('uniform runs remain equivalent to a flat model through mixed edits', () => {
  let values = Array(2_000).fill(10)
  let index = createUniformExtentIndex(values.length, estimated(10))
  let seed = 0x85ebca6b
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
    return seed >>> 0
  }
  for (let operation = 0; operation < 300; operation += 1) {
    const kind = random() % 3
    if (kind === 0) {
      const updates = Array.from({ length: 8 }, () => ({
        index: random() % values.length,
        value: (random() % 40) + 1,
      }))
      for (const update of updates) values[update.index] = update.value
      index = index.update(updates.map((update) => ({ index: update.index, extent: exact(update.value) }))).value
    } else if (kind === 1) {
      const start = random() % (values.length + 1)
      const count = Math.min(random() % 4, values.length - start)
      const inserted = Array.from({ length: random() % 4 }, () => (random() % 40) + 1)
      values.splice(start, count, ...inserted)
      index = index.splice(start, count, inserted.map(exact)).value
    } else {
      const count = Math.min((random() % 4) + 1, values.length)
      const from = random() % (values.length - count + 1)
      const to = random() % (values.length - count + 1)
      const moved = values.splice(from, count)
      values.splice(to, 0, ...moved)
      index = index.move(from, to, count).value
    }
    assert.equal(index.size, values.length)
    assert.equal(index.totalExtent, values.reduce((sum, value) => sum + value, 0))
    const item = random() % values.length
    assert.equal(index.extentAt(item).value, values[item])
    assert.equal(index.offsetAt(item), values.slice(0, item).reduce((sum, value) => sum + value, 0))
  }
})

test('extent index remains equivalent to a flat model through deterministic edits', () => {
  let values = Array.from({ length: 500 }, (_, index) => (index % 31) + 1)
  let index = createExtentIndex(values.map(exact))
  let seed = 0x9e3779b9
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
    return seed >>> 0
  }
  for (let operation = 0; operation < 500; operation += 1) {
    if (random() % 3 === 0 && values.length > 0) {
      const item = random() % values.length
      const value = (random() % 100) + 1
      values[item] = value
      index = index.update([{ index: item, extent: exact(value) }]).value
    } else {
      const start = random() % (values.length + 1)
      const count = Math.min(random() % 4, values.length - start)
      const inserted = Array.from({ length: random() % 4 }, () => (random() % 100) + 1)
      values.splice(start, count, ...inserted)
      index = index.splice(start, count, inserted.map(exact)).value
    }
    assert.equal(index.size, values.length)
    assert.equal(index.totalExtent, values.reduce((sum, value) => sum + value, 0))
    for (let sample = 0; sample < 5 && values.length > 0; sample += 1) {
      const item = random() % values.length
      const expectedOffset = values.slice(0, item).reduce((sum, value) => sum + value, 0)
      assert.equal(index.offsetAt(item), expectedOffset)
      assert.equal(index.indexAtOffset(expectedOffset), item)
    }
  }
})
