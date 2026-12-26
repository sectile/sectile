import { trySnapshotJSON } from '@sectile/core/json'
import { unwrap } from '@sectile/core/result'
import { addTimeMilliseconds, compareTimeValues, tryCreateTimeValue, formatTimeValue, parseTimeValue, type TimeValue } from '../values/time.js'
import type { FieldDefinition } from '../internal/field-transition.js'
import { LATIN_DIGITS, plainSpaces, readPlainly, validFieldDigits, withoutDirectionMarks, type FieldDigits, type FieldLayout, type FieldNotation } from '../internal/field-format.js'
import { fail, ok } from '../internal/foundation.js'
import type { TemporalResult } from '../error.js'

export type TimeFieldPrecision = 'minute' | 'second' | 'millisecond'
export type TimeFieldHourCycle = 'h11' | 'h12' | 'h23' | 'h24'
export type TimeFieldFormatPart = 'hour' | 'minute' | 'second' | 'millisecond' | 'dayPeriod'
export interface TimeFieldFormatOptions {
  readonly precision: TimeFieldPrecision
  readonly hourCycle?: TimeFieldHourCycle
  readonly order?: readonly TimeFieldFormatPart[]
  /** The text around the parts. The format has a plain space in the place of every other space. */
  readonly literals?: readonly string[]
  readonly digits?: FieldDigits
  /** The texts for before and after noon, with plain spaces as well. */
  readonly dayPeriods?: readonly [string, string]
}
declare const timeFieldFormatBrand: unique symbol
export interface TimeFieldFormat {
  readonly [timeFieldFormatBrand]: true
  readonly precision: TimeFieldPrecision; readonly hourCycle: TimeFieldHourCycle
  readonly order: readonly TimeFieldFormatPart[]; readonly literals: readonly string[]
  readonly digits: FieldDigits; readonly dayPeriods?: readonly [string, string]
}
interface Layout extends FieldLayout<TimeFieldFormatPart> { readonly length: number }
/** One layout for a day of 24 hours, or one before and one after noon. */
const layouts = /* @__PURE__ */ new WeakMap<TimeFieldFormat, readonly Layout[]>()
const limits = /* @__PURE__ */ Object.freeze({ maxInputBytes: 4096, maxInputValues: 48, maxInputDepth: 3, maxStringCodeUnits: 32 })
const invalid = (): TemporalResult<never> => fail('construction', 'invalid-time-field-format', 'Time field format requires exact precision, cycle, parts, literals and digit glyphs.')
const mismatch = (): TemporalResult<never> => fail('transition-rejection', 'invalid-time-format', 'Time text must match its admitted field format.')
export function createTimeFieldFormat(options: TimeFieldFormatOptions): TimeFieldFormat { return unwrap(tryCreateTimeFieldFormat(options)) }
export function tryCreateTimeFieldFormat(options: TimeFieldFormatOptions): TemporalResult<TimeFieldFormat> {
  const captured = trySnapshotJSON(options, { limits }); if (!captured.ok) return captured
  const data = captured.value.data; if (!data || typeof data !== 'object' || Array.isArray(data)) return invalid()
  const input = data as Readonly<Record<string, unknown>>
  if (Object.keys(input).some(key => !['precision', 'hourCycle', 'order', 'literals', 'digits', 'dayPeriods'].includes(key))) return invalid()
  const precision = input['precision'], cycle = input['hourCycle'] === undefined ? 'h23' : input['hourCycle']
  if (precision !== 'minute' && precision !== 'second' && precision !== 'millisecond') return invalid()
  if (cycle !== 'h11' && cycle !== 'h12' && cycle !== 'h23' && cycle !== 'h24') return invalid()
  const half = cycle === 'h11' || cycle === 'h12'
  const parts: TimeFieldFormatPart[] = ['hour', 'minute']
  if (precision !== 'minute') parts.push('second'); if (precision === 'millisecond') parts.push('millisecond'); if (half) parts.push('dayPeriod')
  const order = input['order'] === undefined ? parts : input['order']
  if (!Array.isArray(order) || order.length !== parts.length || new Set(order).size !== parts.length || order.some(part => !parts.includes(part as TimeFieldFormatPart))) return invalid()
  const literals = plainTexts(input['literals'] === undefined ? [...order.map((part, index) => index === 0 ? '' : part === 'dayPeriod' ? ' ' : part === 'millisecond' ? '.' : ':'), ''] : input['literals'])
  const digits = input['digits'] === undefined ? LATIN_DIGITS : input['digits']
  const periods = plainTexts(input['dayPeriods'] === undefined ? ['AM', 'PM'] : input['dayPeriods'])
  if (literals?.length !== order.length + 1 || !validFieldDigits(digits)) return invalid()
  if (half ? periods?.length !== 2 || periods.includes('') || periods[0] === periods[1] : input['dayPeriods'] !== undefined) return invalid()
  return ok(issueTimeFieldFormat({ precision, hourCycle: cycle, order: order as TimeFieldFormatPart[], literals, digits,
    ...(half ? { dayPeriods: periods as unknown as readonly [string, string] } : {}) }))
}

type TimeFieldFormatParts = Omit<TimeFieldFormat, typeof timeFieldFormatBrand>

/** Makes a format of parts that are known to be right, which a field without a format of its own does not need. */
function issueTimeFieldFormat({ precision, hourCycle, order, literals, digits, dayPeriods }: TimeFieldFormatParts): TimeFieldFormat {
  const format = Object.freeze({ precision, hourCycle, order: Object.freeze(order), literals: Object.freeze(literals), digits: Object.freeze(digits),
    ...(dayPeriods && { dayPeriods: Object.freeze(dayPeriods) }) }) as unknown as TimeFieldFormat
  const make = (period: number): Layout => {
    const starts: number[] = [], ends: number[] = []; let offset = format.literals[0]!.length
    for (let index = 0; index < format.order.length; index++) {
      const part = format.order[index]!; starts.push(offset)
      offset += part === 'dayPeriod' ? format.dayPeriods![period]!.length : (part === 'millisecond' ? 3 : 2) * format.digits[0].length
      ends.push(offset); offset += format.literals[index + 1]!.length
    }
    return { parts: format.order, starts, ends, length: offset }
  }
  layouts.set(format, dayPeriods ? [make(0), make(1)] : [make(0)])
  return format
}

function plainTexts(texts: unknown): string[] | undefined {
  return Array.isArray(texts) && texts.every((text): text is string => typeof text === 'string') ? texts.map(plainSpaces) : undefined
}

export interface TimeFieldStyle {
  /** How the time is written. Without a format it is written as in ISO 8601, without seconds when they are zero. */
  readonly format?: TimeFieldFormat
}

// A bundler keeps a definition that reads a property while the module loads, so the parts have a name.
const PARTS: readonly TimeFieldFormatPart[] = ['hour', 'minute', 'second', 'millisecond']
const ISO_LAYOUT: FieldLayout<TimeFieldFormatPart> = { parts: PARTS, starts: [0, 3, 6, 9], ends: [2, 5, 8, 12] }

export function timeFieldNotation({ format }: TimeFieldStyle): TemporalResult<FieldNotation<TimeValue, TimeFieldFormatPart, TimeFieldStyle>> {
  const issued = format === undefined ? undefined : layouts.get(format)
  if (format !== undefined && issued === undefined) return invalid()
  return ok({
    style: format === undefined ? {} : { format },
    maximum: issued === undefined ? 12 : Math.max(...issued.map(({ length }) => length)),
    layout: value => issued === undefined ? ISO_LAYOUT : layoutOf(issued, value),
    write: (value, part) => format === undefined ? ok(formatClock(value, part)) : tryFormatTimeFieldValue(value, format),
    read: text => parseTimeFieldValue(text, format), readLoosely: text => parseLenientTimeFieldValue(text, format),
    digits: () => format?.digits ?? LATIN_DIGITS,
  })
}

const HALF_DAY = 43_200_000
/** How many milliseconds each part of a time stands for. */
export const PART_LENGTHS: Readonly<Record<TimeFieldFormatPart, number>> = { dayPeriod: HALF_DAY, hour: 3_600_000, minute: 60_000, second: 1_000, millisecond: 1 }

export const timeField: FieldDefinition<TimeValue, TimeFieldFormatPart, TimeFieldStyle> = {
  kind: 'time', parts: PARTS, notation: timeFieldNotation, compare: compareTimeValues,
  normalize: ({ hour, minute, second, millisecond }) => tryCreateTimeValue(hour, minute, second, millisecond),
  // A whole day changes nothing, and leaving it out keeps the number exact.
  add: (value, part, amount) => addTimeMilliseconds(value, amount % (2 * HALF_DAY / PART_LENGTHS[part]) * PART_LENGTHS[part]),
  smallest: ({ second, millisecond }) => millisecond > 0 ? 'millisecond' : second > 0 ? 'second' : 'minute',
}

/** Writes a time as in ISO 8601, with this part also when it is zero. */
export function formatClock(value: TimeValue, part?: string): string {
  const text = formatTimeValue(value)
  return text + '00:00:00.000'.slice(text.length, part === 'millisecond' ? 12 : part === 'second' ? 8 : 0)
}

function layoutOf(issued: readonly Layout[], { hour }: TimeValue): Layout {
  return issued[hour < 12 ? 0 : issued.length - 1]!
}

/** The layouts of a format that this package has issued. */
export function timeFieldFormatLayouts(format: TimeFieldFormat): readonly Layout[] | undefined { return layouts.get(format) }

/** The format for a text that is typed without direction marks. */
export function bareTimeFieldFormat(format: TimeFieldFormat | undefined): TimeFieldFormat | undefined {
  if (format === undefined || !layouts.has(format)) return format
  const { dayPeriods } = format, literals = format.literals.map(withoutDirectionMarks)
  const periods = dayPeriods && [withoutDirectionMarks(dayPeriods[0]), withoutDirectionMarks(dayPeriods[1])] as const
  if (literals.every((literal, index) => literal === format.literals[index]) && periods?.[0] === dayPeriods?.[0] && periods?.[1] === dayPeriods?.[1]) return format
  // Without their marks the two halves of the day might no longer be told apart.
  if (periods && (periods[0] === '' || periods[1] === '' || periods[0] === periods[1])) return format
  return issueTimeFieldFormat({ ...format, literals, ...(periods && { dayPeriods: periods }) })
}

export function formatTimeFieldValue(value: TimeValue, format?: TimeFieldFormat): string {
  return unwrap(tryFormatTimeFieldValue(value, format))
}
export function tryFormatTimeFieldValue(value: TimeValue, format?: TimeFieldFormat): TemporalResult<string> {
  if (format === undefined) return ok(formatTimeValue(value))
  if (!layouts.has(format)) return invalid()
  const normalized = tryCreateTimeValue(value.hour, value.minute, value.second, value.millisecond); if (!normalized.ok) return normalized
  const valid = normalized.value
  if ((format.precision !== 'millisecond' && valid.millisecond !== 0) || (format.precision === 'minute' && valid.second !== 0)) {
    return fail('construction', 'time-field-format-precision-loss', 'Time field precision cannot discard nonzero components.')
  }
  const hour = format.hourCycle === 'h11' ? valid.hour % 12 : format.hourCycle === 'h12' ? valid.hour % 12 || 12 : format.hourCycle === 'h24' ? valid.hour || 24 : valid.hour
  let text = format.literals[0]!
  for (let index = 0; index < format.order.length; index++) {
    const part = format.order[index]!
    if (part === 'dayPeriod') text += format.dayPeriods![valid.hour < 12 ? 0 : 1]
    else {
      const number = part === 'hour' ? hour : valid[part]
      for (const digit of String(number).padStart(part === 'millisecond' ? 3 : 2, '0')) text += format.digits[digit.charCodeAt(0) - 48]
    }
    text += format.literals[index + 1]!
  }
  return ok(text)
}

// "9:05", "09:05:30.250", or compact "905", "0905", "090530".
const lenientClock = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?$|^(\d{1,2})(\d{2})(\d{2})?$/u

/** The 24-hour time that lenient clock text names. */
export function lenientClockTime(text: string): TimeValue | undefined {
  const match = lenientClock.exec(text)
  if (match === null) return undefined
  const time = tryCreateTimeValue(Number(match[1] ?? match[5]), Number(match[2] ?? match[6]),
    Number(match[3] ?? match[7] ?? 0), Number((match[4] ?? '').padEnd(3, '0')))
  return time.ok ? time.value : undefined
}

/** Reads time text that misses the field format: full-width forms, 24-hour `H:M[:S[.f]]`, or compact digits. */
export function parseLenientTimeFieldValue(text: string, format?: TimeFieldFormat): TemporalResult<TimeValue> {
  if (typeof text !== 'string') return parseTimeFieldValue(text, format)
  const bare = bareTimeFieldFormat(format), { input, result: strict } = readPlainly(text, plain => parseTimeFieldValue(plain, bare))
  if (strict.ok) return strict
  const time = lenientClockTime(input)
  return time === undefined ? strict : ok(time)
}

export function parseTimeFieldValue(text: string, format?: TimeFieldFormat): TemporalResult<TimeValue> {
  if (format === undefined) return parseTimeValue(text)
  const admitted = layouts.get(format); if (!admitted) return invalid()
  if (typeof text !== 'string') return fail('construction', 'invalid-time-text', 'Time text must be a string.')
  text = plainSpaces(text)
  for (let period = 0; period < admitted.length; period++) {
    const layout = admitted[period]!; if (text.length !== layout.length) continue
    const values = { hour: 0, minute: 0, second: 0, millisecond: 0 }; let offset = 0, matches = true
    for (let index = 0; index < format.order.length; index++) {
      const part = format.order[index]!, literal = format.literals[index]!
      if (!text.startsWith(literal, offset)) { matches = false; break } offset += literal.length
      if (part === 'dayPeriod') {
        if (text.slice(offset, layout.ends[index]) !== format.dayPeriods![period]) { matches = false; break }
        offset = layout.ends[index]!
      } else {
        let number = 0
        for (; offset < layout.ends[index]!; offset += format.digits[0].length) {
          const digit = format.digits.indexOf(text.slice(offset, offset + format.digits[0].length))
          if (digit < 0) { matches = false; break } number = number * 10 + digit
        }
        if (!matches) break; values[part] = number
      }
    }
    if (!matches || text.slice(offset) !== format.literals[format.order.length]) continue
    if (format.hourCycle === 'h12') { if (values.hour < 1 || values.hour > 12) continue; values.hour = values.hour % 12 + period * 12 }
    else if (format.hourCycle === 'h11') { if (values.hour > 11) continue; values.hour += period * 12 }
    else if (format.hourCycle === 'h24') { if (values.hour < 1 || values.hour > 24) continue; values.hour %= 24 }
    return tryCreateTimeValue(values.hour, values.minute, values.second, values.millisecond)
  }
  return mismatch()
}
