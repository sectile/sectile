import { trySnapshotJSON } from '@sectile/core/json'
import { unwrap } from '@sectile/core/result'
import { bareDateFieldFormat, dateField, dateFieldFormatLayout, formatDateFieldValue, leadingLenientDate, parseDateFieldValue, type DateFieldFormat, type DateSegment } from './date-format.js'
import { bareTimeFieldFormat, formatClock, lenientClockTime, PART_LENGTHS, timeField, timeFieldFormatLayouts, tryFormatTimeFieldValue, parseTimeFieldValue, type TimeFieldFormat, type TimeFieldFormatPart } from './time-format.js'
import { formatDateValue } from '../values/date.js'
import { addDateTimeMilliseconds, compareDateTimeValues, tryCreateDateTimeValue, formatDateTimeValue, parseDateTimeValue, type DateTimeValue } from '../values/date-time.js'
import { LATIN_DIGITS, plainSpaces, readPlainly, withoutDirectionMarks, type FieldLayout, type FieldNotation } from '../internal/field-format.js'
import type { FieldDefinition } from '../internal/field-transition.js'
import { fail, ok } from '../internal/foundation.js'
import type { TemporalResult } from '../error.js'

export type DateTimeFieldFormatPart = DateSegment | TimeFieldFormatPart
export interface DateTimeFieldFormatOptions {
  readonly date: DateFieldFormat
  readonly time: TimeFieldFormat
  readonly order?: readonly ['date', 'time'] | readonly ['time', 'date']
  /** The text between the date and the time. The format has a plain space in the place of every other space. */
  readonly separator?: string
}
declare const dateTimeFieldFormatBrand: unique symbol
export interface DateTimeFieldFormat {
  readonly [dateTimeFieldFormatBrand]: true
  readonly date: DateFieldFormat; readonly time: TimeFieldFormat
  readonly order: NonNullable<DateTimeFieldFormatOptions['order']>; readonly separator: string
}
interface Layout extends FieldLayout<DateTimeFieldFormatPart> { readonly length: number; readonly dateStart: number; readonly timeStart: number; readonly dateLength: number; readonly timeLength: number }
/** One layout for each one of the format of the time. */
const formats = /* @__PURE__ */ new WeakMap<DateTimeFieldFormat, readonly Layout[]>()
const limits = /* @__PURE__ */ Object.freeze({ maxInputBytes: 8192, maxInputValues: 96, maxInputDepth: 4, maxStringCodeUnits: 32 })
const invalid = (): TemporalResult<never> => fail('construction', 'invalid-date-time-field-format', 'Date-time field format requires issued date/time formats, an exact group order and a bounded separator.')
const mismatch = (): TemporalResult<never> => fail('transition-rejection', 'invalid-date-time-format', 'Date-time text must match its field format.')

export function createDateTimeFieldFormat(options: DateTimeFieldFormatOptions): DateTimeFieldFormat { return unwrap(tryCreateDateTimeFieldFormat(options)) }
export function tryCreateDateTimeFieldFormat(options: DateTimeFieldFormatOptions): TemporalResult<DateTimeFieldFormat> {
  const captured = trySnapshotJSON(options, { limits }); if (!captured.ok) return captured
  const data = captured.value.data; if (!data || typeof data !== 'object' || Array.isArray(data)) return invalid()
  const input = data as Readonly<Record<string, unknown>>
  if (Object.keys(input).some(key => !['date', 'time', 'order', 'separator'].includes(key))) return invalid()
  const order = input['order'] === undefined ? ['date', 'time'] : input['order'], given = input['separator'] === undefined ? ' ' : input['separator']
  if (!Array.isArray(order) || order.length !== 2 || !(order[0] === 'date' && order[1] === 'time' || order[0] === 'time' && order[1] === 'date') || typeof given !== 'string') return invalid()
  let date: DateFieldFormat, time: TimeFieldFormat
  try {
    date = Object.getOwnPropertyDescriptor(options, 'date')?.value as DateFieldFormat
    time = Object.getOwnPropertyDescriptor(options, 'time')?.value as TimeFieldFormat
  } catch { return invalid() }
  const format = issueDateTimeFieldFormat({ date, time, order: order as unknown as DateTimeFieldFormat['order'], separator: plainSpaces(given) })
  return format === undefined ? invalid() : ok(format)
}

type DateTimeFieldFormatParts = Omit<DateTimeFieldFormat, typeof dateTimeFieldFormatBrand>

/**
 * Makes a format of parts that are known to be right, which a field without a format of its own does not need.
 * `undefined` when this package did not issue the format of the date or of the time.
 */
function issueDateTimeFieldFormat({ date, time, order, separator }: DateTimeFieldFormatParts): DateTimeFieldFormat | undefined {
  const day = dateFieldFormatLayout(date), clocks = timeFieldFormatLayouts(time)
  if (day === undefined || clocks === undefined) return undefined
  const format = Object.freeze({ date, time, order: Object.freeze(order), separator }) as unknown as DateTimeFieldFormat
  formats.set(format, clocks.map((clock): Layout => {
    const dateStart = order[0] === 'date' ? 0 : clock.length + separator.length
    const timeStart = order[0] === 'time' ? 0 : day.length + separator.length
    const parts: DateTimeFieldFormatPart[] = [], starts: number[] = [], ends: number[] = []
    for (const group of order) {
      const layout = group === 'date' ? day : clock, offset = group === 'date' ? dateStart : timeStart
      for (let index = 0; index < layout.parts.length; index++) { parts.push(layout.parts[index]!); starts.push(offset + layout.starts[index]!); ends.push(offset + layout.ends[index]!) }
    }
    return { parts, starts, ends, length: day.length + separator.length + clock.length, dateStart, timeStart, dateLength: day.length, timeLength: clock.length }
  }))
  return format
}

export interface DateTimeFieldStyle {
  /** How the value is written. Without a format it is written as in ISO 8601, without seconds when they are zero. */
  readonly format?: DateTimeFieldFormat
}

// A bundler keeps a definition that reads a property while the module loads, so the parts have a name.
const PARTS: readonly DateTimeFieldFormatPart[] = ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond']
const ISO_LAYOUT: FieldLayout<DateTimeFieldFormatPart> = {
  parts: PARTS, starts: [0, 5, 8, 11, 14, 17, 20], ends: [4, 7, 10, 13, 16, 19, 23],
}

export function dateTimeFieldNotation({ format }: DateTimeFieldStyle): TemporalResult<FieldNotation<DateTimeValue, DateTimeFieldFormatPart, DateTimeFieldStyle>> {
  const issued = format === undefined ? undefined : formats.get(format)
  if (format !== undefined && issued === undefined) return invalid()
  return ok({
    style: format === undefined ? {} : { format },
    maximum: issued === undefined ? 23 : Math.max(...issued.map(({ length }) => length)),
    layout: value => issued === undefined ? ISO_LAYOUT : issued[value.time.hour < 12 ? 0 : issued.length - 1]!,
    write: (value, part) => format === undefined ? ok(`${formatDateValue(value.date)}T${formatClock(value.time, part)}`) : tryFormatDateTimeFieldValue(value, format),
    read: text => parseDateTimeFieldValue(text, format), readLoosely: text => parseLenientDateTimeFieldValue(text, format),
    digits: part => format === undefined ? LATIN_DIGITS : part === 'year' || part === 'month' || part === 'day' ? format.date.digits : format.time.digits,
  })
}

export const dateTimeField: FieldDefinition<DateTimeValue, DateTimeFieldFormatPart, DateTimeFieldStyle> = {
  kind: 'date-time', parts: PARTS, notation: dateTimeFieldNotation, compare: compareDateTimeValues,
  normalize: ({ date, time }) => tryCreateDateTimeValue(date, time),
  add: (value, part, amount) => {
    if (part === 'year' || part === 'month' || part === 'day') {
      const date = dateField.add(value.date, part, amount)
      return date.ok ? tryCreateDateTimeValue(date.value, value.time) : date
    }
    // The other half of the day is on the same date. An hour before midnight is on the day before.
    if (part !== 'dayPeriod') return addDateTimeMilliseconds(value, amount * PART_LENGTHS[part])
    const time = timeField.add(value.time, part, amount)
    return time.ok ? tryCreateDateTimeValue(value.date, time.value) : time
  },
  smallest: ({ time }) => timeField.smallest(time),
}

export function formatDateTimeFieldValue(value: DateTimeValue, format?: DateTimeFieldFormat): string { return unwrap(tryFormatDateTimeFieldValue(value, format)) }
export function tryFormatDateTimeFieldValue(value: DateTimeValue, format?: DateTimeFieldFormat): TemporalResult<string> {
  if (format === undefined) return ok(formatDateTimeValue(value))
  if (!formats.has(format)) return invalid()
  const normalized = tryCreateDateTimeValue(value.date, value.time); if (!normalized.ok) return normalized
  const clock = tryFormatTimeFieldValue(normalized.value.time, format.time); if (!clock.ok) return clock
  const day = formatDateFieldValue(normalized.value.date, format.date)
  return ok(format.order[0] === 'date' ? day + format.separator + clock.value : clock.value + format.separator + day)
}
/** Reads date-time text that misses the field format: a lenient date, a separator, then a lenient time.
 * Other words before the time, such as a day period this 24-hour reading would lose, leave the text unread. */
export function parseLenientDateTimeFieldValue(text: string, format?: DateTimeFieldFormat): TemporalResult<DateTimeValue> {
  if (typeof text !== 'string') return parseDateTimeFieldValue(text, format)
  const bare = bareDateTimeFieldFormat(format), { input, result: strict } = readPlainly(text, plain => parseDateTimeFieldValue(plain, bare))
  if (strict.ok) return strict
  const date = leadingLenientDate(input)
  const gap = date === undefined ? '' : /^\D*/u.exec(date.tail)![0]
  const readable = !/\p{L}/u.test((bare === undefined ? gap : gap.replace(bare.separator, '')).replace(/^\s*[일日]|T/iu, ''))
  const time = date === undefined || !readable ? undefined : lenientClockTime(date.tail.slice(gap.length))
  if (date === undefined || time === undefined) return strict
  const value = tryCreateDateTimeValue(date.value, time)
  return value.ok ? value : strict
}

/** The format for a text that is typed without direction marks. */
function bareDateTimeFieldFormat(format: DateTimeFieldFormat | undefined): DateTimeFieldFormat | undefined {
  if (format === undefined || !formats.has(format)) return format
  const date = bareDateFieldFormat(format.date)!, time = bareTimeFieldFormat(format.time)!, separator = withoutDirectionMarks(format.separator)
  return date === format.date && time === format.time && separator === format.separator ? format
    : issueDateTimeFieldFormat({ date, time, order: format.order, separator })
}

export function parseDateTimeFieldValue(text: string, format?: DateTimeFieldFormat): TemporalResult<DateTimeValue> {
  if (format === undefined) return parseDateTimeValue(text)
  const layouts = formats.get(format); if (!layouts) return invalid()
  if (typeof text !== 'string') return fail('construction', 'invalid-date-time-text', 'Date-time text must be a string.')
  text = plainSpaces(text)
  for (const layout of layouts) {
    if (text.length !== layout.length) continue
    const separatorStart = format.order[0] === 'date' ? layout.dateLength : layout.timeLength
    if (text.slice(separatorStart, separatorStart + format.separator.length) !== format.separator) continue
    const day = parseDateFieldValue(text.slice(layout.dateStart, layout.dateStart + layout.dateLength), format.date); if (!day.ok) return day
    const clock = parseTimeFieldValue(text.slice(layout.timeStart, layout.timeStart + layout.timeLength), format.time); if (!clock.ok) return clock
    return tryCreateDateTimeValue(day.value, clock.value)
  }
  return mismatch()
}
