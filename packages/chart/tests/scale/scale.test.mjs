import assert from 'node:assert/strict'
import test from 'node:test'
import {
  composeChartViewTransforms,
  createContinuousColorScale,
  createCategoricalScale,
  createChartViewTransform,
  createLinearScale,
  createLogarithmicScale,
  createOrdinalColorScale,
  createTemporalScale,
  invertChartCoordinate,
  MAX_CHART_TICKS,
  transformChartCoordinate,
  tryCreateCategoricalScale,
  tryCreateLinearScale,
} from '../../.verification-dist/scale.js'

test('CHT-03: linear and temporal scales round-trip finite values with bounded ticks', () => {
  for (const scale of [
    createLinearScale({ minimum: -10, maximum: 10 }, { start: 0, end: 100 }),
    createTemporalScale({ minimum: 1_000, maximum: 2_000 }, { start: 100, end: 0 }),
  ]) {
    const middle = scale.kind === 'temporal' ? 1_500 : 0
    assert.equal(scale.invert(scale.normalize(middle)), middle)
    assert.equal(scale.ticks(7).length, scale.kind === 'temporal' ? 6 : 5)
    assert.equal(Object.isFrozen(scale.ticks(2)), true)
    assert.equal(scale.tryTicks(MAX_CHART_TICKS + 1).error.code, 'chart-tick-ceiling-exceeded')
  }
})

test('temporal ticks stay on clock multiples while the domain moves', () => {
  const minute = 60_000
  const values = (minimum) => createTemporalScale({ minimum, maximum: minimum + 60 * minute }, { start: 0, end: 600 }).ticks(7).map(tick => tick.value)
  assert.deepEqual(values(0), [0, 10, 20, 30, 40, 50, 60].map(value => value * minute))
  // A pan by an odd offset keeps every visible mark on a ten-minute instant.
  const panned = values(3 * minute + 17)
  assert.deepEqual(panned, [10, 20, 30, 40, 50, 60].map(value => value * minute))
  const scale = createTemporalScale({ minimum: 0, maximum: 60 * minute }, { start: 0, end: 600 })
  assert.deepEqual(scale.ticks(7).map(tick => tick.position), [0, 100, 200, 300, 400, 500, 600])
  // One tick, or a span beyond the coarsest step, keeps uniform ticks.
  assert.deepEqual(scale.ticks(1).map(tick => tick.value), [0])
  assert.equal(createTemporalScale({ minimum: 0, maximum: 1e15 }, { start: 0, end: 1 }).ticks(3)[1].value, 5e14)
})

test('linear ticks keep round even spacing and otherwise land on round steps', () => {
  const values = (minimum, maximum, count) => createLinearScale({ minimum, maximum }, { start: 0, end: 100 }).ticks(count).map(tick => tick.value)
  // Spacing that already lands on round values stays even and reaches both edges.
  assert.deepEqual(values(0, 120, 5), [0, 30, 60, 90, 120])
  assert.deepEqual(values(0, 24, 7), [0, 4, 8, 12, 16, 20, 24])
  // Uneven spacing falls back to the finest 1, 2, 2.5 or 5 step within the maximum.
  assert.deepEqual(values(62, 93, 5), [70, 80, 90])
  assert.deepEqual(values(0, 8, 6), [0, 2, 4, 6, 8])
  assert.deepEqual(values(-40, 80, 5), [-25, 0, 25, 50, 75])
  assert.deepEqual(values(0, 1, 6), [0, 0.2, 0.4, 0.6, 0.8, 1])
  // Spacings such as 9 or 0.6 are whole but not round, so ticks move to a coarser round step.
  assert.deepEqual(values(90, 135, 6), [90, 100, 110, 120, 130])
  assert.deepEqual(values(0, 3, 6), [0, 1, 2, 3])
  // A pan by an odd offset keeps every visible mark on the same values.
  assert.deepEqual(values(3.7, 63.7, 4), [20, 40, 60])
  assert.equal(Object.is(values(-1, 1, 3)[1], 0), true)
})

test('CHT-03: keeps extreme finite domains and ranges within finite scale geometry', () => {
  const boundary = Number.MAX_VALUE
  for (const createScale of [createLinearScale, createTemporalScale]) {
    const scale = createScale(
      { minimum: -boundary, maximum: boundary },
      { start: -boundary, end: boundary },
    )
    assert.equal(scale.normalize(-boundary), -boundary)
    assert.equal(scale.normalize(0), 0)
    assert.equal(scale.normalize(boundary), boundary)
    assert.equal(scale.invert(-boundary), -boundary)
    assert.equal(scale.invert(0), 0)
    assert.equal(scale.invert(boundary), boundary)
    const ticks = scale.ticks(3)
    assert.deepEqual(ticks.map((tick) => tick.value), [-boundary, 0, boundary])
    assert.deepEqual(ticks.map((tick) => tick.position), [-boundary, 0, boundary])
    assert.equal(ticks.every((tick) => Number.isFinite(tick.value) && Number.isFinite(tick.position)), true)
  }

  const categorical = createCategoricalScale({ values: ['left', 'right'] }, { start: -boundary, end: boundary })
  const left = categorical.normalize('left')
  const right = categorical.normalize('right')
  assert.equal(Number.isFinite(left), true)
  assert.equal(Number.isFinite(right), true)
  assert.equal(categorical.invert(left), 'left')
  assert.equal(categorical.invert(right), 'right')
  assert.equal(categorical.ticks(2).every((tick) => Number.isFinite(tick.position)), true)

  const continuous = createContinuousColorScale({ minimum: -boundary, maximum: boundary }, [
    { offset: 0, color: [0, 0, 0, 1] },
    { offset: 1, color: [1, 1, 1, 1] },
  ])
  assert.deepEqual(continuous.color(0), [0.5, 0.5, 0.5, 1])
  assert.deepEqual(continuous.color(boundary), [1, 1, 1, 1])

  const logarithmic = createLogarithmicScale({ minimum: 1, maximum: 100 }, { start: -boundary, end: boundary })
  const projected = logarithmic.normalize(10)
  assert.equal(Number.isFinite(projected), true)
  assert.ok(Math.abs((logarithmic.invert(projected) ?? 0) - 10) < 1e-10)
  assert.equal(logarithmic.ticks(3).every((tick) => Number.isFinite(tick.value) && Number.isFinite(tick.position)), true)
})

test('projects continuous and stable ordinal renderer-neutral colors', () => {
  const continuous = createContinuousColorScale({ minimum: 0, maximum: 10 }, [
    { offset: 0, color: [0, 0, 0, 1] },
    { offset: 1, color: [1, 1, 1, 1] },
  ])
  assert.deepEqual(continuous.color(5), [0.5, 0.5, 0.5, 1])
  const ordinal = createOrdinalColorScale([[1, 0, 0, 1], [0, 0, 1, 1]])
  assert.deepEqual(ordinal.color('series'), ordinal.color('series'))
  const categories = createCategoricalScale({ values: [1, '1'] }, { start: 0, end: 100 })
  assert.equal(categories.normalize(1), 25)
  assert.equal(categories.normalize('1'), 75)
})

test('logarithmic scale maps powers and rejects non-positive domains', () => {
  const scale = createLogarithmicScale({ minimum: 1, maximum: 1_000 }, { start: 0, end: 300 })
  assert.ok(Math.abs(scale.normalize(10) - 100) < 1e-10)
  assert.ok(Math.abs(scale.invert(200) - 100) < 1e-10)
  assert.deepEqual(scale.ticks(4).map((tick) => tick.value), [1, 10, 100, 1_000])
  assert.equal(tryCreateLinearScale({ minimum: 1, maximum: 1 }, { start: 0, end: 1 }).error.code, 'chart-scale-invalid')
})

test('categorical scale uses stable bands without conflating category values', () => {
  const scale = createCategoricalScale({ values: ['1', '01', 'a'] }, { start: 0, end: 300 })
  assert.equal(scale.normalize('1'), 50)
  assert.equal(scale.invert(150), '01')
  assert.equal(scale.normalize('missing'), null)
  assert.equal(scale.ticks(2).length, 2)
  assert.equal(tryCreateCategoricalScale({ values: ['a', 'a'] }, { start: 0, end: 1 }).error.code, 'chart-scale-invalid')
})

test('view transforms compose and invert without semantic drift', () => {
  const first = createChartViewTransform({ xScale: 2, xOffset: 3, yScale: 4, yOffset: -1 })
  const second = createChartViewTransform({ xScale: 0.5, xOffset: 7, yScale: 2, yOffset: 5 })
  const point = { x: 9, y: -2 }
  const composed = composeChartViewTransforms(first, second)
  const projected = transformChartCoordinate(point, composed)
  assert.deepEqual(projected, transformChartCoordinate(transformChartCoordinate(point, first), second))
  assert.deepEqual(invertChartCoordinate(projected, composed), point)
})
