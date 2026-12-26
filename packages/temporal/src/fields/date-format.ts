import { trySnapshotJSON } from '@sectile/core/json'
import { unwrap } from '@sectile/core/result'
import { addDateDays, addDateMonths, addDateYears, compareDateValues, tryCreateDateValue, formatDateValue, parseDateValue, type DateValue } from '../values/date.js'
import type { FieldDefinition } from '../internal/field-transition.js'
import { LATIN_DIGITS, plainSpaces, readPlainly, validFieldDigits, withoutDirectionMarks, type FieldLayout, type FieldNotation } from '../internal/field-format.js'
import { fail, ok } from '../internal/foundation.js'
import type { TemporalResult } from '../error.js'

export type DateSegment = 'year' | 'month' | 'day'
export type DateFieldGranularity = 'day' | 'month' | 'year'
export interface DateFieldFormatOptions {
  readonly order: readonly [DateSegment, DateSegment, DateSegment]
  /** The text around the parts. The format has a plain space in the place of every other space. */
  readonly literals?: readonly [string, string, string, string]
  readonly digits?: readonly [string, string, string, string, string, string, string, string, string, string]
}
declare const dateFieldFormatBrand: unique symbol
export interface DateFieldFormat {
  readonly [dateFieldFormatBrand]: true
  readonly order: DateFieldFormatOptions['order']
  readonly literals: NonNullable<DateFieldFormatOptions['literals']>
  readonly digits: NonNullable<DateFieldFormatOptions['digits']>
}
interface DateFieldLayout extends FieldLayout<DateSegment> { readonly length: number }
const dateFieldLayouts = /* @__PURE__ */ new WeakMap<DateFieldFormat, DateFieldLayout>()
const formatLimits = /* @__PURE__ */ Object.freeze({ maxInputBytes: 2048, maxInputValues: 32, maxInputDepth: 3, maxStringCodeUnits: 32 })

export function createDateFieldFormat(options: DateFieldFormatOptions): DateFieldFormat {
  return unwrap(tryCreateDateFieldFormat(options))
}
export function tryCreateDateFieldFormat(options: DateFieldFormatOptions): TemporalResult<DateFieldFormat> {
  const captured = trySnapshotJSON(options, { limits: formatLimits })
  if (!captured.ok) return captured
  const data = captured.value.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return invalidDateFieldFormat()
  const input = data as Readonly<Record<string, unknown>>
  if (Object.keys(input).some(key => key !== 'order' && key !== 'literals' && key !== 'digits')) return invalidDateFieldFormat()
  const order = input['order'], literals = input['literals'] === undefined ? ['', '-', '-', ''] : input['literals'], digits = input['digits'] === undefined ? LATIN_DIGITS : input['digits']
  if (!Array.isArray(order) || order.length !== 3 || new Set(order).size !== 3 || order.some(part => part !== 'year' && part !== 'month' && part !== 'day')) return invalidDateFieldFormat()
  if (!Array.isArray(literals) || literals.length !== 4 || literals.some(text => typeof text !== 'string')) return invalidDateFieldFormat()
  if (!validFieldDigits(digits)) return invalidDateFieldFormat()
  return ok(issueDateFieldFormat({ order, literals: (literals as string[]).map(plainSpaces), digits } as unknown as DateFieldFormatParts))
}

type DateFieldFormatParts = Required<DateFieldFormatOptions>

/** Makes a format of parts that are known to be right, which a field without a format of its own does not need. */
function issueDateFieldFormat({ order, literals, digits }: DateFieldFormatParts): DateFieldFormat {
  const format = Object.freeze({ order: Object.freeze(order), literals: Object.freeze(literals), digits: Object.freeze(digits) }) as unknown as DateFieldFormat
  const starts: number[] = [], ends: number[] = []
  let offset = format.literals[0].length
  for (let index = 0; index < 3; index++) {
    starts.push(offset); offset += (format.order[index] === 'year' ? 4 : 2) * format.digits[0].length
    ends.push(offset); offset += format.literals[index + 1]!.length
  }
  dateFieldLayouts.set(format, { parts: format.order, starts, ends, length: offset })
  return format
}
function invalidDateFieldFormat(): TemporalResult<never> {
  return fail('construction', 'invalid-date-field-format', 'Date field format requires three date segments, four literals and ten distinct equal-width digit glyphs.')
}

export interface DateFieldStyle {
  /** How the date is written. Without a format it is written as in ISO 8601. */
  readonly format?: DateFieldFormat
  /** The smallest part that the field has. A month and a year are always written as in ISO 8601. */
  readonly granularity?: DateFieldGranularity
}

// A bundler keeps a definition that reads a property while the module loads, so the parts have a name.
const PARTS: readonly DateSegment[] = ['year', 'month', 'day']
const ISO_LAYOUT: FieldLayout<DateSegment> = { parts: PARTS, starts: [0, 5, 8], ends: [4, 7, 10] }
const ISO_LENGTH: Readonly<Record<DateFieldGranularity, number>> = { year: 4, month: 7, day: 10 }

export function dateFieldNotation({ format, granularity = 'day' }: DateFieldStyle): TemporalResult<FieldNotation<DateValue, DateSegment, DateFieldStyle>> {
  if (!Object.hasOwn(ISO_LENGTH, granularity)) return fail('construction', 'invalid-date-field-format', 'Date field granularity must be day, month or year.')
  if (granularity !== 'day') {
    const read = (text: string): TemporalResult<DateValue> => parseDateFieldValue(text, undefined, granularity)
    return ok({
      style: { granularity }, maximum: ISO_LENGTH[granularity], layout: () => ISO_LAYOUT, digits: () => LATIN_DIGITS,
      write: value => ok(formatDateFieldValue(value, undefined, granularity)), read, readLoosely: read,
      round: ({ year, month }) => Object.freeze({ year, month: granularity === 'year' ? 1 : month, day: 1 }),
    })
  }
  const layout = format === undefined ? ISO_LAYOUT : dateFieldLayouts.get(format)
  return layout === undefined ? invalidDateFieldFormat() : ok({
    style: format === undefined ? {} : { format }, maximum: 'length' in layout ? (layout as DateFieldLayout).length : ISO_LENGTH.day,
    layout: () => layout, digits: () => format?.digits ?? LATIN_DIGITS,
    write: value => ok(formatDateFieldValue(value, format)), read: text => parseDateFieldValue(text, format),
    readLoosely: text => parseLenientDateFieldValue(text, format),
  })
}

export const dateField: FieldDefinition<DateValue, DateSegment, DateFieldStyle> = {
  kind: 'date', parts: PARTS, notation: dateFieldNotation, compare: compareDateValues,
  normalize: ({ year, month, day }) => tryCreateDateValue(year, month, day),
  add: (value, part, amount) => (part === 'year' ? addDateYears : part === 'month' ? addDateMonths : addDateDays)(value, amount),
  smallest: () => 'day',
}

/** The format for a text that is typed without direction marks. */
export function bareDateFieldFormat(format: DateFieldFormat | undefined): DateFieldFormat | undefined {
  if (format === undefined || !dateFieldLayouts.has(format)) return format
  const [first, second, third, last] = format.literals
  const literals = [withoutDirectionMarks(first), withoutDirectionMarks(second), withoutDirectionMarks(third), withoutDirectionMarks(last)] as const
  return literals.every((literal, index) => literal === format.literals[index]) ? format : issueDateFieldFormat({ order: format.order, literals, digits: format.digits })
}
/** The layout of a format that this package has issued. */
export function dateFieldFormatLayout(format: DateFieldFormat): DateFieldLayout | undefined { return dateFieldLayouts.get(format) }

export function formatDateFieldValue(value: DateValue, format?: DateFieldFormat, granularity: DateFieldGranularity = 'day'): string {
  if (granularity !== 'day') return formatDateValue(value).slice(0, granularity === 'year' ? 4 : 7)
  if (format === undefined) return formatDateValue(value)
  if (!dateFieldLayouts.has(format)) return unwrap(invalidDateFieldFormat())
  const valid = unwrap(tryCreateDateValue(value.year, value.month, value.day))
  let text = format.literals[0]
  for (let index = 0; index < 3; index++) {
    const segment = format.order[index]!
    const digits = String(valid[segment]).padStart(segment === 'year' ? 4 : 2, '0')
    for (const digit of digits) text += format.digits[digit.charCodeAt(0) - 48]
    text += format.literals[index + 1]
  }
  return text
}
// Eight compact digits, or year-first digit groups with any separators ("2026.1.5", "2026년 1월 5일").
const lenientDatePrefix = /^(\d{4})(?:(\d{2})(\d{2})|\D+(\d{1,2})\D+(\d{1,2}))/u

/** The day a lenient date prefix names, with the text after it. */
export function leadingLenientDate(text: string): { readonly value: DateValue; readonly tail: string } | undefined {
  const match = lenientDatePrefix.exec(text)
  if (match === null) return undefined
  const date = tryCreateDateValue(Number(match[1]), Number(match[2] ?? match[4]), Number(match[3] ?? match[5]))
  return date.ok ? { value: date.value, tail: text.slice(match[0].length) } : undefined
}

/**
 * Reads date text that misses the field format: full-width forms, eight compact digits, or year-first digit
 * groups with any separators. Fields fall back to it for a committed or pasted draft that does not match.
 */
export function parseLenientDateFieldValue(text: string, format?: DateFieldFormat): TemporalResult<DateValue> {
  if (typeof text !== 'string') return parseDateFieldValue(text, format)
  const bare = bareDateFieldFormat(format), { input, result: strict } = readPlainly(text, plain => parseDateFieldValue(plain, bare))
  if (strict.ok) return strict
  const date = leadingLenientDate(input)
  return date !== undefined && !/\d/u.test(date.tail) ? ok(date.value) : strict
}

export function parseDateFieldValue(text: string, format?: DateFieldFormat, granularity: DateFieldGranularity = 'day'): TemporalResult<DateValue> {
  if (granularity !== 'day') return parseDateValue(granularity === 'year' ? `${text}-01-01` : `${text}-01`)
  if (format === undefined) return parseDateValue(text)
  const layout = dateFieldLayouts.get(format); if (layout === undefined) return invalidDateFieldFormat()
  if (typeof text !== 'string') return fail('construction', 'invalid-date-text', 'Date text must be a string.')
  if (text.length !== layout.length) return fail('transition-rejection', 'invalid-date-format', 'Date text must match its field format.')
  text = plainSpaces(text)
  const values = { year: 0, month: 0, day: 0 }
  let offset = 0
  for (let index = 0; index < 3; index++) {
    const literal = format.literals[index]!
    if (!text.startsWith(literal, offset)) return fail('transition-rejection', 'invalid-date-format', 'Date text must match its field format.')
    offset += literal.length
    let value = 0
    for (; offset < layout.ends[index]!; offset += format.digits[0].length) {
      const digit = format.digits.indexOf(text.slice(offset, offset + format.digits[0].length))
      if (digit < 0) return fail('transition-rejection', 'invalid-date-format', 'Date text must use its field digit glyphs.')
      value = value * 10 + digit
    }
    values[format.order[index]!] = value
  }
  if (text.slice(offset) !== format.literals[3]) return fail('transition-rejection', 'invalid-date-format', 'Date text must match its field format.')
  return tryCreateDateValue(values.year, values.month, values.day)
}
