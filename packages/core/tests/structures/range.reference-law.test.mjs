import assert from 'node:assert/strict'
import test from 'node:test'
import { createBoundedRange, createRange, tryCreateBoundedRange, tryCreateRange } from '../../.verification-dist/structures/range.js'
import { ReferenceRange } from '../../.verification-dist/internal/reference/structures/range.reference.js'
import { unwrap } from '../support.mjs'

test('range construction retains the accepted count and decimal observations', () => {
  let countReads = 0
  const range = tryCreateRange({
    origin: '0', step: '1', maxCount: 4,
    get count() { return countReads++ === 0 ? 4 : 100 },
  })
  assert.equal(range.ok, true)
  assert.equal(range.value.count, 4)
  assert.equal(countReads, 1)
  let minReads = 0
  let stepReads = 0
  const bounded = tryCreateBoundedRange({
    get min() { return minReads++ === 0 ? '0' : '100' },
    max: '4',
    get step() { return stepReads++ === 0 ? '1' : '2' },
  })
  assert.equal(bounded.ok, true)
  assert.equal(bounded.value.valueAt(0), '0')
  assert.equal(bounded.value.valueAt(4), '4')
  assert.equal(minReads, 1)
  assert.equal(stepReads, 1)
})

test('range construction rejects ceilings and count before reading decimal inputs', () => {
  const unreadable = () => { throw new Error('Rejected input must not be observed.') }
  for (const [count, maxCount, code] of [
    [-1, 4, 'invalid-count'],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'cardinality-not-safe'],
    [2, 1, 'count-ceiling-exceeded'],
  ]) {
    const result = tryCreateRange({ count, maxCount, get origin() { return unreadable() }, get step() { return unreadable() } })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, code)
  }
  const result = tryCreateRange({ maxCount: -1, get count() { return unreadable() }, get origin() { return unreadable() }, get step() { return unreadable() } })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'invalid-max-count')
  const bounded = tryCreateBoundedRange({ maxCount: -1, get min() { return unreadable() }, get max() { return unreadable() }, get step() { return unreadable() } })
  assert.equal(bounded.ok, false)
  assert.equal(bounded.error.code, 'invalid-max-count')
})

/** Both classes of a range, each made of the same three values. */
const RANGES = {
  reference: (origin, step, count) => new ReferenceRange(origin, step, count),
  shipped: (origin, step, count) => createRange({ origin, step, count }),
}

for (const [name, create] of Object.entries(RANGES)) test(`RNG-01,07,08: tick/value and ratio observations of a ${name} range are exact inverses`, () => {
  const configurations = [
    ['0', '1', 12],
    ['-3.25', '0.25', 24],
    ['0.1', '0.2', 15],
    ['100000000000000000000', '0.0001', 10],
  ]
  let cases = 0
  for (const [origin, step, count] of configurations) {
    const model = create(origin, step, count)
    assert.deepEqual(model.ratioOfTick(0), { numerator: 0n, denominator: 1n })
    assert.deepEqual(model.ratioOfTick(count), { numerator: 1n, denominator: 1n })
    for (const outside of [-1, count + 1, 0.5]) {
      assert.equal(model.valueAt(outside), null)
      assert.equal(model.ratioOfTick(outside), null)
    }
    for (let tick = 0; tick <= count; tick += 1) {
      const value = model.valueAt(tick)
      assert.equal(model.tickOf(value), tick)
      const ratio = model.ratioOfTick(tick)
      assert.equal(model.tickFromRatio(ratio, 'lower'), tick)
      assert.equal(model.tickFromRatio(ratio, 'upper'), tick)
      assert.equal(model.tickFromRatio(ratio, 'even-tick'), tick)
      cases += 1
    }
  }
  assert.equal(cases, 65)
})

for (const [name, create] of Object.entries(RANGES)) test(`RNG-02..06: clamp and snap of a ${name} range are closed, idempotent, monotone, and use explicit ties`, () => {
  const model = create('-1', '0.5', 8)
  const samples = ['-10', '-1', '-0.75', '-0.5', '-0.25', '0.25', '0.3', '1', '3', '10']
  assert.deepEqual(samples.map((sample) => model.clamp(sample)), ['-1', '-1', '-0.75', '-0.5', '-0.25', '0.25', '0.3', '1', '3', '3'])
  const snaps = {
    'lower': ['-1', '-1', '-1', '-0.5', '-0.5', '0', '0.5', '1', '3', '3'],
    'upper': ['-1', '-1', '-0.5', '-0.5', '0', '0.5', '0.5', '1', '3', '3'],
    'even-tick': ['-1', '-1', '-1', '-0.5', '0', '0', '0.5', '1', '3', '3'],
  }
  for (const [tie, expected] of Object.entries(snaps)) {
    let previous = null
    samples.forEach((sample, index) => {
      const clamped = model.clamp(sample)
      assert.equal(model.clamp(clamped), clamped)
      const snapped = model.snap(sample, tie)
      assert.equal(snapped, expected[index])
      assert.notEqual(model.tickOf(snapped), null)
      assert.equal(model.snap(snapped, tie), snapped)
      if (previous !== null) assert.ok(Number(snapped) >= Number(previous))
      previous = snapped
    })
  }
})

test('RNG-02..06: the nearest tick of a text and of a position agree with a search over all ticks', () => {
  let ties = 0
  for (const [origin, step, count] of [['0', '1', 0], ['0', '1', 5], ['-3.25', '0.25', 24], ['0.1', '0.2', 15], ['-7', '3', 4]]) {
    const range = createRange({ origin, step, count }), model = new ReferenceRange(origin, step, count)
    for (let sample = -400; sample <= 700; sample += 5) {
      const text = `${sample < 0 ? '-' : ''}${Math.floor(Math.abs(sample) / 40)}.${String((Math.abs(sample) % 40) * 25).padStart(3, '0')}`
      const near = ['lower', 'upper', 'even-tick'].map((tie) => range.nearestTick(text, tie))
      assert.deepEqual(near, ['lower', 'upper', 'even-tick'].map((tie) => model.nearestTick(text, tie)), text)
      assert.equal(range.nearestTick(text), near[0])
      assert.equal(range.snap(text, 'upper'), range.valueAt(near[1]))
      if (near[0] !== near[1]) ties += 1
    }
    for (let position = -0.25; position <= 1.25; position += 1 / 64) {
      assert.equal(range.tickAtPosition(position), model.tickAtPosition(position), String(position))
    }
    assert.deepEqual([Number.NaN, -Infinity, Infinity].map((position) => range.tickAtPosition(position)), [null, 0, count])
    for (const text of ['x', '', undefined, null, 3]) assert.equal(range.nearestTick(text), null)
    assert.equal(range.nearestTick('0', 'closest'), null)
  }
  assert.ok(ties > 20)
})

test('a range of ordinary prices needs no option, and one that is given still limits it', () => {
  const prices = createBoundedRange({ min: '0', max: '1000000', step: '0.01' })
  assert.equal(prices.count, 100_000_000)
  assert.equal(prices.valueAt(99_999_999), '999999.99')
  assert.equal(tryCreateBoundedRange({ min: '0', max: '1000000', step: '0.01', maxCount: 1_000 }).error.code, 'count-ceiling-exceeded')
  assert.equal(tryCreateBoundedRange({ min: '0', max: String(2n ** 53n), step: '1' }).error.code, 'cardinality-not-safe')
})

test('a missing text is refused, never thrown', () => {
  for (const missing of ['min', 'max', 'step']) {
    const { error } = tryCreateBoundedRange({ min: '0', max: '1', step: '1', [missing]: undefined })
    assert.deepEqual([error.code, error.details.name], ['invalid-decimal', missing])
  }
  for (const missing of ['origin', 'step']) {
    assert.equal(tryCreateRange({ origin: '0', step: '1', count: 1, [missing]: undefined }).error.code, 'invalid-decimal')
  }
  assert.equal(tryCreateBoundedRange({ min: '2', max: '1', step: '1' }).error.code, 'inverted-bounds')
})

test('RNG-09: a billion-tick range remains intensional and exact', () => {
  const range = createRange({ origin: '10', step: '0.5', count: 1_000_000_000, maxCount: 1_000_000_000 })
  assert.equal(range.cardinality, 1_000_000_001)
  assert.equal(range.valueAt(999_999_999), '500000009.5')
  assert.equal(range.tickOf('500000009.5'), 999_999_999)
})

test('range construction is exact and rejects off-lattice or unbounded inputs', () => {
  assert.equal(tryCreateRange({ origin: '0', step: '0', count: 1 }).error.code, 'non-positive-step')
  assert.equal(tryCreateRange({ origin: '0', step: 'x', count: 1 }).error.code, 'invalid-decimal')
  assert.equal(tryCreateRange({ origin: '0', step: '1', count: -1 }).ok, false)
  assert.equal(tryCreateRange({ origin: '0', step: '1', count: Number.MAX_SAFE_INTEGER, maxCount: Number.MAX_SAFE_INTEGER }).error.code, 'cardinality-not-safe')
  assert.equal(tryCreateBoundedRange({ min: '0', max: '1', step: '0.3' }).error.code, 'endpoint-off-lattice')
  assert.equal(tryCreateBoundedRange({ min: '0', max: '0.001', step: '0.001', maxScale: 2 }).error.code, 'decimal-scale-ceiling-exceeded')
  assert.equal(tryCreateBoundedRange({ min: '0', max: '1000', step: '1', maxDecimalCodeUnits: 3 }).error.code, 'decimal-code-unit-ceiling-exceeded')
  const exact = createBoundedRange({ min: '-0.3', max: '0.3', step: '0.1' })
  assert.equal(exact.count, 6)
  assert.equal(exact.valueAt(3), '0')
})
