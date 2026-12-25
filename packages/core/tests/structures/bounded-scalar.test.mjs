import assert from 'node:assert/strict'
import test from 'node:test'
import {
  boundedRatio,
  formatRatioPercentage,
  midpointDecimal,
  nearestInteger,
  sameDecimal,
  tryDecimalLimits,
  tryReadDecimals,
} from '../../.verification-dist/internal/kernel/bounded-scalar.js'
import { decimalToString, divideDecimal, parseDecimal } from '../../.verification-dist/internal/kernel/decimal.js'
import { unwrap } from '../support.mjs'

const read = (texts, ceilings = {}) => tryReadDecimals(texts, unwrap(tryDecimalLimits(ceilings)))
const canonical = (text) => decimalToString(unwrap(read({ text })).text)

test('decimal texts are read once, each under its name', () => {
  const { min, max, value } = unwrap(read({ min: '-10.00', max: '30.0', value: '10.000' }))
  assert.deepEqual([min, max, value].map(decimalToString), ['-10', '30', '10'])
  assert.deepEqual(boundedRatio(value, min, max), { numerator: 1n, denominator: 2n })
  for (const [text, expected] of [
    ['-0', '0'], ['-0.000', '0'], ['+.5', '0.5'], ['5.', '5'], ['000120.0300', '120.03'], ['1000', '1000'], ['0.00001', '0.00001'],
    [`1.${'0'.repeat(90)}`, '1'], [`0.${'0'.repeat(89)}1`, `0.${'0'.repeat(89)}1`],
  ]) assert.equal(canonical(text), expected)
})

test('a text that is no decimal, or none at all, is refused with its name', () => {
  for (const value of [undefined, null, 5, '', ' 1', '1e3', '.', 'NaN', '１']) {
    const { error } = read({ min: '0', value })
    assert.deepEqual([error.class, error.code, error.details.name], ['construction', 'invalid-decimal', 'value'])
  }
  assert.equal(read({ value: '100' }, { maxDecimalCodeUnits: 2 }).error.code, 'decimal-code-unit-ceiling-exceeded')
  assert.equal(read({ value: '0.01' }, { maxScale: 1 }).error.code, 'decimal-scale-ceiling-exceeded')
  assert.equal(tryDecimalLimits({ maxDecimalCodeUnits: 0 }).error.code, 'invalid-max-decimal-code-units')
  assert.equal(tryDecimalLimits({ maxScale: -1 }).error.code, 'invalid-max-scale')
})

test('two spellings of one number are the same decimal', () => {
  for (const [left, right, expected] of [['1', '1.0', true], ['-0', '0', true], ['0.1', '.10', true], ['1', '2', false], ['x', 'x', true], ['x', '1', false]]) {
    assert.equal(sameDecimal(left, right), expected)
  }
})

test('a ratio without an extent is zero, and a midpoint is exact', () => {
  const { a, b } = unwrap(read({ a: '0.1', b: '0.3' }))
  assert.equal(formatRatioPercentage(boundedRatio(a, a, b)), '0')
  assert.deepEqual(midpointDecimal(a, b), { coefficient: 2n, scale: 1 })
  assert.deepEqual(boundedRatio(a, a, a), { numerator: 0n, denominator: 1n })
})

test('a half goes where its policy says, on both sides of zero', () => {
  for (const [numerator, lower, upper, even] of [[1n, 0n, 1n, 0n], [3n, 1n, 2n, 2n], [5n, 2n, 3n, 2n], [-1n, -1n, 0n, 0n], [-3n, -2n, -1n, -2n]]) {
    assert.deepEqual(['lower', 'upper', 'even-tick'].map((tie) => nearestInteger(numerator, 2n, tie)), [lower, upper, even])
  }
  for (const [numerator, expected] of [[4n, 1n], [5n, 2n], [-4n, -1n], [-5n, -2n], [6n, 2n]]) {
    for (const tie of ['lower', 'upper', 'even-tick']) assert.equal(nearestInteger(numerator, 3n, tie), expected)
  }
  const divided = (left, right, rounding) => decimalToString(divideDecimal(parseDecimal(left), parseDecimal(right), 0, rounding))
  for (const [value, expected] of [['0.5', '0'], ['1.5', '2'], ['-2.5', '-2'], ['2.5', '2'], ['-0.5', '0']]) {
    assert.equal(divided(value, '1', 'half-even'), expected)
    assert.equal(divided(value, '1', 'toward-zero'), String(Math.trunc(Number(value)) || 0))
  }
})

test('a percentage is rounded to the even neighbor at its last digit', () => {
  assert.equal(formatRatioPercentage({ numerator: 1n, denominator: 3n }), '33.333333333333')
  assert.equal(formatRatioPercentage({ numerator: 1n, denominator: 8n }), '12.5')
  // 0.5 and 1.5 of the last digit.
  assert.equal(formatRatioPercentage({ numerator: 1n, denominator: 8n }, 0), '12')
  assert.equal(formatRatioPercentage({ numerator: 3n, denominator: 8n }, 0), '38')
})
