/** How the inputs of a page write a date, a time and both. */
import { formatDateFieldValue, type DateFieldFormat, type DateFieldGranularity, type DateValue } from '@sectile/temporal/date-field'
import { formatDateTimeFieldValue, type DateTimeFieldFormat, type DateTimeValue } from '@sectile/temporal/date-time-field'
import { formatTimeFieldValue, type TimeFieldFormat, type TimeValue } from '@sectile/temporal/time-field'

export interface InputKind<Value, Format> {
  /** The input type that a browser has for this kind. */
  readonly native: 'date' | 'time' | 'datetime-local'
  /** The keys that a screen keyboard offers. */
  readonly inputMode: (format?: Format) => 'numeric' | 'text'
  readonly placeholder: (format?: Format, granularity?: DateFieldGranularity) => string
  /** Without a format this is ISO 8601, which forms read. */
  readonly write: (value: Value, format?: Format, granularity?: DateFieldGranularity) => string
}

export const dateInput: InputKind<DateValue, DateFieldFormat> = {
  native: 'date',
  inputMode: () => 'numeric',
  placeholder: getDateFieldPlaceholder,
  write: formatDateFieldValue,
}

export const timeInput: InputKind<TimeValue, TimeFieldFormat> = {
  native: 'time',
  inputMode: (format) => format?.dayPeriods === undefined ? 'numeric' : 'text',
  placeholder: getTimeFieldPlaceholder,
  write: formatTimeFieldValue,
}

export const dateTimeInput: InputKind<DateTimeValue, DateTimeFieldFormat> = {
  native: 'datetime-local',
  inputMode: () => 'text',
  placeholder: getDateTimeFieldPlaceholder,
  write: formatDateTimeFieldValue,
}

/** The pattern that a date field asks for, such as `YYYY-MM-DD`. */
export function getDateFieldPlaceholder(format?: DateFieldFormat, granularity: DateFieldGranularity = 'day'): string {
  if (granularity === 'year') return 'YYYY'
  if (granularity === 'month') return 'YYYY-MM'
  if (format === undefined) return 'YYYY-MM-DD'
  const labels = { year: 'YYYY', month: 'MM', day: 'DD' }
  return format.order.reduce((text, part, index) => text + labels[part] + format.literals[index + 1], format.literals[0])
}

/** The pattern that a time field asks for, such as `HH:mm`. */
export function getTimeFieldPlaceholder(format?: TimeFieldFormat): string {
  if (format === undefined) return 'HH:mm'
  const labels = {
    hour: format.hourCycle === 'h11' || format.hourCycle === 'h12' ? 'hh' : 'HH', minute: 'mm', second: 'ss', millisecond: 'SSS',
    dayPeriod: format.dayPeriods?.join('/') ?? '',
  }
  return format.order.reduce((text, part, index) => text + labels[part] + format.literals[index + 1], format.literals[0]!)
}

/** The pattern that a date-time field asks for, such as `YYYY-MM-DDTHH:mm`. */
export function getDateTimeFieldPlaceholder(format?: DateTimeFieldFormat): string {
  if (format === undefined) return 'YYYY-MM-DDTHH:mm'
  const date = getDateFieldPlaceholder(format.date), time = getTimeFieldPlaceholder(format.time)
  return format.order[0] === 'date' ? date + format.separator + time : time + format.separator + date
}
