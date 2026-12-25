import { unwrap } from './result.js'
import type { Result } from './shared.js'
import {
  decimalToString,
  divideDecimal,
  normalizePrecision,
  parseDecimal,
  pow10,
  reduceFraction,
  type DecimalRounding,
  type ExactDecimal,
} from './internal/kernel/decimal.js'
import { fail, ok } from './internal/kernel/foundation.js'

export type { DecimalRounding } from './internal/kernel/decimal.js'

export type UnitID = string
export type Dimension = Readonly<Record<string, number>>

export interface UnitRatio {
  readonly numerator: string
  readonly denominator: string
}

export type UnitScalar = string | UnitRatio

/** A unit. Its ID, its symbol and its aliases are its names, and no other unit of the registry has one of them. */
export interface UnitDefinition {
  readonly id: UnitID
  readonly symbol: string
  readonly aliases?: readonly string[]
  readonly dimension: Dimension
  readonly scale: UnitScalar
  readonly offset?: UnitScalar
}

export interface UnitExpressionFactor {
  readonly unit: UnitID
  readonly exponent: number
}

export interface UnitExpression {
  readonly source: string
  readonly dimension: Dimension
  readonly scale: UnitScalar
  readonly offset?: UnitScalar
  /** The unit that the expression names, or the first one of its size when it is made of several. */
  readonly resolvedUnit: UnitID | null
  readonly factors: readonly UnitExpressionFactor[]
}

export interface UnitConversionOptions {
  /**
   * How many decimals a number keeps that does not come out, 12 by default and 1,000 at most. Between two units of one
   * size the number stays as it is.
   */
  readonly precision?: number
  readonly rounding?: DecimalRounding
}

export interface UnitConversion {
  readonly value: string
  readonly from: UnitID
  readonly to: UnitID
}

export interface UnitExpressionConversion {
  readonly value: string
  readonly from: UnitExpression
  readonly to: UnitID
}

export interface UnitRegistry {
  readonly units: readonly UnitDefinition[]
  get(id: UnitID): UnitDefinition | null
  compatible(left: UnitID, right: UnitID): boolean
  /** Reads a name of a unit, or units with whole exponents that are multiplied and divided. */
  parse(expression: string): Result<UnitExpression>
  /**
   * Where a unit can start that reaches the end of a text, the shortest one first, such as 4 and 3 in `150cm` for `m`
   * and `cm`. It reads the text once.
   */
  findSuffixes(text: string): readonly number[]
  convert(value: string, from: UnitID, to: UnitID, options?: UnitConversionOptions): Result<UnitConversion>
  convertExpression(
    value: string,
    from: string | UnitExpression,
    to: UnitID,
    options?: UnitConversionOptions,
  ): Result<UnitExpressionConversion>
}

export interface UnitSystemPreferenceDefinition {
  readonly referenceUnit: UnitID
  readonly defaultUnit: UnitID
  readonly units: readonly UnitID[]
}

export interface UnitSystemDefinition {
  readonly id: string
  readonly preferences: readonly UnitSystemPreferenceDefinition[]
}

export interface UnitSystemProfile {
  readonly id: string
  getDefaultUnit(canonicalUnit: UnitID): UnitID | null
  getUnits(canonicalUnit: UnitID): readonly UnitID[]
}

interface Fraction { readonly numerator: bigint; readonly denominator: bigint }

/** What a number of a unit amounts to. */
interface Measure {
  readonly dimensionKey: string
  readonly scale: Fraction
  readonly offset: Fraction
}

interface NormalizedUnit extends Measure { readonly definition: UnitDefinition }

interface MeasuredExpression extends Measure { readonly expression: UnitExpression }

const MAX_EXPRESSION_CODE_UNITS = 1_024
const MAX_EXPRESSION_FACTORS = 32
const MAX_EXPONENT = 16

export function createUnitRegistry(definitions: readonly UnitDefinition[]): UnitRegistry {
  return unwrap(tryCreateUnitRegistry(definitions))
}

export function tryCreateUnitRegistry(definitions: readonly UnitDefinition[]): Result<UnitRegistry> {
  if (!Array.isArray(definitions) || definitions.length === 0) {
    return fail('construction', 'empty-unit-registry', 'Unit registry requires at least one definition.')
  }
  const units = new Map<UnitID, NormalizedUnit>()
  for (const definition of definitions) {
    const normalized = normalizeUnitDefinition(definition)
    if (!normalized.ok) return normalized
    if (units.has(normalized.value.definition.id)) {
      return fail('construction', 'duplicate-unit-id', 'Unit IDs must be unique.', { id: normalized.value.definition.id })
    }
    units.set(normalized.value.definition.id, normalized.value)
  }
  const publicUnits = Object.freeze([...units.values()].map(({ definition }) => definition))
  const named = indexUnitNames(publicUnits)
  if (!named.ok) return named
  const names = named.value
  const measure = (from: string | UnitExpression): Result<MeasuredExpression> =>
    typeof from === 'string' ? parseUnitExpression(units, names, from) : normalizeUnitExpression(units, from)
  const registry: UnitRegistry = Object.freeze({
    units: publicUnits,
    get(id: UnitID): UnitDefinition | null {
      return units.get(id)?.definition ?? null
    },
    compatible(left: UnitID, right: UnitID): boolean {
      const a = units.get(left)
      const b = units.get(right)
      return a !== undefined && b !== undefined && a.dimensionKey === b.dimensionKey
    },
    parse(expression: string): Result<UnitExpression> {
      const measured = parseUnitExpression(units, names, expression)
      return measured.ok ? ok(measured.value.expression) : measured
    },
    findSuffixes(text: string): readonly number[] {
      return typeof text === 'string' ? findUnitSuffixes(names, text) : Object.freeze([])
    },
    convert(value: string, from: UnitID, to: UnitID, options: UnitConversionOptions = {}): Result<UnitConversion> {
      const source = units.get(from), target = units.get(to)
      if (source === undefined || target === undefined) {
        return fail('transition-rejection', 'unknown-unit', 'Unit conversion requires registered source and target units.', { from, to })
      }
      const converted = convertNumber(value, source, target, options)
      return converted.ok ? ok(Object.freeze({ value: converted.value, from, to })) : converted
    },
    convertExpression(
      value: string,
      from: string | UnitExpression,
      to: UnitID,
      options: UnitConversionOptions = {},
    ): Result<UnitExpressionConversion> {
      const source = measure(from), target = units.get(to)
      if (!source.ok) return source
      if (target === undefined) return fail('transition-rejection', 'unknown-unit', 'Unit conversion requires a registered target unit.', { to })
      const converted = convertNumber(value, source.value, target, options)
      return converted.ok ? ok(Object.freeze({ value: converted.value, from: source.value.expression, to })) : converted
    },
  })
  return ok(registry)
}

/** The number that stands for the same amount in another unit. */
function convertNumber(value: string, from: Measure, to: Measure, options: UnitConversionOptions): Result<string> {
  if (from.dimensionKey !== to.dimensionKey) {
    return fail('transition-rejection', 'incompatible-unit-dimensions', 'Unit conversion requires matching dimensions.', { from: from.dimensionKey, to: to.dimensionKey })
  }
  const parsed = typeof value === 'string' ? parseDecimal(value) : null
  if (parsed === null) {
    return fail('transition-rejection', 'invalid-unit-value', 'Unit conversion value must be finite decimal text.', { value })
  }
  const kept = normalizePrecision(options)
  if (!kept.ok) return kept
  if (sameFraction(from.scale, to.scale) && sameFraction(from.offset, to.offset)) return ok(decimalToString(parsed))
  const amount = addFractions(multiplyFractions(decimalFraction(parsed), from.scale), from.offset)
  const { numerator, denominator } = divideFractions(subtractFractions(amount, to.offset), to.scale)
  const { precision, rounding } = kept.value
  return ok(decimalToString(divideDecimal(
    { coefficient: numerator, scale: 0 }, { coefficient: denominator, scale: 0 }, precision, rounding,
  ) as ExactDecimal))
}

export function createUnitSystemProfile(
  registry: UnitRegistry,
  definition: UnitSystemDefinition,
): UnitSystemProfile {
  return unwrap(tryCreateUnitSystemProfile(registry, definition))
}

export function tryCreateUnitSystemProfile(
  registry: UnitRegistry,
  definition: UnitSystemDefinition,
): Result<UnitSystemProfile> {
  if (typeof registry !== 'object' || registry === null || typeof registry.compatible !== 'function') {
    return fail('construction', 'invalid-unit-registry', 'Unit system profile requires a unit registry.')
  }
  if (typeof definition !== 'object' || definition === null || typeof definition.id !== 'string' || definition.id.length === 0
    || !Array.isArray(definition.preferences)) {
    return fail('construction', 'invalid-unit-system', 'Unit system definition requires an ID and preferences.')
  }
  const preferences = new Map<UnitID, { readonly defaultUnit: UnitID; readonly units: readonly UnitID[] }>()
  for (const preference of definition.preferences) {
    if (registry.get(preference.referenceUnit) === null || registry.get(preference.defaultUnit) === null
      || !Array.isArray(preference.units) || preference.units.length === 0) {
      return fail('construction', 'invalid-unit-system-preference', 'Unit system preference requires registered reference, default, and display units.')
    }
    const displayUnits: readonly UnitID[] = Object.freeze([...new Set<UnitID>(preference.units)])
    if (!displayUnits.includes(preference.defaultUnit)
      || displayUnits.some((unit) => registry.get(unit) === null || !registry.compatible(preference.referenceUnit, unit))) {
      return fail('construction', 'incompatible-unit-system-preference', 'Unit system preference units must share one dimension and include the default unit.', { referenceUnit: preference.referenceUnit })
    }
    for (const unit of registry.units) {
      if (!registry.compatible(preference.referenceUnit, unit.id)) continue
      if (preferences.has(unit.id)) {
        return fail('construction', 'duplicate-unit-system-dimension', 'Unit system may declare each dimension only once.', { referenceUnit: preference.referenceUnit })
      }
      preferences.set(unit.id, Object.freeze({ defaultUnit: preference.defaultUnit, units: displayUnits }))
    }
  }
  return ok(Object.freeze({
    id: definition.id,
    getDefaultUnit(canonicalUnit: UnitID): UnitID | null {
      return preferences.get(canonicalUnit)?.defaultUnit ?? null
    },
    getUnits(canonicalUnit: UnitID): readonly UnitID[] {
      return preferences.get(canonicalUnit)?.units ?? Object.freeze([])
    },
  }))
}

interface UnitName { readonly text: string; readonly unit: UnitID }

interface UnitNames {
  readonly all: ReadonlyMap<string, UnitID>
  readonly longest: number
  /** The names that can be a factor, by their first character and the longest one first. */
  readonly factors: ReadonlyMap<string, readonly UnitName[]>
}

function indexUnitNames(units: readonly UnitDefinition[]): Result<UnitNames> {
  const all = new Map<string, UnitID>()
  let longest = 0
  for (const { id, symbol, aliases = [] } of units) {
    for (const name of [id, symbol, ...aliases]) {
      const other = all.get(name)
      if (other !== undefined && other !== id) {
        return fail('construction', 'ambiguous-unit-token', 'A name must belong to one unit.', { token: name, units: [other, id] })
      }
      all.set(name, id)
      longest = Math.max(longest, name.length)
    }
  }
  const factors = new Map<string, UnitName[]>()
  // A name with an operator or an exponent in it, such as `m/s²`, can only be read as a whole.
  for (const [text, unit] of [...all].sort(([left], [right]) => right.length - left.length)) {
    if (UNIT_OPERATOR.test(text)) continue
    const first = text.charAt(0), names = factors.get(first)
    if (names === undefined) factors.set(first, [{ text, unit }])
    else names.push({ text, unit })
  }
  return ok({ all, factors, longest })
}

const UNIT_OPERATOR = /[*/·^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/u
/** What can follow the name of a factor. */
const UNIT_BOUNDARY = /[\s*/·^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/u

interface UnitFactor extends UnitExpressionFactor {
  /** Where the factor after it starts, or the length of the text when it is the last one. */
  readonly next: number
  readonly divides: boolean
}

/** Reads the factor at a place of a text, and what connects it with the one after it. */
function readUnitFactor({ factors }: UnitNames, text: string, start: number): Result<UnitFactor> {
  const name = factors.get(text.charAt(start))?.find((candidate) => {
    const end = start + candidate.text.length
    return text.startsWith(candidate.text, start) && (end === text.length || UNIT_BOUNDARY.test(text.charAt(end)))
  })
  if (name === undefined) {
    return fail('transition-rejection', 'unknown-unit-token', 'Unit expression contains a name that no unit has.', { expression: text, position: start })
  }
  const exponent = readUnitExponent(text, start + name.text.length)
  if (!exponent.ok) return exponent
  const end = skipSpaces(text, exponent.value.end)
  const separator = text.charAt(end), separated = separator === '/' || separator === '*' || separator === '·'
  const next = separated ? skipSpaces(text, end + 1) : end
  return end === text.length || next < text.length && (separated || end > exponent.value.end)
    ? ok({ unit: name.unit, exponent: exponent.value.exponent, next, divides: separator === '/' })
    : fail('transition-rejection', 'invalid-unit-expression', 'Units must be separated by a space, a multiplication or a division.', { expression: text, position: end })
}

function findUnitSuffixes(names: UnitNames, source: string): readonly number[] {
  const text = source.trimEnd(), starts: number[] = []
  const reaching = new Set<number>([text.length])
  for (let start = text.length - 1; start >= 0; start -= 1) {
    const factor = readUnitFactor(names, text, start)
    if (factor.ok && reaching.has(factor.value.next)) reaching.add(start)
    if (reaching.has(start) || text.length - start <= names.longest && names.all.has(text.slice(start))) starts.push(start)
  }
  return Object.freeze(starts)
}

function parseUnitExpression(
  units: ReadonlyMap<UnitID, NormalizedUnit>,
  names: UnitNames,
  source: string,
): Result<MeasuredExpression> {
  const text = typeof source === 'string' ? source.trim() : ''
  if (text === '') return fail('transition-rejection', 'empty-unit-expression', 'Unit expression must not be empty.')
  if (text.length > MAX_EXPRESSION_CODE_UNITS) {
    return fail('resource-rejection', 'unit-expression-ceiling-exceeded', 'Unit expression is too long.', { codeUnits: text.length, maxCodeUnits: MAX_EXPRESSION_CODE_UNITS })
  }
  const named = names.all.get(text)
  if (named !== undefined) return measureUnitExpression(units, text, [{ unit: named, exponent: 1 }])
  const factors: UnitExpressionFactor[] = []
  for (let position = 0, sign = 1; position < text.length;) {
    const factor = readUnitFactor(names, text, position)
    if (!factor.ok) return factor
    const { unit, exponent, next, divides } = factor.value
    factors.push({ unit, exponent: exponent * sign })
    position = next
    sign = divides ? -1 : 1
  }
  return measureUnitExpression(units, text, factors)
}

function measureUnitExpression(
  units: ReadonlyMap<UnitID, NormalizedUnit>,
  source: string,
  factors: readonly UnitExpressionFactor[],
): Result<MeasuredExpression> {
  if (factors.length > MAX_EXPRESSION_FACTORS) {
    return fail('resource-rejection', 'unit-expression-ceiling-exceeded', 'Unit expression has too many factors.', { factors: factors.length, maxFactors: MAX_EXPRESSION_FACTORS })
  }
  const dimensions = new Map<string, number>()
  let scale = normalizeFraction(1n, 1n)
  let offset = normalizeFraction(0n, 1n)
  for (const factor of factors) {
    const unit = units.get(factor.unit)
    if (unit === undefined) return fail('transition-rejection', 'unknown-unit', 'Unit expression references an unregistered unit.', { unit: factor.unit })
    if (unit.offset.numerator !== 0n) {
      if (factors.length !== 1 || factor.exponent !== 1) {
        return fail('transition-rejection', 'affine-unit-in-compound-expression', 'Offset units may only appear as a single unit with exponent one.', { unit: factor.unit })
      }
      offset = unit.offset
    }
    for (const [name, exponent] of Object.entries(unit.definition.dimension)) {
      dimensions.set(name, (dimensions.get(name) ?? 0) + exponent * factor.exponent)
    }
    scale = multiplyFractions(scale, powerFraction(unit.scale, factor.exponent))
  }
  const dimension = normalizeDimension(Object.fromEntries(dimensions))
  if (!dimension.ok) return dimension
  const [first] = factors, named = factors.length === 1 && first?.exponent === 1 ? first.unit : undefined
  const resolvedUnit = named ?? [...units.values()].find((unit) => unit.dimensionKey === dimension.value.key
    && sameFraction(unit.scale, scale) && sameFraction(unit.offset, offset))?.definition.id ?? null
  return ok({
    dimensionKey: dimension.value.key,
    scale,
    offset,
    expression: Object.freeze({
      source,
      dimension: dimension.value.dimension,
      scale: scalarFromFraction(scale),
      ...(offset.numerator === 0n ? {} : { offset: scalarFromFraction(offset) }),
      resolvedUnit,
      factors: Object.freeze(factors.map(({ unit, exponent }) => Object.freeze({ unit, exponent }))),
    }),
  })
}

function normalizeUnitExpression(
  units: ReadonlyMap<UnitID, NormalizedUnit>,
  expression: UnitExpression,
): Result<MeasuredExpression> {
  if (typeof expression !== 'object' || expression === null || typeof expression.source !== 'string'
    || !Array.isArray(expression.factors)) {
    return fail('transition-rejection', 'invalid-unit-expression', 'Parsed unit expression must contain source text and factors.')
  }
  for (const factor of expression.factors) {
    if (typeof factor !== 'object' || factor === null || typeof factor.unit !== 'string'
      || !Number.isSafeInteger(factor.exponent) || factor.exponent === 0 || Math.abs(factor.exponent) > MAX_EXPONENT) {
      return fail('transition-rejection', 'invalid-unit-expression-factor', 'Unit expression factors require a registered unit and a bounded non-zero exponent.')
    }
  }
  return measureUnitExpression(units, expression.source, expression.factors)
}

/** The exponent after a name, which is one where the text gives none. */
function readUnitExponent(text: string, start: number): Result<{ readonly exponent: number; readonly end: number }> {
  const caret = text.charAt(start) === '^', from = caret ? start + 1 : start
  let digits = '', end = from
  for (; end < text.length; end += 1) {
    const character = text.charAt(end), digit = caret ? /[-+\d]/u.test(character) ? character : undefined : SUPERSCRIPTS[character]
    if (digit === undefined) break
    digits += digit
  }
  if (!caret && digits === '') return ok({ exponent: 1, end })
  if (!/^[-+]?\d+$/u.test(digits)) {
    return fail('transition-rejection', 'invalid-unit-exponent', 'Unit exponent must be a whole number.', { expression: text, position: start })
  }
  const exponent = Number(digits)
  return exponent === 0 || Math.abs(exponent) > MAX_EXPONENT
    ? fail('transition-rejection', 'unit-exponent-out-of-range', `Unit exponents must be non-zero integers from -${MAX_EXPONENT} through ${MAX_EXPONENT}.`, { exponent })
    : ok({ exponent, end })
}

const SUPERSCRIPTS: Readonly<Record<string, string>> = Object.freeze({
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5',
  '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-',
})

function skipSpaces(value: string, position: number): number {
  while (position < value.length && /\s/u.test(value[position] ?? '')) position += 1
  return position
}

/** A power of a scale, which is positive and reduced. So are its powers. */
function powerFraction({ numerator, denominator }: Fraction, exponent: number): Fraction {
  const power = BigInt(Math.abs(exponent)), above = numerator ** power, below = denominator ** power
  return exponent < 0 ? { numerator: below, denominator: above } : { numerator: above, denominator: below }
}

function sameFraction(left: Fraction, right: Fraction): boolean {
  return left.numerator === right.numerator && left.denominator === right.denominator
}

function normalizeUnitDefinition(definition: UnitDefinition): Result<NormalizedUnit> {
  if (typeof definition !== 'object' || definition === null) {
    return fail('construction', 'invalid-unit-definition', 'Unit definition must be an object.')
  }
  if (typeof definition.id !== 'string' || definition.id.length === 0) {
    return fail('construction', 'invalid-unit-id', 'Unit ID must be non-empty text.')
  }
  if (typeof definition.symbol !== 'string' || definition.symbol.length === 0) {
    return fail('construction', 'invalid-unit-symbol', 'Unit symbol must be non-empty text.', { id: definition.id })
  }
  if (definition.aliases !== undefined && (!Array.isArray(definition.aliases)
    || definition.aliases.some((alias) => typeof alias !== 'string' || alias.length === 0))) {
    return fail('construction', 'invalid-unit-aliases', 'Unit aliases must be non-empty text.', { id: definition.id })
  }
  const aliases = Object.freeze([...new Set(definition.aliases ?? [])])
  const dimension = normalizeDimension(definition.dimension)
  if (!dimension.ok) return dimension
  const scale = parseScalar(definition.scale, 'scale', definition.id)
  if (!scale.ok) return scale
  if (scale.value.numerator <= 0n) {
    return fail('construction', 'invalid-unit-scale', 'Unit scale must be a positive finite decimal.', { id: definition.id, scale: definition.scale })
  }
  const offset = parseScalar(definition.offset ?? '0', 'offset', definition.id)
  if (!offset.ok) return offset
  const normalizedDefinition: UnitDefinition = Object.freeze({
    id: definition.id,
    symbol: definition.symbol,
    ...(aliases.length === 0 ? {} : { aliases }),
    dimension: dimension.value.dimension,
    scale: scalarFromFraction(scale.value),
    ...(offset.value.numerator === 0n ? {} : { offset: scalarFromFraction(offset.value) }),
  })
  return ok(Object.freeze({
    definition: normalizedDefinition,
    dimensionKey: dimension.value.key,
    scale: scale.value,
    offset: offset.value,
  }))
}

function parseScalar(value: UnitScalar, name: 'scale' | 'offset', id: UnitID): Result<Fraction> {
  if (typeof value === 'string') {
    const parsed = parseDecimal(value)
    return parsed === null
      ? fail('construction', `invalid-unit-${name}`, `Unit ${name} must be finite decimal text or an exact ratio.`, { id, value })
      : ok(decimalFraction(parsed))
  }
  if (typeof value !== 'object' || value === null) {
    return fail('construction', `invalid-unit-${name}`, `Unit ${name} must be finite decimal text or an exact ratio.`, { id })
  }
  const numerator = parseDecimal(value.numerator)
  const denominator = parseDecimal(value.denominator)
  if (numerator === null || denominator === null || denominator.coefficient === 0n) {
    return fail('construction', `invalid-unit-${name}`, `Unit ${name} ratio requires finite decimal numerator and non-zero denominator.`, { id })
  }
  return ok(divideFractions(decimalFraction(numerator), decimalFraction(denominator)))
}

function decimalFraction(value: ExactDecimal): Fraction {
  return normalizeFraction(value.coefficient, pow10(value.scale))
}

function scalarFromFraction(value: Fraction): UnitScalar {
  return value.denominator === 1n
    ? value.numerator.toString()
    : Object.freeze({ numerator: value.numerator.toString(), denominator: value.denominator.toString() })
}

function addFractions(left: Fraction, right: Fraction): Fraction {
  return normalizeFraction(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  )
}

function subtractFractions(left: Fraction, right: Fraction): Fraction {
  return normalizeFraction(
    left.numerator * right.denominator - right.numerator * left.denominator,
    left.denominator * right.denominator,
  )
}

function multiplyFractions(left: Fraction, right: Fraction): Fraction {
  return normalizeFraction(left.numerator * right.numerator, left.denominator * right.denominator)
}

function divideFractions(left: Fraction, right: Fraction): Fraction {
  return normalizeFraction(left.numerator * right.denominator, left.denominator * right.numerator)
}

function normalizeFraction(numerator: bigint, denominator: bigint): Fraction {
  const [nextNumerator, nextDenominator] = reduceFraction(numerator, denominator)
  return Object.freeze({ numerator: nextNumerator, denominator: nextDenominator })
}

function normalizeDimension(dimension: Dimension): Result<{ readonly dimension: Dimension; readonly key: string }> {
  if (typeof dimension !== 'object' || dimension === null || Array.isArray(dimension)) {
    return fail('construction', 'invalid-unit-dimension', 'Unit dimension must be an exponent record.')
  }
  const entries: Array<readonly [string, number]> = []
  for (const [name, exponent] of Object.entries(dimension)) {
    if (name.length === 0 || !Number.isSafeInteger(exponent)) {
      return fail('construction', 'invalid-dimension-exponent', 'Dimension names must be non-empty and exponents must be safe integers.', { name, exponent })
    }
    if (exponent !== 0) entries.push([name, exponent])
  }
  // UTF-16 code unit order: the key and the key order of `dimension` stay the same on every host.
  entries.sort(([left], [right]) => left < right ? -1 : 1)
  const normalized = Object.freeze(Object.fromEntries(entries))
  return ok(Object.freeze({
    dimension: normalized,
    key: entries.map(([name, exponent]) => `${name}:${exponent}`).join('|'),
  }))
}

const LENGTH = Object.freeze({ length: 1 })
const AREA = Object.freeze({ length: 2 })
const VOLUME = Object.freeze({ length: 3 })
const MASS = Object.freeze({ mass: 1 })
const TIME = Object.freeze({ time: 1 })
const TEMPERATURE = Object.freeze({ temperature: 1 })
const SPEED = Object.freeze({ length: 1, time: -1 })
const ACCELERATION = Object.freeze({ length: 1, time: -2 })
const INFORMATION = Object.freeze({ information: 1 })

export const standardUnitDefinitions: readonly UnitDefinition[] = Object.freeze([
  unit('millimetre', 'mm', LENGTH, '0.001', ['millimeter']),
  unit('centimetre', 'cm', LENGTH, '0.01', ['centimeter']),
  unit('metre', 'm', LENGTH, '1', ['meter']),
  unit('kilometre', 'km', LENGTH, '1000', ['kilometer']),
  unit('inch', 'in', LENGTH, '0.0254'),
  unit('foot', 'ft', LENGTH, '0.3048', ['feet']),
  unit('yard', 'yd', LENGTH, '0.9144'),
  unit('mile', 'mi', LENGTH, '1609.344'),

  unit('square-metre', 'm²', AREA, '1', ['square-meter']),
  unit('hectare', 'ha', AREA, '10000'),
  unit('square-foot', 'ft²', AREA, '0.09290304'),
  unit('acre', 'acre', AREA, '4046.8564224'),

  unit('millilitre', 'mL', VOLUME, '0.000001', ['ml', 'milliliter']),
  unit('litre', 'L', VOLUME, '0.001', ['l', 'liter']),
  unit('cubic-metre', 'm³', VOLUME, '1', ['cubic-meter']),
  // The fluid ounce, the cup and the gallon of the United States. Those of the United Kingdom are other amounts.
  unit('fluid-ounce', 'fl oz', VOLUME, '0.0000295735295625', ['floz', 'fl-oz']),
  unit('cup', 'cup', VOLUME, '0.0002365882365'),
  unit('gallon', 'gal', VOLUME, '0.003785411784'),

  unit('milligram', 'mg', MASS, '0.000001'),
  unit('gram', 'g', MASS, '0.001'),
  unit('kilogram', 'kg', MASS, '1'),
  unit('ounce', 'oz', MASS, '0.028349523125'),
  unit('pound', 'lb', MASS, '0.45359237'),

  unit('millisecond', 'ms', TIME, '0.001'),
  unit('second', 's', TIME, '1', ['sec']),
  unit('minute', 'min', TIME, '60'),
  unit('hour', 'h', TIME, '3600', ['hr']),

  unit('kelvin', 'K', TEMPERATURE, '1'),
  affineUnit('celsius', '°C', TEMPERATURE, '1', '273.15', ['degC']),
  affineUnit('fahrenheit', '°F', TEMPERATURE, ratio('5', '9'), ratio('45967', '180'), ['degF']),

  unit('metre-per-second', 'm/s', SPEED, '1', ['meter-per-second']),
  unit('kilometre-per-hour', 'km/h', SPEED, ratio('5', '18'), ['kph']),
  unit('foot-per-second', 'ft/s', SPEED, '0.3048', ['fps']),
  unit('mile-per-hour', 'mph', SPEED, '0.44704'),

  unit('metre-per-second-squared', 'm/s²', ACCELERATION, '1', ['meter-per-second-squared']),
  unit('foot-per-second-squared', 'ft/s²', ACCELERATION, '0.3048'),

  unit('bit', 'bit', INFORMATION, '0.125'),
  unit('byte', 'B', INFORMATION, '1'),
  unit('kilobyte', 'kB', INFORMATION, '1000'),
  unit('megabyte', 'MB', INFORMATION, '1000000'),
  unit('kibibyte', 'KiB', INFORMATION, '1024'),
  unit('mebibyte', 'MiB', INFORMATION, '1048576'),
])

export function createStandardUnitRegistry(): UnitRegistry {
  return unwrap(tryCreateStandardUnitRegistry())
}

export function tryCreateStandardUnitRegistry(): Result<UnitRegistry> {
  return tryCreateUnitRegistry(standardUnitDefinitions)
}

export function createMetricUnitSystem(registry: UnitRegistry): UnitSystemProfile {
  return unwrap(tryCreateMetricUnitSystem(registry))
}

export function tryCreateMetricUnitSystem(registry: UnitRegistry): Result<UnitSystemProfile> {
  return tryCreateUnitSystemProfile(registry, {
    id: 'metric',
    preferences: [
      preference('metre', 'metre', ['millimetre', 'centimetre', 'metre', 'kilometre']),
      preference('square-metre', 'square-metre', ['square-metre', 'hectare']),
      preference('cubic-metre', 'litre', ['millilitre', 'litre', 'cubic-metre']),
      preference('kilogram', 'kilogram', ['milligram', 'gram', 'kilogram']),
      preference('second', 'second', ['millisecond', 'second', 'minute', 'hour']),
      preference('kelvin', 'celsius', ['celsius', 'kelvin']),
      preference('metre-per-second', 'kilometre-per-hour', ['metre-per-second', 'kilometre-per-hour']),
      preference('metre-per-second-squared', 'metre-per-second-squared', ['metre-per-second-squared']),
      preference('byte', 'byte', ['bit', 'byte', 'kilobyte', 'megabyte', 'kibibyte', 'mebibyte']),
    ],
  })
}

/** The units of daily life in the United States. */
export function createUSCustomaryUnitSystem(registry: UnitRegistry): UnitSystemProfile {
  return unwrap(tryCreateUSCustomaryUnitSystem(registry))
}

export function tryCreateUSCustomaryUnitSystem(registry: UnitRegistry): Result<UnitSystemProfile> {
  return tryCreateUnitSystemProfile(registry, {
    id: 'us-customary',
    preferences: [
      preference('metre', 'foot', ['inch', 'foot', 'yard', 'mile']),
      preference('square-metre', 'square-foot', ['square-foot', 'acre']),
      preference('cubic-metre', 'gallon', ['fluid-ounce', 'cup', 'gallon']),
      preference('kilogram', 'pound', ['ounce', 'pound']),
      preference('second', 'second', ['millisecond', 'second', 'minute', 'hour']),
      preference('kelvin', 'fahrenheit', ['fahrenheit', 'kelvin']),
      preference('metre-per-second', 'mile-per-hour', ['foot-per-second', 'mile-per-hour']),
      preference('metre-per-second-squared', 'foot-per-second-squared', ['foot-per-second-squared']),
      preference('byte', 'byte', ['bit', 'byte', 'kilobyte', 'megabyte', 'kibibyte', 'mebibyte']),
    ],
  })
}

function unit(
  id: UnitID,
  symbol: string,
  dimension: Dimension,
  scale: UnitScalar,
  aliases: readonly string[] = [],
): UnitDefinition {
  return Object.freeze({ id, symbol, dimension, scale, ...(aliases.length === 0 ? {} : { aliases: Object.freeze([...aliases]) }) })
}

function affineUnit(
  id: UnitID,
  symbol: string,
  dimension: Dimension,
  scale: UnitScalar,
  offset: UnitScalar,
  aliases: readonly string[] = [],
): UnitDefinition {
  return Object.freeze({ ...unit(id, symbol, dimension, scale, aliases), offset })
}

function preference(
  referenceUnit: UnitID,
  defaultUnit: UnitID,
  units: readonly UnitID[],
): UnitSystemPreferenceDefinition {
  return Object.freeze({ referenceUnit, defaultUnit, units: Object.freeze([...units]) })
}

function ratio(numerator: string, denominator: string): UnitRatio {
  return Object.freeze({ numerator, denominator })
}
