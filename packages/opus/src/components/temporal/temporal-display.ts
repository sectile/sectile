import { formatDateFieldValue, type DateValue } from '@sectile/temporal/date-field'
import { formatDateTimeFieldValue, formatDateTimeValue, type DateTimeValue } from '@sectile/temporal/date-time-field'
import { formatTimeFieldValue, type TimeFieldPrecision, type TimeValue } from '@sectile/temporal/time-field'
import { useTemporalEditingFormatter, useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, inject, type InjectionKey, type Ref } from 'vue'

type Year = Pick<DateValue, 'year'>
type YearMonth = Pick<DateValue, 'year' | 'month'>
type DisplayPart = 'yearMonth' | 'year' | 'month' | 'monthDay' | 'day' | 'weekday' | 'date' | 'dateTime'

type CivilDateFormat = Omit<Intl.DateTimeFormatOptions, 'calendar' | 'timeZone' | 'timeZoneName'>
export type TemporalDisplayFormats = Partial<Record<DisplayPart, CivilDateFormat>>

// English is the default locale (D8). UTC is the one zone that does not depend on the host,
// so server and client render the same dates until the app provides its own zone.
export const defaultTemporalFormatting = { locale: 'en-US', timeZone: 'UTC' }
export const temporalDisplayFormatsKey: InjectionKey<Readonly<Ref<TemporalDisplayFormats | undefined>>> =
  Symbol('TemporalDisplayFormats')

const defaultFormats: TemporalDisplayFormats = {
  yearMonth: { year: 'numeric', month: 'long' },
  year: { year: 'numeric' },
  month: { month: 'long' },
  monthDay: { month: 'long', day: 'numeric', weekday: 'short' },
  weekday: { weekday: 'short' },
} satisfies TemporalDisplayFormats

export function useTemporalDisplay() {
  const temporal = useTemporalFormatter()
  const editing = useTemporalEditingFormatter()
  const formats = inject(temporalDisplayFormatsKey, undefined)
  const locale = computed(() => temporal.value?.locale ?? defaultTemporalFormatting.locale)
  const dayNumber = computed(() => new Intl.NumberFormat(locale.value, { useGrouping: false }))
  const formatters = computed(() => {
    const options = formats?.value
    const language = locale.value
    const cache = new Map<DisplayPart, Intl.DateTimeFormat>()
    return (part: DisplayPart) => {
      const config = options?.[part] ?? defaultFormats[part]
      if (!config) return undefined
      let format = cache.get(part)
      if (!format) {
        format = new Intl.DateTimeFormat(language, { ...config, calendar: 'gregory', timeZone: 'UTC' })
        cache.set(part, format)
      }
      return format
    }
  })

  function civilDate({ year, month = 1, day = 1 }: Year & Partial<DateValue>, time?: DateTimeValue['time']) {
    const date = new Date(0)
    date.setUTCFullYear(year, month - 1, day)
    if (time) date.setUTCHours(time.hour, time.minute, time.second, time.millisecond)
    return date
  }

  function label(part: 'year' | 'yearMonth' | 'month' | 'monthDay' | 'weekday', value: Year) {
    return formatters.value(part)!.format(civilDate(value))
  }

  function year(value: Year) {
    return label('year', value)
  }

  return {
    locale,
    year,
    yearMonth: (value: YearMonth) => label('yearMonth', value),
    month: (value: YearMonth) => label('month', value),
    monthDay: (value: DateValue) => label('monthDay', value),
    day: (value: DateValue) => formatters.value('day')?.format(civilDate(value)) ?? dayNumber.value.format(value.day),
    weekday: (value: DateValue) => label('weekday', value),
    yearRange(start: Year | undefined, end: Year | undefined) {
      if (!start || !end) return ''
      // The first and last pages also hold cells outside the supported years.
      return `${year({ year: Math.max(start.year, 1) })}–${year({ year: Math.min(end.year, 9_999) })}`
    },
    date(value: DateValue) {
      const display = formatters.value('date')
      if (display) return display.format(civilDate(value))
      return formatDateFieldValue(value, editing.dateFieldFormat())
    },
    dateTime(value: DateTimeValue) {
      const display = formatters.value('dateTime')
      if (display) return display.format(civilDate(value.date, value.time))
      const { second, millisecond } = value.time
      const precision = millisecond ? 'millisecond' : second ? 'second' : 'minute'
      const format = editing.dateTimeFieldFormat(precision)
      return format ? formatDateTimeFieldValue(value, format) : formatDateTimeValue(value).replace('T', ' ')
    },
    time(value: TimeValue, precision: TimeFieldPrecision = value.millisecond ? 'millisecond' : value.second ? 'second' : 'minute') {
      return formatTimeFieldValue(value, editing.timeFieldFormat(precision))
    },
  }
}
