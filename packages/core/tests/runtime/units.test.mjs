import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { unwrap } from '../../.verification-dist/result.js'
import {
  createMetricUnitSystem,
  createStandardUnitRegistry,
  createUnitRegistry,
  createUSCustomaryUnitSystem,
  standardUnitDefinitions,
  tryCreateUnitRegistry,
} from '../../.verification-dist/units.js'

const length = { length: 1 }
const temperature = { temperature: 1 }

/**
 * What one of each unit is, from its published definition: the SI prefixes; the yard of 0.9144 m and the pound of
 * 0.45359237 kg of 1959 with 36 inches and 16 ounces; the acre of 43,560 square feet; the gallon of the United States of
 * 231 cubic inches with 16 cups and 128 fluid ounces; the hectare of 10,000 square metres; and the byte of 8 bits. The
 * amounts are in metres, kilograms, seconds, kelvins and bytes.
 */
const INCH = [254n, 10_000n]
const published = [
  ['millimetre', ['mm', 'millimeter'], { length: 1 }, [1n, 1_000n]],
  ['centimetre', ['cm', 'centimeter'], { length: 1 }, [1n, 100n]],
  ['metre', ['m', 'meter'], { length: 1 }, [1n, 1n]],
  ['kilometre', ['km', 'kilometer'], { length: 1 }, [1_000n, 1n]],
  ['inch', ['in'], { length: 1 }, INCH],
  ['foot', ['ft', 'feet'], { length: 1 }, times(INCH, 12n)],
  ['yard', ['yd'], { length: 1 }, times(INCH, 36n)],
  ['mile', ['mi'], { length: 1 }, times(INCH, 63_360n)],
  ['square-metre', ['m²', 'square-meter'], { length: 2 }, [1n, 1n]],
  ['hectare', ['ha'], { length: 2 }, [10_000n, 1n]],
  ['square-foot', ['ft²'], { length: 2 }, power(times(INCH, 12n), 2)],
  ['acre', ['acre'], { length: 2 }, times(power(times(INCH, 12n), 2), 43_560n)],
  ['millilitre', ['mL', 'ml', 'milliliter'], { length: 3 }, [1n, 1_000_000n]],
  ['litre', ['L', 'l', 'liter'], { length: 3 }, [1n, 1_000n]],
  ['cubic-metre', ['m³', 'cubic-meter'], { length: 3 }, [1n, 1n]],
  ['fluid-ounce', ['fl oz', 'floz', 'fl-oz'], { length: 3 }, over(times(power(INCH, 3), 231n), 128n)],
  ['cup', ['cup'], { length: 3 }, over(times(power(INCH, 3), 231n), 16n)],
  ['gallon', ['gal'], { length: 3 }, times(power(INCH, 3), 231n)],
  ['milligram', ['mg'], { mass: 1 }, [1n, 1_000_000n]],
  ['gram', ['g'], { mass: 1 }, [1n, 1_000n]],
  ['kilogram', ['kg'], { mass: 1 }, [1n, 1n]],
  ['ounce', ['oz'], { mass: 1 }, [45_359_237n, 1_600_000_000n]],
  ['pound', ['lb'], { mass: 1 }, [45_359_237n, 100_000_000n]],
  ['millisecond', ['ms'], { time: 1 }, [1n, 1_000n]],
  ['second', ['s', 'sec'], { time: 1 }, [1n, 1n]],
  ['minute', ['min'], { time: 1 }, [60n, 1n]],
  ['hour', ['h', 'hr'], { time: 1 }, [3_600n, 1n]],
  ['kelvin', ['K'], { temperature: 1 }, [1n, 1n]],
  ['celsius', ['°C', 'degC'], { temperature: 1 }, [1n, 1n], [27_315n, 100n]],
  // 32 °F is 273.15 K, and a degree is 5/9 K.
  ['fahrenheit', ['°F', 'degF'], { temperature: 1 }, [5n, 9n], [27_315n * 9n - 32n * 5n * 100n, 900n]],
  ['metre-per-second', ['m/s', 'meter-per-second'], { length: 1, time: -1 }, [1n, 1n]],
  ['kilometre-per-hour', ['km/h', 'kph'], { length: 1, time: -1 }, [1_000n, 3_600n]],
  ['foot-per-second', ['ft/s', 'fps'], { length: 1, time: -1 }, times(INCH, 12n)],
  ['mile-per-hour', ['mph'], { length: 1, time: -1 }, over(times(INCH, 63_360n), 3_600n)],
  ['metre-per-second-squared', ['m/s²', 'meter-per-second-squared'], { length: 1, time: -2 }, [1n, 1n]],
  ['foot-per-second-squared', ['ft/s²'], { length: 1, time: -2 }, times(INCH, 12n)],
  ['bit', ['bit'], { information: 1 }, [1n, 8n]],
  ['byte', ['B'], { information: 1 }, [1n, 1n]],
  ['kilobyte', ['kB'], { information: 1 }, [1_000n, 1n]],
  ['megabyte', ['MB'], { information: 1 }, [1_000_000n, 1n]],
  ['kibibyte', ['KiB'], { information: 1 }, [1_024n, 1n]],
  ['mebibyte', ['MiB'], { information: 1 }, [1_048_576n, 1n]],
]

function times([numerator, denominator], factor) { return [numerator * factor, denominator] }
function over([numerator, denominator], divisor) { return [numerator, denominator * divisor] }
function power([numerator, denominator], exponent) { return [numerator ** BigInt(exponent), denominator ** BigInt(exponent)] }

function fraction(scalar) {
  if (typeof scalar === 'object') return [BigInt(scalar.numerator), BigInt(scalar.denominator)]
  const [whole, decimals = ''] = scalar.split('.')
  return [BigInt(`${whole}${decimals}`), 10n ** BigInt(decimals.length)]
}

test('every standard unit is what its definition says and has the names that are listed', () => {
  assert.deepEqual(standardUnitDefinitions.map(({ id }) => id), published.map(([id]) => id))
  const registry = createStandardUnitRegistry()
  for (const [id, [symbol, ...aliases], dimension, scale, offset = [0n, 1n]] of published) {
    const unit = registry.get(id)
    assert.deepEqual([unit.symbol, unit.aliases ?? [], unit.dimension], [symbol, aliases, dimension], id)
    for (const [given, expected] of [[unit.scale, scale], [unit.offset ?? '0', offset]]) {
      const [numerator, denominator] = fraction(given)
      assert.equal(numerator * expected[1], expected[0] * denominator, id)
    }
    for (const name of [id, symbol, ...aliases]) {
      const { resolvedUnit, factors } = unwrap(registry.parse(name))
      assert.deepEqual([resolvedUnit, factors], [id, [{ unit: id, exponent: 1 }]], name)
    }
  }
})

test('the standard units cannot be changed for everyone', () => {
  const frozen = (value) => typeof value !== 'object' || value === null || Object.isFrozen(value) && Object.values(value).every(frozen)
  assert.equal(frozen(standardUnitDefinitions), true)
})

test('unit registry converts exact linear units without floating-point coercion', () => {
  const registry = createUnitRegistry([
    { id: 'meter', symbol: 'm', dimension: length, scale: '1' },
    { id: 'centimeter', symbol: 'cm', dimension: length, scale: '0.01' },
    { id: 'inch', symbol: 'in', dimension: length, scale: '0.0254' },
  ])
  assert.deepEqual(unwrap(registry.convert('10', 'centimeter', 'meter')), {
    value: '0.1', from: 'centimeter', to: 'meter',
  })
  assert.equal(unwrap(registry.convert('1', 'inch', 'centimeter')).value, '2.54')
  assert.equal(registry.compatible('meter', 'inch'), true)
})

test('unit registry supports affine temperature conversions', () => {
  const registry = createUnitRegistry([
    { id: 'kelvin', symbol: 'K', dimension: temperature, scale: '1' },
    { id: 'celsius', symbol: '°C', dimension: temperature, scale: '1', offset: '273.15' },
    { id: 'fahrenheit', symbol: '°F', dimension: temperature, scale: { numerator: '5', denominator: '9' }, offset: { numerator: '45967', denominator: '180' } },
  ])
  assert.equal(unwrap(registry.convert('0', 'celsius', 'kelvin')).value, '273.15')
  assert.equal(unwrap(registry.convert('32', 'fahrenheit', 'celsius', { precision: 9 })).value, '0')
  assert.equal(unwrap(registry.convert('100', 'celsius', 'fahrenheit', { precision: 9 })).value, '212')
})

test('unit registry rejects malformed definitions and incompatible conversions', () => {
  assert.equal(tryCreateUnitRegistry([{ id: 'bad', symbol: 'x', dimension: length, scale: '0' }]).ok, false)
  assert.equal(tryCreateUnitRegistry([
    { id: 'meter', symbol: 'm', dimension: length, scale: '1' },
    { id: 'meter', symbol: 'm', dimension: length, scale: '1' },
  ]).ok, false)
  const registry = createUnitRegistry([
    { id: 'meter', symbol: 'm', dimension: length, scale: '1' },
    { id: 'second', symbol: 's', dimension: { time: 1 }, scale: '1' },
  ])
  assert.equal(registry.convert('1', 'meter', 'second').ok, false)
  assert.equal(registry.convert('bad', 'meter', 'meter').ok, false)
})

test('unit expressions compose dimensions, exact scales, and superscript exponents', () => {
  const registry = createStandardUnitRegistry()
  const acceleration = unwrap(registry.parse('m/s²'))
  assert.deepEqual(acceleration.dimension, { length: 1, time: -2 })
  assert.equal(acceleration.resolvedUnit, 'metre-per-second-squared')
  assert.equal(unwrap(registry.convertExpression('9.8', acceleration, 'foot-per-second-squared')).value, '32.152230971129')

  const torqueShape = unwrap(registry.parse('kg·m²/s^2'))
  assert.deepEqual(torqueShape.dimension, { length: 2, mass: 1, time: -2 })
  assert.equal(torqueShape.resolvedUnit, null)
  assert.deepEqual(torqueShape.factors, [
    { unit: 'kilogram', exponent: 1 },
    { unit: 'metre', exponent: 2 },
    { unit: 'second', exponent: -2 },
  ])
  assert.equal(unwrap(registry.parse('fl oz')).resolvedUnit, 'fluid-ounce')
  assert.equal(unwrap(registry.parse('m s')).resolvedUnit, null)
})

test('unit expressions reject affine compounds, ambiguity, and incompatible targets', () => {
  const registry = createStandardUnitRegistry()
  assert.equal(registry.parse('°C/m').ok, false)
  assert.equal(registry.parse('unknown').ok, false)
  assert.equal(registry.convertExpression('1', 'm/s', 'metre').ok, false)
  assert.equal(tryCreateUnitRegistry([
    { id: 'one', symbol: 'x', dimension: {}, scale: '1' },
    { id: 'two', symbol: 'x', dimension: {}, scale: '2' },
  ]).ok, false)
})

test('a name stands for its unit, also where the text could be read in another way', () => {
  const registry = createUnitRegistry([
    { id: 'metre', symbol: 'm', dimension: length, scale: '1' },
    { id: 'survey-metre', symbol: 'sm', dimension: length, scale: '1' },
    { id: 'second', symbol: 's', dimension: { time: 1 }, scale: '1' },
    { id: 'newton-metre', symbol: 'N·m', aliases: ['m*s'], dimension: { length: 2 }, scale: '7' },
  ])
  // A unit of the same size as an earlier one is still the one that was named.
  assert.equal(unwrap(registry.parse('sm')).resolvedUnit, 'survey-metre')
  assert.equal(unwrap(registry.parse('sm^1')).resolvedUnit, 'survey-metre')
  // A symbol with an operator in it is a name first.
  assert.equal(unwrap(registry.parse('N·m')).resolvedUnit, 'newton-metre')
  assert.equal(unwrap(registry.parse('m*s')).resolvedUnit, 'newton-metre')
  assert.deepEqual(unwrap(registry.parse('m s')).dimension, { length: 1, time: 1 })
  // Such a name cannot belong to two units either.
  const twice = tryCreateUnitRegistry([
    { id: 'one', symbol: 'a/b', dimension: {}, scale: '1' },
    { id: 'two', symbol: 't', aliases: ['a/b'], dimension: {}, scale: '2' },
  ])
  assert.deepEqual([twice.error.code, twice.error.details], ['ambiguous-unit-token', { token: 'a/b', units: ['one', 'two'] }])
})

test('unit expressions tell what is wrong with them', () => {
  const registry = createStandardUnitRegistry()
  for (const [expression, code] of [
    ['', 'empty-unit-expression'],
    ['  ', 'empty-unit-expression'],
    ['parsec', 'unknown-unit-token'],
    ['m/parsec', 'unknown-unit-token'],
    ['m^', 'invalid-unit-exponent'],
    ['m^x', 'invalid-unit-exponent'],
    ['m⁺', 'invalid-unit-exponent'],
    ['m^0', 'unit-exponent-out-of-range'],
    ['m^17', 'unit-exponent-out-of-range'],
    ['m^-17', 'unit-exponent-out-of-range'],
    ['m/', 'invalid-unit-expression'],
    ['m//s', 'unknown-unit-token'],
    ['°C m', 'affine-unit-in-compound-expression'],
    ['°C²', 'affine-unit-in-compound-expression'],
    [`m${' '.repeat(2_000)}s`, 'unit-expression-ceiling-exceeded'],
    [Array.from({ length: 33 }, () => 'm').join('*'), 'unit-expression-ceiling-exceeded'],
    [5, 'empty-unit-expression'],
  ]) assert.equal(registry.parse(expression).error?.code, code, String(expression).slice(0, 20))
  assert.deepEqual(unwrap(registry.parse(' m ^-2 '.replace(' ^', '^'))).factors, [{ unit: 'metre', exponent: -2 }])
})

test('a registry finds every place where a unit reaches the end of a text', () => {
  const registry = createStandardUnitRegistry()
  assert.deepEqual(registry.findSuffixes('150cm'), [4, 3])
  assert.deepEqual(registry.findSuffixes('9.8 m/s²'), [6, 4])
  // An ounce, a litre times an ounce, and a fluid ounce.
  assert.deepEqual(registry.findSuffixes('3 fl oz  '), [5, 3, 2])
  assert.deepEqual(registry.findSuffixes('5 kg·m²/s^2'), [8, 5, 3, 2])
  assert.deepEqual(registry.findSuffixes('5 parsec'), [5])
  for (const text of ['', '5', '5 lux', 'm 5', undefined, null, 5]) assert.deepEqual(registry.findSuffixes(text), [], String(text))
  // Each place is one where the rest of the text can be read, and there is no other one.
  const pieces = ['m', 's', 'cm', 'kg', 'fl oz', 'mi', 'n', '/', '*', '·', ' ', '^2', '²', '⁻¹', '5', 'x']
  let seed = 7
  const next = (limit) => { seed = seed * 48_271 % 2_147_483_647; return seed % limit }
  for (let round = 0; round < 400; round += 1) {
    const text = Array.from({ length: 1 + next(7) }, () => pieces[next(pieces.length)]).join('')
    const places = Array.from({ length: text.length }, (_, start) => start).reverse()
      .filter((start) => !/^\s/u.test(text.slice(start)) && registry.parse(text.slice(start)).ok)
    const found = registry.findSuffixes(text).filter((start) => registry.parse(text.slice(start)).ok)
    assert.deepEqual(found, places, JSON.stringify(text))
  }
})

test('an expression is measured again when it comes back, and keeps nothing of its caller', () => {
  const registry = createStandardUnitRegistry()
  const factors = [{ unit: 'metre', exponent: 1 }, { unit: 'second', exponent: -1 }]
  const { value } = unwrap(registry.convertExpression('3.6', { source: 'speed', dimension: {}, scale: '999', resolvedUnit: null, factors }, 'kilometre-per-hour')),
    converted = unwrap(registry.convertExpression('1', { source: 'speed', factors }, 'metre-per-second'))
  assert.equal(value, '12.96')
  factors[0].unit = 'mile'
  factors.length = 1
  assert.deepEqual(converted.from.factors, [{ unit: 'metre', exponent: 1 }, { unit: 'second', exponent: -1 }])
  assert.equal(Object.isFrozen(converted.from.factors[0]), true)
  for (const expression of [null, {}, { source: 'x', factors: [null] }, { source: 'x', factors: [{ unit: 'parsec', exponent: 1 }] }, { source: 'x', factors: [{ unit: 'metre', exponent: 0 }] }]) {
    assert.equal(registry.convertExpression('1', expression, 'metre').ok, false)
  }
})

test('one unit and one that is just as large leave a number as it is', () => {
  const registry = createStandardUnitRegistry(), long = '0.12345678901234567890123'
  assert.equal(unwrap(registry.convert(long, 'metre', 'metre', { precision: 3 })).value, long)
  assert.equal(unwrap(registry.convertExpression(long, 'm', 'metre', { precision: 3 })).value, long)
  assert.equal(unwrap(registry.convertExpression(long, 'm^3', 'cubic-metre', { precision: 3 })).value, long)
  assert.equal(unwrap(registry.convert(long, 'metre', 'centimetre', { precision: 3 })).value, '12.346')
})

test('a conversion checks its precision and rounding', () => {
  const registry = createStandardUnitRegistry(), convert = (options) => registry.convert('1', 'inch', 'foot', options)
  assert.equal(unwrap(convert()).value, '0.083333333333')
  assert.equal(unwrap(convert({ precision: 4, rounding: 'toward-zero' })).value, '0.0833')
  assert.equal(unwrap(convert({ precision: 1_000 })).value.length, 1_002)
  for (const precision of [-1, 1.5, 1_001, Number.NaN, '3']) assert.equal(convert({ precision }).error?.code, 'invalid-precision')
  assert.equal(convert({ rounding: 'up' }).error?.code, 'invalid-decimal-rounding')
})

test('dimension names keep one order whatever the host default locale is', () => {
  const script = `
    import { createUnitRegistry } from ${JSON.stringify(new URL('../../.verification-dist/units.js', import.meta.url).href)}
    const registry = createUnitRegistry([{ id: 'u', symbol: 'u', dimension: { ä: 1, z: 1, a: 1, B: 1 }, scale: '1' }])
    console.log(JSON.stringify(Object.keys(registry.get('u').dimension)))
  `
  const order = (locale) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8', env: { ...process.env, LC_ALL: locale, LANG: locale, LANGUAGE: locale.split('.')[0] },
  }).trim())
  // Names order by UTF-16 code unit; Swedish collation would put `ä` after `z`, English before it.
  const expected = ['B', 'a', 'z', 'ä']
  assert.deepEqual(order('en_US.UTF-8'), expected)
  assert.deepEqual(order('sv_SE.UTF-8'), expected)
})

test('standard unit systems select compatible metric and United States display units', () => {
  const registry = createStandardUnitRegistry()
  const metric = createMetricUnitSystem(registry)
  const customary = createUSCustomaryUnitSystem(registry)
  assert.deepEqual([metric.id, customary.id], ['metric', 'us-customary'])
  assert.equal(metric.getDefaultUnit('metre'), 'metre')
  assert.deepEqual(metric.getUnits('metre'), ['millimetre', 'centimetre', 'metre', 'kilometre'])
  assert.equal(customary.getDefaultUnit('metre'), 'foot')
  assert.deepEqual(customary.getUnits('metre'), ['inch', 'foot', 'yard', 'mile'])
  assert.equal(metric.getDefaultUnit('kelvin'), 'celsius')
  assert.equal(customary.getDefaultUnit('kelvin'), 'fahrenheit')
})
