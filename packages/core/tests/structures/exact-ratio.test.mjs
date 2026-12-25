import assert from 'node:assert/strict'
import test from 'node:test'
import { formatExactRatioPercentage, getNearestTick } from '../../.verification-dist/structures/range.js'

const TIES = ['lower', 'upper', 'even-tick']

test('the nearest tick of a ratio agrees with a search over all ticks', () => {
  let ties = 0
  for (let count = 0; count <= 9; count += 1) {
    for (let denominator = -6; denominator <= 6; denominator += 1) {
      if (denominator === 0) continue
      for (let numerator = -8; numerator <= 8; numerator += 1) {
        // Compared as whole numbers of 1 / |denominator|, so that no half is lost.
        const scale = Math.abs(denominator), at = Math.max(0, Math.min(scale, numerator * Math.sign(denominator))) * count
        const ticks = Array.from({ length: count + 1 }, (_, tick) => tick)
        const least = Math.min(...ticks.map((tick) => Math.abs(tick * scale - at)))
        const near = ticks.filter((tick) => Math.abs(tick * scale - at) === least)
        if (near.length === 2) ties += 1
        const expected = [near[0], near.at(-1), near.find((tick) => near.length === 1 || tick % 2 === 0)]
        const ratio = { numerator: BigInt(numerator), denominator: BigInt(denominator) }
        assert.deepEqual(TIES.map((tie) => getNearestTick(ratio, count, tie)), expected, `${numerator}/${denominator} of ${count}`)
        assert.equal(getNearestTick(ratio, count), expected[0])
      }
    }
  }
  assert.ok(ties > 20)
})

test('the nearest tick is null for what is no ratio, no count or no policy', () => {
  const half = { numerator: 1n, denominator: 2n }
  for (const [ratio, count, tie] of [
    [{ numerator: 1, denominator: 2n }, 4], [{ numerator: 1n, denominator: 0n }, 4], [{}, 4],
    [half, -1], [half, 1.5], [half, Number.MAX_SAFE_INTEGER + 1], [half, 4, 'nearest'],
  ]) assert.equal(getNearestTick(ratio, count, tie), null)
})

test('a ratio is formatted as a percentage whatever its size or sign', () => {
  assert.equal(formatExactRatioPercentage({ numerator: 29n, denominator: 100n }), '29')
  assert.equal(formatExactRatioPercentage({ numerator: -1n, denominator: -4n }), '25')
  assert.equal(formatExactRatioPercentage({ numerator: 10n ** 2_000n, denominator: 4n * 10n ** 2_000n }), '25')
  for (const ratio of [{ numerator: 1n, denominator: 0n }, { numerator: 1, denominator: 2 }]) {
    assert.throws(() => formatExactRatioPercentage(ratio), { code: 'invalid-boundary' })
  }
})
